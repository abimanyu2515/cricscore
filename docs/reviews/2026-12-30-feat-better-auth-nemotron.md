# Review, feat/better-auth, 2026-12-30

**Reviewed by**: Nemotron 3.5 Super VL Free (opencode/nemotron-3.5-super-vl-free) (author on Muse Ember 1.1 Free)
**Scope**: 60 files, feat/better-auth vs main (uncommitted working tree vs merge base 2129b3e)
**Verdict**: Changes requested

## Summary
The branch replaces Clerk with Better Auth on Supabase Postgres via Drizzle: approval-gated sign up where an unapproved attempt records a pending `access_requests` row and revives rejected rows, role chosen at approval, a single merged MANAGE USERS admin section, database-backed rate limiting, 30-day rolling sessions, and server-side guards on every route. The implementation is cohesive and the access-request admin flows are carefully built. One previously-flagged Major (the consume hook) is fixed; the other (AGENTS.md files still documenting Clerk and the removed metadata role claim) still stands. A dozen Minors and three Nits remain, mostly pre-existing races, stale copy, and doc drift.

## Blockers
None.

## Major
### 🟠 Canonical `AGENTS.md` files still document Clerk and the removed metadata role claim, `AGENTS.md:42`
**Problem**: Several canonical context files still describe the old auth model despite Clerk being removed and the spec amendments. `AGENTS.md` calls `proxy.ts` the "Clerk sign-in gate" (`:42`), lists "sign-in/ sign-up/ waitlist/ # Clerk pages" (`:46`), describes "Clerk access requests" (`:81`), still lists `@clerk/nextjs` in Key dependencies (`:90`), and references "Clerk guards" (`:133`). `lib/AGENTS.md:12-13` says `auth.ts` is "(Clerk session + `metadata.role` claim)" and `authRoutes.ts` holds "waitlist URLs". `app/api/AGENTS.md:5` says "Clerk provides sign-in" and `:37` states the role comes from the `metadata` session claim and "can lag a role change by about a minute" — directly contradicting the implemented fresh-database re-read (`lib/auth.ts:199-218`) and spec value sourcing item 2 (`index.md:93`). `components/AGENTS.md:15` mentions "sign-in, sign-up and waitlist pages" and `:65` links the absent `clerk-auth.md` related spec.
**Why it matters**: `AGENTS.md` files are the canonical instructions loaded by agents and developers. The false role-claim lag can steer a future change back toward cookie-cache/session-claim assumptions and break the immediate SQL role updates that AC-11 requires.
**Suggested fix**: Rewrite `AGENTS.md`, `lib/AGENTS.md`, `app/api/AGENTS.md`, and `components/AGENTS.md` to the Better Auth flow — no Clerk, no waitlist page, `/sign-in` and `/sign-up`, MANAGE USERS behavior, role re-read from the database (no cache lag), `/api/cron` caveat, auth tables in the schema summary — and add the Better Auth + Supabase Postgres skills to `lib/AGENTS.md`/`db/AGENTS.md` per spec follow-up 1 (`index.md:191`).

### ✅ Previously-flagged Major: resolved — consume hook is now conditional on `approved`, `lib/auth.ts:121`
The prior review's Major on `lib/auth.ts` (before gate letting `used` through, after consume update not conditional on `status = 'approved'`) is resolved on the current code:
- `before` hook, line 121: `if (request?.status === 'used')` now throws FORBIDDEN with `USER_ALREADY_EXISTS` — `used` no longer passes the gate.
- `before` hook, line 132: `if (!request || request.status !== 'approved')` — only `approved` passes; no-request inserts pending, rejected revives to pending, then refuses.
- `after` hook, lines 156-164: consume update is conditional on `status = 'approved'`.
- `after` hook, lines 167-179: zero rows changed reads the current status and logs it as fatal for admin repair.

Tracing the paths: `pending`/no-request → records pending and refuses (AC-2 as amended); `rejected` → revives to pending with decider fields cleared and refuses (AC-9); `approved` → role from request granted to new user, then consumed (AC-4); `used` → explicitly refused with already-exists message (invariant 1/2). Value sourcing items 3 and 5 are satisfied. The residual race (an admin deletes an approved row between the `before` read and the `after` update) is spec-sanctioned: zero rows → fatal logged error for manual repair, not a silent incorrect flip.

