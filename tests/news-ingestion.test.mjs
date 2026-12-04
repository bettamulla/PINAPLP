import assert from 'node:assert/strict'
import test from 'node:test'
import { NEWS_SOURCES } from '../src/config/sources.ts'
import { DEFAULT_SOURCES, fetchFromSource, NewsArticleSchema } from '../src/lib/news-ingestion.ts'
import { deduplicateArticles, parseRSSFeed } from '../src/lib/news-feed-parser.ts'

const source = { id: 'science-wire', name: 'Science Wire', domain: 'science.example', type: 'rss', tier: 'deep_cut' }

const rss = `<?xml version="1.0"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel><item>
    <title><![CDATA[Researchers reveal a surprising discovery]]></title>
    <link>https://science.example/story?utm_source=feed&amp;id=42#top</link>
    <description><![CDATA[<p>New &amp; useful evidence.</p>]]></description>
    <pubDate>Tue, 25 Nov 2025 08:30:00 GMT</pubDate>
    <dc:creator>Alex Researcher</dc:creator>
    <guid>story-42</guid>
  </item></channel>
</rss>`

test('RSS parsing decodes text and keeps source, tier, and publication date', () => {
  const [article] = parseRSSFeed(rss, source)

  assert.equal(article.title, 'Researchers reveal a surprising discovery')
  assert.equal(article.content, 'New & useful evidence.')
  assert.equal(article.author, 'Alex Researcher')
  assert.equal(article.source.name, 'Science Wire')
  assert.equal(article.tier, 'deep_cut')
  assert.equal(article.publishedAt, '2025-11-25T08:30:00.000Z')
})

test('RSS descriptions remove markup that is XML-escaped in the feed', () => {
  const escapedHtml = `<rss><channel><item>
    <title>Escaped HTML example</title>
    <link>https://example.org/escaped</link>
    <description>&lt;p&gt;Findings &amp; evidence&lt;/p&gt;</description>
    <pubDate>Wed, 26 Nov 2025 09:00:00 GMT</pubDate>
  </item></channel></rss>`

  const [article] = parseRSSFeed(escapedHtml, source)
  assert.equal(article.summary, 'Findings & evidence')
})

test('Atom parsing reads alternate links and published timestamps', () => {
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry>
    <title>New paper changes the picture</title>
    <link rel="alternate" href="https://arxiv.example/abs/123" />
    <summary>A concise &amp; important result.</summary>
    <published>2025-11-26T12:15:00Z</published>
    <author><name>Dr Example</name></author>
    <id>urn:paper:123</id>
  </entry></feed>`

  const [article] = parseRSSFeed(atom, { ...source, id: 'arxiv', name: 'arXiv', domain: 'arxiv.org' })

  assert.equal(article.url, 'https://arxiv.example/abs/123')
  assert.equal(article.summary, 'A concise & important result.')
  assert.equal(article.author, 'Dr Example')
  assert.equal(article.publishedAt, '2025-11-26T12:15:00.000Z')
})

test('items without a trustworthy publication date are skipped', () => {
  const noDate = '<rss><channel><item><title>Undated item</title><link>https://example.org/no-date</link></item></channel></rss>'
  assert.deepEqual(parseRSSFeed(noDate, source), [])
})

test('deduplication catches canonical URL duplicates and near-identical titles', () => {
  const [first] = parseRSSFeed(rss, source)
  const duplicateUrl = { ...first, id: 'other-id', url: 'https://science.example/story?id=42', title: 'A different title from the same canonical URL' }
  const similarTitle = { ...first, id: 'similar', url: 'https://other.example/story', title: 'Researchers reveal surprising discovery' }
  const distinct = { ...first, id: 'distinct', url: 'https://other.example/different', title: 'A new ocean treaty expands protections' }

  const unique = deduplicateArticles([first, duplicateUrl, similarTitle, distinct])
  assert.equal(unique.length, 2)
  assert.equal(unique[0].id, first.id)
  assert.equal(unique[1].id, distinct.id)
})

test('default source registry includes mainstream and deep-cut tiers', () => {
  assert.ok(NEWS_SOURCES.some((item) => item.tier === 'mainstream'))
  assert.ok(NEWS_SOURCES.some((item) => item.tier === 'deep_cut'))
  assert.ok(NEWS_SOURCES.some((item) => item.tier === 'manual'))
  assert.equal(DEFAULT_SOURCES.length, NEWS_SOURCES.length)
})

test('fetchFromSource wires parser output into validated tiered articles', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(rss, { status: 200 })

  try {
    const [article] = await fetchFromSource({ ...source, rssUrl: 'https://science.example/feed.xml' })
    assert.equal(article.tier, 'deep_cut')
    assert.equal(article.source.domain, source.domain)
    assert.equal(NewsArticleSchema.safeParse(article).success, true)
  } finally {
    globalThis.fetch = originalFetch
  }
})
