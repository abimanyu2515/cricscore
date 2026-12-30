import { count, desc, eq } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { NextResponse } from 'next/server'
import { getSessionUser, requireAdmin } from '@/lib/auth'
import { db } from '@/lib/db'
import { accessRequests, user } from '@/lib/auth-schema'
import {
  ACCESS_REQUEST_PAGE_SIZE,
  type AccessRequestProps,
  type AccessRequestStatus,
} from '@/types/accessRequestProps'

const STATUSES: AccessRequestStatus[] = ['pending', 'approved', 'rejected', 'used']
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

/**
 * Admin only list for the MANAGE USERS section. Each request row is joined
 * to the app user account with the same email when one exists, so used
 * rows carry the live account (for user deletion) alongside the role
 * chosen at approval time.
 */
export async function GET(request: Request) {
  const denied = await requireAdmin()
  if (denied) {
    denied.headers.set('Cache-Control', 'no-store')
    return denied
  }

  const params = new URL(request.url).searchParams
  const statusParam = params.get('status') ?? 'pending'
  if (!STATUSES.includes(statusParam as AccessRequestStatus)) {
    return NextResponse.json(
      { error: 'status must be pending, approved, rejected, or used' },
      { status: 422, headers: NO_STORE_HEADERS },
    )
  }
  const requestedPage = Number(params.get('page') ?? '1')
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1

  try {
    const current = await getSessionUser()
    const decider = alias(user, 'decider')
    const [countRows, rows] = await Promise.all([
      db
        .select({ total: count() })
        .from(accessRequests)
        .where(eq(accessRequests.status, statusParam)),
      db
        .select({
          id: accessRequests.id,
          email: accessRequests.email,
          status: accessRequests.status,
          role: accessRequests.role,
          createdAt: accessRequests.createdAt,
          decidedAt: accessRequests.decidedAt,
          decidedByEmail: decider.email,
          accountUserId: user.id,
          accountRole: user.role,
          accountName: user.name,
        })
        .from(accessRequests)
        .leftJoin(user, eq(accessRequests.email, user.email))
        .leftJoin(decider, eq(accessRequests.decidedBy, decider.id))
        .where(eq(accessRequests.status, statusParam))
        .orderBy(desc(accessRequests.createdAt), desc(accessRequests.id))
        .limit(ACCESS_REQUEST_PAGE_SIZE)
        .offset((page - 1) * ACCESS_REQUEST_PAGE_SIZE),
    ])

    const data: AccessRequestProps[] = rows.map((row) => ({
      id: row.id,
      email: row.email,
      status: row.status as AccessRequestStatus,
      role: row.role,
      createdAt: row.createdAt.toISOString(),
      decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
      decidedByEmail: row.decidedByEmail ?? null,
      accountUserId: row.accountUserId ?? null,
      accountRole: row.accountRole ?? null,
      accountName: row.accountName ?? null,
      isCurrentUser: current !== null && row.accountUserId === current.id,
    }))

    return NextResponse.json(
      { data, total: countRows[0].total },
      { headers: NO_STORE_HEADERS },
    )
  } catch (error) {
    console.error('Failed to list access requests', error)
    return NextResponse.json(
      { error: 'Could not load access requests' },
      { status: 502, headers: NO_STORE_HEADERS },
    )
  }
}
