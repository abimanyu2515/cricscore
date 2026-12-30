import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { isPublicPath, hasSessionCookie, SIGN_IN_URL } from '@/lib/authRoutes'

// Deny by default: every path needs a signed-in user unless it is listed as
// public in lib/authRoutes.ts. This proxy only makes an optimistic cookie
// check; route handlers and server pages make the real session and role
// checks through lib/auth.ts.
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (isPublicPath(pathname)) return NextResponse.next()

  if (hasSessionCookie(request.headers.get('cookie'))) return NextResponse.next()

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Not signed in', code: 'NOT_SIGNED_IN' }, { status: 401 })
  }

  const signIn = new URL(SIGN_IN_URL, request.url)
  return NextResponse.redirect(signIn)
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
