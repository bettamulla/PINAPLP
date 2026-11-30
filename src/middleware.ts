import type { NextFetchEvent, NextRequest } from 'next/server'

// Skip auth in development unless real Clerk keys are configured. Placeholder
// values in .env are not valid keys and crash Clerk's key parser at import time.
const isDev = process.env.NODE_ENV === 'development'
const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
const secretKey = process.env.CLERK_SECRET_KEY
const hasClerkKeys = Boolean(
  publishableKey?.startsWith('pk_') &&
    publishableKey.length > 20 &&
    secretKey?.startsWith('sk_') &&
    secretKey.length > 20,
)

export default async function middleware(
  request: NextRequest,
  event: NextFetchEvent,
) {
  if (isDev && !hasClerkKeys) return undefined

  const { authMiddleware } = await import('@clerk/nextjs/server')
  return authMiddleware({
    publicRoutes: ['/', '/api/webhooks(.*)'],
    ignoredRoutes: ['/api/webhooks(.*)'],
  })(request, event)
}

export const config = {
  matcher: ['/((?!.+\\.[\\w]+$|_next).*)', '/', '/(api|trpc)(.*)'],
}
