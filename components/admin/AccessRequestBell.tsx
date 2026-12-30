'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { ACCESS_REQUEST_PAGE_SIZE } from '@/types/accessRequestProps'
import {
  ACCESS_REQUEST_CHANGED_EVENT,
  getChangedAccessRequestId,
} from './accessRequestEvents'

interface PendingRequest {
  id: string
  email: string
}

interface PendingRequestsResponse {
  data: PendingRequest[]
  total: number
}

interface AccessRequestBellProps {
  alignPopoverToParent?: boolean
}

function parseResponse(value: unknown): PendingRequestsResponse {
  if (typeof value !== 'object' || value === null || !('data' in value) || !('total' in value)) {
    throw new Error('Invalid access request response')
  }

  if (
    !Array.isArray(value.data) ||
    typeof value.total !== 'number' ||
    !Number.isSafeInteger(value.total) ||
    value.total < 0
  ) {
    throw new Error('Invalid access request response')
  }

  const data = value.data.map((row: unknown) => {
    if (
      typeof row !== 'object' ||
      row === null ||
      !('id' in row) ||
      typeof row.id !== 'string' ||
      !('email' in row) ||
      typeof row.email !== 'string'
    ) {
      throw new Error('Invalid access request response')
    }
    return { id: row.id, email: row.email }
  })

  return { data, total: value.total }
}

