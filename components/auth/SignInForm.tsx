'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import { authErrorMessage } from '@/lib/authErrors'
import { isValidEmail, normalizeEmail } from '@/lib/validateEmail'
import GoogleButton from './GoogleButton'

const inputClass =
  'w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2.5 font-mono text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none'

const SignInForm = () => {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!isValidEmail(email)) {
      setError('Enter a valid email address.')
      return
    }

    setBusy(true)
    const { error: signInError } = await authClient.signIn.email({
      email: normalizeEmail(email),
      password,
      callbackURL: `${window.location.origin}/`,
    })
    setBusy(false)

    if (signInError) {
      setError(authErrorMessage(signInError.code))
      return
    }

    router.push('/')
    router.refresh()
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      <GoogleButton />
      <p className="font-mono text-xs text-zinc-500">OR</p>
      <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3">
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="EMAIL"
          autoComplete="email"
          className={inputClass}
          aria-label="Email"
        />
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="PASSWORD"
          autoComplete="current-password"
          className={inputClass}
          aria-label="Password"
        />
        {error && <p className="font-mono text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-cyan-400 px-4 py-2.5 font-mono text-sm font-bold text-black transition-colors hover:bg-cyan-300 disabled:opacity-50"
        >
          {busy ? 'SIGNING IN...' : 'SIGN IN'}
        </button>
      </form>
      <div className="flex flex-col items-center gap-1 font-mono text-xs text-zinc-400">
        <span>
          NO ACCOUNT?{' '}
          <Link href="/sign-up" className="text-cyan-300 hover:text-cyan-200">
            SIGN UP
          </Link>
        </span>
        <span className="max-w-xs text-center">
          New here? Sign up with your email and an admin will review your request.
        </span>
      </div>
    </div>
  )
}

export default SignInForm
