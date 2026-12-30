import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NextResponse } from 'next/server'
import { db } from './db'
import * as schema from './auth-schema'
import { isValidEmail, isValidDisplayName, normalizeEmail } from './validateEmail'

export { authErrorMessage } from './authErrors'

async function recordPendingAccessRequest(email: string) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const [request] = await db
      .insert(schema.accessRequests)
      .values({ email, status: 'pending', role: 'member' })
      .onConflictDoUpdate({
        target: schema.accessRequests.email,
        set: {
          status: 'pending',
          role: 'member',
          decidedBy: null,
          decidedAt: null,
          userId: null,
          updatedAt: new Date(),
        },
        setWhere: eq(schema.accessRequests.status, 'rejected'),
      })
      .returning({
        id: schema.accessRequests.id,
        status: schema.accessRequests.status,
        role: schema.accessRequests.role,
      })

    if (request) return request

    const [existing] = await db
      .select({
        id: schema.accessRequests.id,
        status: schema.accessRequests.status,
        role: schema.accessRequests.role,
      })
      .from(schema.accessRequests)
      .where(eq(schema.accessRequests.email, email))
      .limit(1)

    if (existing) return existing
  }

  throw new Error('Access request disappeared while recording sign up')
}

/**
 * Better Auth server instance (spec 0002) plus the route/page guards every
 * handler uses. Guards return the error response to send, or null to allow:
 *
 *   const denied = await requireAdmin()
 *   if (denied) return denied
 */

function trustedOrigins(): string[] {
  const origins: string[] = []
  if (process.env.BETTER_AUTH_URL) origins.push(process.env.BETTER_AUTH_URL)
  const extra = process.env.BETTER_AUTH_TRUSTED_ORIGINS
  if (extra) {
    for (const origin of extra.split(',')) {
      const trimmed = origin.trim()
      if (trimmed) origins.push(trimmed)
    }
  }
  return origins
}

const googleConfigured =
  Boolean(process.env.GOOGLE_CLIENT_ID) && Boolean(process.env.GOOGLE_CLIENT_SECRET)

export const auth = betterAuth({
  appName: 'CricScore',
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: trustedOrigins(),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
  }),
  user: {
    additionalFields: {
      // Server authority for the admin split. Set only from SQL;
      // sign up input can never carry it.
      role: {
        type: 'string',
        required: false,
        defaultValue: 'member',
        input: false,
      },
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      // A later Google arrival links to an existing password account with
      // the same email. Email confirmation was dropped (amendment in spec
      // 0002), so the local verified requirement is off; Google runs as
      // the trusted provider instead.
      trustedProviders: ['google'],
      requireLocalEmailVerified: false,
    },
  },
  // No mail flows (amendment in spec 0002): no email confirmation and no
  // password reset emails. An approved email can sign up and use the app
  // right away; Google sign in carries password recovery for those users.
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
  },
  ...(googleConfigured
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
          },
        },
      }
    : {}),
  session: {
    // 30 day sessions, renewed after 1 day of activity. Cookie cache stays
    // off so a SQL role change applies at once.
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    storage: 'database',
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const email = normalizeEmail(user.email)
          if (!isValidEmail(email)) {
            throw APIError.from('BAD_REQUEST', {
              code: 'INVALID_EMAIL',
              message: 'Sign in failed. Try again.',
            })
          }

          const name = isValidDisplayName(user.name ?? '')
            ? user.name.trim()
            : email.split('@')[0]

          const request = await recordPendingAccessRequest(email)

          // A used request means an account already exists for this
          // email: refuse here instead of falling through to the unique
          // email column, so the already exists message is shown.
          if (request?.status === 'used') {
            throw APIError.from('FORBIDDEN', {
              code: 'USER_ALREADY_EXISTS',
              message: 'An account with this email already exists. Try signing in instead.',
            })
          }

          // A sign up attempt with no approved request IS the access
          // request: record it as pending (reviving a rejected row), then
          // refuse so no account is created before approval. Only an
          // approved request passes this gate.
          if (request.status !== 'approved') {
            throw APIError.from('FORBIDDEN', {
              code: 'ACCESS_NOT_APPROVED',
              message: 'Your access request was sent. An admin needs to approve it first.',
            })
          }

          // Approved: the role chosen at approval time becomes the new
          // user's role.
          const role = request.role === 'admin' ? 'admin' : 'member'
          return { data: { email, name, role } }
        },
        after: async (user) => {
          const email = normalizeEmail(user.email)
          const updated = await db
            .update(schema.accessRequests)
            .set({ status: 'used', userId: user.id })
            .where(
              and(
                eq(schema.accessRequests.email, email),
                eq(schema.accessRequests.status, 'approved'),
              ),
            )
            .returning({ id: schema.accessRequests.id })

          if (updated.length === 0) {
            // The account exists but its approved request was not consumed.
            // Fatal for an admin to repair by hand; never log secrets.
            const [current] = await db
              .select({ status: schema.accessRequests.status })
              .from(schema.accessRequests)
              .where(eq(schema.accessRequests.email, email))
              .limit(1)
            console.error(
              'FATAL: approved access request was not consumed for new user',
              { email, userId: user.id, requestStatus: current?.status ?? 'missing' },
            )
          }
        },
      },
    },
  },
})

export interface SessionUser {
  id: string
  email: string
  name: string
  emailVerified: boolean
  role: string
  createdAt: Date
}

/**
 * Live session user with the role re-read from the user row (value sourcing
 * in spec 0002). Returns null when signed out.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null

  const [row] = await db
    .select({
      id: schema.user.id,
      email: schema.user.email,
      name: schema.user.name,
      emailVerified: schema.user.emailVerified,
      role: schema.user.role,
      createdAt: schema.user.createdAt,
    })
    .from(schema.user)
    .where(eq(schema.user.id, session.user.id))
    .limit(1)

  if (!row) return null
  return row
}

export async function requireUser(): Promise<NextResponse | null> {
  const user = await getSessionUser()
  if (!user) {
    return NextResponse.json({ error: 'Not signed in', code: 'NOT_SIGNED_IN' }, { status: 401 })
  }
  return null
}

export async function requireAdmin(): Promise<NextResponse | null> {
  const user = await getSessionUser()
  if (!user) {
    return NextResponse.json({ error: 'Not signed in', code: 'NOT_SIGNED_IN' }, { status: 401 })
  }
  if (user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required', code: 'FORBIDDEN' }, { status: 403 })
  }
  return null
}

/** Server page/layout guard: sends non-admins back to the home page. */
export async function requireAdminPage(): Promise<void> {
  const user = await getSessionUser()
  if (!user || user.role !== 'admin') {
    redirect('/')
  }
}
