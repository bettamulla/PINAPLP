import { NextResponse } from 'next/server'
import { fetchAllSources } from '@/lib/news-ingestion'
import { persistCore } from '@/lib/pipeline/analyze'
import { isCronAuthorized } from '@/lib/cron-auth'

export const maxDuration = 60

/**
 * /api/cron/ingest
 *
 * Ingests all configured sources, deduplicates by contentHash, and persists
 * core article rows (isProcessed=false) for the analyze step to pick up.
 *
 * Secured with Authorization: Bearer CRON_SECRET. Manually triggerable via GET
 * or POST with the bearer header.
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

  try {
    const articles = await fetchAllSources()
    let persisted = 0
    let skipped = 0

    for (const article of articles) {
      try {
        await persistCore({
          url: article.url,
          title: article.title,
          summary: article.summary ?? null,
          content: article.content ?? null,
          source: {
            name: article.source.name,
            domain: article.source.domain,
            type: article.source.type,
          },
          tier: article.tier,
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
