import type { Genre, ArticleTier, ImpactType } from '@/prompts/score'

/** Article shape flowing through the pipeline (normalised from news-ingestion output). */
export interface PipelineArticle {
  url: string
  title: string
  summary: string | null
  source: {
    name: string
    domain: string
    type?: 'api' | 'rss' | 'manual'
  }
  tier: ArticleTier
  publishedAt: string // ISO
  content?: string | null
  /** sha256 of stable article identity; set by the pipeline before analysis. */
  contentHash?: string
}

/** LLM analysis output written back to the article. */
export interface Analysis {
  genre: Genre
  obscurity: number // 1-10
  insight: number // 1-10
  scoreReason: string
  impactLine: string
  impactType: ImpactType
}

export type ArticleAnalysisResult =
  | { analysis: Analysis; skipped: false }
  | { analysis?: never; skipped: true; reason: string }

/** Result of the prefilter heuristic. */
export interface PrefilterResult {
  pass: boolean
  reason: string
  confidence: number // 0-1
}

/** A scored + analysed article ready for the briefing layer. */
export interface AnalysedArticle extends PipelineArticle {
  analysis: Analysis
  analysedAt: string
}
