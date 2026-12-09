import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { assertCallCapacity } from './budget'
import { analyzeJsonWithDependencies, resolveConfigFromEnv } from './index'
import { GeminiProvider } from './gemini'
import { GroqProvider } from './groq'
import { NvidiaProvider, stripReasoningWrappers } from './nvidia'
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
      'LLM_PROVIDER must be "nvidia", "groq", or "gemini"',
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

describe('NVIDIA provider', () => {
  it('sends a JSON completion and parses validated output', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({
      choices: [{ message: { content: '{"score":7}' } }],
      usage: { total_tokens: 11 },
    }))
    vi.stubGlobal('fetch', fetchMock)
    let reserved = 0

    const result = await new NvidiaProvider({
      apiKey: 'nv-test',
      baseUrl: 'https://integrate.api.nvidia.com/v1',
      model: 'meta/llama-3.1-8b-instruct',
      rpm: 1000,
      requestTimeoutMs: 1000,
    }).completeJson('Score this fixture', resultSchema, { onRequest: async () => { reserved += 1 } })

    expect(result).toEqual({ data: { score: 7 }, tokens: 11 })
    expect(reserved).toBe(1)
    const init = fetchMock.mock.calls[0][1]
    expect(fetchMock.mock.calls[0][0]).toBe('https://integrate.api.nvidia.com/v1/chat/completions')
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer nv-test' })
    const body: unknown = JSON.parse(String(init?.body))
    expect(body).toMatchObject({
      model: 'meta/llama-3.1-8b-instruct',
      response_format: { type: 'json_object' },
    })
  })

  it('retries after 429 with Retry-After and then succeeds', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('rate limited', { status: 429, headers: { 'Retry-After': '2' } }))
      .mockResolvedValueOnce(jsonResponse({
        choices: [{ message: { content: '{"score":5}' } }],
        usage: { total_tokens: 3 },
      }))
    vi.stubGlobal('fetch', fetchMock)
    const delays: number[] = []
    let reserved = 0

    const result = await new NvidiaProvider({
      apiKey: 'nv-test',
      model: 'meta/llama-3.1-8b-instruct',
      rpm: 1000,
      sleep: async (ms) => { delays.push(ms) },
      random: () => 0,
      requestTimeoutMs: 1000,
    }).completeJson('Score this fixture', resultSchema, { onRequest: async () => { reserved += 1 } })

    expect(result.data).toEqual({ score: 5 })
    expect(delays).toEqual([2000])
    expect(reserved).toBe(2)
  })

  it('retries once with stricter instruction when JSON is malformed', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({
        choices: [{ message: { content: '<think>hmm</think>\n```json\n{"score":"bad"}\n```' } }],
        usage: { total_tokens: 4 },
      }))
      .mockResolvedValueOnce(jsonResponse({
        choices: [{ message: { content: '{"score":9}' } }],
        usage: { total_tokens: 6 },
      }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await new NvidiaProvider({
      apiKey: 'nv-test',
      model: 'meta/llama-3.1-8b-instruct',
      rpm: 1000,
      requestTimeoutMs: 1000,
    }).completeJson('Score this fixture', resultSchema)

    expect(result).toEqual({ data: { score: 9 }, tokens: 10 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const repairBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body)) as { messages: Array<{ content: string }> }
    expect(repairBody.messages[1].content).toContain('No markdown fences, no prose, no thinking tags')
  })

  it('strips think tags and code fences before parsing', () => {
    expect(stripReasoningWrappers('<think>reasoning</think>\n{"a":1}')).toBe('{"a":1}')
    expect(stripReasoningWrappers('```json\n{"a":1}\n```')).toBe('{"a":1}')
  })

  it('throws a clear error when the key is missing', async () => {
    await expect(createLLMProvider({
      provider: 'nvidia',
      nvidiaApiKey: undefined,
      nvidiaBaseUrl: 'https://integrate.api.nvidia.com/v1',
      nvidiaModel: 'meta/llama-3.1-8b-instruct',
      nvidiaModelAssistant: 'meta/llama-3.1-8b-instruct',
      nvidiaRpm: 30,
      groqModel: 'x',
      geminiModel: 'y',
    })).rejects.toThrow('NVIDIA_API_KEY is not set')
  })

  it('surfaces timeout errors', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValueOnce(new DOMException('The operation timed out.', 'TimeoutError'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(new NvidiaProvider({
      apiKey: 'nv-test',
      model: 'meta/llama-3.1-8b-instruct',
      rpm: 1000,
      requestTimeoutMs: 5,
    }).complete('hello')).rejects.toThrow()
  })

  it('paces requests under RPM using injected clock', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () =>
      jsonResponse({ choices: [{ message: { content: 'ok' } }], usage: { total_tokens: 1 } }),
    )
    vi.stubGlobal('fetch', fetchMock)
    let now = 0
    const sleeps: number[] = []
    const provider = new NvidiaProvider({
      apiKey: 'nv-test',
      model: 'meta/llama-3.1-8b-instruct',
      rpm: 2,
      now: () => now,
      sleep: async (ms) => { sleeps.push(ms); now += ms },
      random: () => 0,
      requestTimeoutMs: 1000,
    })

    await provider.complete('one')
    await provider.complete('two')
    await provider.complete('three')

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(sleeps.length).toBeGreaterThan(0)
    expect(sleeps[0]).toBeGreaterThanOrEqual(1000)
  })
})
