export const SIGN_IN_URL = '/sign-in'
export const SIGN_UP_URL = '/sign-up'
const PUBLIC_PATHS = [
  SIGN_IN_URL,
  SIGN_UP_URL,
  '/manifest.json',
  // Better Auth handler paths (sign up, sign in, Google callback, ...)
  '/api/auth',
  // Invoked by Vercel Schedules, which has no signed-in user
  '/api/cron',
]

/** Paths reachable signed out. Everything else needs a signed in user. */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

/** Optimistic session cookie check for the proxy gate (never the real check). */
export function hasSessionCookie(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false
  return cookieHeader
    .split(';')
    .some((part) => {
      const name = part.split('=')[0]?.trim() ?? ''
      return name === 'better-auth.session_token' || name === '__Secure-better-auth.session_token'
    })
}
