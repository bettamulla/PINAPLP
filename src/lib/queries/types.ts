import type { NewsSourceTier } from '../../config/sources'

export const GENRES = [
  'Geopolitics',
  'Markets',
  'E-commerce',
  'Tech and AI',
  'Science',
  'Nature and Biology',
  'Space',
  'History and Culture',
  'Health',
  'Oddities',
  'Law and Policy',
] as const

export type Genre = (typeof GENRES)[number]
export type ArticleTier = NewsSourceTier
export const IMPACT_TYPES = ['Money', 'Opportunity', 'Risk', 'Knowledge', 'Curiosity'] as const
export type ImpactType = (typeof IMPACT_TYPES)[number]

/** The interface-facing article contract. Missing source data is represented as null. */
export interface ArticleView {
  tier: ArticleTier
  genre: Genre | null
  obscurity: number | null
  insight: number | null
  scoreReason: string | null
  impactLine: string | null
  impactType: ImpactType | null
  publishedAt: string | null
  source: string | null
  url: string | null
  title: string
  summary: string | null
}

export function articleKey(article: Pick<ArticleView, 'url' | 'title'>): string {
  const url = article.url?.trim()
  if (url) return url

  const slug = article.title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  return `title:${slug || 'untitled'}`
}
