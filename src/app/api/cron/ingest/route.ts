import { NextResponse } from 'next/server'
import { fetchAllSources } from '@/lib/news-ingestion'
import { persistCore } from '@/lib/pipeline/analyze'

const CRON_SECRET = process.env.CRON_SECRET

function authorized(request: Request): boolean {
  if (!CRON_SECRET) return false
  const header = request.headers.get('authorization')
  if (!header) return false
  const token = header.replace(/^Bearer\s*/i, '')
  return token === CRON_SECRET
}

/**
 * /api/cron/ingest
 *
 * Ingests all configured sources, deduplicates by contentHash, and persists
 * core article rows (isProcessed=false) for the analyze step to pick up.
 *
 * Secured with Authorization: Bearer CRON_SECRET. Manually triggerable via
 * GET or POST with the bearer header (or ?cron_secret= for browser testing).
 */
export async function GET(request: Request): Promise<Response> {
  return handle(request)
}

export async function POST(request: Request): Promise<Response> {
  return handle(request)
}

async function handle(request: Request): Promise<Response> {
  // Secret check (header preferred; query param fallback for manual browser triggers).
  const headerOk = authorized(request)
  const url = new URL(request.url)
  const queryOk = CRON_SECRET && url.searchParams.get('cron_secret') === CRON_SECRET
  if (!headerOk && !queryOk) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  try {
    const articles = await fetchAllSources()
    let persisted = 0
    let skipped = 0

    for (const article of articles) {
      try {
        // Map news-ingestion tier (1|2|3) -> pipeline tier.
        const tier: 'mainstream' | 'deep_cut' | 'manual' =
          article.tier === 2 ? 'deep_cut' : article.tier === 3 ? 'manual' : 'mainstream'

        await persistCore({
          url: article.url,
          title: article.title,
          summary: article.summary ?? null,
          content: article.content ?? null,
          source: { name: article.source.name, domain: article.source.domain },
          tier,
          publishedAt: article.publishedAt,
        })
        persisted++
      } catch (err) {
        skipped++
        console.error(`ingest: failed to persist ${article.url}:`, err)
      }
    }

    return NextResponse.json({
      ok: true,
      ingested: articles.length,
      persisted,
      skipped,
    })
  } catch (err) {
    console.error('ingest cron failed:', err)
    return NextResponse.json(
      { error: 'ingest failed', detail: String(err) },
      { status: 500 }
    )
  }
}
