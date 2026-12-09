import { createHash } from 'crypto'
import { z } from 'zod'
import { getDb } from '@/db'
import { articles, newsSources } from '@/db/schema'
import { and, eq, isNull } from 'drizzle-orm'
import { buildGenrePrompt, genreSchema } from '@/prompts/genre'
import { buildImpactPrompt, impactSchema } from '@/prompts/impact'
import { buildScorePrompt, scoreSchema, type Genre, type ImpactType } from '@/prompts/score'
import { analyzeJson } from '@/lib/llm'
import { getCached, setCached } from '@/lib/llm/cache'
import { prefilter } from './prefilter'
import type { AnalysedArticle, Analysis, ArticleAnalysisResult, PipelineArticle } from './types'

const fieldHash = (url: string, field: string): string =>
  createHash('sha256').update(`${url}:${field}`).digest('hex')

function batchSize(): number {
  const raw = Number(process.env.NVIDIA_BATCH_SIZE || '4')
  if (!Number.isFinite(raw) || raw < 1) return 4
  return Math.min(10, Math.floor(raw))
}

interface PromptArticle {
  ref: number
  title: string
  summary: string | null
  source: string
}

function toPromptArticle(article: PipelineArticle, ref: number): PromptArticle {
  return { ref, title: article.title, summary: article.summary, source: article.source.name }
}

const batchScoreSchema = z.object({
  items: z.array(z.object({
    ref: z.number().int(),
    obscurity: z.number().int().min(1).max(10),
    insight: z.number().int().min(1).max(10),
    scoreReason: z.string().min(1).max(200),
  })),
})

const batchGenreSchema = z.object({
  items: z.array(z.object({
    ref: z.number().int(),
    genre: z.enum(['Geopolitics', 'Markets', 'E-commerce', 'Tech and AI', 'Science', 'Nature and Biology', 'Space', 'History and Culture', 'Health', 'Oddities', 'Law and Policy'] as const),
  })),
})

const batchImpactSchema = z.object({
  items: z.array(z.object({
    ref: z.number().int(),
    impactType: z.enum(['Money', 'Opportunity', 'Risk', 'Knowledge', 'Curiosity'] as const),
    impactLine: z.string().min(1).max(240),
  })),
})

function buildBatchScorePrompt(items: PromptArticle[]): string {
  return `Score each article for a UK founder (Hannsfree, Wattleads, AI agency, music as Kvvon; self-education). Return JSON {"items":[{"ref":<number>,"obscurity":1-10,"insight":1-10,"scoreReason":"one sentence"}]} with one item per ref. No extra prose.\n\nArticles:\n${JSON.stringify(items)}`
}

function buildBatchGenrePrompt(items: PromptArticle[]): string {
  return `Assign exactly one genre to each article. Allowed genres: Geopolitics, Markets, E-commerce, Tech and AI, Science, Nature and Biology, Space, History and Culture, Health, Oddities, Law and Policy. Return JSON {"items":[{"ref":<number>,"genre":"..."}]} with one item per ref.\n\nArticles:\n${JSON.stringify(items)}`
}

function buildBatchImpactPrompt(items: PromptArticle[]): string {
  return `For each article, classify impact for a UK founder (Hannsfree, Wattleads, AI agency, music as Kvvon; self-education). Never force a connection; use Curiosity when none is honest. impactType must be one of: Money, Opportunity, Risk, Knowledge, Curiosity. Return JSON {"items":[{"ref":<number>,"impactType":"...","impactLine":"one sentence"}]} with one item per ref.\n\nArticles:\n${JSON.stringify(items)}`
}

async function readCachedJson<T>(hash: string, schema: z.ZodType<T>): Promise<T | null> {
  const cached = await getCached(hash)
  if (cached === null) return null
  try {
    const parsed: unknown = JSON.parse(cached)
    return schema.parse(parsed)
  } catch {
    return null
  }
}

async function writeCachedJson(hash: string, value: unknown): Promise<void> {
  await setCached(hash, JSON.stringify(value))
}

