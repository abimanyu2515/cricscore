export type AccessRequestStatus = 'pending' | 'approved' | 'rejected' | 'used'

export const ACCESS_REQUEST_PAGE_SIZE = 50

export interface AccessRequestProps {
  id: string
  email: string
  status: AccessRequestStatus
  /** Role chosen at approval time; granted to the account on sign up. */
  role: string
  createdAt: string
  decidedAt: string | null
  decidedByEmail: string | null
  /** Linked app user account with this email, when one exists. */
  accountUserId: string | null
  accountRole: string | null
  accountName: string | null
  isCurrentUser: boolean
}

export type AccessRequestAction = 'approve' | 'reject'
