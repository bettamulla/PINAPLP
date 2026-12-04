import { afterEach, describe, expect, it, vi } from 'vitest'

const originalDatabaseUrl = process.env.DATABASE_URL

afterEach(() => {
  if (originalDatabaseUrl === undefined) {
    delete process.env.DATABASE_URL
  } else {
    process.env.DATABASE_URL = originalDatabaseUrl
  }
})

describe('getDb lazy initialization', () => {
  it('imports without DATABASE_URL and throws only when getDb is called', async () => {
    delete process.env.DATABASE_URL
    vi.resetModules()

    const database = await import('./index')

    expect(() => database.getDb()).toThrow(
      'DATABASE_URL environment variable is not set',
    )
  })
})
