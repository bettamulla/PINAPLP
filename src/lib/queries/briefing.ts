import { articles as fixtureArticles } from '../fixtures/articles.mjs'
import { articleKey, type ArticleView, type Genre, type ArticleTier, type ImpactType } from './types.ts'

const USE_FIXTURES = process.env.USE_FIXTURES !== 'false'

const combinedScore = (a: ArticleView): number =>
  (a.obscurity ?? 0) + (a.insight ?? 0)

const sortByScore = (a: ArticleView, b: ArticleView): number => {
  const sa = combinedScore(a)
  const sb = combinedScore(b)
  if (sb !== sa) return sb - sa
  const ta = a.publishedAt ?? ''
  const tb = b.publishedAt ?? ''
  if (tb !== ta) return tb.localeCompare(ta)
  return (a.title ?? '').localeCompare(b.title ?? '')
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

export async function getDailyBriefing(date: string): Promise<BriefingResult> {
  if (USE_FIXTURES) return getDailyBriefingFixtures(date)
  return getDailyBriefingDb(date)
}

async function getDailyBriefingFixtures(date: string): Promise<BriefingResult> {
  const pool = date === 'all' ? fixtureArticles : filterByDate(fixtureArticles, date)
  if (pool.length === 0) {
    return { date, deepCut: null, deepCuts: [], mainstream: [], total: 0 }
  }

  const deepCuts = pool
    .filter((a) => a.tier === 'deep_cut' || a.tier === 'manual')
    .sort(sortByScore)

  const mainstream = pool
    .filter((a) => a.tier === 'mainstream')
    .sort(sortByScore)

  const deepCut = deepCuts[0] ?? null

  return {
    date,
    deepCut,
    deepCuts: deepCut ? deepCuts.slice(1) : deepCuts,
    mainstream,
    total: pool.length,
  }
}

async function getDailyBriefingDb(date: string): Promise<BriefingResult> {
  void date
  throw new Error('Drizzle briefing path not yet implemented; set USE_FIXTURES=true')
}

export async function getByGenre(
  genre: Genre,
  filters?: BriefingFilters,
): Promise<ArticleView[]> {
  if (USE_FIXTURES) {
    let results = fixtureArticles.filter((a) => a.genre === genre)
    if (filters?.tier) results = results.filter((a) => a.tier === filters.tier)
    if (filters?.date) results = filterByDate(results, filters.date)
    return results.sort(sortByScore)
  }
  return getByGenreDb(genre, filters)
}

async function getByGenreDb(
  genre: Genre,
  filters?: BriefingFilters,
): Promise<ArticleView[]> {
  void genre
  void filters
  throw new Error('Drizzle genre path not yet implemented; set USE_FIXTURES=true')
}

export async function getSaved(filters?: {
  genre?: Genre | null
  tier?: ArticleTier | null
  savedIds?: string[]
}): Promise<ArticleView[]> {
  if (USE_FIXTURES) {
    let results = fixtureArticles
    if (filters?.savedIds?.length) {
      const savedSet = new Set(filters.savedIds)
      results = results.filter((a) => savedSet.has(articleKey(a)))
    }
    if (filters?.genre) results = results.filter((a) => a.genre === filters.genre)
    if (filters?.tier) results = results.filter((a) => a.tier === filters.tier)
    return results.sort(sortByScore)
  }
  return getSavedDb(filters)
}

async function getSavedDb(filters?: {
  genre?: Genre | null
  tier?: ArticleTier | null
  savedIds?: string[]
}): Promise<ArticleView[]> {
  void filters
  throw new Error('Drizzle saved path not yet implemented; set USE_FIXTURES=true')
}

export type { ArticleView, Genre, ArticleTier, ImpactType }
