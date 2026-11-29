export type NewsSourceTier = 1 | 2 | 3

export const SOURCE_TIER_LABELS: Record<NewsSourceTier, string> = {
  1: 'Mainstream',
  2: 'Deep cuts',
  3: 'Manual',
}

// Keep feed URLs and tier assignments together so the intake mix is easy to tune.
export const NEWS_SOURCES = [
  { id: 'financial-times', name: 'Financial Times', domain: 'ft.com', type: 'rss', tier: 1, rssUrl: 'https://www.ft.com/rss/home/uk' },
  { id: 'reuters-world', name: 'Reuters World News', domain: 'reuters.com', type: 'rss', tier: 1, rssUrl: 'https://feeds.reuters.com/reuters/worldNews' },
  { id: 'reuters-business', name: 'Reuters Business', domain: 'reuters.com', type: 'rss', tier: 1, rssUrl: 'https://feeds.reuters.com/reuters/businessNews' },
  { id: 'reuters-technology', name: 'Reuters Technology', domain: 'reuters.com', type: 'rss', tier: 1, rssUrl: 'https://feeds.reuters.com/reuters/technologyNews' },
  { id: 'guardian-world', name: 'The Guardian World', domain: 'theguardian.com', type: 'rss', tier: 1, rssUrl: 'https://www.theguardian.com/world/rss' },
  { id: 'guardian-business', name: 'The Guardian Business', domain: 'theguardian.com', type: 'rss', tier: 1, rssUrl: 'https://www.theguardian.com/business/rss' },
  { id: 'guardian-technology', name: 'The Guardian Technology', domain: 'theguardian.com', type: 'rss', tier: 1, rssUrl: 'https://www.theguardian.com/technology/rss' },
  { id: 'economist', name: 'The Economist', domain: 'economist.com', type: 'rss', tier: 1, rssUrl: 'https://www.economist.com/finance-and-economics/rss.xml' },
  { id: 'bloomberg', name: 'Bloomberg', domain: 'bloomberg.com', type: 'rss', tier: 1, rssUrl: 'https://feeds.bloomberg.com/markets/news.rss' },
  { id: 'wsj', name: 'Wall Street Journal', domain: 'wsj.com', type: 'rss', tier: 1, rssUrl: 'https://feeds.wsj.com/wsj/xml/rss/3_7014.xml' },
  { id: 'nature', name: 'Nature', domain: 'nature.com', type: 'rss', tier: 2, rssUrl: 'https://www.nature.com/nature.rss' },
  { id: 'mit-tech-review', name: 'MIT Technology Review', domain: 'technologyreview.com', type: 'rss', tier: 2, rssUrl: 'https://www.technologyreview.com/topnews.rss' },
  { id: 'arstechnica', name: 'Ars Technica', domain: 'arstechnica.com', type: 'rss', tier: 2, rssUrl: 'https://feeds.arstechnica.com/arstechnica/index' },
  { id: 'arxiv-cs-ai', name: 'arXiv — Artificial Intelligence', domain: 'arxiv.org', type: 'rss', tier: 2, rssUrl: 'https://export.arxiv.org/rss/cs.AI' },
  { id: 'hacker-news', name: 'Hacker News', domain: 'news.ycombinator.com', type: 'rss', tier: 2, rssUrl: 'https://hnrss.org/frontpage' },
] as const
