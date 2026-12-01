import type { LLMCompleteJsonResult, LLMCompleteResult, LLMProvider } from './types'
import type { ZodType } from 'zod'
import { fetchWithRetry } from './provider'

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4))
}

export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini'
  readonly model: string

  constructor(private readonly apiKey: string, model: string) {
    this.model = model
  }

  private url(): string {
    return `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`
  }

  async complete(prompt: string): Promise<LLMCompleteResult> {
    const res = await fetchWithRetry(this.url(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`Gemini ${res.status}: ${body.slice(0, 500)}`)
    }
    const json = await res.json()
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
    const tokens = json.usageMetadata?.totalTokenCount ?? estimateTokens(text)
    return { text, tokens }
  }

  async completeJson<T>(prompt: string, schema: ZodType<T>): Promise<LLMCompleteJsonResult<T>> {
    let lastError: unknown = null
    for (let attempt = 0; attempt < 2; attempt++) {
      const instruction = attempt === 0
        ? 'Return only valid JSON matching the requested schema. No markdown fences, no extra prose.'
        : `The previous output was invalid JSON or failed validation: ${String(
            (lastError as Error)?.message ?? lastError
          )}. Fix it and return only valid JSON matching the schema.\n\nOriginal request: ${prompt}`
      const res = await fetchWithRetry(this.url(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: instruction + '\n\n' + prompt }] }],
          generationConfig: { temperature: 0.2 },
        }),
      })
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new Error(`Gemini ${res.status}: ${body.slice(0, 500)}`)
      }
      const json = await res.json()
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
      const tokens = json.usageMetadata?.totalTokenCount ?? estimateTokens(text)
      try {
        const parsed = JSON.parse(text)
        const data = schema.parse(parsed)
        return { data, tokens }
      } catch (err) {
        lastError = err
      }
    }
    throw lastError
  }
}
