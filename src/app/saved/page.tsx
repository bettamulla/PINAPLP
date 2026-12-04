'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { GENRES, articleKey, type ArticleView, type Genre } from '@/lib/queries/types'
import { ArticleCard } from '@/components/article-card'
import { GenreFilterBarSync } from '@/components/genre-filter-bar'
import { useBookmarks } from '@/components/bookmarks-provider'

interface SavedResponse {
  articles: ArticleView[]
  demoMode: boolean
}

export default function SavedPage() {
  return (
    <React.Suspense fallback={<SavedSkeleton />}>
      <SavedPageContent />
    </React.Suspense>
  )
}

function SavedPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { saved } = useBookmarks()

  const savedIds = React.useMemo(() => Array.from(saved), [saved])
  const selectedGenres = React.useMemo<Genre[]>(
    () =>
      searchParams
        .getAll('genre')
        .filter((genre): genre is Genre =>
          (GENRES as readonly string[]).includes(genre),
        ),
    [searchParams],
  )
  const dateFilter = searchParams.get('date') ?? ''

  const [articles, setArticles] = React.useState<ArticleView[]>([])
  const [loading, setLoading] = React.useState(true)
  const [demoMode, setDemoMode] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    if (savedIds.length === 0) {
      setArticles([])
      setLoading(false)
      setDemoMode(false)
      return () => {
        cancelled = true
      }
    }

    setLoading(true)
    const params = new URLSearchParams()
    savedIds.forEach((id) => params.append('id', id))
    fetch(`/api/saved?${params.toString()}`, { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Saved articles request failed')
        const result: SavedResponse = await response.json()
        return result
      })
      .then((result) => {
        if (!cancelled) {
          setArticles(
            [...result.articles].sort((a, b) =>
              (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''),
            ),
          )
          setDemoMode(result.demoMode)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setArticles([])
          setDemoMode(false)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [savedIds])

  const visible = React.useMemo(
    () =>
      articles.filter((article) => {
        if (
          selectedGenres.length > 0 &&
          (article.genre === null || !selectedGenres.includes(article.genre))
        ) {
          return false
        }
        if (dateFilter && article.publishedAt?.slice(0, 10) !== dateFilter) {
          return false
        }
        return true
      }),
    [articles, selectedGenres, dateFilter],
  )

  const onDateChange = React.useCallback(
    (value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) params.set('date', value)
      else params.delete('date')
      router.push(`/saved?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  const hasFilters = selectedGenres.length > 0 || Boolean(dateFilter)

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
                href="/briefings"
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                Briefing
              </Link>
            </div>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground">
              Saved
            </h1>
            {demoMode && (
              <span className="mt-2 inline-flex rounded border border-amber-500/40 bg-amber-950/30 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-amber-300">
                DEMO
              </span>
            )}
            <p className="mt-1 text-sm text-muted-foreground">
              {loading
                ? 'Loading commonplace book…'
                : `${visible.length} saved article${visible.length === 1 ? '' : 's'}`}
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Date
            <input
              type="date"
              value={dateFilter}
              onChange={(event) => onDateChange(event.target.value)}
              className="rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
            />
          </label>
        </div>
        <GenreFilterBarSync className="max-w-full" />
      </header>

      {loading ? (
        <SavedSkeleton />
      ) : savedIds.length === 0 ? (
        <SavedEmptyState />
      ) : visible.length === 0 ? (
        <FilteredEmptyState
          hasFilters={hasFilters}
          onClear={() => router.push('/saved')}
        />
      ) : (
        <div className="space-y-3">
          {visible.map((article) => (
            <ArticleCard key={articleKey(article)} article={article} />
          ))}
        </div>
      )}
    </div>
  )
}

function SavedSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 md:py-12">
      <div className="space-y-3">
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="h-8 w-40 animate-pulse rounded bg-muted" />
        <div className="h-6 w-full max-w-2xl animate-pulse rounded bg-muted" />
      </div>
      <div className="grid gap-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl border border-border bg-card"
          />
        ))}
      </div>
    </div>
  )
}

function SavedEmptyState() {
  return (
    <div className="rounded-2xl border border-border bg-card p-10 text-center md:p-14">
      <h2 className="font-serif text-lg font-bold text-foreground">
        Nothing saved yet
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Bookmark an article from the briefing to collect it here.
      </p>
      <Link
        href="/briefings"
        className="mt-6 inline-block text-sm font-medium text-primary hover:text-primary/80"
      >
        Open the briefing
      </Link>
    </div>
  )
}

function FilteredEmptyState({
  hasFilters,
  onClear,
}: {
  hasFilters: boolean
  onClear: () => void
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-10 text-center md:p-14">
      <h2 className="font-serif text-lg font-bold text-foreground">
        {hasFilters ? 'No saved stories match' : 'No saved stories'}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        {hasFilters
          ? 'Try a different genre or date.'
          : 'Bookmark an article from the briefing to collect it here.'}
      </p>
      {hasFilters && (
        <button
          type="button"
          onClick={onClear}
          className="mt-6 text-sm font-medium text-primary hover:text-primary/80"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
