'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ImpactBadge } from '@/components/impact-badge'
import { BookmarkButton } from '@/components/bookmark-button'
import { articleKey, type ArticleView } from '@/lib/queries/types'

interface BriefingHeroProps {
  article: ArticleView | null
  focused?: boolean
  suggested?: boolean
}

export function BriefingHero({ article, focused = false, suggested = false }: BriefingHeroProps) {
  if (!article) return null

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

  return (
    <section
      id={key}
      className={cn(
        'scroll-mt-6 rounded-2xl border bg-card p-6 transition-all md:p-8',
        focused
          ? 'border-primary/70 ring-1 ring-primary/40'
          : 'border-border/70',
      )}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex-1">
          <div className="mb-3 flex items-center gap-2">
            <Badge
              variant="secondary"
              className="text-[10px] uppercase tracking-wider"
            >
              Deep cut
            </Badge>
            <span className="font-mono text-[10px] text-muted-foreground">
              Score {score}
            </span>
          </div>

          <h2 className="font-serif text-3xl font-bold leading-tight tracking-tight text-foreground md:text-4xl">
            {article.url ? (
              <Link
                href={article.url}
                className="transition-colors hover:text-primary"
              >
                {article.title}
              </Link>
            ) : (
              article.title
            )}
          </h2>

          {article.scoreReason && (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {article.scoreReason}
            </p>
          )}
        </div>

        <div className="flex w-full flex-col gap-4 lg:w-80">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="border-border/60 text-[10px] uppercase tracking-wider"
            >
              {article.genre ?? '—'}
            </Badge>
            <ImpactBadge impactType={article.impactType} />
            {suggested && <Badge variant="outline" className="border-primary/40 text-[10px] uppercase tracking-wider text-primary">Related</Badge>}
          </div>

          <blockquote className="border-l-2 border-primary pl-4 text-lg italic leading-relaxed text-foreground">
            {article.impactLine ?? '—'}
          </blockquote>

          <div className="flex items-center justify-between gap-3 border-t border-border/40 pt-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{article.source ?? '—'}</span>
              <span aria-hidden="true">·</span>
              <time>{dateStr}</time>
            </div>
            <BookmarkButton articleId={key} size="sm" />
          </div>
        </div>
      </div>

      {article.summary && (
        <div className="mt-6 border-t border-border/40 pt-6">
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {article.summary}
          </p>
        </div>
      )}

      {article.url && (
        <Link
          href={article.url}
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary/80"
        >
          Read the source
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  )
}
