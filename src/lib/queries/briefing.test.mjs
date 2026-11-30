import assert from 'node:assert/strict'
import test from 'node:test'
import { getByGenre, getDailyBriefing, getSaved } from './briefing.ts'
import { articles as fixtureArticles } from '../fixtures/articles.mjs'

test('daily briefing returns only the requested day with both deep cuts and mainstream stories', async () => {
  const stories = await getDailyBriefing('2026-11-28')

  assert.ok(stories.length >= 6)
  assert.ok(stories.every((story) => story.publishedAt?.slice(0, 10) === '2026-11-28'))
  assert.ok(stories.some((story) => story.tier === 'deep_cut'))
  assert.ok(stories.some((story) => story.tier === 'mainstream'))
})
