'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { BriefingResult } from '@/lib/queries/briefing'
import {
  GENRES,
  articleKey,
  type ArticleView,
  type Genre,
} from '@/lib/queries/types'
import { BriefingHero } from '@/components/briefing-hero'
import { BriefingList } from '@/components/briefing-list'
import { MainstreamLayer } from '@/components/mainstream-layer'
import { GenreFilterBar, type GenreToggle } from '@/components/genre-filter-bar'
import { useBookmarks } from '@/components/bookmarks-provider'
import { useSavedBriefings } from '@/components/saved-briefings-provider'
import { KeyboardShortcuts } from '@/components/keyboard-shortcuts'

const DEFAULT_DATE = 'all'

interface BriefingPageProps {
  searchParams?: { date?: string; genre?: string | string[]; saved?: string }
}

function validDate(value: string | undefined): string {
  if (value === 'all') return 'all'
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : DEFAULT_DATE
}

function normalizeGenres(value: string | string[] | undefined): Genre[] {
  const raw = Array.isArray(value) ? value : value ? [value] : []
  return GENRES.filter((genre) => raw.includes(genre))
}

function similarityScore(article: ArticleView, savedKeys: Set<string>, allArticles: ArticleView[]): number {
  if (savedKeys.size === 0) return 0
  let score = 0
  const titleWords = new Set((article.title || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3))
  for (const other of allArticles) {
    if (!savedKeys.has(articleKey(other))) continue
    if (other.genre && article.genre === other.genre) score += 2
    if (other.tier && article.tier === other.tier) score += 0.5
    const otherWords = (other.title || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3)
    for (const w of otherWords) if (titleWords.has(w)) score += 1
  }
  return score
}