## Minor
### 🟡 Cron keep-alive endpoint is public with no secret, `app/api/cron/keepalive/route.ts:8`
**Problem**: `/api/cron` is in `PUBLIC_PATHS` (`lib/authRoutes.ts:10`), and `handleSchedule` from `@vercel/schedules` only validates that the CloudEvent/schedule headers are present and well-formed — it does not verify a signature or shared secret. Any caller can POST those headers to invoke a `supabaseAdmin` read and log line.
**Why it matters**: Leaves an unauthenticated endpoint outside the proxy gate reaching the service-role client; impact is bounded (read-only `limit(1)` plus log noise) but contradicts the documented security posture and can be spammed.
**Suggested fix**: Verify a shared secret/signature before the handler body runs, or confirm/document that Vercel schedule dispatch cannot be spoofed externally; correct `README.md` and `app/api/AGENTS.md` claims that "only Vercel Schedules can invoke" it.

### 🟡 Google refusal loses the friendly message in production, `proxy.ts:20`
**Problem**: When an unapproved Google account signs in, the `before` hook throws `ACCESS_NOT_APPROVED` (`lib/auth.ts:132-135`). Better Auth's OAuth callback redirects API errors to its error endpoint, which in production lands on `/?error=...`; `proxy.ts:20-21` then redirects the signed-out `/` request to `/sign-in` without preserving the query string, and neither `SignInForm.tsx` nor `GoogleButton.tsx` reads error params. The user is refused and the pending row recorded, but sees a plain sign-in page with no explanation (and the raw code briefly appears in the intermediate URL), unlike the email/password path that shows the mapped "request sent" message.
**Why it matters**: The amendment expects Google sign-in attempts to be refused "the same way" with errors mapped to plain messages the screens show (`index.md:119`). Google-first onboarding ends in a silent bounce.
**Suggested fix**: Configure Better Auth's `onAPIError.errorURL` to the sign-in page (or a dedicated auth error route) and have the sign-in page read `error` and render `authErrorMessage`, keeping the query intact through the proxy redirect.

### 🟡 Concurrent first sign-up attempts for a new email hit the unique constraint and show a generic error, `lib/auth.ts:133`
**Problem**: The `before` hook selects the request row, and if none exists inserts a pending row without conflict handling (`lib/auth.ts:133-136`). Two simultaneous sign-up/Google attempts for the same new email both see no request and both insert; the unique constraint on `access_requests.email` makes one fail with a database error that Better Auth wraps as `FAILED_TO_CREATE_USER` (422), so that attempt shows "Something went wrong" instead of the "request sent" refusal.
**Why it matters**: Double-click or password+Google-in-parallel can produce a 422/generic error on the first "request access" experience; retrying works but the refusal contract is inconsistent.
**Suggested fix**: Use `insert(...).onConflictDoNothing()` (or catch the unique violation) and continue to the pending `ACCESS_NOT_APPROVED` refusal after the insert attempt, so both concurrent callers receive the mapped message.

### 🟡 Admin request decide/delete routes have check-then-act races, `app/api/access-requests/[id]/route.ts:100`
**Problem**: `DELETE` reads the row status, rejects `used` with 409, then deletes by `id` alone (`:100-116`). If an approved request is consumed between the read and the delete, the used row is deleted after the account is created, leaving the new user with no `access_requests` row — and because MANAGE USERS lists users by joining `access_requests`, that account disappears from the used filter and cannot be deleted through the UI. Separately, on `PATCH`, if the conditional update loses the race (`updated.length === 0`), the 409 uses the stale pre-update `row.status` (`:76`), so the message can nonsensically say "Cannot approve a request with status pending".
**Why it matters**: Deleting an approved row is an exposed UI action (`components/admin/AccessRequests.tsx:225-233`), and losing the only UI path to remove an account requires manual SQL cleanup.
**Suggested fix**: Make the delete conditional on status not being `used` and verify returned rows (return 409 if zero). On conditional PATCH failure, re-read the row or return a generic "request was already decided" conflict message instead of the stale status.

