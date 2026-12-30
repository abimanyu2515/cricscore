'use client'

import { useSession } from '@/lib/auth-client'

/** For hiding admin controls only. The server enforces access in lib/auth.ts. */
export function useIsAdmin(): boolean {
  const { data: session } = useSession()
  const user: unknown = session?.user
  return (
    typeof user === 'object' &&
    user !== null &&
    'role' in user &&
    (user as { role: unknown }).role === 'admin'
  )
}
