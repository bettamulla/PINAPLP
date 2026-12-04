export const SOURCE_TIERS = ['mainstream', 'deep_cut', 'manual'] as const

export type NewsSourceTier = (typeof SOURCE_TIERS)[number]

export interface NewsSourceConfig {
  id: string
  name: string
  domain: string
  tier: NewsSourceTier
  type: 'rss' | 'biorxiv' | 'manual' | 'allnews'
  rssUrl?: string
  apiEndpoint?: string
}

/**
 * The single editable source registry. Add, remove, and retier sources here.
 * Feed URLs were selected from the repository's verified source inventory.
 */
export const NEWS_SOURCES: NewsSourceConfig[] = [
  {
    id: 'bbc-world',
    name: 'BBC World',
    domain: 'bbc.co.uk',
    tier: 'mainstream',
    type: 'rss',
    rssUrl: 'https://feeds.bbci.co.uk/news/rss.xml',
  },
  {
    id: 'new-york-times',
    name: 'The New York Times',
    domain: 'nytimes.com',
    tier: 'mainstream',
    type: 'rss',
    rssUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml',
  },
  {
    id: 'financial-times',
    name: 'Financial Times',
    domain: 'ft.com',
    tier: 'mainstream',
    type: 'rss',
    rssUrl: 'https://www.ft.com/rss/home/uk',
  },
  {
    id: 'guardian-world',
    name: 'The Guardian World',
    domain: 'theguardian.com',
    tier: 'mainstream',
    type: 'rss',
    rssUrl: 'https://www.theguardian.com/world/rss',
  },
  {
    id: 'guardian-technology',
    name: 'The Guardian Technology',
    domain: 'theguardian.com',
    tier: 'mainstream',
    type: 'rss',
    rssUrl: 'https://www.theguardian.com/technology/rss',
  },
  {
    id: 'bbc-science-environment',
    name: 'BBC Science and Environment',
    domain: 'bbc.co.uk',
    tier: 'mainstream',
    type: 'rss',
    rssUrl: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
  },
  {
    id: 'reuters-world',
    name: 'Reuters World News',
    domain: 'reuters.com',
    tier: 'mainstream',
    type: 'rss',
    rssUrl: 'https://feeds.reuters.com/reuters/worldNews',
  },
  {
    id: 'economist-science-tech',
    name: 'The Economist: Science and Technology',
    domain: 'economist.com',
    tier: 'mainstream',
    type: 'rss',
    rssUrl: 'https://www.economist.com/science-and-technology/rss.xml',
  },
  {
    id: 'arxiv-cs-ai',
    name: 'arXiv: Artificial Intelligence',
    domain: 'arxiv.org',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://rss.arxiv.org/rss/cs.AI',
  },
  {
    id: 'arxiv-cs-language',
    name: 'arXiv: Computation and Language',
    domain: 'arxiv.org',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://rss.arxiv.org/rss/cs.CL',
  },
  {
    id: 'biorxiv',
    name: 'bioRxiv',
    domain: 'biorxiv.org',
    tier: 'deep_cut',
    type: 'biorxiv',
    apiEndpoint: 'https://api.biorxiv.org/details/biorxiv',
  },
  {
    id: 'mit-research-news',
    name: 'MIT News: Research',
    domain: 'news.mit.edu',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://news.mit.edu/rss/research',
  },
  {
    id: 'nature',
    name: 'Nature',
    domain: 'nature.com',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://www.nature.com/nature.rss',
  },
  {
    id: 'nature-zoology',
    name: 'Nature: Zoology',
    domain: 'nature.com',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://www.nature.com/subjects/zoology.rss',
  },
  {
    id: 'nature-evolution',
    name: 'Nature: Evolution',
    domain: 'nature.com',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://www.nature.com/subjects/evolution.rss',
  },
  {
    id: 'hacker-news',
    name: 'Hacker News',
    domain: 'news.ycombinator.com',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://news.ycombinator.com/rss',
  },
  {
    id: 'quanta',
    name: 'Quanta Magazine',
    domain: 'quantamagazine.org',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://www.quantamagazine.org/feed/',
  },
  {
    id: 'ieee-spectrum',
    name: 'IEEE Spectrum',
    domain: 'spectrum.ieee.org',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://spectrum.ieee.org/rss',
  },
  {
    id: 'nautilus',
    name: 'Nautilus',
    domain: 'nautil.us',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://nautil.us/feed',
  },
  {
    id: 'animal-ecology-in-focus',
    name: 'Animal Ecology in Focus',
    domain: 'animalecologyinfocus.com',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://animalecologyinfocus.com/feed/',
  },
  {
    id: 'tetrapod-zoology',
    name: 'Tetrapod Zoology',
    domain: 'tetzoo.com',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://tetzoo.com/blog?format=rss',
  },
  {
    id: 'biodiversity-heritage-library',
    name: 'Biodiversity Heritage Library',
    domain: 'biodiversitylibrary.org',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://blog.biodiversitylibrary.org/feed/',
  },
  {
    id: 'computer-history-museum',
    name: 'Computer History Museum',
    domain: 'computerhistory.org',
    tier: 'deep_cut',
    type: 'rss',
    rssUrl: 'https://computerhistory.org/atchm/feed/',
  },
  {
    id: 'allnews-api',
    name: 'AllNews',
    domain: 'allnewsapi.com',
    tier: 'mainstream',
    type: 'allnews',
    apiEndpoint: 'https://api.allnewsapi.com',
  },
  {
    id: 'manual-submissions',
    name: 'Manual submissions',
    domain: 'manual.signal.local',
    tier: 'manual',
    type: 'manual',
  },
]
