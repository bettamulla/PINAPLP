import { getDb } from '@/db'
import { llmCache } from '@/db/schema'
import { eq } from 'drizzle-orm'

/** Return a previously cached analysis output for a content hash, or null. */
export async function getCached(hash: string): Promise<string | null> {
  const db = getDb()
  const row = await db
    .select({ output: llmCache.output })
    .from(llmCache)
    .where(eq(llmCache.hash, hash))
    .limit(1)
  if (!row[0]) return null
  const out = row[0].output
  return typeof out === 'string' ? out : JSON.stringify(out)
}

/** Store an analysis output keyed by content hash (upsert). */
export async function setCached(hash: string, output: string | object): Promise<void> {
  const db = getDb()
  const value = typeof output === 'string' ? output : JSON.stringify(output)
  await db
    .insert(llmCache)
    .values({ hash, output: value })
    .onConflictDoUpdate({
      target: llmCache.hash,
      set: { output: value, createdAt: new Date() },
    })
}
