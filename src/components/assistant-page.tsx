'use client'

import * as React from 'react'
import { formatRelative } from '@/lib/utils'
import { Plus, Search, Settings, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

const quickPrompts: Array<{ label: string; icon: LucideIcon; prompt: string }> = [
  { label: 'New chat', icon: Plus, prompt: 'Start a new conversation.' },
  { label: 'Search', icon: Search, prompt: 'Search my saved articles and briefings.' },
  { label: 'Settings', icon: Settings, prompt: 'Open assistant settings.' },
]

const mockConversations = [
  {
    id: '1',
    title: 'EU AI Act implications for startups',
    contextType: 'storyline',
    contextId: '2',
    updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    messages: [
      { role: 'user', content: 'What are the key compliance deadlines for the EU AI Act?', createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
      { role: 'assistant', content: 'The EU AI Act has phased implementation...', createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000 + 5000) },
    ],
  },
  {
    id: '2',
    title: 'Fed policy analysis',
    contextType: 'briefing',
    contextId: '1',
    updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
    messages: [
      { role: 'user', content: 'Explain the dot plot shift', createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) },
    ],
  },
  {
    id: '3',
    title: 'China property market outlook',
    contextType: 'article',
    contextId: '4',
    updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    messages: [],
  },
  {
    id: '4',
    title: 'Flashcard review strategy',
    contextType: 'general',
    updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    messages: [],
  },
]

export function AssistantPage() {
  const [draftPrompt, setDraftPrompt] = React.useState('')

  return (
    <div>
      <QuickPrompts onQuickPrompt={setDraftPrompt} />
      <label className="my-4 block">
        <span className="mb-2 block text-sm font-medium">Ask SIGNAL</span>
        <input
          aria-label="Assistant prompt"
          className="w-full rounded border bg-background px-3 py-2"
          value={draftPrompt}
          onChange={(event) => setDraftPrompt(event.target.value)}
        />
      </label>
      {mockConversations.map((conv) => (
        <div key={conv.id} className="border-b pb-4 mb-4">
          <h2 className="text-lg font-medium">{conv.title}</h2>
          <p className="text-sm text-muted-foreground">{formatRelative(conv.updatedAt)}</p>
          <ul>
            {conv.messages.map((msg) => (
              <li key={`${msg.role}-${msg.createdAt.toISOString()}`} className="mt-2">
                <strong>{msg.role}:</strong> {msg.content}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function QuickPrompts({ onQuickPrompt }: { onQuickPrompt: (prompt: string) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground px-2">Quick actions</p>
      {quickPrompts.map((qp) => {
        const Icon = qp.icon
        return (
        <Button
          key={qp.label}
          variant="ghost"
          className="w-full justify-start gap-2 h-10 px-3"
          onClick={() => onQuickPrompt(qp.prompt)}
        >
          <Icon className="h-4 w-4" />
          <span className="text-sm truncate">{qp.label}</span>
        </Button>
        )
      })}
    </div>
  )
}
