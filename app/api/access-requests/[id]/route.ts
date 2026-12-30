import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getSessionUser, requireAdmin } from '@/lib/auth'
import { db } from '@/lib/db'
import { accessRequests } from '@/lib/auth-schema'
import type { AccessRequestAction } from '@/types/accessRequestProps'

type ApprovalRole = 'member' | 'admin'

function parseBody(body: unknown): { action: AccessRequestAction; role: ApprovalRole } | null {
  if (typeof body !== 'object' || body === null || !('action' in body)) return null
  const action = (body as { action: unknown }).action
  if (action !== 'approve' && action !== 'reject') return null

  const rawRole = (body as { role?: unknown }).role
  if (action === 'approve' && rawRole !== undefined) {
    if (rawRole !== 'member' && rawRole !== 'admin') return null
    return { action, role: rawRole }
  }
  return { action, role: 'member' }
}

function conflict(action: AccessRequestAction, status: string): NextResponse {
  return NextResponse.json(
    { error: `Cannot ${action} a request with status ${status}`, code: 'CONFLICT' },
    { status: 409 },
  )
}

/**
 * Admin only approve or reject. Approving records the role the new account
 * will receive on sign up (member by default, or admin when chosen).
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireAdmin()
  if (denied) return denied

  const { id } = await params
  const parsed = parseBody(await request.json().catch(() => null))
  if (!parsed) {
    return NextResponse.json(
      { error: "action must be 'approve' or 'reject', with role 'member' or 'admin' on approve" },
      { status: 400 },
    )
  }
  const { action, role } = parsed

  try {
    const [row] = await db
      .select({ id: accessRequests.id, status: accessRequests.status })
      .from(accessRequests)
      .where(eq(accessRequests.id, id))
      .limit(1)

    if (!row) {
      return NextResponse.json({ error: 'Access request not found' }, { status: 404 })
    }

    if (row.status !== 'pending') return conflict(action, row.status)

    const admin = await getSessionUser()
    const updated = await db
      .update(accessRequests)
      .set({
        status: action === 'approve' ? 'approved' : 'rejected',
        role: action === 'approve' ? role : 'member',
        decidedBy: admin?.id ?? null,
        decidedAt: new Date(),
      })
      .where(and(eq(accessRequests.id, id), eq(accessRequests.status, 'pending')))
      .returning({ id: accessRequests.id })

    if (updated.length === 0) return conflict(action, row.status)

    return NextResponse.json({ data: { id, action, role: action === 'approve' ? role : undefined } })
  } catch (error) {
    console.error(`Failed to ${action} access request`, { id, action })
    void error
    return NextResponse.json({ error: `Could not ${action} this request` }, { status: 502 })
  }
}

/**
 * Admin only removal of a request that never became a user account.
 * Used requests are refused here; delete the user account instead.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireAdmin()
  if (denied) return denied

  const { id } = await params

  try {
    const [row] = await db
      .select({ id: accessRequests.id, status: accessRequests.status })
      .from(accessRequests)
      .where(eq(accessRequests.id, id))
      .limit(1)

    if (!row) {
      return NextResponse.json({ error: 'Access request not found' }, { status: 404 })
    }
    if (row.status === 'used') {
      return NextResponse.json(
        { error: 'This request belongs to an existing user. Delete the user instead.', code: 'CONFLICT' },
        { status: 409 },
      )
    }

    await db.delete(accessRequests).where(eq(accessRequests.id, id))
    return NextResponse.json({ data: { id } })
  } catch (error) {
    console.error('Failed to delete access request', { id })
    void error
    return NextResponse.json({ error: 'Could not delete access request' }, { status: 502 })
  }
}
