import type { LLMConfig, LLMProvider } from './types'

export interface RetryOptions {
  maxRetries?: number
  baseDelayMs?: number
  maxDelayMs?: number
  requestTimeoutMs?: number
  now?: () => number
  sleep?: (milliseconds: number) => Promise<void>
  onAttempt?: () => Promise<void>
}

function defaultSleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function retryDelay(
  retryAfter: string | null,
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  now: () => number,
): number {
  if (retryAfter) {
    const seconds = Number(retryAfter)
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(maxDelayMs, seconds * 1000)
    }

    const retryAt = Date.parse(retryAfter)
    if (Number.isFinite(retryAt)) {
      return Math.min(maxDelayMs, Math.max(0, retryAt - now()))
    }
  }

  return Math.min(maxDelayMs, baseDelayMs * 2 ** attempt)
}

/** Retry rate limits and transient server errors with bounded, testable backoff. */
export async function fetchWithRetry(
  url: string,
  opts: RequestInit,
  options: RetryOptions = {},
): Promise<Response> {
  const maxRetries = Math.max(0, Math.floor(options.maxRetries ?? 1))
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 1000)
  const maxDelayMs = Math.max(0, options.maxDelayMs ?? 30_000)
  const requestTimeoutMs = Math.max(0, options.requestTimeoutMs ?? 0)
  const now = options.now ?? Date.now
  const sleep = options.sleep ?? defaultSleep

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    await options.onAttempt?.()
    const response = await fetch(
      url,
      requestTimeoutMs > 0
        ? { ...opts, signal: AbortSignal.timeout(requestTimeoutMs) }
        : opts,
    )
    const shouldRetry = response.status === 429 || response.status >= 500
    if (!shouldRetry || attempt === maxRetries) return response

    const delay = retryDelay(
      response.headers.get('retry-after'),
      attempt,
      baseDelayMs,
      maxDelayMs,
      now,
    )
    await sleep(delay)
  }

  throw new Error('LLM request retry loop completed without a response')
}

/** Resolve the configured free-tier provider and fail clearly for missing keys. */
export async function createLLMProvider(
  config: Pick<LLMConfig, 'provider' | 'groqApiKey' | 'geminiApiKey' | 'groqModel' | 'geminiModel'>,
): Promise<LLMProvider> {
  switch (config.provider) {
    case 'groq': {
      if (!config.groqApiKey) {
        throw new Error(
          'LLM_PROVIDER is "groq" but GROQ_API_KEY is not set. Set it or switch LLM_PROVIDER.',
        )
      }
      const groqModule = await import('./groq')
      return new groqModule.GroqProvider(config.groqApiKey, config.groqModel)
    }
    case 'gemini': {
      if (!config.geminiApiKey) {
        throw new Error(
          'LLM_PROVIDER is "gemini" but GEMINI_API_KEY is not set. Set it or switch LLM_PROVIDER.',
        )
      }
      const geminiModule = await import('./gemini')
      return new geminiModule.GeminiProvider(config.geminiApiKey, config.geminiModel)
    }
    default: {
      const unsupportedProvider: never = config.provider
      throw new Error(`Unsupported LLM provider: ${unsupportedProvider}`)
    }
  }
}
