import type { ZodType } from 'zod'
import type {
  LLMCompleteJsonResult,
  LLMCompleteResult,
  LLMProvider,
  LLMRequestOptions,
} from './types'

/** Deterministic schema-backed provider for tests and offline pipeline runs. */
export class DeterministicMockLLMProvider implements LLMProvider {
  readonly name = 'mock'
  readonly model = 'deterministic-mock'

  constructor(private readonly response: unknown) {}

  async complete(
    _prompt: string,
    options?: LLMRequestOptions,
  ): Promise<LLMCompleteResult> {
    await options?.onRequest?.()
    const text = JSON.stringify(this.response) ?? 'null'
    return { text, tokens: 0 }
  }

  async completeJson<T>(
    _prompt: string,
    schema: ZodType<T>,
    options?: LLMRequestOptions,
  ): Promise<LLMCompleteJsonResult<T>> {
    await options?.onRequest?.()
    return { data: schema.parse(this.response), tokens: 0 }
  }
}
