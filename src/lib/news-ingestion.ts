import { z } from 'zod'
import {
  NEWS_SOURCES,
  SOURCE_TIERS,
  type NewsSourceConfig,
} from '../config/sources.ts'
import {
  cleanFeedText,
  deduplicateArticles as deduplicateFeedArticles,
  parseRSSFeed as parseFeed,
} from './news-feed-parser.ts'

export const NewsArticleSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string().url(),
  content: z.string().optional(),
  summary: z.string().optional(),
  author: z.string().optional(),
  publishedAt: z.string().datetime(),
  source: z.object({
    name: z.string(),
    domain: z.string(),
    type: z.enum(['api', 'rss', 'manual']).default('rss'),
  }),
  tier: z.enum(SOURCE_TIERS),
  imageUrl: z.string().url().optional(),
  topics: z.array(z.string()).default([]),
})

export type NewsArticle = z.infer<typeof NewsArticleSchema>

export type { NewsSourceConfig } from '../config/sources.ts'

const BioRxivEnvelopeSchema = z.object({ collection: z.array(z.unknown()) })

const BioRxivEntrySchema = z.object({
  doi: z.string().trim().min(1),
  title: z.string().trim().min(1),
  date: z.string().trim().min(1),
  abstract: z.string().nullish(),
  authors: z.string().nullish(),
  category: z.string().nullish(),
})

const AllNewsSourceSchema = z.object({
  name: z.string().trim().min(1).nullish(),
  url: z.string().trim().nullish(),
})

const AllNewsArticleSchema = z.object({
  title: z.string().trim().min(1),
  url: z.string().url(),
  description: z.string().nullish(),
  content: z.string().nullish(),
  image: z.string().nullish(),
  publishedAt: z.string().trim().min(1),
  authors: z.array(z.string()).nullish(),
  category: z.string().nullish(),
  source: AllNewsSourceSchema.nullish(),
})

const AllNewsResponseSchema = z.object({
  articles: z.array(z.unknown()).default([]),
})

export const DEFAULT_SOURCES: NewsSourceConfig[] = [...NEWS_SOURCES]

const SOURCE_REQUEST_TIMEOUT_MS = 10_000

async function fetchRSSFeed(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'SIGNAL Intelligence Platform/1.0',
      'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml',
    },
    signal: AbortSignal.timeout(SOURCE_REQUEST_TIMEOUT_MS),
    next: { revalidate: 3600 },
  })

  if (!response.ok) {
    throw new Error(`Failed to fetch RSS feed: ${response.status}`)
  }

  return response.text()
}

export function buildBioRxivUrl(
  endpoint: string,
  now: Date = new Date(),
  lookbackDays = 3,
): string {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - Math.max(lookbackDays, 1) + 1)
  const formatDate = (date: Date) => date.toISOString().slice(0, 10)
  return `${endpoint}/${formatDate(start)}/${formatDate(end)}/0/json`
}

export function parseBioRxivResponse(
  payload: unknown,
  source: NewsSourceConfig,
): NewsArticle[] {
  const envelope = BioRxivEnvelopeSchema.safeParse(payload)
  if (!envelope.success) {
    throw new Error('bioRxiv response did not contain a collection')
  }

  return envelope.data.collection.flatMap((value) => {
    const result = BioRxivEntrySchema.safeParse(value)
    if (!result.success) return []

    const entry = result.data
    const publishedAt = new Date(entry.date)
    if (!Number.isFinite(publishedAt.getTime())) return []

    const doi = entry.doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    const summary = cleanFeedText(entry.abstract ?? null)
    const article = NewsArticleSchema.safeParse({
      id: doi,
      title: cleanFeedText(entry.title) ?? entry.title,
      url: `https://doi.org/${doi}`,
      content: summary,
      summary,
      author: cleanFeedText(entry.authors ?? null),
      publishedAt: publishedAt.toISOString(),
      source: { name: source.name, domain: source.domain, type: 'api' },
      tier: source.tier,
      topics: entry.category ? [entry.category] : [],
    })
    return article.success ? [article.data] : []
  })
}

