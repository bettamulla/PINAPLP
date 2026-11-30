'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

interface KeyboardShortcutsProps {
  onNavigate?: (direction: 'up' | 'down') => void
  onBookmark?: () => void
}

const CHORD_TIMEOUT_MS = 1200

export function KeyboardShortcuts({
  onNavigate,
  onBookmark,
}: KeyboardShortcutsProps) {
  const router = useRouter()
  const pendingG = React.useRef(false)
  const timeout = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(() => {
    const clearPending = () => {
      pendingG.current = false
      if (timeout.current) {
        clearTimeout(timeout.current)
        timeout.current = null
      }
    }

    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return
      }

      if (pendingG.current) {
        if (event.key === 'b') {
          event.preventDefault()
          clearPending()
          router.push('/saved')
          return
        }
        clearPending()
      }

      switch (event.key) {
        case 'j':
        case 'ArrowDown':
          event.preventDefault()
          onNavigate?.('down')
          break
        case 'k':
        case 'ArrowUp':
          event.preventDefault()
          onNavigate?.('up')
          break
        case 'b':
          event.preventDefault()
          onBookmark?.()
          break
        case 'g':
          pendingG.current = true
          timeout.current = setTimeout(clearPending, CHORD_TIMEOUT_MS)
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('keydown', handleKey)
      clearPending()
    }
  }, [router, onNavigate, onBookmark])

  return null
}
