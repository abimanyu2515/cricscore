import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getSessionUser, requireAdmin } from '@/lib/auth'
import { db } from '@/lib/db'
import * as schema from '@/lib/auth-schema'

/**
 * Admin only user deletion. The signed in admin cannot delete their own
 * account (server enforced). Deleting a user cascades their sessions and
 * sign in accounts; access requests they decided keep their history with
 * the decider cleared, and their own used access request is removed so
 * the email can request access again later.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireAdmin()
  if (denied) return denied

  const { id } = await params
  const current = await getSessionUser()

  if (current && id === current.id) {
    return NextResponse.json(
      { error: 'You cannot delete your own account', code: 'CANNOT_DELETE_SELF' },
      { status: 409 },
    )
  }

  try {
    const [target] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.id, id))
      .limit(1)

    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    await db.transaction(async (tx) => {
      await tx
        .update(schema.accessRequests)
        .set({ decidedBy: null })
        .where(eq(schema.accessRequests.decidedBy, id))
      await tx.delete(schema.accessRequests).where(eq(schema.accessRequests.userId, id))
      await tx.delete(schema.user).where(eq(schema.user.id, id))
    })

    return NextResponse.json({ data: { id } })
  } catch (error) {
    console.error('Failed to delete user', { id })
    void error
    return NextResponse.json({ error: 'Could not delete user' }, { status: 502 })
  }
}
