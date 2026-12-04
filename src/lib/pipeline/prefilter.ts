import type { PipelineArticle, PrefilterResult } from './types'

const HYPE_WORDS = [
  'revolutionary',
  'breaks',
  'breaking',
  'ends',
  'kills',
  'replaces',
  'shocking',
  'miracle',
  'game-changing',
  'game changer',
  'ai replaces',
  'the end of',
]
const SIGNAL_WORDS = [
  'study',
  'research',
  'preprint',
  'pilot',
  'data',
  'finds',
  'reveals',
  'shows',
  'analysis',
  'trial',
  'ruling',
  'regulation',
  'court',
  'tribunal',
  'disclosure',
  'filing',
  'method',
  'uncertainty',
  'replication',
]

const recencyDays = (publishedAt: string, now: Date): number => {
  const ms = now.getTime() - new Date(publishedAt).getTime()
  return ms / (1000 * 60 * 60 * 24)
}

const textOf = (a: PipelineArticle): string =>
  `${a.title} ${a.summary ?? ''}`.toLowerCase()

const hypeScore = (t: string): number =>
  HYPE_WORDS.filter((w) => t.includes(w)).length
const signalScore = (t: string): number =>
  SIGNAL_WORDS.filter((w) => t.includes(w)).length

/**
 * Cheap, model-free heuristic: decide whether an article is worth an LLM analysis call.
 *
 * Tier 2 (deep_cut) sources pass generously; tier 1 (mainstream) passes sparingly
 * to protect the analysis budget. Signal words (research, data, ruling, pilot...)
 * boost; hype words (revolutionary, ends, replaces...) penalise. Recency and length
 * adjust. Fully deterministic — unit-testable with fixtures.
 */
export function prefilter(article: PipelineArticle, now: Date = new Date()): PrefilterResult {
  const t = textOf(article)
  const daysOld = recencyDays(article.publishedAt, now)
  const summaryLen = (article.summary ?? '').length

  let score = 0.5 // neutral base

  // Tier weighting (the main budget lever).
  switch (article.tier) {
    case 'deep_cut':
      score += 0.45 // deep cuts pass generously
      break
    case 'manual':
      score += 0.6 // manual picks always worth analysing
      break
    case 'mainstream':
      score -= 0.25 // mainstream passes sparingly
      break
  }

  // Signal keywords boost; hype keywords penalise.
  score += 0.08 * signalScore(t)
  score -= 0.10 * hypeScore(t)

  // Recency: fresher slightly more likely to pass (cap the effect).
  score += Math.max(0, 0.15 - daysOld / 200)

  // Length gate: no usable summary is a weak signal.
  if (summaryLen < 25) score -= 0.15
  else if (summaryLen > 400) score += 0.05

  const pass = score >= 0.55
  const confidence = Math.min(1, Math.max(0, Math.abs(score - 0.55) / 0.55 + 0.5))

  const reason: string[] = []
  if (article.tier === 'deep_cut') reason.push('tier=deep_cut')
  if (article.tier === 'manual') reason.push('tier=manual')
  if (article.tier === 'mainstream') reason.push('tier=mainstream')
  const s = hypeScore(t)
  const sig = signalScore(t)
  if (s > 0) reason.push(`hype=${s}`)
  if (sig > 0) reason.push(`signal=${sig}`)
  reason.push(`score=${score.toFixed(2)}`)

  return { pass, reason: reason.join('; '), confidence }
}
