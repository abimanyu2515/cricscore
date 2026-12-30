/** Shared email normalization and format check (spec 0002 invariant 8). */

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email)
  return normalized.length <= 254 && EMAIL_PATTERN.test(normalized)
}

/** Display name rule for sign up: trimmed, 1 to 80 characters. */
export function isValidDisplayName(name: string): boolean {
  const trimmed = name.trim()
  return trimmed.length >= 1 && trimmed.length <= 80
}
