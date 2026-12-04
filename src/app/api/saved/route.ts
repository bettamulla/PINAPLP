import { NextResponse } from 'next/server'
import { getSaved } from '@/lib/queries/briefing'
import { getSavedDb } from '@/lib/queries/briefing-db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const ids = new URL(request.url).searchParams.getAll('id').slice(0, 100)

  try {
    const demoMode = process.env.DEMO_MODE === 'true'
    const articles = demoMode
      ? await getSaved({ savedIds: ids })
      : await getSavedDb({ savedIds: ids })
    return NextResponse.json({
      articles,
      demoMode,
    })
  } catch (error) {
    console.error('saved article query failed:', error)
    return NextResponse.json({ error: 'saved articles unavailable' }, { status: 500 })
  }
}
