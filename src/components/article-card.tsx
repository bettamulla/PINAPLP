'use client'

import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ImpactBadge } from '@/components/impact-badge'
import { BookmarkButton } from '@/components/bookmark-button'
import { articleKey, type ArticleView } from '@/lib/queries/types'

interface ArticleCardProps {
  article: ArticleView
  variant?: 'default' | 'compact'
  focused?: boolean
  suggested?: boolean
  className?: string
}

export function ArticleCard({
  article,
  variant = 'default',
  focused = false,
  suggested = false,
  className,
}: ArticleCardProps) {
  const key = articleKey(article)
  const date = article.publishedAt ? new Date(article.publishedAt) : null
  const dateStr = date
    ? date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—'
  const score = (article.obscurity ?? 0) + (article.insight ?? 0)
  const showScore = article.tier !== 'mainstream' && (article.obscurity !== null || article.insight !== null)
  const isCompact = variant === 'compact'

  return (
    <article
      id={key}
      className={cn(
        'group scroll-mt-6 rounded-xl border bg-card transition-all',
        focused
          ? 'border-primary/70 ring-1 ring-primary/40'
          : 'border-border/50 hover:border-border hover:bg-card/80',
        isCompact ? 'p-3' : 'p-5',
        className,
      )}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant="secondary"
            className="text-[10px] uppercase tracking-wider"
          >
            {article.tier.replace('_', ' ')}
          </Badge>
          <Badge
            variant="outline"
            className="border-border/60 text-[10px] uppercase tracking-wider"
          >
            {article.genre ?? '—'}
          </Badge>
          <ImpactBadge impactType={article.impactType} />
          {suggested && <Badge variant="outline" className="border-primary/40 text-[10px] uppercase tracking-wider text-primary">Related</Badge>}
          {showScore && (
            <span className="ml-auto font-mono text-[10px] text-muted-foreground">
              {score}
            </span>
          )}
        </div>

        <div
          className={cn(
            'font-serif font-bold leading-tight',
            isCompact ? 'text-base' : 'text-lg',
          )}
        >
          {article.url ? (
            <Link
              href={article.url}
              className="text-foreground transition-colors hover:text-primary"
            >
              {article.title}
            </Link>
          ) : (
            <span className="text-muted-foreground">{article.title}</span>
          )}
        </div>

        <p
          className={cn(
            'leading-relaxed text-muted-foreground',
            isCompact ? 'text-xs' : 'text-sm',
          )}
        >
          {article.impactLine ?? '—'}
        </p>

        {!isCompact && article.summary && (
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground/80">
            {article.summary}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-border/40 pt-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{article.source ?? '—'}</span>
            <span aria-hidden="true">·</span>
            <time>{dateStr}</time>
          </div>
          <BookmarkButton articleId={key} size="sm" />
        </div>
      </div>
    </article>
  )
}
