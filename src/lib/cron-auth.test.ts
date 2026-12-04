import { afterEach, expect, test, vi } from 'vitest'
import { isCronAuthorized } from './cron-auth'

afterEach(() => {
  vi.unstubAllEnvs()
})

test('cron authorization rejects a missing secret', () => {
  vi.stubEnv('CRON_SECRET', '')
  expect(isCronAuthorized(new Request('https://signal.example/api/cron/ingest'))).toBe(false)
})

test('cron authorization requires a bearer header with the configured secret', () => {
  vi.stubEnv('CRON_SECRET', 'cron-secret')
  const request = new Request('https://signal.example/api/cron/ingest', {
    headers: { authorization: 'Bearer cron-secret' },
  })

  expect(isCronAuthorized(request)).toBe(true)
})

test('cron authorization rejects a raw token and a wrong bearer token', () => {
  vi.stubEnv('CRON_SECRET', 'cron-secret')
  const rawToken = new Request('https://signal.example/api/cron/ingest', {
    headers: { authorization: 'cron-secret' },
  })
  const wrongToken = new Request('https://signal.example/api/cron/ingest', {
    headers: { authorization: 'Bearer wrong-secret' },
  })

  expect(isCronAuthorized(rawToken)).toBe(false)
  expect(isCronAuthorized(wrongToken)).toBe(false)
})