### 🟡 Stale auth error copy points at removed email flows, `lib/authErrors.ts:10`
**Problem**: `EMAIL_NOT_VERIFIED` tells the user to "Check your inbox for the confirmation link, or resend it from the verify email page" (`:10-11`), and `INVALID_TOKEN` tells them to "Request a new one" (`:23-24`). Both the verify-email/confirmation flow and the reset flow were removed by the amendments (`index.md:10-12`), so these map to dead-end instructions; `EMAIL_NOT_VERIFIED` can still surface from Google OAuth error codes.
**Why it matters**: Users hitting these cases are directed to pages that return 404, and this file is the single client-facing error map.
**Suggested fix**: Rewrite these cases to messages matching the current flows (retry with Google or contact an admin), and keep only codes reachable in the current configuration.

### 🟡 Server silently replaces invalid display names with the email prefix, `lib/auth.ts:104`
**Problem**: The `before` hook computes `name = isValidDisplayName(...) ? name.trim() : email.split('@')[0]` for every sign-up source (`:104-106`). Better Auth's sign-up schema accepts an empty-string `name`, so a direct `POST /api/auth/sign-up/email` with a blank, whitespace-only, or 81+ character display name creates an account with the email local part instead of being refused. The spec requires a display name at sign up (AC-5) and validation of trimmed 1–80 characters (invariant 8); the email-prefix fallback is specified only for Google first accounts (invariant 9).
**Why it matters**: The client form validates this, but the server is the authority for input rules; direct API calls and future clients bypass the check and create accounts with unintended names.
**Suggested fix**: Reject invalid display names with an explicit API error for credential sign-up, and allow the email-prefix fallback only for the Google/OAuth creation path.

### 🟡 MANAGE USERS UI ignores the API's `page` parameter, `components/admin/AccessRequests.tsx:34`
**Problem**: The list API supports `page` with a fixed page size of 50 (`app/api/access-requests/route.ts:10,30,53-54`), but the UI always fetches `/api/access-requests?status=...` with no page (`:34,48`) and renders no pagination controls. Once a status bucket has more than 50 rows, older pending requests, approved requests, or used user accounts are unreachable from `/admin` (including their approve/delete actions).
**Why it matters**: The merged MANAGE USERS screen is now the only place to approve requests and delete users, so a silent hard cap hides accounts and requests with no indication more exist.
**Suggested fix**: Add page state and previous/next controls (or load-more) to the component, or lift the cap if team size guarantees fewer than 50 rows per status.

### 🟡 Missing database check constraint on `user.role`, `lib/auth-schema.ts:36`
**Problem**: The data model requires `role` to be `member` or `admin` (`index.md:62`), and `access_requests.role`/`status` have check constraints (`lib/auth-schema.ts:114-120`, migration `0002_fat_vargas.sql`), but `user.role` is plain `text` with only a default (`lib/auth-schema.ts:29-37`, `db/drizzle/0000_cynical_synch.sql`). SQL bootstrap/seed typos or ad-hoc updates can persist invalid roles.
**Why it matters**: Code fails closed (`requireAdmin` only accepts `admin`), so this is not an escalation path, but it contradicts the schema contract and complicates the SQL-only bootstrap/promotion path in AC-11.
**Suggested fix**: Add a `user_role_check` constraint (`role IN ('member', 'admin')`) to the Drizzle schema, generate/apply the migration, and update the snapshots.

### 🟡 Progress tracker, scope, and related docs are stale, `context/progress-tracker.md:11`
**Problem**: `context/progress-tracker.md` contradicts itself: line 11 says the auth migration is "applied and verified live" while line 33 says runtime verification is pending; line 35 records the `0000`/`0001` migrations but not `0002_fat_vargas.sql`; line 34 still mentions "waitlist pages"; lines 41-42 still carry Clerk open questions/architecture decisions. `docs/scope/scope.md:37` lists the removed `lib/mail.ts` in the implementation paths.
**Why it matters**: The project relies on these files as live context; contradictory status and removed-file references make the migration record unreliable and slow the sync step.
**Suggested fix**: Reconcile the progress tracker status, record the `0002` migration application, remove stale Clerk/waitlist entries, and drop `lib/mail.ts` from `docs/scope/scope.md`.

