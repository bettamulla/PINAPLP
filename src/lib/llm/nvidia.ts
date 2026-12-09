import { z, type ZodType } from 'zod'
import { fetchWithRetry } from './provider'
import type { LLMCompleteJsonResult, LLMCompleteResult, LLMProvider, LLMRequestOptions } from './types'

const DEFAULT_BASE_URL = 'https://integrate.api.nvidia.com/v1'
const SYSTEM_PROMPT =
  'Return only valid JSON matching the requested schema. No markdown fences, no extra prose, no thinking tags.'

const NvidiaResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.string().nullish() }).optional(),
        text: z.string().nullish(),
      }),
    )
    .min(1),
  usage: z
    .object({
      total_tokens: z.number().nonnegative().optional(),
      prompt_tokens: z.number().nonnegative().optional(),
      completion_tokens: z.number().nonnegative().optional(),
    })
    .nullish(),
})

interface NvidiaProviderOptions {
  apiKey: string
  baseUrl?: string
  model: string
  rpm?: number
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  random?: () => number
  requestTimeoutMs?: number
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4))
}

function validationMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function stripReasoningWrappers(text: string): string {
  let out = text.trim()
  // Remove <think>...</think> blocks (some reasoning models emit these).
  out = out.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
  // Remove fenced blocks, prefer inner content.
  const fence = out.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  if (fence) out = fence[1].trim()
  // If still wrapped in stray fences, strip them.
  out = out.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  return out
}

function parseValidatedJson<T>(result: LLMCompleteResult, schema: ZodType<T>): T {
  const cleaned = stripReasoningWrappers(result.text)
  const parsed: unknown = JSON.parse(cleaned)
  return schema.parse(parsed)
}

function repairPrompt(prompt: string, error: unknown): string {
  return `The previous output was invalid JSON or failed validation: ${validationMessage(error)}. Return only a JSON object matching the schema. No markdown fences, no prose, no thinking tags.\n\nOriginal request: ${prompt}`
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

class TokenBucketPacer {
  private tokens: number
  private lastRefillMs: number

  constructor(
    private readonly rpm: number,
    private readonly now: () => number,
    private readonly sleep: (ms: number) => Promise<void>,
  ) {
    this.tokens = Math.max(1, rpm)
    this.lastRefillMs = now()
  }

  async acquire(): Promise<void> {
    if (this.rpm <= 0) return
    for (;;) {
      this.refill()
      if (this.tokens >= 1) {
        this.tokens -= 1
        return
      }
      const deficit = 1 - this.tokens
      const msToNext = Math.ceil((deficit * 60_000) / this.rpm)
      await this.sleep(Math.max(1, msToNext))
    }
  }

  private refill(): void {
    const now = this.now()
    const elapsed = Math.max(0, now - this.lastRefillMs)
    if (elapsed === 0) return
    this.tokens = Math.min(this.rpm, this.tokens + (elapsed * this.rpm) / 60_000)
    this.lastRefillMs = now
  }
}

export class NvidiaProvider implements LLMProvider {
  readonly name = 'nvidia'
  readonly model: string
  private readonly apiKey: string
  private readonly baseUrl: string
  private readonly requestTimeoutMs: number
  private readonly pacer: TokenBucketPacer
  private readonly random: () => number
  private readonly sleep: (ms: number) => Promise<void>

  constructor(options: NvidiaProviderOptions) {
    this.apiKey = options.apiKey
    this.baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '')
    this.model = options.model
    this.requestTimeoutMs = options.requestTimeoutMs ?? 15_000
    const now = options.now ?? Date.now
    this.sleep = options.sleep ?? defaultSleep
    this.random = options.random ?? Math.random
    this.pacer = new TokenBucketPacer(options.rpm ?? 30, now, this.sleep)
  }

  private async post(body: Record<string, unknown>, options: LLMRequestOptions): Promise<LLMCompleteResult> {
    const response = await fetchWithRetry(
      `${this.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
      {
        onAttempt: async () => {
          await this.pacer.acquire()
          await options.onRequest?.()
        },
        maxDelayMs: 30_000,
        requestTimeoutMs: this.requestTimeoutMs,
        random: this.random,
        sleep: this.sleep,
      },
    )

    if (!response.ok) {
      const responseBody = await response.text().catch(() => '')
      throw new Error(`NVIDIA ${response.status}: ${responseBody.slice(0, 500)}`)
    }

    const payload: unknown = await response.json()
    const parsed = NvidiaResponseSchema.parse(payload)
    const message = parsed.choices[0].message
    const text = (message?.content ?? parsed.choices[0].text ?? '') || ''
    const usage = parsed.usage
    const tokens =
      usage?.total_tokens ??
      ((usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0) || estimateTokens(text))
    return { text, tokens }
  }

  private async request(
    prompt: string,
    jsonMode: boolean,
    options: LLMRequestOptions = {},
  ): Promise<LLMCompleteResult> {
    const messages = jsonMode
      ? [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ]
      : [{ role: 'user', content: prompt }]
    const body: Record<string, unknown> = {
      model: this.model,
      messages,
      temperature: jsonMode ? 0.1 : 0.4,
    }
    if (jsonMode) body.response_format = { type: 'json_object' }

    try {
      return await this.post(body, options)
    } catch (error) {
      // Some models reject response_format; retry once without it before surfacing.
      if (jsonMode && error instanceof Error && /response_format/i.test(error.message)) {
        const withoutFormat: Record<string, unknown> = { ...body }
        delete withoutFormat.response_format
        return await this.post(withoutFormat, options)
      }
      throw error
    }
  }

  complete(prompt: string, options?: LLMRequestOptions): Promise<LLMCompleteResult> {
    return this.request(prompt, false, options)
  }

  async completeJson<T>(
    prompt: string,
    schema: ZodType<T>,
    options?: LLMRequestOptions,
  ): Promise<LLMCompleteJsonResult<T>> {
    const first = await this.request(prompt, true, options)
    try {
      return { data: parseValidatedJson(first, schema), tokens: first.tokens }
    } catch (error) {
      const repaired = await this.request(repairPrompt(prompt, error), true, options)
      return {
        data: parseValidatedJson(repaired, schema),
        tokens: first.tokens + repaired.tokens,
      }
    }
  }
}
