import { z, type ZodType } from 'zod'
import { fetchWithRetry } from './provider'
import type { LLMCompleteJsonResult, LLMCompleteResult, LLMProvider, LLMRequestOptions } from './types'

const GeminiResponseSchema = z.object({
  candidates: z.array(z.object({
    content: z.object({
      parts: z.array(z.object({ text: z.string().nullish() })).optional(),
    }).optional(),
  })).min(1),
  usageMetadata: z.object({ totalTokenCount: z.number().nonnegative().optional() }).nullish(),
})

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4))
}

function validationMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function parseValidatedJson<T>(result: LLMCompleteResult, schema: ZodType<T>): T {
  const parsed: unknown = JSON.parse(result.text)
  return schema.parse(parsed)
}

function repairPrompt(prompt: string, error: unknown): string {
  return `The previous output was invalid JSON or failed validation: ${validationMessage(error)}. Fix it and return only valid JSON matching the schema.\n\nOriginal request: ${prompt}`
}

export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini'
  readonly model: string

  constructor(private readonly apiKey: string, model: string) {
    this.model = model
  }

  private url(): string {
    const model = encodeURIComponent(this.model)
    const apiKey = encodeURIComponent(this.apiKey)
    return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
  }

  private async request(
    prompt: string,
    jsonMode: boolean,
    options: LLMRequestOptions = {},
  ): Promise<LLMCompleteResult> {
    const response = await fetchWithRetry(this.url(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    }, {
      onAttempt: options.onRequest,
      maxDelayMs: 1_000,
      requestTimeoutMs: 10_000,
    })

    if (!response.ok) {
      const responseBody = await response.text().catch(() => '')
      throw new Error(`Gemini ${response.status}: ${responseBody.slice(0, 500)}`)
    }

    const payload: unknown = await response.json()
    const parsed = GeminiResponseSchema.parse(payload)
    const text = parsed.candidates[0].content?.parts?.map((part) => part.text ?? '').join('') ?? ''
    return {
      text,
      tokens: parsed.usageMetadata?.totalTokenCount ?? estimateTokens(text),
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
