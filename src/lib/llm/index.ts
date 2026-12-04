import { createHash } from 'node:crypto'
import { z } from 'zod'
import { getCached, setCached } from './cache'
import { createLLMProvider } from './provider'
import { recordUsage, reserveCall } from './budget'
import type { LLMConfig, LLMCompleteJsonResult, LLMProvider } from './types'

const ProviderNameSchema = z.enum(['groq', 'gemini'])
const DailyCallBudgetSchema = z.coerce.number().int().positive()

function hashPrompt(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

let providerSingleton: LLMProvider | null = null
let configSingleton: LLMConfig | null = null

export function resolveConfigFromEnv(
  env: Record<string, string | undefined>,
): LLMConfig {
  const providerResult = ProviderNameSchema.safeParse(env.LLM_PROVIDER || 'groq')
  if (!providerResult.success) {
    throw new Error('LLM_PROVIDER must be either "groq" or "gemini"')
  }

  const budgetResult = DailyCallBudgetSchema.safeParse(env.LLM_DAILY_CALL_BUDGET || '100')
  if (!budgetResult.success) {
    throw new Error('LLM_DAILY_CALL_BUDGET must be a positive whole number')
  }

  return {
    provider: providerResult.data,
    groqApiKey: env.GROQ_API_KEY || undefined,
    geminiApiKey: env.GEMINI_API_KEY || undefined,
    groqModel: env.GROQ_MODEL || 'llama-3.1-8b-instant',
    geminiModel: env.GEMINI_MODEL || 'gemini-1.5-flash-latest',
    dailyCallBudget: budgetResult.data,
  }
}

export function resolveConfig(): LLMConfig {
  if (configSingleton) return configSingleton
  configSingleton = resolveConfigFromEnv(process.env)
  return configSingleton
}

export async function getProvider(): Promise<LLMProvider> {
  if (providerSingleton) return providerSingleton
  providerSingleton = await createLLMProvider(resolveConfig())
  return providerSingleton
}

export interface JsonAnalysisDependencies {
  getCached(hash: string): Promise<string | null>
  setCached(hash: string, output: string): Promise<void>
  getProvider(): Promise<LLMProvider>
  reserveCall(): Promise<void>
  recordUsage(tokens: number): Promise<void>
}

export async function analyzeJsonWithDependencies<T>(
  prompt: string,
  schema: z.ZodType<T>,
  { contentHash }: { contentHash?: string },
  dependencies: JsonAnalysisDependencies,
): Promise<LLMCompleteJsonResult<T> & { cacheHit: boolean }> {
  const hash = contentHash ?? hashPrompt(prompt)
  const cached = await dependencies.getCached(hash)
  if (cached !== null) {
    const cachedValue: unknown = JSON.parse(cached)
    return { data: schema.parse(cachedValue), tokens: 0, cacheHit: true }
  }

  const provider = await dependencies.getProvider()
  const result = await provider.completeJson(prompt, schema, {
    onRequest: dependencies.reserveCall,
  })

  await dependencies.setCached(hash, JSON.stringify(result.data))
  await dependencies.recordUsage(result.tokens)
  return { ...result, cacheHit: false }
}

/** Validated JSON completion with a content-hash cache and atomic daily cap. */
export async function analyzeJson<T>(
  prompt: string,
  schema: z.ZodType<T>,
  { contentHash }: { contentHash?: string } = {},
): Promise<LLMCompleteJsonResult<T> & { cacheHit: boolean }> {
  return analyzeJsonWithDependencies(prompt, schema, { contentHash }, {
    getCached,
    setCached,
    getProvider,
    reserveCall: async () => {
      const config = resolveConfig()
      await reserveCall(config.provider, config.dailyCallBudget)
    },
    recordUsage: async (tokens) => {
      await recordUsage(resolveConfig().provider, tokens)
    },
  })
}

export type { LLMConfig, LLMProvider }
