import { getDb } from '@/db'
import { llmCache, llmUsage } from '@/db/schema'
import { and, eq } from 'drizzle-orm'
import { LLMBudgetExhaustedError } from './types'

const todayIso = () => new Date().toISOString().slice(0, 10) // YYYY-MM-DD

/** Read today's cumulative call count for a provider. */
export async function getCallsToday(
  provider: string,
  date: string = todayIso()
): Promise<number> {
  const db = getDb()
  const row = await db
    .select({ calls: llmUsage.calls })
    .from(llmUsage)
    .where(and(eq(llmUsage.date, date), eq(llmUsage.provider, provider)))
    .limit(1)
  return row[0]?.calls ?? 0
}

/** Throw if the daily call budget would be exceeded by one more call. */
export async function enforceBudget(
  provider: string,
  budget: number,
  date: string = todayIso()
): Promise<void> {
  const used = await getCallsToday(provider, date)
  if (used >= budget) {
    throw new LLMBudgetExhaustedError(provider, date)
  }
}

/** Record `calls` and `tokens` used today for a provider (upsert, accumulative). */
export async function recordUsage(
  provider: string,
  calls: number,
  tokens: number,
  date: string = todayIso()
): Promise<void> {
  const db = getDb()
  const existing = await db
    .select({ calls: llmUsage.calls, tokens: llmUsage.tokens })
    .from(llmUsage)
    .where(and(eq(llmUsage.date, date), eq(llmUsage.provider, provider)))
    .limit(1)
  const prevCalls = Number(existing[0]?.calls ?? 0)
  const prevTokens = Number(existing[0]?.tokens ?? 0)
  await db
    .insert(llmUsage)
    .values({ date, provider, calls: prevCalls + calls, tokens: prevTokens + tokens })
    .onConflictDoUpdate({
      target: [llmUsage.date, llmUsage.provider],
      set: {
        calls: prevCalls + calls,
        tokens: prevTokens + tokens,
        updatedAt: new Date(),
      },
    })
}

/** Remaining calls before the daily budget is hit. */
export async function remainingCalls(
  provider: string,
  budget: number,
  date: string = todayIso()
): Promise<number> {
  const used = await getCallsToday(provider, date)
  return Math.max(0, budget - used)
}

export { todayIso }
