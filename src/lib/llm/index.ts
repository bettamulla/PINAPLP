import { createHash } from 'crypto'
import { z } from 'zod'
import { getCached, setCached } from './cache'
import { createLLMProvider } from './provider'
import { enforceBudget, recordUsage } from './budget'
import type { LLMConfig, LLMCompleteJsonResult, LLMProvider } from './types'

function hashPrompt(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

let providerSingleton: LLMProvider | null = null
let configSingleton: LLMConfig | null = null

export function resolveConfig(): LLMConfig {
  if (configSingleton) return configSingleton
  const provider = (process.env.LLM_PROVIDER || 'groq') as 'groq' | 'gemini'
  configSingleton = {
    provider,
    groqApiKey: process.env.GROQ_API_KEY,
    geminiApiKey: process.env.GEMINI_API_KEY,
    groqModel: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-1.5-flash-latest',
    dailyCallBudget: Number(process.env.LLM_DAILY_CALL_BUDGET || 100),
  }
  return configSingleton
}

export async function getProvider(): Promise<LLMProvider> {
  if (providerSingleton) return providerSingleton
  const config = resolveConfig()
  providerSingleton = await createLLMProvider(config)
  return providerSingleton
}

/**
 * Validated-JSON completion with content-hash caching and daily budget enforcement.
 *
 * - Cache hit: returns immediately, no provider call, no budget consumed.
 * - Cache miss: enforces daily budget, calls the provider (1 retry), validates,
 *   writes to cache, records usage.
 */
export async function analyzeJson<T>(
  prompt: string,
  schema: z.ZodType<T>,
  { contentHash }: { contentHash?: string }
): Promise<LLMCompleteJsonResult<T> & { cacheHit: boolean }> {
  const hash = contentHash ?? hashPrompt(prompt)

  // 1. Cache — never re-analyse the same content.
  const cached = await getCached(hash)
  if (cached !== null) {
    const data = schema.parse(JSON.parse(cached))
    return { data, tokens: 0, cacheHit: true }
  }

  // 2. Budget — halt gracefully before any provider call.
  const config = resolveConfig()
  await enforceBudget(config.provider, config.dailyCallBudget)

  // 3. Provider call (1 retry inside the adapter).
  const provider = await getProvider()
  const result = (await provider.completeJson(prompt, schema)) as LLMCompleteJsonResult<T>

  // 4. Cache + usage.
  await setCached(hash, JSON.stringify(result.data))
  await recordUsage(config.provider, 1, result.tokens)

  return { ...result, cacheHit: false }
}

export type { LLMConfig, LLMProvider }