async function fetchBioRxivFeed(config: NewsSourceConfig): Promise<NewsArticle[]> {
  if (!config.apiEndpoint) return []

  const response = await fetch(buildBioRxivUrl(config.apiEndpoint), {
    headers: {
      'User-Agent': 'SIGNAL Intelligence Platform/1.0',
      'Accept': 'application/json',
    },
    signal: AbortSignal.timeout(SOURCE_REQUEST_TIMEOUT_MS),
    next: { revalidate: 1800 },
  })

  if (!response.ok) {
    throw new Error(`bioRxiv API error: ${response.status}`)
  }

  return parseBioRxivResponse(await response.json(), config)
}

function domainFromUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

export function parseAllNewsResponse(
  payload: unknown,
  config: NewsSourceConfig,
): NewsArticle[] {
  const envelope = AllNewsResponseSchema.safeParse(payload)
  if (!envelope.success) {
    throw new Error('AllNews response did not contain articles')
  }

  return envelope.data.articles.flatMap((value) => {
    const result = AllNewsArticleSchema.safeParse(value)
    if (!result.success) return []

    const entry = result.data
    const publishedAt = new Date(entry.publishedAt)
    if (!Number.isFinite(publishedAt.getTime())) return []

    const sourceDomain =
      domainFromUrl(entry.source?.url) ?? domainFromUrl(entry.url) ?? config.domain
    const knownSource = NEWS_SOURCES.find((s) => s.domain === sourceDomain)
    const sourceName = cleanFeedText(entry.source?.name ?? null) ?? knownSource?.name ?? config.name
    const sourceType: NewsArticle['source']['type'] =
      knownSource?.type === 'rss' || knownSource?.type === 'biorxiv' ? knownSource.type === 'biorxiv' ? 'api' : 'rss' : 'api'
    const tier = knownSource?.tier ?? config.tier
    const summary = cleanFeedText(entry.description ?? null)
    const content = cleanFeedText(entry.content ?? null) ?? summary ?? undefined
    const imageUrl = entry.image && /^https?:\/\//.test(entry.image) ? entry.image : undefined

    const article = NewsArticleSchema.safeParse({
      id: entry.url,
      title: cleanFeedText(entry.title) ?? entry.title,
      url: entry.url,
      content,
      summary: summary ?? undefined,
      author: entry.authors?.filter(Boolean).join(', ') || undefined,
      publishedAt: publishedAt.toISOString(),
      source: { name: sourceName, domain: sourceDomain, type: sourceType },
      tier,
      imageUrl,
      topics: entry.category ? [entry.category] : [],
    })
    return article.success ? [article.data] : []
  })
}

async function fetchAllNewsFeed(config: NewsSourceConfig): Promise<NewsArticle[]> {
  const apiKey = process.env.ALLNEWS_API_KEY?.trim()
  if (!apiKey) return []

  const endpoint = (config.apiEndpoint ?? 'https://api.allnewsapi.com').replace(/\/$/, '')
  const url = new URL(`${endpoint}/search`)
  url.searchParams.set('apikey', apiKey)
  url.searchParams.set('lang', 'en')
  url.searchParams.set('max', '5')
  url.searchParams.set('sortby', 'publishedAt')
  url.searchParams.set('q', 'world OR technology OR science OR business OR geopolitics')

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'SIGNAL Intelligence Platform/1.0',
      'Accept': 'application/json',
    },
    signal: AbortSignal.timeout(SOURCE_REQUEST_TIMEOUT_MS),
    next: { revalidate: 1800 },
  })

  if (!response.ok) {
    throw new Error(`AllNews API error: ${response.status}`)
  }

  return parseAllNewsResponse(await response.json(), config)
}

