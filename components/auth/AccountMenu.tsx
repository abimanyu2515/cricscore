'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authClient, useSession } from '@/lib/auth-client'

/**
 * Own account menu replacing the old user button: shows the signed in user
 * and a sign out action. Hiding controls only; the server enforces access.
 */
const AccountMenu = () => {
  const router = useRouter()
  const { data: session } = useSession()
  const [open, setOpen] = useState(false)

  if (!session?.user) return null

  const user = session.user
  const initial = user.name?.trim().charAt(0).toUpperCase() || '?'

  const handleSignOut = async () => {
    setOpen(false)
    await authClient.signOut()
    router.push('/sign-in')
    router.refresh()
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-600 bg-zinc-900 font-mono text-sm text-white transition-colors hover:border-cyan-400"
      >
        {initial}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-56 rounded-lg border border-zinc-700 bg-zinc-900 p-4 font-mono text-sm shadow-lg">
          <p className="truncate text-white">{user.name}</p>
          <p className="truncate pb-3 text-xs text-zinc-500">{user.email}</p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full rounded-md border border-zinc-700 px-3 py-2 text-xs text-zinc-300 transition-colors hover:border-red-400 hover:text-red-400"
          >
            SIGN OUT
          </button>
        </div>
      )}
    </div>
  )
}

export default AccountMenu