const AccessRequestBell = ({
  alignPopoverToParent = false,
}: AccessRequestBellProps) => {
  const menuId = useId()
  const [requests, setRequests] = useState<PendingRequest[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshFailed, setRefreshFailed] = useState(false)
  const [hidden, setHidden] = useState(false)
  const totalRef = useRef<number | null>(null)
  const pageRef = useRef(1)
  const hiddenRef = useRef(false)
  const controllerRef = useRef<AbortController | null>(null)

  const refresh = useCallback(async (requestedPage: number) => {
    if (hiddenRef.current) return

    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setRefreshing(true)

    try {
      let effectivePage = requestedPage

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const response = await fetch(
          `/api/access-requests?status=pending&page=${effectivePage}`,
          { cache: 'no-store', signal: controller.signal },
        )

        if (response.status === 401 || response.status === 403) {
          hiddenRef.current = true
          totalRef.current = null
          setRequests([])
          setTotal(null)
          setRefreshFailed(false)
          setHidden(true)
          return
        }
        if (!response.ok) throw new Error(`Request failed: ${response.status}`)

        const result = parseResponse(await response.json())
        const lastPage = Math.max(1, Math.ceil(result.total / ACCESS_REQUEST_PAGE_SIZE))
        if (effectivePage > lastPage) {
          effectivePage = lastPage
          continue
        }

        totalRef.current = result.total
        pageRef.current = effectivePage
        setRequests(result.data)
        setTotal(result.total)
        setPage(effectivePage)
        setRefreshFailed(false)
        hiddenRef.current = false
        setHidden(false)
        return
      }

      throw new Error('The pending request list changed while paging')
    } catch {
      if (!controller.signal.aborted) setRefreshFailed(true)
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null
        setRefreshing(false)
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => {
      void refresh(1)
    }, 0)
    const interval = window.setInterval(() => {
      void refresh(pageRef.current)
    }, 30_000)
    const handleFocus = () => {
      void refresh(pageRef.current)
    }
    const handleRequestChanged = (event: Event) => {
      const id = getChangedAccessRequestId(event)
      if (!id) return

      setRequests((current) => current.filter((request) => request.id !== id))
      if (totalRef.current !== null) {
        const nextTotal = Math.max(0, totalRef.current - 1)
        totalRef.current = nextTotal
        setTotal(nextTotal)

        const lastPage = Math.max(1, Math.ceil(nextTotal / ACCESS_REQUEST_PAGE_SIZE))
        const nextPage = Math.min(pageRef.current, lastPage)
        pageRef.current = nextPage
        setPage(nextPage)
      }
      void refresh(pageRef.current)
    }

    window.addEventListener('focus', handleFocus)
    window.addEventListener(ACCESS_REQUEST_CHANGED_EVENT, handleRequestChanged)

    return () => {
      window.clearTimeout(initialRefresh)
      window.clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener(ACCESS_REQUEST_CHANGED_EVENT, handleRequestChanged)
      controllerRef.current?.abort()
    }
  }, [refresh])

  if (hidden) return null

  const pageCount =
    total === null ? 1 : Math.max(1, Math.ceil(total / ACCESS_REQUEST_PAGE_SIZE))

  return (
    <div
      className={alignPopoverToParent ? 'shrink-0' : 'relative shrink-0'}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      <button
        type="button"
        aria-label={
          total === null
            ? 'Open pending access requests'
            : `Open ${total} pending access requests`
        }
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        className="relative grid size-9 place-items-center rounded-md border border-zinc-500 text-zinc-200 transition-colors hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
      >
        <Bell aria-hidden="true" size={18} />
        {total !== null && total > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1 -top-2 min-w-5 rounded-full border border-slate-950 bg-cyan-400 px-1 text-center font-mono text-xs leading-4 text-zinc-950"
          >
            {total.toLocaleString()}
          </span>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          role="region"
          aria-label="Pending access requests"
          className={
            alignPopoverToParent
              ? 'absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-1.5rem))] rounded-lg border border-zinc-700 bg-slate-950 p-3 text-left shadow-xl'
              : 'fixed left-3 right-3 top-[4.25rem] z-50 rounded-lg border border-zinc-700 bg-slate-950 p-3 text-left shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:w-[min(22rem,calc(100vw-1.5rem))]'
          }
        >
          <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
            <div>
              <h2 className="font-mono text-xs font-bold tracking-wide text-white">
                PENDING REQUESTS
              </h2>
              <p className="pt-1 font-mono text-sm text-zinc-300" aria-live="polite">
                {total === null ? 'Loading count...' : `${total.toLocaleString()} total`}
              </p>
            </div>
            <button
              type="button"
              aria-label="Refresh pending requests"
              onClick={() => void refresh(page)}
              disabled={refreshing}
              className="grid size-11 shrink-0 place-items-center rounded-md border border-zinc-500 text-zinc-200 transition-colors hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-50"
            >
              <RefreshCw
                aria-hidden="true"
                size={16}
                className={refreshing ? 'animate-spin motion-reduce:animate-none' : undefined}
              />
            </button>
          </div>

          {refreshFailed && (
            <p role="status" className="py-3 font-mono text-sm text-amber-300">
              Could not refresh requests. Showing the last update.
            </p>
          )}

          {loading && total === null && (
            <p role="status" className="py-4 font-mono text-sm text-zinc-300">
              {'// LOADING REQUESTS...'}
            </p>
          )}

          {!loading && requests.length === 0 && total === 0 && (
            <p role="status" className="py-4 font-mono text-sm text-zinc-300">
              No pending requests
            </p>
          )}

          {requests.length > 0 && (
            <ul className="max-h-72 divide-y divide-zinc-800 overflow-y-auto">
              {requests.map((request) => (
                <li key={request.id}>
                  <Link
                    href="/admin#access-requests"
                    className="block min-h-11 truncate py-3 font-mono text-sm text-cyan-300 underline-offset-4 hover:text-cyan-200 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                  >
                    {request.email}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {pageCount > 1 && (
            <nav
              aria-label="Pending request pages"
              className="flex items-center justify-between border-t border-zinc-800 pt-3"
            >
              <button
                type="button"
                onClick={() => void refresh(page - 1)}
                disabled={page <= 1 || refreshing}
                className="flex min-h-11 items-center gap-1 rounded-md px-2 font-mono text-sm text-zinc-200 transition-colors hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-40"
              >
                <ChevronLeft aria-hidden="true" size={16} />
                PREVIOUS
              </button>
              <span className="font-mono text-sm text-zinc-300">
                PAGE {page} OF {pageCount}
              </span>
              <button
                type="button"
                onClick={() => void refresh(page + 1)}
                disabled={page >= pageCount || refreshing}
                className="flex min-h-11 items-center gap-1 rounded-md px-2 font-mono text-sm text-zinc-200 transition-colors hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-40"
              >
                NEXT
                <ChevronRight aria-hidden="true" size={16} />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  )
}

export default AccessRequestBell
