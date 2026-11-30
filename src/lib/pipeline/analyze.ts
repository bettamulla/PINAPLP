import { createHash } from 'crypto'
import { getDb } from '@/db'
import { articles, newsSources } from '@/db/schema'
import { eq, isNull } from 'drizzle-orm'
import { buildGenrePrompt, genreSchema } from '@/prompts/genre'
import { buildImpactPrompt, impactSchema } from '@/prompts/impact'
import { buildScorePrompt, scoreSchema } from '@/prompts/score'
import { analyzeJson } from '@/lib/llm'
import { prefilter } from './prefilter'
import type { AnalysedArticle, Analysis, PipelineArticle } from './types'
import type { Genre, ImpactType, ArticleTier } from '@/prompts/score'

const fieldHash = (url: string, field: string): string =>
  createHash('sha256').update(`${url}:${field}`).digest('hex')

/** Score + genre + impact for a single article via three validated LLM calls. */
export async function analyseArticle(
  article: PipelineArticle
): Promise<{ analysis: Analysis; skipped: boolean; reason?: string }> {
  const filter = prefilter(article)
  if (!filter.pass) {
    return { analysis: null as unknown as Analysis, skipped: true, reason: filter.reason }
  }

  const promptArticle = {
    title: article.title,
    summary: article.summary,
    source: article.source.name,
  }

  // Three separate validated calls keeps each prompt file tunable in isolation.
  const [scoreRes, genreRes, impactRes] = await Promise.all([
    analyzeJson(buildScorePrompt(promptArticle), scoreSchema, {
      contentHash: fieldHash(article.url, 'score'),
    }),
    analyzeJson(buildGenrePrompt(promptArticle), genreSchema, {
      contentHash: fieldHash(article.url, 'genre'),
    }),
    analyzeJson(buildImpactPrompt(promptArticle), impactSchema, {
      contentHash: fieldHash(article.url, 'impact'),
    }),
  ])

  const analysis: Analysis = {
    genre: genreRes.data.genre as Genre,
    obscurity: scoreRes.data.obscurity,
    insight: scoreRes.data.insight,
    scoreReason: scoreRes.data.scoreReason,
    impactLine: impactRes.data.impactLine,
    impactType: impactRes.data.impactType as ImpactType,
  }

  await persistCore(article)
  await persistAnalysis(article, analysis)

  return { analysis, skipped: false }
}

/** Ensure source + article rows exist with core fields (ingestion uses this). */
export async function persistCore(article: PipelineArticle): Promise<void> {
  const db = getDb()

  let source = await db
    .select({ id: newsSources.id })
    .from(newsSources)
    .where(eq(newsSources.domain, article.source.domain))
    .limit(1)
  if (!source[0]) {
    const inserted = await db
      .insert(newsSources)
      .values({
        name: article.source.name,
        domain: article.source.domain,
        sourceType: 'rss',
        isActive: true,
      })
      .returning({ id: newsSources.id })
    source = inserted
  }

  const slug = article.title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 200) || 'untitled'

  await db
    .insert(articles)
    .values({
      sourceId: source[0].id,
      externalId: createHash('sha256').update(article.url).digest('hex'),
      title: article.title,
      slug,
      url: article.url,
      content: article.content ?? null,
      summary: article.summary,
      author: null,
      publishedAt: new Date(article.publishedAt),
      topics: [],
      entities: [],
      keywords: [],
      importanceScore: '0',
      isProcessed: false,
      processedAt: null,
    })
    .onConflictDoUpdate({
      target: articles.url,
      set: {
        title: article.title,
        summary: article.summary,
        content: article.content ?? null,
        publishedAt: new Date(article.publishedAt),
        isProcessed: false,
        processedAt: null,
        updatedAt: new Date(),
      },
    })
}

/** Write analysis fields to an existing article row. */
export async function persistAnalysis(
  article: PipelineArticle,
  analysis: Analysis
): Promise<void> {
  const db = getDb()
  await db
    .update(articles)
    .set({
      contentHash: createHash('sha256').update(article.url).digest('hex'),
      genre: analysis.genre,
      tier: article.tier,
      obscurity: analysis.obscurity,
      insight: analysis.insight,
      scoreReason: analysis.scoreReason,
      impactLine: analysis.impactLine,
      impactType: analysis.impactType,
      analyzedAt: new Date(),
      isProcessed: true,
    })
    .where(eq(articles.url, article.url))
}

/** Run prefilter + analysis over a batch of articles. Returns analysed articles. */
export async function runPipeline(
  articlesInput: PipelineArticle[]
): Promise<AnalysedArticle[]> {
  const out: AnalysedArticle[] = []
  for (const article of articlesInput) {
    const result = await analyseArticle(article)
    if (result.skipped) continue
    out.push({
      ...article,
      contentHash: createHash('sha256').update(article.url).digest('hex'),
      analysis: result.analysis,
      analysedAt: new Date().toISOString(),
    })
  }
  return out
}

/** Fetch articles persisted by ingestion but not yet analysed. */
export async function getUnanalyzedArticles(
  limit = 50
): Promise<PipelineArticle[]> {
  const db = getDb()
  const rows = await db
    .select({
      url: articles.url,
      title: articles.title,
      summary: articles.summary,
      content: articles.content,
      publishedAt: articles.publishedAt,
      tier: articles.tier,
      sourceName: newsSources.name,
      sourceDomain: newsSources.domain,
    })
    .from(articles)
    .innerJoin(newsSources, eq(articles.sourceId, newsSources.id))
    .where(isNull(articles.analyzedAt))
    .limit(limit)
  return rows.map((r) => ({
    url: r.url,
    title: r.title,
    summary: r.summary,
    source: { name: r.sourceName, domain: r.sourceDomain },
    tier: (r.tier ?? 'mainstream') as ArticleTier,
    publishedAt: r.publishedAt.toISOString(),
    content: r.content,
  }))
}

/**
 * Pick the Deep Cut: highest combined score (obscurity + insight) among tier-2 and
 * tier-3 articles the mainstream is ignoring, with deterministic tie-breaking.
 * Returns null (caller falls back) when nothing qualifies.
 */
export function pickDeepCut(
  articles: AnalysedArticle[],
  now: Date = new Date()
): AnalysedArticle | null {
  const eligible = articles.filter(
    (a) => a.tier === 'deep_cut' || a.tier === 'manual'
  )
  if (eligible.length === 0) return null

  const scored = eligible.map((a) => ({
    article: a,
    combined: (a.analysis.obscurity ?? 0) + (a.analysis.insight ?? 0),
  }))

  const max = Math.max(...scored.map((s) => s.combined))
  const tied = scored
    .filter((s) => s.combined === max)
    // Deterministic tie-break: most recent first, then URL.
    .sort(
      (a, b) =>
        new Date(b.article.publishedAt).getTime() -
          new Date(a.article.publishedAt).getTime() ||
        a.article.url.localeCompare(b.article.url)
    )

  return tied[0]?.article ?? null
}