export default function BriefingPage({ searchParams }: BriefingPageProps) {
  const router = useRouter()
  const { toggle, saved } = useBookmarks()
  const { savedBriefings, saveBriefing } = useSavedBriefings()

  const savedBriefingId = typeof searchParams?.saved === 'string' ? searchParams.saved : ''
  const savedBriefing = savedBriefings.find((b) => b.id === savedBriefingId)
  const date = validDate(savedBriefing ? savedBriefing.date : searchParams?.date)
  const genreValues = Array.isArray(searchParams?.genre)
    ? searchParams.genre
    : searchParams?.genre
      ? [searchParams.genre]
      : []
  const genreParamKey = genreValues.join('\u0000')
  const initialGenres = normalizeGenres(genreValues)

  const [selectedGenres, setSelectedGenres] = React.useState<Genre[]>(initialGenres)
  const [dateInput, setDateInput] = React.useState(date)
  const [briefing, setBriefing] = React.useState<BriefingResult | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [focusedIndex, setFocusedIndex] = React.useState(0)
  const [refreshing, setRefreshing] = React.useState(false)
  const [refreshMsg, setRefreshMsg] = React.useState<string | null>(null)

  React.useEffect(() => setDateInput(date), [date])

  React.useEffect(() => {
    const selected = new Set(genreParamKey.split('\u0000'))
    setSelectedGenres(GENRES.filter((genre) => selected.has(genre)))
    setFocusedIndex(0)
  }, [genreParamKey])

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    fetch(`/api/briefings?date=${encodeURIComponent(date)}`, { cache: 'no-store' })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as { detail?: string; error?: string }
        if (!res.ok) throw new Error(body.detail || body.error || 'Failed to load briefing')
        return body as unknown as BriefingResult
      })
      .then((result) => {
        if (!cancelled) setBriefing(result)
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load the briefing.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [date, reloadKey])

  const visible = React.useMemo(() => {
    if (!briefing) {
      return { deepCut: null, deepCuts: [], mainstream: [], all: [] as ArticleView[], suggested: new Set<string>() }
    }
    const inSavedBriefing = (article: ArticleView) =>
      !savedBriefing || savedBriefing.articleKeys.includes(articleKey(article))
    const matches = (article: ArticleView) =>
      inSavedBriefing(article) &&
      (selectedGenres.length === 0 || (article.genre !== null && selectedGenres.includes(article.genre)))

    const deepCut = briefing.deepCut && matches(briefing.deepCut) ? briefing.deepCut : null
    let deepCuts = briefing.deepCuts.filter(matches)
    let mainstream = briefing.mainstream.filter(matches)
    const allBase = [deepCut, ...deepCuts, ...mainstream].filter((a): a is ArticleView => a !== null)

    const scored = allBase.map((a) => ({ a, s: similarityScore(a, saved, allBase) }))
    scored.sort((x, y) => y.s - x.s)
    const suggested = new Set(scored.filter((x) => x.s > 0).map((x) => articleKey(x.a)))
    const ordered = scored.map((x) => x.a)

    // keep hero as top overall deep cut; suggested rise to top of lists
    const orderIndex = new Map(ordered.map((a, i) => [articleKey(a), i]))
    const bySuggest = (a: ArticleView, b: ArticleView) => (orderIndex.get(articleKey(a)) ?? 0) - (orderIndex.get(articleKey(b)) ?? 0)
    deepCuts = deepCuts.sort(bySuggest)
    mainstream = mainstream.sort(bySuggest)
    if (deepCut && suggested.has(articleKey(deepCut))) {
      // keep hero
    }

    return {
      deepCut,
      deepCuts,
      mainstream,
      all: ordered,
      suggested,
    }
  }, [briefing, selectedGenres, saved, savedBriefing])

  const currentIndex = Math.min(focusedIndex, Math.max(visible.all.length - 1, 0))
  const focusedKey = visible.all[currentIndex]
    ? articleKey(visible.all[currentIndex])
    : ''

  React.useEffect(() => {
    if (!focusedKey) return
    document.getElementById(focusedKey)?.scrollIntoView({
      block: 'nearest',
      behavior: 'smooth',
    })
  }, [focusedKey])

  const onNavigate = React.useCallback(
    (direction: 'up' | 'down') => {
      if (visible.all.length === 0) return
      setFocusedIndex((index) =>
        direction === 'down'
          ? Math.min(index + 1, visible.all.length - 1)
          : Math.max(index - 1, 0),
      )
    },
    [visible.all.length],
  )

  const onBookmark = React.useCallback(() => {
    const article = visible.all[currentIndex]
    if (article) toggle(articleKey(article))
  }, [visible.all, currentIndex, toggle])

  const updateUrl = React.useCallback(
    (nextDate: string, nextGenres: Genre[]) => {
      const params = new URLSearchParams({ date: nextDate })
      nextGenres.forEach((genre) => params.append('genre', genre))
      router.push(`/briefings?${params.toString()}`, { scroll: false })
    },
    [router],
  )

  const onToggleGenre = React.useCallback(
    (genre: GenreToggle) => {
      const next: Genre[] =
        genre === '__all__'
          ? selectedGenres.length === GENRES.length
            ? []
            : [...GENRES]
          : selectedGenres.includes(genre)
            ? selectedGenres.filter((item) => item !== genre)
            : [...selectedGenres, genre]
      const ordered = GENRES.filter((item) => next.includes(item))
      setSelectedGenres(ordered)
      setFocusedIndex(0)
      updateUrl(date, ordered)
    },
    [selectedGenres, date, updateUrl],
  )

  const onDateChange = React.useCallback(
    (value: string) => {
      setDateInput(value)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return
      setFocusedIndex(0)
      updateUrl(value, selectedGenres)
    },
    [selectedGenres, updateUrl],
  )

  const onSaveBriefing = () => {
    if (!briefing) return
    saveBriefing({
      date,
      label: date === 'all' ? 'All stories briefing' : `Briefing ${date}`,
      articleKeys: visible.all.map(articleKey),
    })
  }

  const onRefreshFeed = async () => {
    setRefreshing(true)
    setRefreshMsg(null)
    try {
      const ingestRes = await fetch('/api/cron/ingest', { method: 'POST' })
      const ingestBody = (await ingestRes.json().catch(() => ({}))) as { error?: string; detail?: string; ingested?: number; persisted?: number }
      if (!ingestRes.ok) {
        throw new Error(ingestBody.detail || ingestBody.error || `Ingest failed (${ingestRes.status})`)
      }
      const analyzeRes = await fetch('/api/cron/analyze', { method: 'POST' })
      const analyzeBody = (await analyzeRes.json().catch(() => ({}))) as { error?: string; detail?: string; analyzed?: number }
      if (!analyzeRes.ok) {
        throw new Error(analyzeBody.detail || analyzeBody.error || `Analyze failed (${analyzeRes.status})`)
      }
      setRefreshMsg(`Ingested ${ingestBody.ingested ?? 0}, analyzed ${analyzeBody.analyzed ?? 0}.`)
      setReloadKey((k) => k + 1)
    } catch (e) {
      setRefreshMsg(e instanceof Error ? e.message : 'Refresh failed')
    } finally {
      setRefreshing(false)
    }
  }

  if (loading) return <BriefingsSkeleton />
  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    )
  }
  if (!briefing) return null

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:py-12">
      <header className="mb-8 flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-1 flex items-center gap-3">
              <Link
                href="/briefings"
                className="font-serif text-sm font-bold tracking-[0.2em] text-primary"
              >
                SIGNAL
              </Link>
              <Link href="/saved" className="text-xs text-muted-foreground transition-colors hover:text-foreground">Saved</Link>
              <Link href="/saved-briefings" className="text-xs text-muted-foreground transition-colors hover:text-foreground">Saved briefings</Link>
            </div>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground">
              {savedBriefing ? savedBriefing.label : 'Daily briefing'}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {date === 'all' ? 'All stories · live organic feed' : new Date(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              {visible.suggested.size > 0 ? ` · ${visible.suggested.size} suggested based on your saves` : ''}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Date
                <input
                  type="date"
                  value={dateInput === 'all' ? '' : dateInput}
                  onChange={(event) => onDateChange(event.target.value)}
                  className="rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
                />
              </label>
              <button type="button" onClick={onRefreshFeed} disabled={refreshing} className="rounded-md border border-input px-3 py-1.5 text-xs text-foreground hover:bg-accent disabled:opacity-50">{refreshing ? 'Refreshing…' : 'Refresh feed'}</button>
              <button type="button" onClick={onSaveBriefing} className="rounded-md border border-input px-3 py-1.5 text-xs text-foreground hover:bg-accent">Save briefing</button>
            </div>
            {refreshMsg && <p className="max-w-sm text-right text-[11px] text-muted-foreground">{refreshMsg}</p>}
          </div>
        </div>

        <GenreFilterBar selected={selectedGenres} onToggle={onToggleGenre} className="max-w-full" />
        <p className="hidden text-[11px] text-muted-foreground sm:block">j / k navigate · b save article · g then b open Saved · related/saved-like stories are pushed to top</p>
      </header>

      <KeyboardShortcuts onNavigate={onNavigate} onBookmark={onBookmark} />

      {briefing.total === 0 ? (
        <EmptyState date={date} onRefresh={onRefreshFeed} refreshing={refreshing} />
      ) : visible.all.length === 0 ? (
        <FilterEmptyState onClear={() => onToggleGenre('__all__')} />
      ) : (
        <>
          <BriefingHero article={visible.deepCut} focused={focusedKey === (visible.deepCut ? articleKey(visible.deepCut) : '')} suggested={visible.deepCut ? visible.suggested.has(articleKey(visible.deepCut)) : false} />

          <BriefingList
            title="Deep cuts"
            subtitle="Ranked by combined obscurity + insight · related-to-saved pushed up"
            articles={visible.deepCuts}
            focusedKey={focusedKey}
            suggestedKeys={visible.suggested}
          />

          <MainstreamLayer
            articles={visible.mainstream}
            focusedKey={focusedKey}
            suggestedKeys={visible.suggested}
          />

          <p className="mt-10 text-xs text-muted-foreground">
            Showing {visible.all.length} of {briefing.total} stories for {date}.
          </p>
        </>
      )}
    </div>
  )
}

function BriefingsSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 md:py-12">
      <div className="space-y-3">
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="h-8 w-56 animate-pulse rounded bg-muted" />
        <div className="h-6 w-72 animate-pulse rounded bg-muted" />
        <div className="h-6 w-full max-w-2xl animate-pulse rounded bg-muted" />
      </div>
      <div className="h-56 animate-pulse rounded-2xl border border-border bg-card" />
      <div className="grid gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl border border-border bg-card"
          />
        ))}
      </div>
    </div>
  )
}

function EmptyState({ date, onRefresh, refreshing }: { date: string; onRefresh?: () => void; refreshing?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-10 text-center md:p-14">
      <h2 className="font-serif text-lg font-bold text-foreground">
        {date === 'all' ? 'No stories yet' : `No stories for ${date}`}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        {date === 'all'
          ? 'Your feed is organic. Hit “Refresh feed” to ingest and analyze sources, or wait for the scheduled cron run.'
          : 'Try another date, clear the genre filters, or switch to All stories.'}
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        {onRefresh && <button type="button" onClick={onRefresh} disabled={refreshing} className="rounded-md border border-input px-3 py-1.5 text-sm text-foreground hover:bg-accent disabled:opacity-50">{refreshing ? 'Refreshing…' : 'Refresh feed'}</button>}
        <Link href="/briefings?date=all" className="text-sm font-medium text-primary hover:text-primary/80">View all stories</Link>
      </div>
    </div>
  )
}

function FilterEmptyState({ onClear }: { onClear: () => void }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-10 text-center md:p-14">
      <h2 className="font-serif text-lg font-bold text-foreground">
        No stories match these genres
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Widen the selection to see more of the briefing.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="mt-6 text-sm font-medium text-primary hover:text-primary/80"
      >
        Clear genres
      </button>
    </div>
  )
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="rounded-2xl border border-destructive/40 bg-card p-10 text-center">
      <h2 className="font-serif text-lg font-bold text-foreground">
        Briefing unavailable
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 text-sm font-medium text-primary hover:text-primary/80"
      >
        Retry
      </button>
    </div>
  )
}
