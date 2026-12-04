import { z } from 'zod'
import { IMPACT_TYPES } from './score'
import { PROFILE } from '../config/profile'

export const impactSchema = z.object({
  impactLine: z.string().min(1).max(220),
  impactType: z.enum(IMPACT_TYPES),
})

/**
 * Impact prompt: one concrete "How this touches me" sentence grounded in the user profile.
 * Never force a connection; if none is honest, tag Curiosity and say so plainly.
 * Avoid flattery and filler.
 */
export function buildImpactPrompt(article: { title: string; summary?: string | null; source?: string }): string {
  const summary = article.summary ?? '(no summary provided)'
  const roles = PROFILE.roles.join('; ')
  return `Write ONE concrete sentence answering "How this touches me" for this reader profile:

PROFILE: ${PROFILE.location}-based founder. ${roles}. Priorities: ${PROFILE.priorities.join(
    ', '
  )}. ${PROFILE.guidance}

Story:
- Title: ${article.title}
- Source: ${article.source ?? '(unknown)'}
- Summary: ${summary}

Rules:
- Be concrete and specific to a listed role or priority only when the story supports that connection.
- Name the mechanism briefly and avoid claiming an effect the story does not establish.
- If there is NO honest connection, set impactType to "Curiosity" and say so plainly in one sentence ("No clear bearing on my work; flagged as curiosity.").
- Never flatter the story or the source. No filler like "this is important because".
- impactType is one of: Money, Opportunity, Risk, Knowledge, Curiosity.

Return ONLY valid JSON: { "impactLine": string, "impactType": "Money|Opportunity|Risk|Knowledge|Curiosity" }. No markdown fences, no extra prose.`
}
