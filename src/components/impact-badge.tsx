'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

const impactColors: Record<string, string> = {
  Money: 'text-amber-400 border-amber-500/30 bg-amber-900/20',
  Opportunity: 'text-emerald-400 border-emerald-500/30 bg-emerald-900/20',
  Risk: 'text-rose-400 border-rose-500/30 bg-rose-900/20',
  Knowledge: 'text-blue-400 border-blue-500/30 bg-blue-900/20',
  Curiosity: 'text-violet-400 border-violet-500/30 bg-violet-900/20',
}

interface ImpactBadgeProps {
  impactType: string | null
  className?: string
}

export function ImpactBadge({ impactType, className }: ImpactBadgeProps) {
  const color =
    impactType && impactColors[impactType]
      ? impactColors[impactType]
      : 'text-muted-foreground border-muted/40 bg-muted/30'

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium',
        color,
        className,
      )}
    >
      {impactType ?? '—'}
    </span>
  )
}
