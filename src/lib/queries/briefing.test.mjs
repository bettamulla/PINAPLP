import assert from 'node:assert/strict'
import process from 'node:process'
import test from 'node:test'
import { getByGenre, getDailyBriefing, getSaved } from './briefing.ts'
import { articleKey } from './types.ts'
import { articles as fixtureArticles } from '../fixtures/articles.mjs'

process.env.DEMO_MODE = 'true'

const score = (article) => (article.obscurity ?? 0) + (article.insight ?? 0)
const day = (article) => article.publishedAt?.slice(0, 10)

test('getDailyBriefing returns a ranked, single-day briefing object', async () => {
  const briefing = await getDailyBriefing('2026-11-28')

  assert.equal(briefing.date, '2026-11-28')
  assert.ok(briefing.total >= 6)
  assert.ok(briefing.deepCut)
  assert.ok(briefing.deepCuts.length > 0)
  assert.ok(briefing.mainstream.length > 0)

  const all = [briefing.deepCut, ...briefing.deepCuts, ...briefing.mainstream]
  assert.ok(all.every((article) => day(article) === '2026-11-28'))

  const deepCutPool = [briefing.deepCut, ...briefing.deepCuts]
  const topScore = Math.max(...deepCutPool.map(score))
  assert.equal(score(briefing.deepCut), topScore)
  for (let i = 1; i < deepCutPool.length; i += 1) {
    assert.ok(score(deepCutPool[i - 1]) >= score(deepCutPool[i]))
  }
})

test('getDailyBriefing returns an empty object for a day with no stories', async () => {
  const briefing = await getDailyBriefing('1999-01-01')

  assert.deepEqual(briefing, {
    date: '1999-01-01',
    deepCut: null,
    deepCuts: [],
    mainstream: [],
    total: 0,
  })
})

test('getDailyBriefing keeps null-score manual stories without crashing', async () => {
  const briefing = await getDailyBriefing('2026-11-21')
  const unsorted = [...briefing.deepCuts, briefing.deepCut].find(
    (article) => article?.source === null && article.scoreReason === null,
  )

  assert.ok(unsorted)
  assert.equal(unsorted.obscurity, null)
  assert.equal(unsorted.insight, null)
})

test('getByGenre filters by genre/date/tier and sorts by combined score', async () => {
  const results = await getByGenre('Science', {
    date: '2026-11-28',
    tier: 'deep_cut',
  })

  assert.ok(results.length > 0)
  assert.ok(results.every((article) => article.genre === 'Science'))
  assert.ok(results.every((article) => day(article) === '2026-11-28'))
  assert.ok(results.every((article) => article.tier === 'deep_cut'))
  assert.deepEqual(
    results.map(score),
    [...results.map(score)].sort((a, b) => b - a),
  )
})

test('getSaved matches saved IDs, including articles without URLs', async () => {
  const noUrlArticle = fixtureArticles.find((article) => article.url === null)
  assert.ok(noUrlArticle)

  const saved = await getSaved({ savedIds: [articleKey(noUrlArticle)] })

  assert.equal(saved.length, 1)
  assert.equal(saved[0].title, noUrlArticle.title)

  const wrongGenre = await getSaved({
    savedIds: [articleKey(noUrlArticle)],
    genre: 'Markets',
  })
  assert.equal(wrongGenre.length, 0)
})
