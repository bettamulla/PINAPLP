'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSavedBriefings } from '@/components/saved-briefings-provider'

export default function SavedBriefingsPage() {
  const { savedBriefings, removeBriefing } = useSavedBriefings()

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:py-12">
      <header className="mb-8 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Link href="/briefings" className="font-serif text-sm font-bold tracking-[0.2em] text-primary">SIGNAL</Link>
          <Link href="/briefings" className="text-xs text-muted-foreground hover:text-foreground">Briefing</Link>
        </div>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground">Saved briefings</h1>
        <p className="text-sm text-muted-foreground">{savedBriefings.length} saved briefing{savedBriefings.length === 1 ? '' : 's'}</p>
      </header>

      {savedBriefings.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center">
          <h2 className="font-serif text-lg font-bold text-foreground">No saved briefings yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">Save a briefing from the main feed to return to it later.</p>
          <Link href="/briefings" className="mt-6 inline-block text-sm font-medium text-primary hover:text-primary/80">Open briefing</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {savedBriefings.map((b) => (
            <div key={b.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">{new Date(b.savedAt).toLocaleString()}</p>
                  <h2 className="mt-1 font-serif text-lg font-bold text-foreground">{b.label || `Briefing ${b.date}`}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{b.articleKeys.length} articles · {b.date === 'all' ? 'All fixtures' : b.date}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <Link href={`/briefings?saved=${encodeURIComponent(b.id)}`} className="text-sm font-medium text-primary hover:text-primary/80">Open</Link>
                <button type="button" onClick={() => removeBriefing(b.id)} className="text-sm text-muted-foreground hover:text-foreground">Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
