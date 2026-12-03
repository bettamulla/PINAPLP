import 'server-only'
import { and, desc, eq, gte, inArray, isNotNull, lt, notInArray } from 'drizzle-orm'
import { getDb } from '@/db'
import { articles, newsSources } from '@/db/schema'
import { GENRES, IMPACT_TYPES, type ArticleView, type Genre, type ArticleTier } from './types'
import type { BriefingFilters, BriefingResult } from './briefing'

function asArticleView(row: {
  tier: ArticleTier
  genre: string | null
  obscurity: number | null
  insight: number | null
  scoreReason: string | null
  impactLine: string | null
  impactType: string | null
  publishedAt: Date
  source: string
  url: string
  title: string
  summary: string | null
}): ArticleView {
  return {
    tier: row.tier,
    genre: GENRES.find((genre) => genre === row.genre) ?? null,
    obscurity: row.obscurity,
    insight: row.insight,
    scoreReason: row.scoreReason,
    impactLine: row.impactLine,
    impactType: IMPACT_TYPES.find((impactType) => impactType === row.impactType) ?? null,
    publishedAt: row.publishedAt.toISOString(),
    source: row.source,
    url: row.url,
    title: row.title,
    summary: row.summary,
  }
}

const articleViewSelection = {
  tier: articles.tier,
  genre: articles.genre,
  obscurity: articles.obscurity,
  insight: articles.insight,
  scoreReason: articles.scoreReason,
  impactLine: articles.impactLine,
  impactType: articles.impactType,
  publishedAt: articles.publishedAt,
  source: newsSources.name,
  url: articles.url,
  title: articles.title,
  summary: articles.summary,
}

function sortByRank(results: ArticleView[]): ArticleView[] {
  return results.sort((a, b) => {
    const scoreDifference = (b.obscurity ?? 0) + (b.insight ?? 0) -
      ((a.obscurity ?? 0) + (a.insight ?? 0))
    if (scoreDifference !== 0) return scoreDifference
    const dateDifference = (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')
    if (dateDifference !== 0) return dateDifference
    return (a.url ?? '').localeCompare(b.url ?? '')
  })
}

function dayRange(date: string): { start: Date; end: Date } {
  const start = new Date(`${date}T00:00:00.000Z`)
  if (!Number.isFinite(start.getTime()) || start.toISOString().slice(0, 10) !== date) {
    throw new Error('date must be a real calendar date in YYYY-MM-DD format')
  }
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 1)
  return { start, end }
}

const MIN_PER_GENRE = 7

export async function getDailyBriefingDb(date: string): Promise<BriefingResult> {
  const db = getDb()
  const base = db
    .select(articleViewSelection)
    .from(articles)
    .innerJoin(newsSources, eq(articles.sourceId, newsSources.id))

  const rows = date === 'all'
    ? await base.where(isNotNull(articles.analyzedAt))
    : await (async () => {
        const { start, end } = dayRange(date)
        return base.where(and(
          gte(articles.publishedAt, start),
          lt(articles.publishedAt, end),
          isNotNull(articles.analyzedAt),
        ))
      })()

  const selected = rows.map(asArticleView)
  const selectedUrls = new Set(selected.map((a) => a.url).filter(Boolean) as string[])

  // Hard minimum: ensure at least MIN_PER_GENRE per genre, filling from older stories by date.
  for (const genre of GENRES) {
    const count = selected.filter((a) => a.genre === genre).length
    if (count >= MIN_PER_GENRE) continue
    const needed = MIN_PER_GENRE - count
    const exclude = Array.from(selectedUrls)
    const whereParts = [eq(articles.genre, genre), isNotNull(articles.analyzedAt)]
    if (exclude.length > 0) whereParts.push(notInArray(articles.url, exclude))
    const fillers = await db
      .select(articleViewSelection)
      .from(articles)
      .innerJoin(newsSources, eq(articles.sourceId, newsSources.id))
      .where(and(...whereParts))
      .orderBy(desc(articles.publishedAt))
      .limit(needed)
    for (const row of fillers) {
      const a = asArticleView(row)
      if (a.url && !selectedUrls.has(a.url)) {
        selected.push(a)
        selectedUrls.add(a.url)
      }
    }
  }

  const day = sortByRank(selected)
  const deepCuts = day.filter((article) => article.tier === 'deep_cut' || article.tier === 'manual')
  const mainstream = day.filter((article) => article.tier === 'mainstream')
  const deepCut = deepCuts[0] ?? null

  return {
    date,
    deepCut,
    deepCuts: deepCut ? deepCuts.slice(1) : deepCuts,
    mainstream,
    total: day.length,
  }
}

export async function getByGenreDb(
  genre: Genre,
  filters?: BriefingFilters,
): Promise<ArticleView[]> {
  const rows = await getDb()
    .select(articleViewSelection)
    .from(articles)
    .innerJoin(newsSources, eq(articles.sourceId, newsSources.id))
    .where(eq(articles.genre, genre))
  let results = rows.map(asArticleView)
  if (filters?.tier) results = results.filter((article) => article.tier === filters.tier)
  if (filters?.date) {
    results = results.filter((article) => article.publishedAt?.slice(0, 10) === filters.date)
  }
  return sortByRank(results)
}

export async function getSavedDb(filters?: {
  genre?: Genre | null
  tier?: ArticleTier | null
  savedIds?: string[]
}): Promise<ArticleView[]> {
  const urls = (filters?.savedIds ?? []).filter((id) => /^https?:\/\//i.test(id))
  if (urls.length === 0) return []

  const rows = await getDb()
    .select(articleViewSelection)
    .from(articles)
    .innerJoin(newsSources, eq(articles.sourceId, newsSources.id))
    .where(inArray(articles.url, urls))
  let results = rows.map(asArticleView)
  if (filters?.genre) results = results.filter((article) => article.genre === filters.genre)
  if (filters?.tier) results = results.filter((article) => article.tier === filters.tier)
  return sortByRank(results)
}