/** Score + genre + impact for a single article via three validated LLM calls. */
export async function analyseArticle(
  article: PipelineArticle
): Promise<ArticleAnalysisResult> {
  const filter = prefilter(article)
  if (!filter.pass) {
    return { skipped: true, reason: filter.reason }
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
    genre: genreRes.data.genre,
    obscurity: scoreRes.data.obscurity,
    insight: scoreRes.data.insight,
    scoreReason: scoreRes.data.scoreReason,
    impactLine: impactRes.data.impactLine,
    impactType: impactRes.data.impactType,
  }

  await persistCore(article)
  await persistAnalysis(article, analysis)

  return { analysis, skipped: false }
}

async function analyzeBatch(chunk: PipelineArticle[]): Promise<Map<string, Analysis>> {
  const promptItems = chunk.map((article, index) => toPromptArticle(article, index))
  const byRef = new Map<number, PipelineArticle>()
  chunk.forEach((article, index) => byRef.set(index, article))

  const scoreByRef = new Map<number, { obscurity: number; insight: number; scoreReason: string }>()
  const genreByRef = new Map<number, Genre>()
  const impactByRef = new Map<number, { impactType: ImpactType; impactLine: string }>()

  // Score
  const scoreMissing: PromptArticle[] = []
  for (const item of promptItems) {
    const article = byRef.get(item.ref)
    if (!article) continue
    const cached = await readCachedJson(fieldHash(article.url, 'score'), scoreSchema)
    if (cached) scoreByRef.set(item.ref, cached)
    else scoreMissing.push(item)
  }
  if (scoreMissing.length > 0) {
    const res = await analyzeJson(buildBatchScorePrompt(scoreMissing), batchScoreSchema, {
      contentHash: fieldHash(scoreMissing.map((i) => i.ref + i.title).join('|'), 'batch-score'),
    })
    for (const item of res.data.items) {
      const article = byRef.get(item.ref)
      if (!article) continue
      const value = { obscurity: item.obscurity, insight: item.insight, scoreReason: item.scoreReason }
      scoreByRef.set(item.ref, value)
      await writeCachedJson(fieldHash(article.url, 'score'), value)
    }
  }

  // Genre
  const genreMissing: PromptArticle[] = []
  for (const item of promptItems) {
    const article = byRef.get(item.ref)
    if (!article) continue
    const cached = await readCachedJson(fieldHash(article.url, 'genre'), genreSchema)
    if (cached) genreByRef.set(item.ref, cached.genre)
    else genreMissing.push(item)
  }
  if (genreMissing.length > 0) {
    const res = await analyzeJson(buildBatchGenrePrompt(genreMissing), batchGenreSchema, {
      contentHash: fieldHash(genreMissing.map((i) => i.ref + i.title).join('|'), 'batch-genre'),
    })
    for (const item of res.data.items) {
      const article = byRef.get(item.ref)
      if (!article) continue
      genreByRef.set(item.ref, item.genre)
      await writeCachedJson(fieldHash(article.url, 'genre'), { genre: item.genre })
    }
  }

  // Impact
  const impactMissing: PromptArticle[] = []
  for (const item of promptItems) {
    const article = byRef.get(item.ref)
    if (!article) continue
    const cached = await readCachedJson(fieldHash(article.url, 'impact'), impactSchema)
    if (cached) impactByRef.set(item.ref, { impactType: cached.impactType, impactLine: cached.impactLine })
    else impactMissing.push(item)
  }
  if (impactMissing.length > 0) {
    const res = await analyzeJson(buildBatchImpactPrompt(impactMissing), batchImpactSchema, {
      contentHash: fieldHash(impactMissing.map((i) => i.ref + i.title).join('|'), 'batch-impact'),
    })
    for (const item of res.data.items) {
      const article = byRef.get(item.ref)
      if (!article) continue
      const value = { impactType: item.impactType, impactLine: item.impactLine }
      impactByRef.set(item.ref, value)
      await writeCachedJson(fieldHash(article.url, 'impact'), value)
    }
  }

  const out = new Map<string, Analysis>()
  for (const item of promptItems) {
    const article = byRef.get(item.ref)
    const score = scoreByRef.get(item.ref)
    const genre = genreByRef.get(item.ref)
    const impact = impactByRef.get(item.ref)
    if (!article || !score || !genre || !impact) continue
    out.set(article.url, {
      genre,
      obscurity: score.obscurity,
      insight: score.insight,
      scoreReason: score.scoreReason,
      impactLine: impact.impactLine,
      impactType: impact.impactType,
    })
  }
  return out
}

