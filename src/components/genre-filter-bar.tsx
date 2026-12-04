'use client'

import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'
import { CircleCheck, X } from 'lucide-react'
import { GENRES, type Genre } from '@/lib/queries/types'

export type GenreToggle = Genre | '__all__'

interface GenreFilterBarProps {
  selected: Genre[]
  onToggle: (genre: GenreToggle) => void
  className?: string
}

function isGenre(value: string): value is Genre {
  return (GENRES as readonly string[]).includes(value)
}

export function GenreFilterBar({
  selected,
  onToggle,
  className,
}: GenreFilterBarProps) {
  const selectedSet = new Set(selected)
  const isAll = selected.length === GENRES.length

  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      <button
        type="button"
        onClick={() => onToggle('__all__')}
        className={cn(
          'flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
          isAll
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground',
        )}
        aria-pressed={isAll}
      >
        {isAll ? <X className="h-3 w-3" aria-hidden="true" /> : null}
        {isAll ? 'Clear' : 'All genres'}
      </button>
      {GENRES.map((genre) => {
        const active = selectedSet.has(genre)
        return (
          <button
            key={genre}
            type="button"
            onClick={() => onToggle(genre)}
            className={cn(
              'flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
            aria-pressed={active}
          >
            {active ? (
              <CircleCheck className="h-3 w-3 fill-current" aria-hidden="true" />
            ) : null}
            {genre}
          </button>
        )
      })}
    </div>
  )
}

/** URL-synced multi-genre filter using repeatable `?genre=` params. */
export function GenreFilterBarSync({ className }: { className?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const selected = React.useMemo<Genre[]>(
    () => searchParams.getAll('genre').filter(isGenre),
    [searchParams],
  )

  const handleToggle = React.useCallback(
    (genre: GenreToggle) => {
      const params = new URLSearchParams(searchParams.toString())
      if (genre === '__all__') {
        params.delete('genre')
        if (selected.length !== GENRES.length) {
          GENRES.forEach((g) => params.append('genre', g))
        }
      } else if (selected.includes(genre)) {
        params.delete('genre')
        selected
          .filter((g) => g !== genre)
          .forEach((g) => params.append('genre', g))
      } else {
        params.append('genre', genre)
      }
      router.push(`${pathname}?${params.toString()}`, { scroll: false })
    },
    [pathname, router, searchParams, selected],
  )

  return (
    <GenreFilterBar
      selected={selected}
      onToggle={handleToggle}
      className={className}
    />
  )
}