export async function fetchFromSource(config: NewsSourceConfig): Promise<NewsArticle[]> {
  if (config.type === 'rss' && config.rssUrl) {
    try {
      const xml = await fetchRSSFeed(config.rssUrl)
      return parseFeed(xml, config).map((article) => NewsArticleSchema.parse(article))
    } catch (error) {
      console.error(`Error fetching from ${config.name}:`, error)
      return []
    }
  }

  if (config.type === 'biorxiv') {
    try {
      return await fetchBioRxivFeed(config)
    } catch (error) {
      console.error(`Error fetching from ${config.name}:`, error)
      return []
    }
  }

  if (config.type === 'allnews') {
    try {
      return await fetchAllNewsFeed(config)
    } catch (error) {
      console.error(`Error fetching from ${config.name}:`, error)
      return []
    }
  }

  return []
}

export async function fetchAllSources(sources: readonly NewsSourceConfig[] = DEFAULT_SOURCES): Promise<NewsArticle[]> {
  const results = await Promise.allSettled(
    sources.map(source => fetchFromSource(source))
  )

  const allArticles: NewsArticle[] = []

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      allArticles.push(...result.value)
    } else {
      console.error(`Failed to fetch from ${sources[index].name}:`, result.reason)
    }
  })

  return deduplicateFeedArticles(allArticles)
}


export function classifyTopics(title: string, content: string): string[] {
  const text = `${title} ${content}`.toLowerCase()
  const topics: string[] = []

  const topicKeywords: Record<string, string[]> = {
    economics: ['inflation', 'gdp', 'interest rate', 'central bank', 'federal reserve', 'ecb', 'boe', 'monetary policy', 'recession', 'economy', 'economic', 'fiscal', 'deficit', 'debt', 'bond', 'yield', 'treasury'],
    business: ['earnings', 'revenue', 'profit', 'merger', 'acquisition', 'ipo', 'startup', 'funding', 'venture', 'corporate', 'company', 'ceo', 'executive', 'layoff', 'hiring', 'quarterly'],
    technology: ['software', 'hardware', 'chip', 'semiconductor', 'cloud', 'computing', 'platform', 'app', 'digital', 'tech', 'technology', 'innovation', 'product launch', 'device'],
    ai: ['artificial intelligence', 'machine learning', 'llm', 'gpt', 'generative ai', 'neural network', 'deep learning', 'ai model', 'openai', 'anthropic', 'google ai', 'microsoft ai'],
    geopolitics: ['geopolitical', 'diplomacy', 'treaty', 'sanction', 'conflict', 'war', 'peace', 'alliance', 'nato', 'un security council', 'foreign policy', 'state department', 'ministry of foreign affairs'],
    science: ['research', 'study', 'scientist', 'discovery', 'experiment', 'laboratory', 'university', 'peer review', 'publication', 'breakthrough', 'clinical trial'],
    ecommerce: ['e-commerce', 'ecommerce', 'online retail', 'amazon', 'shopify', 'marketplace', 'digital commerce', 'consumer spending', 'retail sales'],
    global_affairs: ['international', 'global', 'world', 'united nations', 'summit', 'conference', 'agreement', 'protocol', 'declaration'],
  }

  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (keywords.some(kw => text.includes(kw))) {
      topics.push(topic)
    }
  }

  return topics.length > 0 ? topics : ['global_affairs']
}

export function calculateImportanceScore(article: NewsArticle, sourceCredibility: number = 0.7): number {
  let score = 5.0

  const title = article.title.toLowerCase()
  const content = (article.content || '').toLowerCase()
  const text = `${title} ${content}`

  const highImpactKeywords = [
    'breaking', 'urgent', 'crisis', 'emergency', 'record', 'historic', 'unprecedented',
    'first time', 'major', 'significant', 'critical', 'pivotal', 'landmark',
  ]

  const mediumImpactKeywords = [
    'announced', 'revealed', 'confirmed', 'launched', 'signed', 'approved',
    'rejected', 'delayed', 'extended', 'expanded', 'reduced', 'increased',
  ]

  if (highImpactKeywords.some(kw => text.includes(kw))) score += 2.5
  if (mediumImpactKeywords.some(kw => text.includes(kw))) score += 1.0

  if (article.source.domain === 'ft.com' || article.source.domain === 'economist.com' || article.source.domain === 'bloomberg.com') {
    score += 1.0
  }

  score *= sourceCredibility

  return Math.min(10, Math.max(0, Math.round(score * 10) / 10))
}
