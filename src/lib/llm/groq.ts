import { z, type ZodType } from 'zod'
import { fetchWithRetry } from './provider'
import type { LLMCompleteJsonResult, LLMCompleteResult, LLMProvider, LLMRequestOptions } from './types'

const GROQ_BASE = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_SYSTEM_PROMPT = 'Return only valid JSON matching the requested schema. No markdown fences, no extra prose.'

const GroqResponseSchema = z.object({
  choices: z.array(z.object({
    message: z.object({ content: z.string().nullish() }),
  })).min(1),
  usage: z.object({ total_tokens: z.number().nonnegative().optional() }).nullish(),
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
  return `The previous output was invalid JSON or failed validation: ${validationMessage(error)}. Fix it and return only valid JSON.\n\nOriginal request: ${prompt}`
}

export class GroqProvider implements LLMProvider {
  readonly name = 'groq'
  readonly model: string

  constructor(private readonly apiKey: string, model: string) {
    this.model = model
  }

  private async request(
    prompt: string,
    jsonMode: boolean,
    options: LLMRequestOptions = {},
  ): Promise<LLMCompleteResult> {
    const messages = jsonMode
      ? [
          { role: 'system', content: GROQ_SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ]
      : [{ role: 'user', content: prompt }]
    const body: Record<string, unknown> = {
      model: this.model,
      messages,
      temperature: 0.2,
    }
    if (jsonMode) body.response_format = { type: 'json_object' }

    const response = await fetchWithRetry(GROQ_BASE, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }, {
      onAttempt: options.onRequest,
      maxDelayMs: 1_000,
      requestTimeoutMs: 10_000,
    })

    if (!response.ok) {
      const responseBody = await response.text().catch(() => '')
      throw new Error(`Groq ${response.status}: ${responseBody.slice(0, 500)}`)
    }

    const payload: unknown = await response.json()
    const parsed = GroqResponseSchema.parse(payload)
    const text = parsed.choices[0].message.content ?? ''
    return {
      text,
      tokens: parsed.usage?.total_tokens ?? estimateTokens(text),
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
