import { createHash } from 'node:crypto'
import { z } from 'zod'
import { getCached, setCached } from './cache'
import { createLLMProvider } from './provider'
import { recordUsage, reserveCall } from './budget'
import type { LLMConfig, LLMCompleteJsonResult, LLMProvider } from './types'

const ProviderNameSchema = z.enum(['nvidia', 'groq', 'gemini'])
const DailyCallBudgetSchema = z.coerce.number().int().positive()
const PositiveIntSchema = z.coerce.number().int().positive()

function hashPrompt(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

let providerSingleton: LLMProvider | null = null
let configSingleton: LLMConfig | null = null

export function resolveConfigFromEnv(
  env: Record<string, string | undefined>,
): LLMConfig {
  const providerResult = ProviderNameSchema.safeParse(env.LLM_PROVIDER || 'nvidia')
  if (!providerResult.success) {
    throw new Error('LLM_PROVIDER must be "nvidia", "groq", or "gemini"')
  }

  const budgetResult = DailyCallBudgetSchema.safeParse(env.LLM_DAILY_CALL_BUDGET || '100')
  if (!budgetResult.success) {
    throw new Error('LLM_DAILY_CALL_BUDGET must be a positive whole number')
  }

  const rpmResult = PositiveIntSchema.safeParse(env.NVIDIA_RPM || '30')
  if (!rpmResult.success) {
    throw new Error('NVIDIA_RPM must be a positive whole number')
  }

  const nvidiaModel = env.NVIDIA_MODEL || 'meta/llama-3.1-8b-instruct'
  const nvidiaModelAssistant = env.NVIDIA_MODEL_ASSISTANT || nvidiaModel

  return {
    provider: providerResult.data,
    nvidiaApiKey: env.NVIDIA_API_KEY || undefined,
    nvidiaBaseUrl: env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1',
    nvidiaModel,
    nvidiaModelAssistant,
    nvidiaRpm: rpmResult.data,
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

let assistantProviderSingleton: LLMProvider | null = null

export async function getAssistantProvider(): Promise<LLMProvider> {
  if (assistantProviderSingleton) return assistantProviderSingleton
  const config = resolveConfig()
  if (config.provider === 'nvidia') {
    assistantProviderSingleton = await createLLMProvider({
      ...config,
      nvidiaModel: config.nvidiaModelAssistant,
    })
    return assistantProviderSingleton
  }
  assistantProviderSingleton = await getProvider()
  return assistantProviderSingleton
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

/** Raw text completion (no cache) with atomic daily cap. Used by assistant chat. */
export async function completeText(
  prompt: string,
  options: { useAssistantModel?: boolean } = {},
): Promise<{ text: string; tokens: number }> {
  const config = resolveConfig()
  const provider = options.useAssistantModel ? await getAssistantProvider() : await getProvider()
  const result = await provider.complete(prompt, {
    onRequest: async () => {
      await reserveCall(config.provider, config.dailyCallBudget)
    },
  })
  await recordUsage(config.provider, result.tokens)
  return result
}

export type { LLMConfig, LLMProvider }
