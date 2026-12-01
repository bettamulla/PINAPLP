import { NextResponse } from 'next/server'

function retired(): Response {
  return NextResponse.json(
    { error: 'Inngest is not configured. Use the Vercel Cron routes instead.' },
    { status: 410 },
  )
}

export async function GET(): Promise<Response> {
  return retired()
}

export async function POST(): Promise<Response> {
  return retired()
}

export async function PUT(): Promise<Response> {
  return retired()
}
