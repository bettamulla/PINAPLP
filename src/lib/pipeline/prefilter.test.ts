import { test } from 'node:test'
import assert from 'node:assert'
import { prefilter } from './prefilter.ts'
import { pickDeepCut } from './deep-cut.ts'
import type { PipelineArticle, AnalysedArticle } from './types'

const base: PipelineArticle = {
  url: 'https://example.com/a',
  title: 'A normal story',
  summary: 'A regular news summary with some detail.',
  source: { name: 'Example', domain: 'example.com' },
  tier: 'mainstream',
  publishedAt: new Date().toISOString(),
}

test('prefilter: deep_cut passes generously', () => {
  const r = prefilter({ ...base, tier: 'deep_cut' })
  assert.strictEqual(r.pass, true)
})

test('prefilter: manual passes', () => {
  const r = prefilter({ ...base, tier: 'manual' })
  assert.strictEqual(r.pass, true)
})

test('prefilter: mainstream hype headline is rejected', () => {
  const r = prefilter({
    ...base,
    tier: 'mainstream',
    title: 'AI replaces all jobs overnight, company says',
    summary: 'A sweeping headline with no data or benchmark.',
  })
  assert.strictEqual(r.pass, false)
})

test('prefilter: mainstream with real signal passes', () => {
  const r = prefilter({
    ...base,
    tier: 'mainstream',
    title: 'Court rules on data disclosure',
    summary: 'A tribunal ruling requires public buyers to disclose evaluation categories.',
  })
  assert.strictEqual(r.pass, true)
})

test('prefilter: empty summary is penalised', () => {
  const r = prefilter({ ...base, summary: '' })
  assert.strictEqual(r.pass, false)
})

test('prefilter: very old article less likely to pass', () => {
  const old = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString()
  const r = prefilter({ ...base, publishedAt: old, tier: 'mainstream' })
  assert.strictEqual(r.pass, false)
})

test('pickDeepCut: highest combined score wins', () => {
  const articles: AnalysedArticle[] = [
    { ...base, url: 'https://x.com/1', tier: 'deep_cut', analysis: { genre: 'Science', obscurity: 4, insight: 4, scoreReason: 'x', impactLine: 'x', impactType: 'Curiosity' }, analysedAt: new Date().toISOString() },
    { ...base, url: 'https://x.com/2', tier: 'deep_cut', analysis: { genre: 'Science', obscurity: 8, insight: 7, scoreReason: 'x', impactLine: 'x', impactType: 'Curiosity' }, analysedAt: new Date().toISOString() },
    { ...base, url: 'https://x.com/3', tier: 'mainstream', analysis: { genre: 'Markets', obscurity: 9, insight: 9, scoreReason: 'x', impactLine: 'x', impactType: 'Curiosity' }, analysedAt: new Date().toISOString() },
  ]
  const pick = pickDeepCut(articles)
  assert.strictEqual(pick?.url, 'https://x.com/2')
})

test('pickDeepCut: ignores mainstream tier', () => {
  const articles: AnalysedArticle[] = [
    { ...base, url: 'https://x.com/1', tier: 'mainstream', analysis: { genre: 'Markets', obscurity: 9, insight: 9, scoreReason: 'x', impactLine: 'x', impactType: 'Curiosity' }, analysedAt: new Date().toISOString() },
  ]
  assert.strictEqual(pickDeepCut(articles), null)
})

test('pickDeepCut: empty array returns null', () => {
  assert.strictEqual(pickDeepCut([]), null)
})
