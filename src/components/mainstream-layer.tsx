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
  className?: string
}

const COLLAPSED_COUNT = 2

export function MainstreamLayer({
  articles,
  focusedKey,
  className,
}: MainstreamLayerProps) {
  const [expanded, setExpanded] = React.useState(false)
  const hasMore = articles.length > COLLAPSED_COUNT
  const visible = expanded ? articles : articles.slice(0, COLLAPSED_COUNT)

  if (articles.length === 0) return null

  return (
    <section className={cn('mt-10 space-y-3', className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-2">
          <h2 className="font-serif text-lg font-bold tracking-tight text-foreground">
            Mainstream layer
          </h2>
          <span className="text-xs text-muted-foreground">
            {articles.length} stor{articles.length === 1 ? 'y' : 'ies'}
          </span>
        </div>
        {hasMore && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((value) => !value)}
            className="-ml-2 text-xs text-muted-foreground hover:text-foreground"
            aria-expanded={expanded}
          >
            {expanded ? (
              <>
                <ChevronUp className="mr-1 h-3 w-3" aria-hidden="true" />
                Collapse
              </>
            ) : (
              <>
                <ChevronDown className="mr-1 h-3 w-3" aria-hidden="true" />
                Expand ({articles.length - COLLAPSED_COUNT} more)
              </>
            )}
          </Button>
        )}
      </div>
      <div className="space-y-2 opacity-90">
        {visible.map((article) => (
          <ArticleCard
            key={articleKey(article)}
            article={article}
            variant="compact"
            focused={focusedKey === articleKey(article)}
          />
        ))}
      </div>
    </section>
  )
}
