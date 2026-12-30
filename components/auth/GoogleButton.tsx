'use client'

import { useState } from 'react'
import { authClient } from '@/lib/auth-client'

/** Google sign in button shared by the sign in and sign up forms. */
const GoogleButton = () => {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleGoogle = async () => {
    setError(null)
    setBusy(true)
    try {
      const { error: signInError } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}/`,
        errorCallbackURL: `${window.location.origin}/sign-up`,
      })
      if (signInError) {
        setError('Sign in failed. Try again.')
      }
    } catch {
      setError('Sign in failed. Try again.')
    } finally {
      setBusy(false)
    }
    // On success the browser leaves for Google and comes back signed in.
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => void handleGoogle()}
        disabled={busy}
        className="min-h-11 w-full rounded-md border border-zinc-500 bg-zinc-900 px-4 py-2.5 font-mono text-sm text-white transition-colors hover:border-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-50"
      >
        {busy ? 'REDIRECTING...' : 'CONTINUE WITH GOOGLE'}
      </button>
      {error && (
        <p role="alert" className="pt-2 text-center font-mono text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  )
}

export default GoogleButton
