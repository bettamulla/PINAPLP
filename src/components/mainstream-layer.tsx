'use client'

import * as React from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ArticleCard } from '@/components/article-card'
import { articleKey, type ArticleView } from '@/lib/queries/types'

interface MainstreamLayerProps {
  articles: ArticleView[]
  focusedKey?: string
  suggestedKeys?: Set<string>
  className?: string
}

export function MainstreamLayer({
  articles,
  focusedKey,
  suggestedKeys,
  className,
}: MainstreamLayerProps) {
  const [expanded, setExpanded] = React.useState(false)
  if (articles.length === 0) return null

  return (
    <section className={cn('mt-10 space-y-3', className)}>
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-border/50 bg-card/60 px-4 py-3 text-left transition-colors hover:border-border hover:bg-card"
          aria-expanded={false}
        >
          <span className="shrink-0 font-serif text-sm font-bold text-foreground">
            Mainstream
          </span>
          <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
            {articles.length} headlines
          </span>
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {articles[0].title}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Expand mainstream headlines</span>
        </button>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline gap-2">
              <h2 className="font-serif text-lg font-bold tracking-tight text-foreground">
                Mainstream layer
              </h2>
              <span className="text-xs text-muted-foreground">
                {articles.length} stor{articles.length === 1 ? 'y' : 'ies'}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setExpanded(false)}
              className="-ml-2 text-xs text-muted-foreground hover:text-foreground"
              aria-expanded={true}
            >
              <ChevronUp className="mr-1 h-3 w-3" aria-hidden="true" />
              Collapse
            </Button>
          </div>
          <div className="space-y-2 opacity-90">
            {articles.map((article) => (
              <ArticleCard
                key={articleKey(article)}
                article={article}
                variant="compact"
                focused={focusedKey === articleKey(article)}
                suggested={suggestedKeys?.has(articleKey(article))}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
