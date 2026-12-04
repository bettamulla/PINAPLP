import { getDb } from '@/db'
import { llmUsage } from '@/db/schema'
import { and, eq, lt, sql } from 'drizzle-orm'
import { LLMBudgetExhaustedError } from './types'

const todayIso = () => new Date().toISOString().slice(0, 10)

export function assertCallCapacity(
  callsUsed: number,
  budget: number,
  provider: string,
  date: string,
): void {
  if (callsUsed >= budget) {
    throw new LLMBudgetExhaustedError(provider, date)
  }
}

/** Read today's cumulative request count for a provider. */
export async function getCallsToday(
  provider: string,
  date: string = todayIso(),
): Promise<number> {
  const db = getDb()
  const row = await db
    .select({ calls: llmUsage.calls })
    .from(llmUsage)
    .where(and(eq(llmUsage.date, date), eq(llmUsage.provider, provider)))
    .limit(1)
  return row[0]?.calls ?? 0
}

/** Atomically reserve one request so concurrent runs cannot exceed the daily cap. */
export async function reserveCall(
  provider: string,
  budget: number,
  date: string = todayIso(),
): Promise<void> {
  assertCallCapacity(0, budget, provider, date)

  const db = getDb()
  const reserved = await db
    .insert(llmUsage)
    .values({ date, provider, calls: 1, tokens: 0 })
    .onConflictDoUpdate({
      target: [llmUsage.date, llmUsage.provider],
      set: {
        calls: sql`${llmUsage.calls} + 1`,
        updatedAt: new Date(),
      },
      setWhere: lt(llmUsage.calls, budget),
    })
    .returning({ calls: llmUsage.calls })

  if (reserved.length > 0) return

  const callsUsed = await getCallsToday(provider, date)
  assertCallCapacity(callsUsed, budget, provider, date)
  throw new Error(`Could not reserve an LLM request for ${provider} on ${date}`)
}

/** Add provider-reported or estimated tokens to the daily usage row. */
export async function recordUsage(
  provider: string,
  tokens: number,
  date: string = todayIso(),
): Promise<void> {
  const db = getDb()
  await db
    .insert(llmUsage)
    .values({ date, provider, calls: 0, tokens })
    .onConflictDoUpdate({
      target: [llmUsage.date, llmUsage.provider],
      set: {
        tokens: sql`${llmUsage.tokens} + ${tokens}`,
        updatedAt: new Date(),
      },
    })
}

/** Remaining requests before the daily budget is hit. */
export async function remainingCalls(
  provider: string,
  budget: number,
  date: string = todayIso(),
): Promise<number> {
  const used = await getCallsToday(provider, date)
  return Math.max(0, budget - used)
}

export { todayIso }
