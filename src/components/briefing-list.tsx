'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { ArticleCard } from '@/components/article-card'
import { articleKey, type ArticleView } from '@/lib/queries/types'

interface BriefingListProps {
  title: string
  subtitle: string
  articles: ArticleView[]
  focusedKey?: string
  suggestedKeys?: Set<string>
  variant?: 'default' | 'compact'
  className?: string
}

export function BriefingList({
  title,
  subtitle,
  articles,
  focusedKey,
  suggestedKeys,
  variant = 'default',
  className,
}: BriefingListProps) {
  if (articles.length === 0) return null

  return (
    <section className={cn('mt-10 space-y-4', className)}>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="font-serif text-lg font-bold tracking-tight text-foreground">
          {title}
        </h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <div className="space-y-3">
        {articles.map((article) => (
          <ArticleCard
            key={articleKey(article)}
            article={article}
            variant={variant}
            focused={focusedKey === articleKey(article)}
            suggested={suggestedKeys?.has(articleKey(article))}
          />
        ))}
      </div>
    </section>
  )
}
