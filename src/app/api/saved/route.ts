import { NextResponse } from 'next/server'
import { getSavedDb } from '@/lib/queries/briefing-db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const ids = new URL(request.url).searchParams.getAll('id').slice(0, 100)

  try {
    const articles = await getSavedDb({ savedIds: ids })
    return NextResponse.json({ articles })
  } catch (error) {
    console.error('saved article query failed:', error)
    const detail = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ error: 'saved articles unavailable', detail }, { status: 500 })
  }
}
