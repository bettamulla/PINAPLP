import { NextResponse } from 'next/server'
import { getDb } from '@/db'
import { articles } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { analyseArticle, getUnanalyzedArticles } from '@/lib/pipeline/analyze'
import { isCronAuthorized } from '@/lib/cron-auth'

export const maxDuration = 60

const RUN_DEADLINE_MS = 55_000
const MINIMUM_ARTICLE_WINDOW_MS = 45_000

/**
 * /api/cron/analyze
 *
 * Fetches unanalyzed articles (persisted by ingest, analyzedAt IS NULL), runs the
 * model-free prefilter to protect the LLM budget, then scores genre/obscurity/insight
 * and impact via the LLM provider (Groq or Gemini, selected by LLM_PROVIDER).
 *
 * Respects the daily call budget (LLM_DAILY_CALL_BUDGET) and content-hash cache so
 * no story is ever analysed twice.
 *
 * Secured with Authorization: Bearer CRON_SECRET. Manually triggerable via GET or POST.
 */
export async function GET(request: Request): Promise<Response> {
  return handle(request)
}

export async function POST(request: Request): Promise<Response> {
  return handle(request)
}

async function handle(request: Request): Promise<Response> {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const deadline = Date.now() + RUN_DEADLINE_MS
  const limitParam = url.searchParams.get('limit')
  const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 20, 100) : 20

  try {
    const articlesInput = await getUnanalyzedArticles(limit)
    let analysed = 0
    let skipped = 0
    let budgeted = 0

    let deferred = 0
    for (let index = 0; index < articlesInput.length; index += 1) {
      const article = articlesInput[index]
      if (deadline - Date.now() < MINIMUM_ARTICLE_WINDOW_MS) {
        deferred = articlesInput.length - index
        break
      }

      try {
        const result = await analyseArticle(article)
        if (result.skipped) {
          skipped++
          // Keep skipped stories out of subsequent analysis batches.
          await getDb()
            .update(articles)
            .set({ isProcessed: true, updatedAt: new Date() })
            .where(eq(articles.url, article.url))
        } else {
          analysed++
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'LLMBudgetExhaustedError') {
          budgeted++
          deferred = articlesInput.length - index - 1
          // Stop the batch; remaining stays unanalyzed for next run.
          break
        }
        console.error(`analyze: failed for ${article.url}:`, err)
        skipped++
      }
    }

    return NextResponse.json({
      ok: true,
      considered: articlesInput.length,
      analysed,
      skipped,
      deferred,
      budgetExhausted: budgeted > 0,
    })
  } catch (err) {
    console.error('analyze cron failed:', err)
    return NextResponse.json(
      { error: 'analyze failed', detail: String(err) },
      { status: 500 }
    )
  }
}
