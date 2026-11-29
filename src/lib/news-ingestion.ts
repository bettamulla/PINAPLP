import { z } from 'zod'
import { NEWS_SOURCES, type NewsSourceTier } from '../config/news-sources.ts'
import { deduplicateArticles as deduplicateFeedArticles, parseRSSFeed as parseFeed } from './news-feed-parser.ts'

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
  }),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  imageUrl: z.string().url().optional(),
  topics: z.array(z.string()).default([]),
})

export type NewsArticle = z.infer<typeof NewsArticleSchema>

export interface NewsSourceConfig {
  id: string
  name: string
  domain: string
  tier: NewsSourceTier
  type: 'api' | 'rss' | 'manual'
  apiKey?: string
  rssUrl?: string
  apiEndpoint?: string
  headers?: Record<string, string>
  transform?: (data: unknown) => NewsArticle[]
}

export const DEFAULT_SOURCES: NewsSourceConfig[] = [...NEWS_SOURCES]

async function fetchRSSFeed(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'SIGNAL Intelligence Platform/1.0',
      'Accept': 'application/rss+xml, application/xml, text/xml',
    },
    next: { revalidate: 3600 },
  })

  if (!response.ok) {
    throw new Error(`Failed to fetch RSS feed: ${response.status}`)
  }

  return response.text()
}


export async function fetchFromSource(config: NewsSourceConfig): Promise<NewsArticle[]> {
  if (config.type === 'rss' && config.rssUrl) {
    try {
      const xml = await fetchRSSFeed(config.rssUrl)
      return parseFeed(xml, config)
    } catch (error) {
      console.error(`Error fetching from ${config.name}:`, error)
      return []
    }
  }

  if (config.type === 'api' && config.apiEndpoint && config.apiKey) {
    try {
      const response = await fetch(config.apiEndpoint, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'User-Agent': 'SIGNAL Intelligence Platform/1.0',
          ...config.headers,
        },
        next: { revalidate: 1800 },
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const data = await response.json()
      return config.transform ? config.transform(data) : []
    } catch (error) {
      console.error(`Error fetching from ${config.name} API:`, error)
      return []
    }
  }

  return []
}

export async function fetchAllSources(sources: NewsSourceConfig[] = DEFAULT_SOURCES): Promise<NewsArticle[]> {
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