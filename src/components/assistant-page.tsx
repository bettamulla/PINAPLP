'use client'

import * as React from 'react'
import { formatRelative } from '@/lib/utils'
import { Plus, Search, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'

const quickPrompts = [
  { label: 'New chat', icon: <Plus className="h-4 w-4" /> },
  { label: 'Search', icon: <Search className="h-4 w-4" /> },
  { label: 'Settings', icon: <Settings className="h-4 w-4" /> },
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

function AssistantPage() {
  return (
    <div>
      {mockConversations.map((conv) => (
        <div key={conv.id} className="border-b pb-4 mb-4">
          <h2 className="text-lg font-medium">{conv.title}</h2>
          <p className="text-sm text-muted-foreground">{formatRelative(conv.updatedAt)}</p>
          <ul>
            {conv.messages.map((msg) => (
              <li key={msg.createdAt} className="mt-2">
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
      {quickPrompts.map((qp, i) => (
        <Button
          key={i}
          variant="ghost"
          className="w-full justify-start gap-2 h-10 px-3"
          onClick={() => onQuickPrompt(qp.prompt)}
        >
          <qp.icon className="h-4 w-4" />
          <span className="text-sm truncate">{qp.label}</span>
        </Button>
      ))}
    </div>
  )
}