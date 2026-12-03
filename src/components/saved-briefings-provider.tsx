'use client'

import * as React from 'react'
import { toast } from '@/hooks/use-toast'

const STORAGE_KEY = 'signal:saved-briefings'

export interface SavedBriefing {
  id: string
  date: string
  label: string
  savedAt: string
  articleKeys: string[]
}

interface SavedBriefingsContextValue {
  savedBriefings: SavedBriefing[]
  saveBriefing: (briefing: Omit<SavedBriefing, 'id' | 'savedAt'>) => void
  removeBriefing: (id: string) => void
}

const SavedBriefingsContext = React.createContext<SavedBriefingsContextValue | null>(null)

export function SavedBriefingsProvider({ children }: { children: React.ReactNode }) {
  const [savedBriefings, setSavedBriefings] = React.useState<SavedBriefing[]>([])

  React.useEffect(() => {
    setSavedBriefings(load())
  }, [])

  const saveBriefing = React.useCallback((briefing: Omit<SavedBriefing, 'id' | 'savedAt'>) => {
    const next: SavedBriefing = {
      ...briefing,
      id: `${briefing.date}-${Date.now()}`,
      savedAt: new Date().toISOString(),
    }
    setSavedBriefings((prev) => {
      const updated = [next, ...prev]
      persist(updated)
      return updated
    })
    toast({ title: 'Briefing saved' })
  }, [])

  const removeBriefing = React.useCallback((id: string) => {
    setSavedBriefings((prev) => {
      const updated = prev.filter((b) => b.id !== id)
      persist(updated)
      return updated
    })
    toast({ title: 'Saved briefing removed' })
  }, [])

  return (
    <SavedBriefingsContext.Provider value={{ savedBriefings, saveBriefing, removeBriefing }}>
      {children}
    </SavedBriefingsContext.Provider>
  )
}

function load(): SavedBriefing[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persist(items: SavedBriefing[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // ignore
  }
}

export function useSavedBriefings() {
  const ctx = React.useContext(SavedBriefingsContext)
  if (!ctx) throw new Error('useSavedBriefings must be used within SavedBriefingsProvider')
  return ctx
}