/** Ensure source + article rows exist with core fields (ingestion uses this). */
export async function persistCore(article: PipelineArticle): Promise<void> {
  const db = getDb()

  let source = await db
    .select({ id: newsSources.id, tier: newsSources.tier, sourceType: newsSources.sourceType })
    .from(newsSources)
    .where(eq(newsSources.domain, article.source.domain))
    .limit(1)
  const sourceType = article.source.type ?? 'rss'
  if (!source[0]) {
    const inserted = await db
      .insert(newsSources)
      .values({
        name: article.source.name,
        domain: article.source.domain,
        sourceType,
        tier: article.tier,
        isActive: true,
      })
      .returning({
        id: newsSources.id,
        tier: newsSources.tier,
        sourceType: newsSources.sourceType,
      })
    source = inserted
  } else if (source[0].tier !== article.tier || source[0].sourceType !== sourceType) {
    await db
      .update(newsSources)
      .set({ tier: article.tier, sourceType, updatedAt: new Date() })
      .where(eq(newsSources.id, source[0].id))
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
      tier: article.tier,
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
        tier: article.tier,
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
  const pending: PipelineArticle[] = []
  for (const article of articlesInput) {
    const filter = prefilter(article)
    if (filter.pass) pending.push(article)
  }

  const size = batchSize()
  for (let i = 0; i < pending.length; i += size) {
    const chunk = pending.slice(i, i + size)
    let analyses: Map<string, Analysis>
    try {
      analyses = await analyzeBatch(chunk)
    } catch {
      // Batch failed: fall back to per-article path (persists internally).
      for (const article of chunk) {
        const result = await analyseArticle(article)
        if (result.skipped) continue
        out.push({
          ...article,
          contentHash: createHash('sha256').update(article.url).digest('hex'),
          analysis: result.analysis,
          analysedAt: new Date().toISOString(),
        })
      }
      continue
    }

    for (const article of chunk) {
      const analysis = analyses.get(article.url)
      if (!analysis) {
        // Fallback for missing per-article result from batch.
        const result = await analyseArticle(article)
        if (result.skipped) continue
        out.push({
          ...article,
          contentHash: createHash('sha256').update(article.url).digest('hex'),
          analysis: result.analysis,
          analysedAt: new Date().toISOString(),
        })
        continue
      }
      await persistCore(article)
      await persistAnalysis(article, analysis)
      out.push({
        ...article,
        contentHash: createHash('sha256').update(article.url).digest('hex'),
        analysis,
        analysedAt: new Date().toISOString(),
      })
    }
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
      sourceType: newsSources.sourceType,
    })
    .from(articles)
    .innerJoin(newsSources, eq(articles.sourceId, newsSources.id))
    .where(and(isNull(articles.analyzedAt), eq(articles.isProcessed, false)))
    .limit(limit)
  return rows.map((r) => ({
    url: r.url,
    title: r.title,
    summary: r.summary,
    source: { name: r.sourceName, domain: r.sourceDomain, type: r.sourceType ?? 'rss' },
    tier: r.tier,
    publishedAt: r.publishedAt.toISOString(),
    content: r.content,
  }))
}

/**
 * Pick the Deep Cut: highest combined score (obscurity + insight) among tier-2 and
 * tier-3 articles the mainstream is ignoring, with deterministic tie-breaking.
 * Returns null (caller falls back) when nothing qualifies.
 * Implemented in ./deep-cut.ts so it stays pure and offline-testable.
 */
export { pickDeepCut } from './deep-cut'
