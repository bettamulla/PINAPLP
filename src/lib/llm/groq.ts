import type { LLMCompleteJsonResult, LLMCompleteResult, LLMProvider } from './types'
import type { ZodType } from 'zod'
import { fetchWithRetry } from './provider'

const GROQ_BASE = 'https://api.groq.com/openai/v1/chat/completions'

/** Rough token estimate when the provider does not report usage. */
function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4))
}

export class GroqProvider implements LLMProvider {
  readonly name = 'groq'
  readonly model: string

  constructor(private readonly apiKey: string, model: string) {
    this.model = model
  }

  async complete(prompt: string): Promise<LLMCompleteResult> {
    const res = await fetchWithRetry(GROQ_BASE, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
      }),
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`Groq ${res.status}: ${body.slice(0, 500)}`)
    }
    const json = await res.json()
    const text = json.choices?.[0]?.message?.content ?? ''
    const tokens = json.usage?.total_tokens ?? estimateTokens(text)
    return { text, tokens }
  }

  async completeJson<T>(prompt: string, schema: ZodType<T>): Promise<LLMCompleteJsonResult<T>> {
    let lastError: unknown = null
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetchWithRetry(GROQ_BASE, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            {
              role: 'system',
              content: 'Return only valid JSON matching the requested schema. No markdown fences, no extra prose.',
            },
            { role: 'user', content: prompt },
          ],
          temperature: 0.2,
          response_format: { type: 'json_object' },
        }),
      })
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new Error(`Groq ${res.status}: ${body.slice(0, 500)}`)
      }
      const json = await res.json()
      const text = json.choices?.[0]?.message?.content ?? ''
      const tokens = json.usage?.total_tokens ?? estimateTokens(text)
      try {
        const parsed = JSON.parse(text)
        const data = schema.parse(parsed)
        return { data, tokens }
      } catch (err) {
        lastError = err
        // retry once with a repair prompt
        const repair = `The previous output was invalid JSON or failed validation: ${String(
          (err as Error)?.message ?? err
        )}. Fix it and return only valid JSON.\n\nOriginal request: ${prompt}`
        // eslint-disable-next-line no-await-in-loop
        const res2 = await fetchWithRetry(GROQ_BASE, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              {
                role: 'system',
                content: 'Return only valid JSON matching the requested schema. No markdown fences, no extra prose.',
              },
              { role: 'user', content: repair },
            ],
            temperature: 0.2,
            response_format: { type: 'json_object' },
          }),
        })
        if (!res2.ok) {
          const body = await res2.text().catch(() => '')
          throw new Error(`Groq ${res2.status}: ${body.slice(0, 500)}`)
        }
        const json2 = await res2.json()
        const text2 = json2.choices?.[0]?.message?.content ?? ''
        const parsed2 = JSON.parse(text2)
        const data = schema.parse(parsed2)
        return { data, tokens }
      }
    }
    throw lastError
  }
}
