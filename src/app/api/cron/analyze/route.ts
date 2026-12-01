import { NextResponse } from 'next/server'
import { getDb } from '@/db'
import { articles } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { analyseArticle, getUnanalyzedArticles } from '@/lib/pipeline/analyze'

const CRON_SECRET = process.env.CRON_SECRET

function authorized(request: Request): boolean {
  if (!CRON_SECRET) return false
  const header = request.headers.get('authorization')
  if (!header) return false
  const token = header.replace(/^Bearer\s*/i, '')
  return token === CRON_SECRET
}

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
  const headerOk = authorized(request)
  const url = new URL(request.url)
  const queryOk = CRON_SECRET && url.searchParams.get('cron_secret') === CRON_SECRET
  if (!headerOk && !queryOk) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const limitParam = url.searchParams.get('limit')
  const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 20, 100) : 20

  try {
    const articlesInput = await getUnanalyzedArticles(limit)
    let analysed = 0
    let skipped = 0
    let budgeted = 0

    for (const article of articlesInput) {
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
