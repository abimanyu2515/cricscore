'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import ConfirmDeleteDialog from '@/components/ui/ConfirmDeleteDialog'
import { publishAccessRequestChanged } from './accessRequestEvents'
import type {
  AccessRequestAction,
  AccessRequestProps,
  AccessRequestStatus,
} from '@/types/accessRequestProps'

const FILTERS: AccessRequestStatus[] = ['pending', 'approved', 'rejected', 'used']

type ConfirmTarget =
  | { kind: 'user'; userId: string; email: string }
  | { kind: 'request'; requestId: string; email: string }

/**
 * MANAGE USERS in /admin: access requests and their linked app accounts in
 * one list. Pending rows can be approved with a chosen role (member or
 * admin, granted when the person signs up) or rejected. Used rows are
 * real app users and can be deleted here, except your own account.
 */
const AccessRequests = () => {
  const [requests, setRequests] = useState<AccessRequestProps[]>([])
  const [filter, setFilter] = useState<AccessRequestStatus>('pending')
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [roleChoice, setRoleChoice] = useState<Record<string, string>>({})
  const [confirmDelete, setConfirmDelete] = useState<ConfirmTarget | null>(null)

  const refetch = useCallback(async (currentFilter: AccessRequestStatus) => {
    try {
      const res = await fetch(`/api/access-requests?status=${currentFilter}`)
      if (!res.ok) throw new Error(`Request failed: ${res.status}`)
      const { data }: { data: AccessRequestProps[] } = await res.json()
      setRequests(data)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const loadRequests = async () => {
      try {
        const res = await fetch(`/api/access-requests?status=${filter}`)
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        const { data }: { data: AccessRequestProps[] } = await res.json()
        if (!cancelled) {
          setRequests(data)
          setStatus('ready')
        }
      } catch {
        if (!cancelled) setStatus('error')
      }
    }
    void loadRequests()
    return () => {
      cancelled = true
    }
  }, [filter])

  const handleAction = async (id: string, action: AccessRequestAction) => {
    setPendingId(id)
    try {
      const role = roleChoice[id] ?? 'member'
      const res = await fetch(`/api/access-requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'approve' ? { action, role } : { action }),
      })
      if (!res.ok) {
        const body: unknown = await res.json().catch(() => null)
        const message =
          typeof body === 'object' && body !== null && 'error' in body
            ? String((body as { error: unknown }).error)
            : `Failed to ${action} request`
        throw new Error(message)
      }
      toast.success(
        action === 'approve'
          ? role === 'admin'
            ? 'Approved as admin.'
            : 'Approved as member.'
          : 'Request rejected',
      )
      publishAccessRequestChanged(id)
      await refetch(filter)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Failed to ${action} request`)
    } finally {
      setPendingId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return
    const target = confirmDelete
    setPendingId(target.kind === 'user' ? target.userId : target.requestId)
    try {
      const url =
        target.kind === 'user'
          ? `/api/admin/users/${target.userId}`
          : `/api/access-requests/${target.requestId}`
      const res = await fetch(url, { method: 'DELETE' })
      if (!res.ok) {
        const body: unknown = await res.json().catch(() => null)
        const message =
          typeof body === 'object' && body !== null && 'error' in body
            ? String((body as { error: unknown }).error)
            : 'Failed to delete'
        throw new Error(message)
      }
      toast.success(target.kind === 'user' ? `Deleted ${target.email}` : 'Request removed')
      if (target.kind === 'request' && filter === 'pending') {
        publishAccessRequestChanged(target.requestId)
      }
      setConfirmDelete(null)
      await refetch(filter)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete')
    } finally {
      setPendingId(null)
    }
  }

  const selectClass =
    'rounded-md border border-zinc-700 bg-zinc-900 px-2 py-2 font-mono text-xs text-zinc-300 focus:border-cyan-400 focus:outline-none'

  return (
    <section id="access-requests" className="pt-10 font-mono text-sm">
      <h2 className="pb-2 text-slate-500">{'// MANAGE USERS'}</h2>

      <ConfirmDeleteDialog
        isOpen={confirmDelete !== null}
        title={confirmDelete?.kind === 'user' ? 'DELETE USER' : 'DELETE REQUEST'}
        message={
          confirmDelete
            ? confirmDelete.kind === 'user'
              ? `Delete ${confirmDelete.email}? Their account, sign in methods, and sessions will be permanently removed.`
              : `Remove the access request for ${confirmDelete.email}? They would need to sign up again to request access.`
            : ''
        }
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDelete(null)}
      />

      <div className="flex flex-wrap gap-2 pb-4">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setStatus('loading')
              setFilter(value)
            }}
            className={`rounded-md border px-3 py-1 text-xs uppercase transition-colors ${
              filter === value
                ? 'border-cyan-400 text-cyan-300'
                : 'border-zinc-700 text-zinc-400 hover:border-zinc-500'
            }`}
          >
            {value}
          </button>
        ))}
      </div>

      {status === 'loading' && <p className="text-xs text-zinc-500">{'// LOADING...'}</p>}
      {status === 'error' && <p className="text-xs text-red-400">Could not load requests.</p>}
      {status === 'ready' && requests.length === 0 && (
        <p className="text-xs text-zinc-500">No {filter} requests.</p>
      )}

      <ul className="space-y-3">
        {requests.map((request) => {
          const { id, email, role, createdAt, decidedByEmail, accountUserId, accountRole, accountName, isCurrentUser } = request
          return (
            <li
              key={id}
              className="flex flex-col gap-3 rounded-lg border border-zinc-700 bg-zinc-900 p-4 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-white">
                  {accountName ? <span className="font-sans font-bold">{accountName} · </span> : null}
                  {email}
                  {isCurrentUser && <span className="ml-2 text-xs text-cyan-300">(YOU)</span>}
                </p>
                <p className="text-xs text-zinc-500">
                  {new Date(createdAt).toLocaleDateString()}
                  {decidedByEmail ? ` · decided by ${decidedByEmail}` : ''}
                  {filter === 'approved' ? ` · approved as ${role}, awaiting sign up` : ''}
                  {filter === 'used' && accountRole ? ` · ${accountRole}` : ''}
                </p>
              </div>

              <div
                className={`flex items-center ${
                  filter === 'pending'
                    ? 'w-full flex-nowrap gap-1.5 lg:w-auto lg:gap-3'
                    : 'flex-wrap gap-3'
                }`}
              >
                {filter === 'pending' && (
                  <>
                    <select
                      aria-label="Role on approval"
                      value={roleChoice[id] ?? 'member'}
                      onChange={(event) =>
                        setRoleChoice((current) => ({ ...current, [id]: event.target.value }))
                      }
                      className={`${selectClass} shrink-0 px-1.5 py-1.5 text-[10px] lg:px-2 lg:py-2 lg:text-xs`}
                    >
                      <option value="member">MEMBER</option>
                      <option value="admin">ADMIN</option>
                    </select>
                    <button
                      onClick={() => void handleAction(id, 'reject')}
                      disabled={pendingId !== null}
                      className="shrink-0 whitespace-nowrap rounded-md border border-zinc-700 px-2 py-1.5 text-[10px] text-zinc-400 transition-colors hover:border-red-400 hover:text-red-400 disabled:opacity-50 lg:px-4 lg:py-2 lg:text-xs"
                    >
                      REJECT
                    </button>
                    <button
                      onClick={() => void handleAction(id, 'approve')}
                      disabled={pendingId !== null}
                      className="shrink-0 whitespace-nowrap rounded-md border border-cyan-400 px-2 py-1.5 text-[10px] text-cyan-400 transition-colors hover:bg-cyan-400 hover:text-black disabled:opacity-50 lg:px-4 lg:py-2 lg:text-xs"
                    >
                      APPROVE
                    </button>
                  </>
                )}

                {filter !== 'used' && (
                  <button
                    onClick={() => setConfirmDelete({ kind: 'request', requestId: id, email })}
                    disabled={pendingId !== null}
                    className={
                      filter === 'pending'
                        ? 'shrink-0 whitespace-nowrap rounded-md border border-zinc-700 px-2 py-1.5 text-[10px] text-zinc-500 transition-colors hover:border-red-400 hover:text-red-400 disabled:opacity-50 lg:px-4 lg:py-2 lg:text-xs'
                        : 'rounded-md border border-zinc-700 px-4 py-2 text-xs text-zinc-500 transition-colors hover:border-red-400 hover:text-red-400 disabled:opacity-50'
                    }
                  >
                    {filter === 'pending' ? (
                      <>
                        <span className="lg:hidden">DELETE</span>
                        <span className="hidden lg:inline">DELETE REQUEST</span>
                      </>
                    ) : (
                      'DELETE REQUEST'
                    )}
                  </button>
                )}

                {filter === 'used' && accountUserId && !isCurrentUser && (
                  <button
                    onClick={() => setConfirmDelete({ kind: 'user', userId: accountUserId, email })}
                    disabled={pendingId !== null}
                    className="rounded-md border border-zinc-700 px-4 py-2 text-xs text-red-400 transition-colors hover:border-red-400 hover:text-red-300 disabled:opacity-50"
                  >
                    DELETE USER
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default AccessRequests
