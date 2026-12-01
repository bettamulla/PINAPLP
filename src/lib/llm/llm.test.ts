import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { assertCallCapacity } from './budget'
import { analyzeJsonWithDependencies, resolveConfigFromEnv } from './index'
import { GeminiProvider } from './gemini'
import { GroqProvider } from './groq'
import { DeterministicMockLLMProvider } from './mock'
import { createLLMProvider, fetchWithRetry } from './provider'

const resultSchema = z.object({ score: z.number().int() })

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...Object.fromEntries(new Headers(headers)) },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LLM provider configuration and adapters', () => {
  it('selects Groq or Gemini from LLM_PROVIDER and validates the call budget', async () => {
    const groqConfig = resolveConfigFromEnv({
      LLM_PROVIDER: 'groq',
      GROQ_API_KEY: 'fixture-key',
    })
    const groq = await createLLMProvider(groqConfig)
    const config = resolveConfigFromEnv({
      LLM_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'fixture-key',
      LLM_DAILY_CALL_BUDGET: '12',
    })
    const provider = await createLLMProvider(config)

    expect(groq.name).toBe('groq')
    expect(config.provider).toBe('gemini')
    expect(config.dailyCallBudget).toBe(12)
    expect(provider.name).toBe('gemini')
    expect(() => resolveConfigFromEnv({ LLM_PROVIDER: 'unknown' })).toThrow(
      'LLM_PROVIDER must be either "groq" or "gemini"',
    )
    expect(() => resolveConfigFromEnv({ LLM_DAILY_CALL_BUDGET: '-1' })).toThrow(
      'LLM_DAILY_CALL_BUDGET must be a positive whole number',
    )
  })

  it('repairs invalid Groq JSON once and accounts for both provider responses', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({
        choices: [{ message: { content: '{"score":"seven"}' } }],
        usage: { total_tokens: 4 },
      }))
      .mockResolvedValueOnce(jsonResponse({
        choices: [{ message: { content: '{"score":7}' } }],
        usage: { total_tokens: 6 },
      }))
    vi.stubGlobal('fetch', fetchMock)
    let reservedRequests = 0

    const result = await new GroqProvider('fixture-key', 'fixture-model').completeJson(
      'Score this fixture',
      resultSchema,
      { onRequest: async () => { reservedRequests += 1 } },
    )

    expect(result.data).toEqual({ score: 7 })
    expect(result.tokens).toBe(10)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(reservedRequests).toBe(2)
  })

  it('validates Gemini JSON output using its JSON response mode', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({
      candidates: [{ content: { parts: [{ text: '{"score":8}' }] } }],
      usageMetadata: { totalTokenCount: 5 },
    }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await new GeminiProvider('fixture-key', 'fixture-model').completeJson(
      'Score this fixture',
      resultSchema,
    )
    const requestBody: unknown = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))

    expect(result).toEqual({ data: { score: 8 }, tokens: 5 })
    expect(requestBody).toMatchObject({ generationConfig: { responseMimeType: 'application/json' } })
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal)
  })

  it('backs off on 429 and reserves each HTTP attempt before sending it', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('rate limited', {
        status: 429,
        headers: { 'Retry-After': '2' },
      }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const delays: number[] = []
    let attempts = 0

    const response = await fetchWithRetry('https://llm.example.test', {}, {
      maxRetries: 1,
      sleep: async (delay) => { delays.push(delay) },
      onAttempt: async () => { attempts += 1 },
    })

    expect(response.status).toBe(200)
    expect(delays).toEqual([2000])
    expect(attempts).toBe(2)
  })
})

describe('LLM budget and content-hash cache', () => {
  it('halts when the daily call allowance is exhausted', () => {
    expect(() => assertCallCapacity(10, 10, 'groq', '2026-12-01')).toThrow(
      'LLM daily budget exhausted for groq on 2026-12-01',
    )
    expect(() => assertCallCapacity(9, 10, 'groq', '2026-12-01')).not.toThrow()
  })

  it('uses a deterministic mock and caches the result under the content hash', async () => {
    const cache = new Map<string, string>()
    const mock = new DeterministicMockLLMProvider({ score: 9 })
    let providerLoads = 0
    let reservedRequests = 0
    let recordedTokens = 0
    const dependencies = {
      getCached: async (hash: string) => cache.get(hash) ?? null,
      setCached: async (hash: string, output: string) => { cache.set(hash, output) },
      getProvider: async () => {
        providerLoads += 1
        return mock
      },
      reserveCall: async () => { reservedRequests += 1 },
      recordUsage: async (tokens: number) => { recordedTokens += tokens },
    }

    const first = await analyzeJsonWithDependencies(
      'score fixture',
      resultSchema,
      { contentHash: 'sha256-fixture-content' },
      dependencies,
    )
    const cached = await analyzeJsonWithDependencies(
      'score fixture',
      resultSchema,
      { contentHash: 'sha256-fixture-content' },
      dependencies,
    )

    expect(first).toEqual({ data: { score: 9 }, tokens: 0, cacheHit: false })
    expect(cached).toEqual({ data: { score: 9 }, tokens: 0, cacheHit: true })
    expect(cache.has('sha256-fixture-content')).toBe(true)
    expect(providerLoads).toBe(1)
    expect(reservedRequests).toBe(1)
    expect(recordedTokens).toBe(0)
  })
})
