import type { LLMProvider } from './types'

/** Fetch with one retry on 429/5xx, honoring Retry-After or exponential backoff. */
export async function fetchWithRetry(
  url: string,
  opts: RequestInit,
  { maxRetries = 1, baseDelayMs = 1000 }: { maxRetries?: number; baseDelayMs?: number } = {}
): Promise<Response> {
  let lastResponse: Response | null = null
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, opts)
    lastResponse = res
    if (res.status !== 429 && res.status < 500) return res
    const retryAfter = res.headers.get('retry-after')
    const delayMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : baseDelayMs * 2 ** attempt
    await new Promise((r) => setTimeout(r, delayMs))
  }
  return lastResponse!
}

/** Resolve the active provider from env; throws if the needed API key is missing. */
export async function createLLMProvider(config: {
  provider: 'groq' | 'gemini'
  groqApiKey?: string
  geminiApiKey?: string
  groqModel: string
  geminiModel: string
}): Promise<LLMProvider> {
  switch (config.provider) {
    case 'groq': {
      if (!config.groqApiKey) {
        throw new Error(
          'LLM_PROVIDER is "groq" but GROQ_API_KEY is not set. Set it or switch LLM_PROVIDER.'
        )
      }
      const groqModule = await import('./groq')
      return new groqModule.GroqProvider(config.groqApiKey, config.groqModel)
    }
    case 'gemini': {
      if (!config.geminiApiKey) {
        throw new Error(
          'LLM_PROVIDER is "gemini" but GEMINI_API_KEY is not set. Set it or switch LLM_PROVIDER.'
        )
      }
      const geminiModule = await import('./gemini')
      return new geminiModule.GeminiProvider(config.geminiApiKey, config.geminiModel)
    }
  }
}
