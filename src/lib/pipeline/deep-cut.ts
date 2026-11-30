import type { AnalysedArticle } from './types'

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
