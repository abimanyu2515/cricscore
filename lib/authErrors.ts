/**
 * Plain language messages for auth failures (spec 0002 security model).
 * Raw Better Auth codes never reach the browser; screens show these instead.
 * Kept free of server imports so client components can use it.
 */
export function authErrorMessage(code: string | undefined | null): string {
  switch (code) {
    case 'ACCESS_NOT_APPROVED':
      return 'Your access request was sent. An admin needs to approve it before you can create an account.'
    case 'EMAIL_NOT_VERIFIED':
      return 'Please verify your email first. Check your inbox for the confirmation link, or resend it from the verify email page.'
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'An account with this email already exists. Try signing in instead.'
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'Email or password is incorrect.'
    case 'PASSWORD_TOO_SHORT':
      return 'Password must be at least 8 characters.'
    case 'PASSWORD_TOO_LONG':
      return 'Password is too long.'
    case 'TOO_MANY_REQUESTS':
      return 'Too many attempts. Wait a few minutes and try again.'
    case 'INVALID_TOKEN':
      return 'This link is invalid or has expired. Request a new one.'
    case 'EMAIL_PASSWORD_DISABLED':
    case 'CREDENTIAL_ACCOUNT_NOT_FOUND':
      return 'This account has no password. Sign in with Google instead.'
    default:
      return 'Something went wrong. Please try again.'
  }
}
