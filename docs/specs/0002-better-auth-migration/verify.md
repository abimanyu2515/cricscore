# Verify: Better Auth migration · spec 0002 · updated 2026-12-30

_Steps derived from spec 0002 acceptance criteria and its value sourcing table. `/check verify` runs these; `/test` locks the durable ones. Most steps need the env values set and the migration applied first (see spec Configuration required)._

## UI / manual

- [x] Signed out, visit `/`, `/admin`, `/matches`, `/leaderboard` → each redirects to `/sign-in` → AC-1
- [x] Signed out, visit `/sign-in`, `/sign-up` → each loads on the deployed domain, and `/waitlist` returns 404 (removed by amendment 2) → AC-1
- [x] Signed out, `POST /api/players` → 401 with a JSON error body → AC-1
- [x] Sign up attempt with a new email → refused with the request sent message, exactly one pending row in `access_requests`, no user row → AC-2 as amended
- [x] Sign up attempt again with the same pending email → same refusal, still one row → AC-2 as amended
- [x] Google sign in attempt with an unapproved email → refused the same way and records a pending request → AC-2 as amended
- [x] Sign up attempt with a rejected email → row returns to pending with decider fields cleared → AC-9
- [x] Admin approves a request in `/admin` MANAGE USERS with role MEMBER → row shows approved as member with decider and decision time; the person signs up and lands as member (no mail, per amendment) → AC-3
- [x] Admin approves with role ADMIN → that person signs up and lands with the admin role, no SQL needed → AC-3, AC-11 as amended
- [x] Admin rejects a request → row shows rejected → AC-3
- [x] Unapproved email tries email sign up → refused, no user row → AC-4
- [x] Unapproved email tries Google sign in → refused, no user row → AC-4
- [x] Approved email signs up with email and password (no name) → refused until a display name is given → AC-5
- [x] Approved email signs up with a display name → signed in right away on `/`, can add a score (no confirmation step, per amendment) → AC-5
- [x] Approved email chooses Google instead → lands signed in → AC-5
- [x] Same email joins by password first, then arrives with Google → one user with a credential account and a google account → AC-6
- [x] As a member: `POST /api/players` and a score `PATCH` → 403; adding a score succeeds; no admin controls shown → AC-7
- [x] As an admin: add a player and a match, edit and delete a player and a score → all succeed → AC-7
- [x] No reset flow: `/forgot-password` and `/reset-password` return 404, and no mail is sent anywhere in the approval or sign up flows (per amendment) → AC-8 as amended
- [x] Repeat failed sign in attempts → throttled by the built in rate limiting → AC-8
- [x] Fresh database path: seed an approved row, sign up, set `role` to admin in SQL → that user can list and approve requests with no deploy → AC-11
- [x] Role re-read: change `role` in SQL while signed in (no cookie cache) → next admin call reflects the new role at once → AC-11, value sourcing item 2
- [x] Consume on sign up: approve, sign up, check the request row → status used with the new user id recorded, and a second sign up with the same email is refused → AC-4, value sourcing item 5
- [x] Case handling: approve `Person@Example.com`, sign up as `person@example.com` → allowed, stored lowercase on both tables → AC-4, value sourcing items 3 and 4
- [x] Invite recipient shown in admin comes from the request row named by the route id, including after editing rows in SQL → AC-3, value sourcing item 4
- [ ] Unapproved Google sign in with a usable email records one pending request, creates no user, and returns to `/sign-up` with the request sent message → AC-12
- [ ] A different Google OAuth error or a Google profile with no usable email shows generic failure text, does not show the request sent message, and does not create a request without an email → AC-12
- [ ] Concurrent Google attempts for one new unapproved email create one pending row, no user, and return `ACCESS_NOT_APPROVED` to both attempts → AC-14
- [ ] Concurrent attempts against a rejected request revive the same row once, clear decision fields, and do not expose a duplicate key error → AC-9, AC-14
- [ ] A concurrent request attempt cannot overwrite a pending, approved, or used request → AC-14
- [ ] Admin bell opens a compact menu, shows the exact pending count and request emails in newest first order, and pages through all requests when there are more than 50 → AC-13
- [ ] With no pending requests, the count badge is hidden and the menu displays “No pending requests” → AC-13
- [ ] Opening a bell item does not clear it. Successful approve, reject, or delete removes it immediately and refreshes the count → AC-13
- [ ] A transient notification refresh error preserves the last successful display, shows “Could not refresh requests. Showing the last update.”, then retries on focus or the next interval → AC-13
- [ ] A 401 or 403 notification response clears request data and hides the bell; the endpoint response uses `Cache-Control: no-store` → AC-13

## Commands

- [ ] `GET /api/auth/ok` on the deployed app → `{ status: "ok" }` → AC-1
- [x] `npm run build` → passes with no TypeScript errors → AC-10
- [x] Search the shipped code for `@clerk/nextjs`, `ClerkProvider`, `UserButton`, `clerkClient` → no matches outside docs history → AC-10
- [x] Confirm the six auth tables (`user`, `session`, `account`, `verification`, `access_requests`, `rateLimit`) and constraints exist live (`\d user`, `\d access_requests`, `\d rateLimit`) → AC-5, AC-11

## Acceptance criteria coverage

- AC-1 … covered by signed out page/API steps and `/api/auth/ok`
- AC-2 … covered by sign up attempt steps (standalone waitlist removed by amendment 2)
- AC-3 … covered by approve and reject steps (mail parts removed by amendment)
- AC-4 … covered by unapproved sign up, Google refusal, consume, and case handling steps
- AC-5 … covered by sign up and Google steps (confirmation step removed by amendment)
- AC-6 … covered by the linking step
- AC-7 … covered by the member and admin permission steps
- AC-8 … covered by the throttling step (reset parts removed by amendment)
- AC-9 … covered by the rejected resubmission step
- AC-10 … covered by the build and Clerk search steps
- AC-11 … covered by the fresh database and SQL role steps
- AC-12 … covered by the Google request feedback, unrelated OAuth error, and missing email steps
- AC-13 … covered by exact count, paged bell lifecycle, refresh error, and authorization steps
- AC-14 … covered by concurrent new and rejected request creation steps
