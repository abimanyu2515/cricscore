'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import { authErrorMessage } from '@/lib/authErrors'
import { isValidDisplayName, isValidEmail, normalizeEmail } from '@/lib/validateEmail'
import GoogleButton from './GoogleButton'

const inputClass =
  'w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2.5 font-mono text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none'

const SignUpForm = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const oauthError = searchParams.get('error')
  const [name, setName] = useState('')
  const [email, setEmail] = useState(() => searchParams.get('email') ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const oauthMessage =
    oauthError === 'ACCESS_NOT_APPROVED'
      ? 'Your access request was sent to the admin. You can sign in after it is approved.'
      : oauthError !== null
        ? 'Sign in failed. Try again.'
        : null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!isValidDisplayName(name)) {
      setError('Enter your name (1 to 80 characters).')
      return
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    const normalizedEmail = normalizeEmail(email)
    setBusy(true)
    const { error: signUpError } = await authClient.signUp.email({
      name: name.trim(),
      email: normalizedEmail,
      password,
      callbackURL: `${window.location.origin}/`,
    })
    setBusy(false)

    if (signUpError) {
      setError(authErrorMessage(signUpError.code))
      return
    }

    // No email confirmation step: the account is usable right away and
    // sign up signs the person in.
    router.push('/')
    router.refresh()
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4">
      {oauthMessage && (
        <p
          role={oauthError === 'ACCESS_NOT_APPROVED' ? 'status' : 'alert'}
          className={`w-full rounded-md border px-3 py-2 font-mono text-sm ${
            oauthError === 'ACCESS_NOT_APPROVED'
              ? 'border-emerald-700 bg-emerald-950/40 text-emerald-300'
              : 'border-red-800 bg-red-950/40 text-red-300'
          }`}
        >
          {oauthMessage}
        </p>
      )}
      <GoogleButton />
      <p className="font-mono text-xs text-zinc-500">OR</p>
      <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="DISPLAY NAME"
          autoComplete="name"
          className={inputClass}
          aria-label="Display name"
        />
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
          placeholder="PASSWORD (8+ CHARACTERS)"
          autoComplete="new-password"
          className={inputClass}
          aria-label="Password"
        />
        {error && <p className="font-mono text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-cyan-400 px-4 py-2.5 font-mono text-sm font-bold text-black transition-colors hover:bg-cyan-300 disabled:opacity-50"
        >
          {busy ? 'CREATING ACCOUNT...' : 'CREATE ACCOUNT'}
        </button>
      </form>
      <p className="text-center font-mono text-xs text-zinc-400">
        ALREADY HAVE AN ACCOUNT?{' '}
        <Link href="/sign-in" className="text-cyan-300 hover:text-cyan-200">
          SIGN IN
        </Link>
      </p>
    </div>
  )
}

export default SignUpForm
