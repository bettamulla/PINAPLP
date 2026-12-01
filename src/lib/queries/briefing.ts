import { articles as fixtureArticles } from '../fixtures/articles.mjs'
import { articleKey, type ArticleView, type Genre, type ArticleTier, type ImpactType } from './types.ts'

function isDemoMode(): boolean {
  return process.env.DEMO_MODE === 'true'
}

const combinedScore = (a: ArticleView): number =>
  (a.obscurity ?? 0) + (a.insight ?? 0)

const sortByScore = (a: ArticleView[], b: ArticleView[]): number => {
  const sa = combinedScore(a[0])
  const sb = combinedScore(b[0])
  if (sb !== sa) return sb - sa
  // Deterministic tie-break: most recent first, then title.
  const ta = a[0].publishedAt ?? ''
  const tb = b[0].publishedAt ?? ''
  if (tb !== ta) return tb.localeCompare(ta)
  return (a[0].title ?? '').localeCompare(b[0].title ?? '')
}

function filterByDate(articles: ArticleView[], date: string): ArticleView[] {
  return articles.filter((a) => a.publishedAt?.slice(0, 10) === date)
}

/**
 * Daily briefing result. The deep cut is the highest combined-scoring
 * deep_cut/manual story; everything below is ranked by combined score.
 */
export interface BriefingResult {
  date: string
  deepCut: ArticleView | null
  deepCuts: ArticleView[]
  mainstream: ArticleView[]
  total: number
}

export interface BriefingFilters {
  genre?: Genre | null
  tier?: ArticleTier | null
  date?: string | null
}

/**
 * Get the daily briefing for a date.
 *
 * Database-backed by default. Fixtures are available only with DEMO_MODE=true.
 */
export async function getDailyBriefing(date: string): Promise<BriefingResult> {
  if (isDemoMode()) {
    return getDailyBriefingFixtures(date)
  }
  return getDailyBriefingDb(date)
}

async function getDailyBriefingFixtures(date: string): Promise<BriefingResult> {
  const day = filterByDate(fixtureArticles, date)
  if (day.length === 0) {
    return { date, deepCut: null, deepCuts: [], mainstream: [], total: 0 }
  }

  const deepCuts = day
    .filter((a) => a.tier === 'deep_cut' || a.tier === 'manual')
    .sort((a, b) => sortByScore([a], [b]))

  const mainstream = day
    .filter((a) => a.tier === 'mainstream')
    .sort((a, b) => sortByScore([a], [b]))

  const deepCut = deepCuts[0] ?? null

  return {
    date,
    deepCut,
    deepCuts: deepCut ? deepCuts.slice(1) : deepCuts,
    mainstream,
    total: day.length,
  }
}

async function getDailyBriefingDb(date: string): Promise<BriefingResult> {
  const { getDailyBriefingDb: queryLiveDatabase } = await import('./briefing-db')
  return queryLiveDatabase(date)
}

/**
 * Get articles for a genre, optionally filtered by tier and date.
 */
export async function getByGenre(
  genre: Genre,
  filters?: BriefingFilters
): Promise<ArticleView[]> {
  if (isDemoMode()) {
    let results = fixtureArticles.filter((a) => a.genre === genre)
    if (filters?.tier) {
      results = results.filter((a) => a.tier === filters.tier)
    }
    if (filters?.date) {
      results = filterByDate(results, filters.date)
    }
    return results.sort((a, b) => sortByScore([a], [b]))
  }
  return getByGenreDb(genre, filters)
}

async function getByGenreDb(
  genre: Genre,
  filters?: BriefingFilters
): Promise<ArticleView[]> {
  const { getByGenreDb: queryLiveDatabase } = await import('./briefing-db')
  return queryLiveDatabase(genre, filters)
}

/**
 * Get saved/bookmarked articles that match the IDs held by the user's browser.
 * Demo fixtures and database-backed queries share the same result contract.
 */
export async function getSaved(filters?: {
  genre?: Genre | null
  tier?: ArticleTier | null
  savedIds?: string[]
}): Promise<ArticleView[]> {
  if (isDemoMode()) {
    let results = fixtureArticles
    if (filters?.savedIds?.length) {
      const savedSet = new Set(filters.savedIds)
      results = results.filter((a) => savedSet.has(articleKey(a)))
    }
    if (filters?.genre) {
      results = results.filter((a) => a.genre === filters.genre)
    }
    if (filters?.tier) {
      results = results.filter((a) => a.tier === filters.tier)
    }
    return results.sort((a, b) => sortByScore([a], [b]))
  }
  return getSavedDb(filters)
}

async function getSavedDb(filters?: {
  genre?: Genre | null
  tier?: ArticleTier | null
  savedIds?: string[]
}): Promise<ArticleView[]> {
  const { getSavedDb: queryLiveDatabase } = await import('./briefing-db')
  return queryLiveDatabase(filters)
}

/** Re-export types for consumers. */
export type { ArticleView, Genre, ArticleTier, ImpactType }
