import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { NEWS_SOURCES, SOURCE_TIERS } from '../config/sources'
import { buildBioRxivUrl, parseAllNewsResponse, parseBioRxivResponse } from './news-ingestion'
import { parseRSSFeed } from './news-feed-parser'

const rssSource = {
  name: 'Field Notes',
  domain: 'feeds.example.test',
  tier: 'deep_cut' as const,
  rssUrl: 'https://feeds.example.test/research/feed.xml',
}

describe('source registry and feed fixtures', () => {
  it('defines the three source tiers and the requested source classes', () => {
    expect(SOURCE_TIERS).toEqual(['mainstream', 'deep_cut', 'manual'])
    expect(new Set(NEWS_SOURCES.map((source) => source.tier))).toEqual(new Set(SOURCE_TIERS))
    expect(NEWS_SOURCES.some((source) => source.id === 'arxiv-cs-ai')).toBe(true)
    expect(NEWS_SOURCES.some((source) => source.id === 'biorxiv')).toBe(true)
    expect(NEWS_SOURCES.some((source) => source.id === 'mit-research-news')).toBe(true)
    expect(NEWS_SOURCES.some((source) => source.id === 'nature')).toBe(true)
    expect(NEWS_SOURCES.some((source) => source.id === 'hacker-news')).toBe(true)
    expect(NEWS_SOURCES.some((source) => source.id === 'tetrapod-zoology')).toBe(true)
    expect(NEWS_SOURCES.some((source) => source.id === 'allnews-api')).toBe(true)
  })

  it('parses RSS fixture entities and resolves relative article links', () => {
    const xml = readFileSync(new URL('../../tests/fixtures/feeds/rss.xml', import.meta.url), 'utf8')
    const [article] = parseRSSFeed(xml, rssSource)

    expect(article.title).toBe('Archive & Ocean — discovery')
    expect(article.summary).toBe('Salt, and evidence — verified.')
    expect(article.url).toBe('https://feeds.example.test/records?id=7')
    expect(article.tier).toBe('deep_cut')
  })

  it('parses Atom fixture alternate links, namespaced fields, and named entities', () => {
    const xml = readFileSync(new URL('../../tests/fixtures/feeds/atom.xml', import.meta.url), 'utf8')
    const [article] = parseRSSFeed(xml, rssSource)

    expect(article.title).toBe('Field observations & unusual migration')
    expect(article.url).toBe('https://feeds.example.test/stories/migration?id=2')
    expect(article.summary).toBe('A long-distance “detour” was observed.')
    expect(article.author).toBe('Dr Example')
  })

  it('parses the bioRxiv JSON fixture without relying on its unavailable RSS feed', () => {
    const source = NEWS_SOURCES.find((item) => item.id === 'biorxiv')
    if (!source) throw new Error('bioRxiv source is missing from the registry')

    const payload: unknown = JSON.parse(readFileSync(
      new URL('../../research/fixtures/biorxiv/sample1.json', import.meta.url),
      'utf8',
    ))
    const articles = parseBioRxivResponse(payload, source)

    expect(articles.length).toBeGreaterThan(0)
    expect(articles[0].tier).toBe('deep_cut')
    expect(articles[0].source.type).toBe('api')
    expect(articles[0].url).toMatch(/^https:\/\/doi\.org\//)
  })

  it('builds a rolling bioRxiv date range for the JSON API', () => {
    expect(buildBioRxivUrl(
      'https://api.biorxiv.org/details/biorxiv',
      new Date('2026-11-27T17:00:00.000Z'),
      3,
    )).toBe('https://api.biorxiv.org/details/biorxiv/2026-11-25/2026-11-27/0/json')
  })

  it('parses AllNews API responses into normalized articles', () => {
    const source = NEWS_SOURCES.find((item) => item.id === 'allnews-api')
    if (!source) throw new Error('AllNews source is missing from the registry')

    const articles = parseAllNewsResponse({
      articles: [
        {
          title: 'AI chip demand reshapes supply chains',
          url: 'https://www.example.com/ai-chips',
          description: 'Chipmakers race to meet demand.',
          image: 'https://www.example.com/image.jpg',
          publishedAt: '2026-12-04T10:00:00Z',
          authors: ['Jane Doe'],
          category: 'technology',
          source: { name: 'Example News', url: 'https://www.example.com' },
        },
      ],
    }, source)

    expect(articles).toHaveLength(1)
    expect(articles[0]).toMatchObject({
      title: 'AI chip demand reshapes supply chains',
      url: 'https://www.example.com/ai-chips',
      summary: 'Chipmakers race to meet demand.',
      source: { name: 'Example News', domain: 'example.com', type: 'api' },
      tier: 'mainstream',
      topics: ['technology'],
    })
  })
})
