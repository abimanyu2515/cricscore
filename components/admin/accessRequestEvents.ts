export const ACCESS_REQUEST_CHANGED_EVENT = 'cricscore:access-request-changed'

export function publishAccessRequestChanged(id: string): void {
  window.dispatchEvent(
    new CustomEvent(ACCESS_REQUEST_CHANGED_EVENT, {
      detail: { id },
    }),
  )
}

export function getChangedAccessRequestId(event: Event): string | null {
  const detail: unknown = (event as CustomEvent<unknown>).detail
  if (
    typeof detail !== 'object' ||
    detail === null ||
    !('id' in detail) ||
    typeof detail.id !== 'string'
  ) {
    return null
  }
  return detail.id
}
