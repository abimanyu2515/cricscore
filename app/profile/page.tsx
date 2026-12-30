import Link from 'next/link'
import { redirect } from 'next/navigation'
import AuthShell from '@/components/auth/AuthShell'
import SignOutButton from '@/components/auth/SignOutButton'
import { getSessionUser } from '@/lib/auth'

/**
 * The signed in user's own account page, opened from the sidebar PROFILE
 * item on mobile and tablet. Server checked: no session means sign in.
 */
const ProfilePage = async () => {
  const user = await getSessionUser()
  if (!user) redirect('/sign-in')

  return (
    <AuthShell message="YOUR ACCOUNT">
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        <div className="w-full rounded-lg border border-zinc-700 bg-zinc-900 p-5 text-center font-mono">
          <p className="font-sans text-lg font-bold text-white">{user.name}</p>
          <p className="pt-1 text-sm text-zinc-300">{user.email}</p>
          <p className="pt-3 text-xs uppercase tracking-widest text-cyan-300">{user.role}</p>
          <p className="pt-1 text-xs text-zinc-500">
            Member since {user.createdAt.toLocaleDateString()}
          </p>
        </div>
        <SignOutButton className="w-full" />
        <Link href="/" className="font-mono text-xs text-cyan-300 hover:text-cyan-200">
          BACK TO HOME
        </Link>
      </div>
    </AuthShell>
  )
}

export default ProfilePage
