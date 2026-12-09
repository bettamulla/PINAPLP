import { z } from 'zod'

/** Result of a single provider completion. */
export interface LLMCompleteResult {
  /** Raw text returned by the provider. */
  text: string
  /** Estimated tokens used (provider-reported where available, else rough). */
  tokens: number
}

/** A validated-JSON completion: parses and validates against `schema`. */
export interface LLMCompleteJsonResult<T> {
  data: T
  tokens: number
}

export interface LLMRequestOptions {
  /** Called immediately before every external HTTP attempt, including retries. */
  onRequest?: () => Promise<void>
}

/** Swappable LLM provider interface. One module, one budget counter, one cache. */
export interface LLMProvider {
  readonly name: string
  readonly model: string
  /** One chat completion, raw text. May throw on 429/5xx (caller retries). */
  complete(prompt: string, options?: LLMRequestOptions): Promise<LLMCompleteResult>
  /** One chat completion returning schema-validated JSON (one retry internally). */
  completeJson<T>(
    prompt: string,
    schema: z.ZodType<T>,
    options?: LLMRequestOptions,
  ): Promise<LLMCompleteJsonResult<T>>
}

/** Configuration resolved from environment. */
export interface LLMConfig {
  provider: 'nvidia' | 'groq' | 'gemini'
  nvidiaApiKey?: string
  nvidiaBaseUrl: string
  nvidiaModel: string
  nvidiaModelAssistant: string
  nvidiaRpm: number
  groqApiKey?: string
  geminiApiKey?: string
  groqModel: string
  geminiModel: string
  dailyCallBudget: number
}

export class LLMBudgetExhaustedError extends Error {
  readonly provider: string
  readonly date: string
  constructor(provider: string, date: string) {
    super(`LLM daily budget exhausted for ${provider} on ${date}`)
    this.name = 'LLMBudgetExhaustedError'
    this.provider = provider
    this.date = date
  }
}

export class LLMNotConfiguredError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LLMNotConfiguredError'
  }
}
