import { NextResponse } from 'next/server'
import { getDailyBriefing } from '@/lib/queries/briefing'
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
    const demoMode = process.env.DEMO_MODE === 'true'
    const briefing = demoMode
      ? await getDailyBriefing(date)
      : await getDailyBriefingDb(date)
    return NextResponse.json({
      ...briefing,
      demoMode,
    })
  } catch (error) {
    console.error('briefing query failed:', error)
    return NextResponse.json({ error: 'briefing unavailable' }, { status: 500 })
  }
}
