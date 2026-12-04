import { z } from 'zod'
import { SOURCE_TIERS, type NewsSourceTier } from '../config/sources'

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

export const IMPACT_TYPES = [
  'Money',
  'Opportunity',
  'Risk',
  'Knowledge',
  'Curiosity',
] as const

export type ImpactType = (typeof IMPACT_TYPES)[number]

export const TIERS = SOURCE_TIERS
export type ArticleTier = NewsSourceTier

export interface ScoredArticle {
  title: string
  summary: string | null
  source: string
  genre?: Genre | null
  tier?: ArticleTier | null
}

export const scoreSchema = z.object({
  obscurity: z.number().int().min(1).max(10),
  insight: z.number().int().min(1).max(10),
  scoreReason: z.string().min(1).max(200),
})

/**
 * Score prompt.
 *
 * obscurity: how little mainstream coverage the story has (1 = everywhere, 10 = virtually unseen).
 * insight: how much it changes understanding (1 = noise, 10 = fundamentally shifts a model).
 * scoreReason: one-line justification.
 * Calibrate across the full 1-10 range. Penalise hype and press-release fluff; reward
 * specific data, replication, contrarian-but-sound reasoning, and first-principles insight.
 */
export function buildScorePrompt(article: ScoredArticle): string {
  const summary = article.summary ?? '(no summary provided)'
  return `You are a careful news analyst. Score the story below on two 1-10 scales.

OBSCURITY (1-10): how little mainstream coverage this story has.
  1 = every major outlet is covering it; 10 = virtually no mainstream coverage, you found it in a niche/deep-cut source.
INSIGHT (1-10): how much the story changes understanding of how the world works.
  1 = noise or pure hype; 10 = fundamentally shifts a model or reveals something important and non-obvious.
SCOREREASON: one sentence (<= 200 characters) justifying both scores.

Calibration rules:
- Use the FULL 1-10 range; do not cluster everything in 6-8.
- Penalise hype: sweeping headlines with no data, "AI ends X" announcements with no benchmark, vendor press releases dressed as research.
- Reward: specific numbers, uncertainty bounds, replication pending, first-principles reasoning, counterintuitive but sound findings, market-structure details.
- A viral mainstream story with no real insight gets LOW insight even if it is important.
- An obscure but profound preprint gets HIGH obscurity AND HIGH insight.

Story:
- Title: ${article.title}
- Source: ${article.source}
- Summary: ${summary}
${article.tier ? `- Tier (source): ${article.tier}` : ''}

Return ONLY valid JSON matching the schema: { "obscurity": number, "insight": number, "scoreReason": string }. No markdown fences, no extra prose.`
}
