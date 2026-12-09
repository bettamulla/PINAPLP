import { NextResponse } from 'next/server'
import { getDailyBriefingDb } from '@/lib/queries/briefing-db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const date = url.searchParams.get('date') ?? 'all'

  if (date !== 'all') {
    const parsedDate = new Date(`${date}T00:00:00.000Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date
    ) {
      return NextResponse.json({ error: 'date must use YYYY-MM-DD format or all' }, { status: 400 })
    }
  }

  try {
    const briefing = await getDailyBriefingDb(date)
    return NextResponse.json(briefing)
  } catch (error) {
    console.error('briefing query failed:', error)
    const detail = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ error: 'briefing unavailable', detail }, { status: 500 })
  }
}
