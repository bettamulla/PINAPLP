import { z } from 'zod'
import { GENRES, type Genre } from './score'

export const genreSchema = z.object({
  genre: z.enum(GENRES),
})

/**
 * Genre prompt. Exactly one of the 11 genres.
 */
export function buildGenrePrompt(article: { title: string; summary?: string | null; source?: string }): string {
  const genreList = GENRES.join(', ')
  const summary = article.summary ?? '(no summary provided)'
  return `Classify the story into EXACTLY ONE of these 11 genres:
${genreList}

Rules:
- Pick the single best fit; do not hedge or pick two.
- If the story spans multiple, choose the genre of its PRIMARY subject.
- "Tech and AI" for AI/software/tech-product stories. "Science" for research/natural-science findings. "Nature and Biology" for ecology/biology/field science. "Space" for space/astronomy/launch. "Health" for medicine/public health. "Markets" for markets/finance/investing. "E-commerce" for online retail/platforms. "Geopolitics" for international relations/conflict/diplomacy. "Law and Policy" for regulation/courts/government policy. "History and Culture" for history/arts/culture. "Oddities" for unusual/offbeat/local curiosities.

Story:
- Title: ${article.title}
- Source: ${article.source ?? '(unknown)'}
- Summary: ${summary}

Return ONLY valid JSON: { "genre": "one of the 11 genres exactly" }. No markdown fences, no extra prose.`
}
