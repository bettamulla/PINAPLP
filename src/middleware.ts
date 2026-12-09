// Auth disabled: this tool is not being shipped; keep all routes accessible.
export default function middleware() {
  return undefined
}

export const config = {
  matcher: ['/((?!.+\\.[\\w]+$|_next).*)', '/', '/(api|trpc)(.*)'],
}
