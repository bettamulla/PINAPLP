import { decodeNamedCharacterReference } from 'decode-named-character-reference'
import type { NewsSourceTier } from '../config/sources'

export interface ParsedFeedArticle {
  id: string
  title: string
  url: string
  content?: string
  summary?: string
  author?: string
  publishedAt: string
  source: { name: string; domain: string }
  tier: NewsSourceTier
  topics: string[]
}

type FeedSource = Pick<ParsedFeedArticle, 'tier'> & ParsedFeedArticle['source'] & {
  rssUrl?: string
}

function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z][\da-z]+);/gi, (entity, token: string) => {
    if (token[0] !== '#') {
      const decoded = decodeNamedCharacterReference(token)
      return decoded === false ? entity : decoded
    }

    const codePoint = token[1]?.toLowerCase() === 'x'
      ? Number.parseInt(token.slice(2), 16)
      : Number.parseInt(token.slice(1), 10)

    const isUnicodeScalar = Number.isInteger(codePoint)
      && codePoint > 0
      && codePoint <= 0x10ffff
      && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
    return isUnicodeScalar ? String.fromCodePoint(codePoint) : '\uFFFD'
  })
}

export function cleanFeedText(value: string | null): string | undefined {
  if (!value) return undefined

  // Decode before stripping markup because some feeds XML-escape their HTML.
  const decoded = decodeXmlEntities(value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))
  const text = decoded
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')

  const cleaned = text.replace(/\s+/g, ' ').trim()
  return cleaned || undefined
}
function getElementText(xml: string, tagName: string): string | null {
  const escapedName = tagName.includes(':') ? tagName : `(?:[\\w.-]+:)?${tagName}`
  const match = new RegExp(`<${escapedName}\\b[^>]*>([\\s\\S]*?)<\\/${escapedName}\\s*>`, 'i').exec(xml)
  return match?.[1] ?? null
}

function extractFeedEntries(xml: string, tagName: 'item' | 'entry'): string[] {
  const prefix = '(?:[\\w.-]+:)?'
  const expression = new RegExp(`<${prefix}${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${prefix}${tagName}\\s*>`, 'gi')
  return Array.from(xml.matchAll(expression), (match) => match[1])
}

function getAtomLink(entry: string): string | null {
  const linkExpression = /<(?:[\w.-]+:)?link\b([^>]*)\/?\s*>/gi
  const candidates: Array<{ href: string; rel: string }> = []

  let match: RegExpExecArray | null
  while ((match = linkExpression.exec(entry)) !== null) {
    const attributes = match[1]
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(attributes)?.[1]
    const rel = /\brel\s*=\s*["']([^"']+)["']/i.exec(attributes)?.[1] ?? 'alternate'
    if (href) candidates.push({ href, rel })
  }

  const selected = candidates.find((candidate) => candidate.rel === 'alternate') ?? candidates[0]
  return selected?.href ?? getElementText(entry, 'link')
}

function normalizeArticleUrl(value: string, baseUrl?: string): string | null {
  try {
    const url = new URL(decodeXmlEntities(value.trim()), baseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null

    url.hash = ''
    const trackingKeys: string[] = []
    url.searchParams.forEach((_value, key) => {
      const lowerKey = key.toLowerCase()
      if (lowerKey.startsWith('utm_') || ['fbclid', 'gclid', 'mc_cid', 'mc_eid'].includes(lowerKey)) {
        trackingKeys.push(key)
      }
    })
    trackingKeys.forEach((key) => url.searchParams.delete(key))
    while (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      url.pathname = url.pathname.slice(0, -1)
    }

    const sortedParams: Array<[string, string]> = []
    url.searchParams.forEach((value, key) => sortedParams.push([key, value]))
    sortedParams.sort(([keyA, valueA], [keyB, valueB]) =>
      keyA.localeCompare(keyB) || valueA.localeCompare(valueB)
    )
    url.search = ''
    sortedParams.forEach(([key, value]) => url.searchParams.append(key, value))
    return url.toString()
  } catch {
    return null
  }
}

function parseDate(value: string | null): Date | null {
  const dateText = cleanFeedText(value ?? null)
  if (!dateText) return null

  const date = new Date(dateText)
  return Number.isFinite(date.getTime()) ? date : null
}

export function parseRSSFeed(xml: string, source: FeedSource): ParsedFeedArticle[] {
  const rssEntries = extractFeedEntries(xml, 'item')
  const isAtom = rssEntries.length === 0
  const entries = isAtom ? extractFeedEntries(xml, 'entry') : rssEntries
  const articles: ParsedFeedArticle[] = []

  for (const entry of entries) {
    const title = cleanFeedText(getElementText(entry, 'title'))
    const rawLink = isAtom ? getAtomLink(entry) : getElementText(entry, 'link')
    const url = rawLink ? normalizeArticleUrl(rawLink, source.rssUrl) : null
    const date = parseDate(
      getElementText(entry, 'pubDate')
      ?? getElementText(entry, 'published')
      ?? getElementText(entry, 'updated')
      ?? getElementText(entry, 'dc:date')
      ?? getElementText(entry, 'date')
    )

    // Don't invent dates; undated stories must not appear to be current.
    if (!title || !url || !date) continue

    const summary = cleanFeedText(getElementText(entry, 'description'))
      ?? cleanFeedText(getElementText(entry, 'summary'))
      ?? cleanFeedText(getElementText(entry, 'content'))
    const author = cleanFeedText(getElementText(entry, 'author'))
      ?? cleanFeedText(getElementText(entry, 'dc:creator'))
    const id = cleanFeedText(getElementText(entry, 'guid'))
      ?? cleanFeedText(getElementText(entry, 'id'))
      ?? url

    articles.push({
      id,
      title,
      url,
      content: summary,
      summary,
      author,
      publishedAt: date.toISOString(),
      source: { name: source.name, domain: source.domain },
      tier: source.tier,
      topics: [],
    })
  }

  return articles
}

const TITLE_STOP_WORDS = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'from', 'in', 'of', 'on', 'the', 'to', 'with'])

function titleTokens(title: string): Set<string> {
  const normalized = title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return new Set((normalized.match(/[a-z0-9]+/g) ?? []).filter((token) => token.length > 1 && !TITLE_STOP_WORDS.has(token)))
}

function titlesAreSimilar(left: string, right: string): boolean {
  const leftTokens = titleTokens(left)
  const rightTokens = titleTokens(right)
  if (leftTokens.size === 0 || rightTokens.size === 0) return false

  let intersection = 0
  leftTokens.forEach((token) => {
    if (rightTokens.has(token)) intersection += 1
  })
  const union = leftTokens.size + rightTokens.size - intersection
  const shorterTitleOverlap = intersection / Math.min(leftTokens.size, rightTokens.size)
  return intersection / union >= 0.82 || shorterTitleOverlap >= 0.9
}

export function deduplicateArticles<T extends { title: string; url: string }>(articles: T[]): T[] {
  const unique: T[] = []
  const seenUrls = new Set<string>()

  for (const article of articles) {
    const normalizedUrl = normalizeArticleUrl(article.url)
    const isDuplicateUrl = normalizedUrl !== null && seenUrls.has(normalizedUrl)
    const isDuplicateTitle = unique.some((existing) => titlesAreSimilar(existing.title, article.title))
    if (isDuplicateUrl || isDuplicateTitle) continue

    if (normalizedUrl) seenUrls.add(normalizedUrl)
    unique.push(article)
  }

  return unique
}
