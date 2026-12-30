'use client'

import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

/** Signs the current user out and returns to the sign in page. */
const SignOutButton = ({ className = '' }: { className?: string }) => {
  const router = useRouter()

  const handleSignOut = async () => {
    await authClient.signOut()
    router.push('/sign-in')
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={() => void handleSignOut()}
      className={`rounded-md border border-zinc-700 px-4 py-2.5 font-mono text-sm text-zinc-300 transition-colors hover:border-red-400 hover:text-red-400 ${className}`}
    >
      SIGN OUT
    </button>
  )
}

export default SignOutButton
