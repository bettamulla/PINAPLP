import type { NextFetchEvent, NextRequest } from 'next/server'

// Skip auth unless real Clerk keys are configured. Placeholder/missing values
// crash Clerk's key parser at import time and break deployments (e.g. Vercel).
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
  if (!hasClerkKeys) return undefined

  const { authMiddleware } = await import('@clerk/nextjs/server')
  return authMiddleware({
    publicRoutes: [
      '/',
      '/briefings(.*)',
      '/saved(.*)',
      '/saved-briefings(.*)',
      '/api/webhooks(.*)',
      '/api/briefings(.*)',
      '/api/saved(.*)',
      '/api/cron(.*)',
    ],
    ignoredRoutes: ['/api/webhooks(.*)'],
  })(request, event)
}

export const config = {
  matcher: ['/((?!.+\\.[\\w]+$|_next).*)', '/', '/(api|trpc)(.*)'],
}
