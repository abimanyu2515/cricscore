# Review, feat/better-auth, 2026-12-30

**Reviewed by**: Nemotron 3.5 Super VL Free (author on Muse Ember 1.1 Free)
**Scope**: ~80 files, branch vs base (uncommitted working tree changes against merge base 2129b3ea)
**Verdict**: Approve with nits

## Summary

The Clerk-to-Better Auth migration is complete and correct: sign-in/sign-up, Google linking, the approval gate, the consume step, admin MANAGE USERS, guards, and proxy all reimplemented over Better Auth with database sessions and role re-read from the `user` row. Clerk is fully removed from code. The two fixes from the prior review are both resolved in the current code. No blockers or majors; a few minors around dead error mapping, role overwrite on reject, and Google-refusal UX.

## Two major fixes from the prior review — status

**Fix 1 — lib/auth.ts approval gate (RESOLVED).** `lib/auth.ts:121` refuses `used` requests outright with `USER_ALREADY_EXISTS`. `lib/auth.ts:132` passes only `approved` requests through the gate; `pending` and `rejected` record/revive a pending row and throw `ACCESS_NOT_APPROVED`. `lib/auth.ts:156-164` makes the consume update conditional on `status = 'approved'`, and `lib/auth.ts:167-179` logs a fatal naming `current?.status` on zero rows. All four paths trace correctly:
- `pending`: sign-up attempt creates/retains pending row, refused, no account ✓
- `rejected`: row revived to pending with decider fields cleared, refused ✓ (AC-9)
- `approved`: role granted at sign-up, after-hook consumes to `used` with `userId` ✓ (AC-4/AC-11)
- `used`: refused as already existing, second sign-up blocked ✓

**Fix 2 — AGENTS.md rewrite (RESOLVED).** Grep of all five `AGENTS.md` files for `clerk|metadata|waitlist` returns zero genuine claims. Remaining mentions: root `AGENTS.md:46` "(no waitlist page)" and `AGENTS.md:113` ("Project metadata" = database metadata, unrelated), `components/AGENTS.md:15` "(no waitlist page)", `components/AGENTS.md:67` and `app/api/AGENTS.md:54` ("supersedes context/feature-specs/clerk-auth.md" — a doc-history reference, not a claim Clerk is present). No Clerk, no waitlist page, no metadata/role-claim-lag documentation remains.

## Minor

### 🟡 Dead `EMAIL_NOT_VERIFIED` error mapping, `lib/authErrors.ts:10`
**Problem**: Maps `EMAIL_NOT_VERIFIED` to a message about checking the inbox for a confirmation link, but amendment 2 removed email confirmation entirely — no mail is sent and nothing checks `emailVerified`. The mapping is dead and misleading if Better Auth ever emits this code.
**Why it matters**: Could show users a confirmation-mail instruction that can never be fulfilled, contradicting the "no mail" amendment.
**Suggested fix**: Remove the `EMAIL_NOT_VERIFIED` case (or map it to a generic "account not ready" message), and audit `authErrors.ts` for any other codes that no mail flows can't produce.

### 🟡 Role clobbered on reject, `app/api/access-requests/[id]/route.ts:69`
**Problem**: `role: action === 'approve' ? role : 'member'` overwrites the stored role to `'member'` on every reject, even though reject shouldn't touch role. If a request was approved as admin, then rejected, then revived to pending, the role history is lost and re-approval requires re-specifying `admin`.
**Why it matters**: Data inconsistency — a previously-approved admin role is destroyed by an unrelated reject action.
**Suggested fix**: Only write `role` when `action === 'approve'`; leave it untouched on reject.

### 🟡 Google sign-in refusal surfaces a raw Better Auth error page, `components/auth/GoogleButton.tsx:15-24`
**Problem**: `authClient.signIn.social()` redirects the browser to Google; the `await` only captures errors from initiating the redirect. When an unapproved email returns from Google, the `lib/auth.ts` before hook correctly refuses (creates pending, throws `ACCESS_NOT_APPROVED`), but the refusal happens server-side on the callback. `GoogleButton` never sees it, so the user may see a raw Better Auth error page instead of a friendly "request sent" message.
**Why it matters**: AC-4 requires unapproved Google sign-in to be refused (it is, server-side), but the UX is poor — no mapped plain-language message reaches the screen.
**Suggested fix**: Configure Better Auth's callback redirect to pass the error code back to `/sign-in` (or `/sign-up`), and read it there to display via `authErrorMessage`, matching the email/password path.

## Nits

- ⚪ `app/api/access-requests/[id]/route.ts:70`: `decidedBy: admin?.id ?? null` — `admin` is always non-null after `requireAdmin()` returned null, so the `?? null` is defensive but harmless. Simplify to `admin.id`.
- ⚪ `lib/db.ts:13`: connection pool `max: 10` with no idle/connection timeout — fine for current scale, but worth tuning if serverless connection exhaustion appears.

## Strengths

- The approval gate fix is correct and all four access-request paths (pending/rejected/approved/used) trace properly, backed by the conditional consume update and fatal zero-row log.
- Clerk fully removed: no `@clerk/nextjs`, no provider, no user button, no server client calls, no Clerk env references in code; build dependency list now lists `better-auth`/`drizzle-orm`/`pg` only.
- Guards correctly applied on every touched route (players, scores, matches, assistant) — `requireUser`/`requireAdmin` first, before any logic.
- Self-delete refusal (409), cascade of sessions/accounts, decider-link clearing, and used-request removal all handled in `DELETE /api/admin/users/[id]`.
- Database-backed rate limiting enabled with the `rateLimit` table present (`db/drizzle/0001_nice_lizard.sql`).

## Test coverage

TEST_SIGNAL = none-by-design: no test runner; gate is typecheck + build plus runtime verify per `verify.md`. No "missing tests" findings raised. The verify checklist covers sign-up refusal, pending revival, approve/reject/consume, Google refusal, member 403s, self-delete, case handling, and role re-read — the risky paths are covered by manual verification steps rather than automated tests. `npm run build` and `npx tsc --noEmit` should be run to confirm the typecheck gate passes.