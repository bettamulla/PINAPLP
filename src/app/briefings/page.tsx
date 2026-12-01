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
import { KeyboardShortcuts } from '@/components/keyboard-shortcuts'

interface BriefingResponse extends BriefingResult {
  demoMode: boolean
}

interface BriefingPageProps {
  searchParams?: { date?: string; genre?: string | string[] }
}

function validDate(value: string | undefined): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date().toISOString().slice(0, 10)
  }
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    ? value
    : new Date().toISOString().slice(0, 10)
}

function normalizeGenres(value: string | string[] | undefined): Genre[] {
  const raw = Array.isArray(value) ? value : value ? [value] : []
  return GENRES.filter((genre) => raw.includes(genre))
}

export default function BriefingPage({ searchParams }: BriefingPageProps) {
  const router = useRouter()
  const { toggle } = useBookmarks()

  const date = validDate(searchParams?.date)
  const genreValues = Array.isArray(searchParams?.genre)
    ? searchParams.genre
    : searchParams?.genre
      ? [searchParams.genre]
      : []
  const genreParamKey = genreValues.join('\u0000')
  const initialGenres = normalizeGenres(genreValues)

  const [selectedGenres, setSelectedGenres] = React.useState<Genre[]>(initialGenres)
  const [dateInput, setDateInput] = React.useState(date)
  const [briefing, setBriefing] = React.useState<BriefingResponse | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [focusedIndex, setFocusedIndex] = React.useState(0)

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
      .then(async (response) => {
        if (!response.ok) throw new Error('Briefing request failed')
        const result: BriefingResponse = await response.json()
        return result
      })
      .then((result) => {
        if (!cancelled) setBriefing(result)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load the briefing.')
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
      return { deepCut: null, deepCuts: [], mainstream: [], all: [] as ArticleView[] }
    }
    const matches = (article: ArticleView) =>
      selectedGenres.length === 0 ||
      (article.genre !== null && selectedGenres.includes(article.genre))
    const deepCut = briefing.deepCut && matches(briefing.deepCut) ? briefing.deepCut : null
    const deepCuts = briefing.deepCuts.filter(matches)
    const mainstream = briefing.mainstream.filter(matches)
    return {
      deepCut,
      deepCuts,
      mainstream,
      all: [deepCut, ...deepCuts, ...mainstream].filter(
        (article): article is ArticleView => article !== null,
      ),
    }
  }, [briefing, selectedGenres])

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
              <Link
                href="/saved"
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                Saved
              </Link>
            </div>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground">
              Daily briefing
            </h1>
            {briefing?.demoMode && (
              <span className="mt-2 inline-flex rounded border border-amber-500/40 bg-amber-950/30 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-amber-300">
                DEMO
              </span>
            )}
            <p className="mt-1 text-sm text-muted-foreground">
              {new Date(date).toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Date
            <input
              type="date"
              value={dateInput}
              onChange={(event) => onDateChange(event.target.value)}
              className="rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
            />
          </label>
        </div>

        <GenreFilterBar
          selected={selectedGenres}
          onToggle={onToggleGenre}
          className="max-w-full"
        />
        <p className="hidden text-[11px] text-muted-foreground sm:block">
          j / k navigate · b save · g then b open Saved
        </p>
      </header>

      <KeyboardShortcuts onNavigate={onNavigate} onBookmark={onBookmark} />

      {briefing.total === 0 ? (
        <EmptyState date={date} />
      ) : visible.all.length === 0 ? (
        <FilterEmptyState onClear={() => onToggleGenre('__all__')} />
      ) : (
        <>
          <BriefingHero article={visible.deepCut} focused={focusedKey === (visible.deepCut ? articleKey(visible.deepCut) : '')} />

          <BriefingList
            title="Deep cuts"
            subtitle="Ranked by combined obscurity + insight"
            articles={visible.deepCuts}
            focusedKey={focusedKey}
          />

          <MainstreamLayer
            articles={visible.mainstream}
            focusedKey={focusedKey}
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

function EmptyState({ date }: { date: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-10 text-center md:p-14">
      <h2 className="font-serif text-lg font-bold text-foreground">
        No stories for {date}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Try another date, or clear the genre filters.
      </p>
      <Link
        href="/briefings"
        className="mt-6 inline-block text-sm font-medium text-primary hover:text-primary/80"
      >
        View today
      </Link>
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
