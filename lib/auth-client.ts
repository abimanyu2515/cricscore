import { createAuthClient } from 'better-auth/react'

/** Browser auth client. Same origin by default; see `lib/auth.ts` guards. */
export const authClient = createAuthClient()

export const { signIn, signUp, signOut, useSession } = authClient
