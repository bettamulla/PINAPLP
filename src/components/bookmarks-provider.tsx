'use client'

import * as React from 'react'
import { toast } from '@/hooks/use-toast'

const STORAGE_KEY = 'signal:bookmarks'

interface BookmarksContextValue {
  saved: Set<string>
  isSaved: (id: string) => boolean
  toggle: (id: string) => void
}

const BookmarksContext = React.createContext<BookmarksContextValue | null>(null)

export function BookmarksProvider({ children }: { children: React.ReactNode }) {
  // Start empty on both server and client, then hydrate from localStorage in an
  // effect so the bookmark icons never cause a hydration mismatch.
  const [saved, setSaved] = React.useState<Set<string>>(() => new Set())

  React.useEffect(() => {
    setSaved(load())
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setSaved(load())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const isSaved = React.useCallback((id: string) => saved.has(id), [saved])

  const toggle = React.useCallback(
    (id: string) => {
      const next = new Set(saved)
      if (next.has(id)) {
        next.delete(id)
        toast({ title: 'Removed from Saved' })
      } else {
        next.add(id)
        toast({ title: 'Saved to commonplace book' })
      }
      setSaved(next)
      persist(next)
    },
    [saved],
  )

  return (
    <BookmarksContext.Provider value={{ saved, isSaved, toggle }}>
      {children}
    </BookmarksContext.Provider>
  )
}

function load(): Set<string> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

function persist(ids: Set<string>) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(ids)))
  } catch {
    // Storage can be unavailable or full; bookmarks still work for this session.
  }
}

export function useBookmarks() {
  const ctx = React.useContext(BookmarksContext)
  if (!ctx) throw new Error('useBookmarks must be used within BookmarksProvider')
  return ctx
}