### 🟡 Unused `@better-auth/infra` dependency, `package.json:12`
**Problem**: `@better-auth/infra` is declared in `dependencies` (`package.json:12`) and installed in the lockfile, but nothing in the app imports or references it.
**Why it matters**: Dead production dependencies enlarge the install/lock surface and create needless upgrade and audit noise.
**Suggested fix**: Remove `@better-auth/infra` with `npm uninstall @better-auth/infra` unless a planned integration needs it.

### 🟡 Redundant `getSessionUser()` calls after `requireAdmin()`, `app/api/access-requests/route.ts:33`
**Problem**: `requireAdmin()` already performs `getSessionUser()`, then the admin routes call `getSessionUser()` again (`app/api/access-requests/route.ts:33`, `app/api/access-requests/[id]/route.ts:64`, `app/api/admin/users/[id]/route.ts:22`). Each admin request doubles the session/user lookups; in the PATCH and DELETE routes the second call can also race and yield `null` (`decidedBy: admin?.id ?? null`, skipped self-delete check).
**Why it matters**: Unnecessary queries on every admin action and a small race where the decider is recorded as null instead of failing the request.
**Suggested fix**: Have `requireAdmin()` return either the denied response or the user (or add a `requireAdminUser()` helper) so routes use the already-loaded session user once.

### 🟡 `502` used for ordinary server errors, `app/api/access-requests/route.ts:73`
**Problem**: The GET handler's `catch` returns status `502` "Could not load access requests" for any error, including ordinary database/server errors. `502` means bad gateway; `500` is more appropriate for an in-app server failure.
**Why it matters**: Misleading status code for clients and monitoring.
**Suggested fix**: Return `500` for non-gateway server errors in this and similar handlers.

### 🟡 Player profile page uses `any`, `app/player/[id]/profile/page.tsx:13`
**Problem**: `useState<any>(null)` and `useState<any[]>([])` violate the code standard "avoid `any`; use explicit interfaces".
**Why it matters**: Weak type safety on a page that was touched in this branch; contradicts the strict-mode/no-any rule.
**Suggested fix**: Replace with explicit interfaces for player and score-entry shapes.

## Nits
- ⚪ `lib/auth.ts:77`, `revokeSessionsOnPasswordReset: true` is dead configuration now that the reset flow was removed (amendment 1); remove it to avoid implying reset endpoints are enabled.
- ⚪ `app/sign-in/page.tsx:5`, heading says "SIGN IN OR REQUEST ACCESS" though requesting access now happens by attempting sign-up on `/sign-up`; wording could point to sign-up.
- ⚪ `app/how-to-use/page.tsx:279`, the Admin Actions guide lists only "approve or reject access requests" and omits role choice on approval and deleting users in MANAGE USERS after amendment 2.

## Strengths
- The consume hook is now correct: `used` refused at the gate, `approved`-only conditional consume update, fatal log with current status on zero rows — matches spec value sourcing item 5.
- Server guards are consistently applied: every existing route calls `requireUser()`/`requireAdmin()` first; `/admin`, the edit-score layout, and `/profile` check the server session; UI-only hiding via `useIsAdmin()` is clearly marked cosmetic.
- Better Auth configuration matches the spec: `role` has `input: false`, 30-day rolling sessions with `updateAge` 1 day, cookie-cache-off behavior achieved by `getSessionUser` re-reading the role from the database, database-backed rate limiting with the matching `rateLimit` table/migration and RLS enabled, and Google linking uses `trustedProviders: ['google']` + `requireLocalEmailVerified: false`.
- The admin access-request implementation handles the dangerous paths carefully: conditional PATCH update with conflict response, self-delete refusal server-side (409), transactional user deletion clearing `decidedBy` and deleting the used request, decider resolution via alias, and no secrets/tokens in logs.

## Test coverage
None-by-design: no test runner is configured, so no missing-test or "no safety net" findings are raised (the gate is `npm run build`/typecheck plus `/check verify`). `docs/specs/0002-better-auth-migration/verify.md` marks the runtime manual steps complete except `GET /api/auth/ok` (`verify.md:35`) — that endpoint does not exist (Better Auth has no `/ok` route), so the step is unimplemented rather than failed. The typecheck/build gate cannot catch the runtime hook races, the concurrent-insert/delete races, or the production OAuth redirect losing its message (`proxy.ts:20`); those paths should be re-exercised in `/check verify`.
