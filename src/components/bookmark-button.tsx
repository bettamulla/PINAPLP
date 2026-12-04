'use client'

import * as React from 'react'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useBookmarks } from '@/components/bookmarks-provider'

interface BookmarkButtonProps {
  articleId: string
  className?: string
  size?: 'sm' | 'default'
}

export function BookmarkButton({
  articleId,
  className,
  size = 'default',
}: BookmarkButtonProps) {
  const { isSaved, toggle } = useBookmarks()
  const saved = isSaved(articleId)

  return (
    <Button
      type="button"
      variant="ghost"
      size={size}
      onClick={() => toggle(articleId)}
      className={cn('hover:bg-primary/10', className)}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from Saved' : 'Save article'}
      title={saved ? 'Remove from Saved (b)' : 'Save article (b)'}
    >
      {saved ? (
        <BookmarkCheck className="h-4 w-4 fill-current" aria-hidden="true" />
      ) : (
        <Bookmark className="h-4 w-4" aria-hidden="true" />
      )}
    </Button>
  )
}
