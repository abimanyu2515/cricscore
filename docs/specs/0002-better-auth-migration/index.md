# 0002. Replace Clerk Auth with Better Auth

**Date**: 2026-12-30
**Status**: In Progress

## Amendment (2026-12-30, engineer directed)

Email flows were dropped during the build. The engineer judged that buying a domain for a mail sender was not worth it for this small internal team, and that approval handled inside the app is enough. Where this spec says otherwise, this amendment wins:

1. **No mail service.** Resend, `lib/mail.ts`, and the `RESEND_*` env values are gone. Approval is recorded in the app only; an approved person creates their account directly on `/sign-up` with the approved email. The admin decide action keeps only approve and reject (no resend action, no mail failure case in AC-3).
2. **No email confirmation.** Password accounts are usable right after sign up. The `emailVerified` gate in the guards and the `/verify-email` page are removed (AC-5 part about confirmation pending states no longer applies).
3. **No password reset flow.** The `/forgot-password` and `/reset-password` pages are removed. Google sign in remains the recovery path for Google users; password users who forget their password need admin help (a future small spec if ever needed).
4. **Google linking.** Because password accounts are never email verified now, `requireLocalEmailVerified` is off and Google stays trusted for linking by matching email (AC-6 outcome unchanged, mechanism simplified).
5. **Unchanged:** approval gate and consume step, member/admin split, 30 day rolling sessions, database backed rate limiting, and Clerk removal.

## Amendment 2 (2026-12-30, engineer directed)

Three workflow changes made during the build, where this spec says otherwise this amendment wins:

1. **No separate request access step.** The `/waitlist` page and the public `POST /api/access-requests` endpoint are removed (with their rate limit module). A sign up attempt with no approved request records a pending access request in the user create hook (reviving a rejected row to pending), then refuses account creation. This covers Google sign in attempts too.
2. **Role chosen at approval.** `access_requests` gained a `role` column (member or admin). The admin approve action accepts the chosen role and the create hook grants it to the new user, replacing the SQL only promotion for normal approvals (SQL promotion remains the first admin bootstrap path).
3. **One admin section.** ACCESS REQUESTS and APP USERS merged into a single MANAGE USERS list in `/admin`: pending rows approve with role choice or reject, approved rows show the granted role, and used rows are the app users with delete user actions (self deletion still refused). A request that never became a user can be deleted from the same list.

## Amendment 3 (2026-12-30, engineer directed)

1. **Clear Google request result.** When Google sign in creates a pending access request and account creation is refused with `ACCESS_NOT_APPROVED`, redirect to `/sign-up` and show that the request was sent to the admin. Other Google errors must not be presented as access requests.
2. **Persistent in app notifications.** Show a bell and pending request list in the home and admin headers. Derive notifications from `access_requests` rows with `status = pending`, so they remain after navigation or reload and disappear only when the request is approved, rejected, or deleted. Opening a notification does not clear it. Do not add a separate notification table.
3. **Complete request coverage.** Use the existing admin guarded `GET /api/access-requests` endpoint. Return an exact total for the requested status and retain its 50 row pages. The bell opens a compact menu with the exact pending count and lets admins page through every pending request. Hide the count badge when there are no pending requests and show “No pending requests” in the menu.
4. **Refresh behavior.** Mark the request response `Cache-Control: no-store`. Refresh every 30 seconds and when the page regains focus. If a refresh fails, keep the last successful list and count, show “Could not refresh requests. Showing the last update.”, and retry on the next refresh. On 401 or 403, clear request data and hide the bell.
5. **Decision updates.** After approve, reject, or delete succeeds, remove the row from the current bell and refresh its count. Other admin sessions update on their next interval or focus refresh. Use the existing admin only `DELETE /api/access-requests/[id]` route; used requests cannot be deleted.
6. **Concurrent access requests.** Create a pending row or revive a rejected row atomically against the unique normalized email. Concurrent attempts for one email must converge on the same row without surfacing a duplicate key error or overwriting an approved, pending, or used state.

## Summary

CricScore moves sign in from Clerk to Better Auth, a sign in library (software that handles accounts and sessions) that runs inside this app and stores data in the existing Supabase Postgres database. The move is needed because the live app sits on a `vercel.app` domain, and Clerk production cannot be used on such a domain. Account creation stays behind admin approval, members and admins keep their permissions, and admins can see pending requests in the app until they decide or delete them.

## Requirements

**User stories**:
1. As a visitor, I want to request access and, once approved, create an account with Google or email and password, so that I can use the app on its current domain.
2. As a member, I want sessions, password reset, and email confirmation handled properly, so that I stay signed in across match days and can recover access myself.
3. As an admin, I want to approve or reject access requests and manage cricket data, so that only trusted people join while day to day scoring stays open to members.
4. As a visitor, I want a clear message after an unapproved Google sign in, so that I know my request reached the admin.
5. As an admin, I want pending requests to remain visible in app notifications until I decide or delete them, so that I do not miss a request.

**Acceptance criteria**:
1. **AC-1**: A signed out visitor can open the sign in, sign up, waitlist, and forgot password pages on the `vercel.app` domain. Every other page redirects to sign in, and unsigned API calls return status 401 with a JSON error body.
2. **AC-2**: A visitor submits the waitlist form with a valid email and gets exactly one pending row. Submitting again while pending gets the same success reply as a fresh submission and creates no second row, so the reply never reveals whether an email is already known. Submissions are rate limited to 5 per IP address per 10 minutes and 3 per email per hour, with status 429 past those limits.
3. **AC-3**: When an admin approves a request, its status becomes approved with decider and decision time recorded, and an invite mail goes to that email through Resend. If the mail fails, approval still stands, the admin sees an error, and a resend action can send the mail again later. Rejection sets status rejected and sends no invite mail.
4. **AC-4**: Only an email with an approved access request can create an account, by email password or by Google. Successful creation marks the request used and records the new user id on it. An unapproved email is refused on both paths.
5. **AC-5**: A person signs in with Google or with email and password. A display name is required at sign up. An email password account cannot use the app until its confirmation mail link is clicked, while a Google account counts as confirmed.
6. **AC-6**: A person who first joins with email and password, completes email confirmation, and later arrives with Google using the same email lands on the same single user account. Linking into an account whose email is not yet verified is refused.
7. **AC-7**: Permissions match the current split. Members can view everything and add scores. Only admins can add players and matches, edit or delete players and scores, and list or decide access requests. Members receive status 403 on those writes and see no admin controls, and the server enforces this even if the browser hides controls.
8. **AC-8**: Sessions last 30 days with rolling renewal during active use. A password reset ends all earlier sessions. Repeated failed sign in attempts are throttled by the built in rate limiting.
9. **AC-9**: A rejected email may submit the waitlist form again, and its row returns to pending with the decider fields cleared.
10. **AC-10**: No Clerk code remains in the shipped app: the Clerk package, provider component, user button component, and server client calls are gone, the build passes, and no TypeScript errors remain.
11. **AC-11**: The first admin path works on a fresh database. Emails seeded as approved can sign up, and after an admin sets `role` to admin in SQL those users can approve requests, with the change taking effect with no code deploy.
12. **AC-12**: When an unapproved email first tries Google sign in, the access request is recorded, no user account is created, and the browser returns to `/sign-up` with a clear message that the request was sent to the admin. Only the Better Auth `error` query value `ACCESS_NOT_APPROVED` shows this message. Other Google errors, including a missing usable email, show generic sign in failure text and do not create an access request when no email is available.
13. **AC-13**: Admins see a bell with pending access requests in the home and admin headers. The bell opens a compact menu and shows the exact pending count and request emails in the existing newest first order, with access to every result across 50 row pages. Each request links to the pending request list. Hide the count badge when there are no requests and show “No pending requests” in the menu. Opening a request does not clear it. It remains until approved, rejected, or deleted, including after navigation and reload. Successful admin actions remove the row immediately and refresh the count. Refresh failures preserve the last successful display, show “Could not refresh requests. Showing the last update.”, and retry on the next refresh. Unauthorized responses clear request data and hide the bell.
14. **AC-14**: Concurrent attempts for the same normalized unapproved email create only one pending request and no user account. Both attempts receive the expected `ACCESS_NOT_APPROVED` result rather than a duplicate key failure. A concurrent submission cannot overwrite a pending, approved, or used request.

## Decision

**Chosen option**: Option 2, Better Auth in this app with Drizzle on Supabase Postgres.

Better Auth replaces Clerk in place on the current branch. Accounts start fresh, the waitlist approval flow and the member and admin permission split carry over unchanged, and sign in methods are Google plus email and password.

**Implementation skills**: `better-auth-best-practices` (`better-auth/skills`, `.agents/skills/better-auth-best-practices/`) · `better-auth-security-best-practices` (`better-auth/skills`, `.agents/skills/better-auth-security-best-practices/`) · `email-and-password-best-practices` (`better-auth/skills`, `.agents/skills/email-and-password-best-practices/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.agents/skills/supabase-postgres-best-practices/`)

Settled by the architect, with the runner up in brackets: link a later Google arrival to an existing password account with the same verified email (Better Auth account linking with Google as a trusted provider) [runner up: refuse the second method]; store Better Auth sessions in the database with a 30 day rolling expiry and renewal after 1 day of activity [runner up: cookie only sessions]; use database backed rate limiting so limits hold across serverless instances [runner up: memory storage]; register a background task handler so mail sends finish after the response on Vercel [runner up: plain awaited sends]; keep the library default scrypt password hashing [runner up: Argon2id through an added package]; keep default 1 hour lifetimes for verification and reset tokens [runner up: shorter custom lifetimes]; keep the session cookie cache off so a role change applies at once [runner up: cookie cache on]; trust only the origins named in Configuration [runner up: trust every preview origin].

## Feature design

**Data model sketch**:

1. `user`: `id` primary key, `name` required, `email` required and unique with value stored in lowercase, `emailVerified` required boolean, `image` nullable, `role` required with values member or admin and default member, `createdAt` and `updatedAt` required. The `role` field is declared through Better Auth `user.additionalFields` with client input off, so sign up can never set it.
2. `session`: `id` primary key, `userId` foreign key to `user` with cascade delete, `token` required and unique, `expiresAt` required, `ipAddress` nullable, `userAgent` nullable, `createdAt` and `updatedAt` required.
3. `account`: `id` primary key, `userId` foreign key to `user` with cascade delete, `accountId` required, `providerId` required with values google or credential, `accessToken`, `refreshToken`, `idToken`, `accessTokenExpiresAt`, `refreshTokenExpiresAt`, and `scope` nullable, `password` nullable holding the hash for credential accounts only, `createdAt` and `updatedAt` required. Unique on the pair of `providerId` and `accountId`.
4. `verification`: `id` primary key, `identifier` required, `value` required, `expiresAt` required, `createdAt` and `updatedAt` required.
5. `access_requests`: `id` primary key, `email` required and unique with value stored in lowercase, `status` required with values pending, approved, rejected, or used, `decidedBy` nullable foreign key to `user`, `decidedAt` nullable, `userId` nullable and unique foreign key to `user`, `createdAt` and `updatedAt` required.
6. One `user` has many `session` rows and many `account` rows. One admin `user` decides many `access_requests` rows. An `access_requests` row joins to `user` by normalized email, and its `userId` column records that join once used. Deleting a user cascades to sessions and accounts. Table names follow the generated Drizzle schema that Better Auth expects, with model names mapped through the adapter config.

**State transitions**:

1. Access request: pending to approved, pending to rejected, rejected to pending on a fresh submission with decider fields cleared, approved to used on account creation. Approve and reject are valid only from pending, and every other admin action on a row answers status 409. No other transitions are valid. Creating or reviving a pending row is conflict safe and atomic on the normalized unique email; concurrent submissions converge on one row and cannot overwrite pending, approved, or used states.
2. User role: member to admin and admin to member by SQL update only. No endpoint changes roles.
3. A pending request is also its notification. Reading it does not change its status or create notification state; approval, rejection, or deletion removes it from the pending notification list.

**API surface**:

1. `app/api/auth/[...all]/route.ts`, GET and POST, the Better Auth handler mounted by the Next.js handler helper. It serves sign up, sign in, sign out, and Google start and callback endpoints. Auth requirement: public, with Better Auth rate limiting on. An unapproved Google sign in uses its error callback URL; the `ACCESS_NOT_APPROVED` error returns to `/sign-up` with request status. Other errors remain errors. Throttled requests return status 429.
2. `POST /api/access-requests`, public. Input: `email` required. Output: the same success message for a new, pending, approved, or used email, with the approved and used cases worded only as a sign up or sign in prompt and no status leaked beyond that. A rejected email returns to pending with decider fields cleared. Errors: invalid email format, status 429 past the limits in **AC-2**.
3. `GET /api/access-requests`, admin only. Inputs: `status` optional filter, `page` optional starting at 1, page size fixed at 50, sorted by `createdAt` descending with `id` descending as tie break, defaulting to pending rows. Output: `data` rows with `email`, `status`, `createdAt`, `decidedAt`, and the decider email resolved from `user`, blank when that account no longer exists, plus `total`, the exact number of rows matching the requested status filter. Responses use `Cache-Control: no-store`. Errors: 401 signed out, 403 non admin, 422 for an unknown status value.
4. `PATCH /api/access-requests/[id]`, admin only. Input: `action` with values approve or reject. Approve sets approved with decider fields and the chosen role. Reject sets rejected. Errors: 401, 403, 404 unknown id, 409 when the action does not fit the current status, 502 on a database failure.
5. `DELETE /api/access-requests/[id]`, admin only, using the existing route. Deletes a request that has not become a user account. Errors: 401, 403, 404 unknown id, 409 for a used request, 502 on a database failure.
6. Existing player, score, match, and assistant routes keep their paths and payloads. Their guards are reimplemented in `lib/auth.ts` over the Better Auth session instead of Clerk claims, returning the same 401 and 403 JSON shapes as today.
7. `proxy.ts` keeps the deny by default shape with an explicit public list: the sign in, sign up, waitlist, forgot password, reset password, and verify email pages, the auth handler paths under `/api/auth`, the waitlist submission endpoint, the keep alive cron path guarded by its own schedule check, and static assets such as the manifest. An optimistic session cookie check protects everything else, while route handlers and server pages make the real session and role checks. Session cookie cache stays off, so role reads always come fresh from the database.

**Page routes and landings**:

1. Paths: `/sign-in` and `/sign-up`. Successful sign in or Google sign in lands on `/`. A denied first Google sign in uses `errorCallbackURL` with a request status query. When the appended Better Auth `error` query value is `ACCESS_NOT_APPROVED`, `/sign-up` displays “Your access request was sent to the admin. You can sign in after it is approved.” Other OAuth errors, including an unavailable email, show “Sign in failed. Try again.” and never show the request sent message. If Google supplies no usable email, do not create or revive an access request.
2. Google callback addresses and error callback addresses are absolute URLs built from `window.location.origin`; the auth handler validates them against trusted origins.
3. Admins see a notification bell in the home `TopNav` and admin `AdminHeader`. The bell opens a compact menu that shows the exact count and email of pending requests in the existing newest first order, and links to `/admin`. The list uses the endpoint's 50 row pages so every pending request is reachable. Hide the count badge at zero and show “No pending requests” in the menu. It refreshes every 30 seconds and when the page regains focus. Reading or opening a request does not clear it; pending request rows remain the source of truth. A successful approve, reject, or delete removes the row immediately and refreshes the count. Other admin sessions refresh on their next interval or focus event. Responses are not cached. On a temporary refresh failure, retain the last successful data and show “Could not refresh requests. Showing the last update.” Retry at the next interval or focus event. On 401 or 403, clear the data and hide the bell.

**Value sourcing**:

1. Current user id for guards and for `decidedBy`: the `userId` column of the live session row, read through Better Auth session lookup on the server.
2. Admin check result: the `role` column of that user row, re-read with the session because custom fields are not served from the cookie cache.
3. Approval gate result at sign up: the row in `access_requests` whose normalized email equals the normalized sign up email, read inside the user create before hook. Google first sign in passes through the same hook because it also creates a user.
4. Invite mail recipient and request status shown in the admin panel: the `email` and `status` columns of the request row named by the route id.
5. Consumed request on sign up: in the user create after hook, a conditional update sets status used and `userId` to the new user id only while the row is still approved. Zero rows changed is a fatal logged error for the admin to repair by hand, and the unique email column on `user` remains the backstop against two accounts for one email.
6. Role shown in the browser: the role on the session user returned by the Better Auth client, used only to hide controls. The server answer in item 2 is the authority.
7. Google request result: the Better Auth callback `error` query value and the `ACCESS_NOT_APPROVED` code determine whether the sign up page shows the request sent message. The error callback URL itself is set by `GoogleButton`.
8. Notification email, creation date, list ordering, and persistence: pending rows returned by `GET /api/access-requests?status=pending`; `total` is the exact matching row count. A row leaves the notification list when its database status changes or the row is deleted.
9. Concurrent access request result: the unique normalized `access_requests.email` key and the conflict safe atomic create or revive operation. After a conflict, the persisted request status controls the approval gate; submissions cannot overwrite pending, approved, or used rows.

**Key invariants**:

1. No account exists for an email that has no approved access request, enforced in the create hook and backed by the unique email column.
2. An approved request is consumed at most once, enforced by the status change to used plus the unique nullable `userId` column.
3. `role` can be set only from SQL. Sign up input cannot carry it.
4. Emails are normalized to lowercase before every lookup and insert on both tables.
5. Password accounts stay out of the app until `emailVerified` is true. Google accounts are created verified by the provider flow.
6. No mail sent state is stored. Resend stays available on every approved request, and its result comes from the action response plus the server log.
7. Rate limits: waitlist submission 5 per IP address per 10 minutes and 3 per email per hour. Sign in and other auth endpoints use the Better Auth rate limit defaults. Throttled replies carry status 429.
8. Validation: the display name is trimmed and must be 1 to 80 characters. Email format is checked by one shared validator in `lib`, used by both the browser forms and the server routes, after lowercase normalization.
9. Google linking fires only when the existing account email is already verified. A Google first account cannot later add a password, and its sign up name comes from the Google profile, falling back to the part of the email before the at sign.
10. Only admins can read pending access requests or their exact count for notifications. Notification state is derived from pending request rows, is not separately stored, and cannot be dismissed by opening the bell or navigating away.

**Security model**:

1. Signed out: sign in, sign up, waitlist, forgot password, and reset password pages, plus the waitlist submission endpoint and the auth handler paths.
2. Member: view pages and data, add scores, and use the assistant, matching the current Clerk spec split.
3. Admin: member rights plus player and match creation, player and score edits and deletes, and access request listing and decisions.
4. Server guards are the authority for every write. Browser checks only hide controls.
5. Password reset revokes all sessions (`revokeSessionsOnPasswordReset`). Minimum password length is 8 and maximum is 128, per the engineer pick recorded in Rationale.
6. Secrets stay on the server. Auth failure and mail failure logs record the email involved and never tokens, passwords, or secret values.
7. Error mapping lives in `lib/auth.ts`. Own routes keep the current `{ error }` JSON shape and add a stable `code` field beside the message for auth area failures. Better Auth refusal codes for an unapproved email, an unverified email, and an email that already has an account are mapped there to plain messages the screens can show, so raw library codes never reach the browser.
8. The notification bell only loads for admins and reads through the existing admin guarded access request endpoint. Members cannot read request emails or counts. A 401 or 403 clears any previously displayed request data.

**Configuration required**:

1. `BETTER_AUTH_SECRET`: encryption secret for tokens and cookies, at least 32 characters, set in the Vercel project for production and preview.
2. `BETTER_AUTH_URL`: the deployed origin, for example the `vercel.app` address, used for callbacks and trusted origins.
3. `DATABASE_URL`: Supabase Postgres connection string for the Drizzle adapter on the server only, using the `pg` driver. Runtime uses the transaction pooler with prepared statements off. Migrations run through the session pooler and are applied by hand to production, never auto applied at boot.
4. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: the team own Google OAuth credentials, with the Better Auth Google callback address registered in the Google console.
5. `RESEND_API_KEY` and `RESEND_FROM_EMAIL`: Resend sending credentials and a sender identity. A verified sending domain is a launch requirement, because the service test sender reaches only the Resend account owner.
6. `BETTER_AUTH_TRUSTED_ORIGINS`: optional comma separated list of extra trusted origins, such as Vercel preview addresses used during development. Production runs on `BETTER_AUTH_URL` alone.
7. Removed: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` are deleted from env settings once the build lands.

**Critical test scenarios**:

1. Happy path: request access, admin approves and the invite mail arrives, the person signs up with email and password, clicks the confirmation mail, signs in, and adds a score. Verifies **AC-2**, **AC-3**, **AC-4**, **AC-5**.
2. Happy path: an approved person chooses Google instead, confirms nothing by mail, and lands signed in. Verifies **AC-4**, **AC-5**.
3. Failure case: invite mail sending fails at approval. The row stays approved, the admin sees the error, and resend later delivers the mail. Verifies **AC-3**.
4. Failure case: an unapproved email attempts sign up and Google sign in. Both are refused and no user row appears. Verifies **AC-4**.
5. Failure case: a rejected email submits again and returns to pending. Verifies **AC-9**.
6. Auth and permission: a member calls player creation and score edit endpoints and receives 403 while her own score creation succeeds. Verifies **AC-7**.
7. Auth and permission: after SQL sets a user role to admin, that user can list and approve requests with no deploy. Verifies **AC-11**.
8. Session case: password reset completes and an earlier session token no longer loads a user. Verifies **AC-8**.
9. Linking case: the same email joins by password first and Google second and ends as one user with two account rows. Verifies **AC-6**.
10. Google request feedback: an unapproved Google sign in with a usable email creates one pending request and no user, then returns the request sent message. A different OAuth error or a missing email shows generic failure text and does not create a request without an email. Verifies **AC-12**.
11. Admin notifications: an admin sees the compact menu, exact count, and all pending request emails through paging, including when there are more than 50. With no pending requests, the badge is hidden and the menu says “No pending requests.” Opening an item leaves it visible. Approving, rejecting, or deleting removes it immediately. Another admin session updates on focus or the next interval. Verifies **AC-13**.
12. Notification refresh errors: a temporary endpoint failure preserves the last successful list and count, shows “Could not refresh requests. Showing the last update.”, and retries on focus or the next interval. A 401 or 403 clears the data and hides the bell. Verify the endpoint response is not cached. Verifies **AC-13**.
13. Concurrent request creation: submit simultaneous Google attempts for one new unapproved email and verify one pending row, no user, and `ACCESS_NOT_APPROVED` for both attempts. Repeat with a rejected row and verify it returns to one pending row with decision fields cleared. Verify a concurrent submission cannot overwrite a pending, approved, or used row. Verifies **AC-9**, **AC-12**, and **AC-14**.
14. Request deletion: the existing admin only delete route removes pending, approved, or rejected requests, refuses used requests, and removes a pending notification after success. Verifies **AC-13**.

## Build plan

Skateboard approach, matching the scope header: get the thinnest usable slice of the whole working first, then grow it. Slice 1 proves one person can sign up and reach the app, slice 2 adds approval and mail, slice 3 brings the screens to parity and removes Clerk.

1. Add `better-auth` and `drizzle-orm` plus the `pg` Postgres driver and `drizzle-kit`, remove `@clerk/nextjs`, generate the auth schema, and apply one migration creating the five tables through the session pooler on the Supabase project used by the deployed app. Runtime connections use the transaction pooler with prepared statements off. Satisfies **AC-5**, **AC-10**.
2. Create `lib/auth.ts` as the Better Auth server instance with the Drizzle adapter, Google provider with account linking trusted only for already verified emails, email and password config with verification required, 8 character minimum length, session revocation on reset, 30 day rolling sessions with the cookie cache off, database backed rate limiting, trusted origins from configuration, and the Vercel background task handler. Mount the handler at `app/api/auth/[...all]/route.ts` and prove the ok endpoint answers. Satisfies **AC-1**, **AC-5**, **AC-6**, **AC-8**.
3. Create the browser auth client and rebuild the sign in and sign up pages as own forms calling it, with Google button, name field, and confirmation pending states. Replace the proxy gate and the guard functions in `lib/auth.ts` so existing routes enforce session and role over Better Auth with the same 401 and 403 shapes. Satisfies **AC-1**, **AC-5**, **AC-7**.
4. Add the `access_requests` table work: public submission endpoint with per email and per IP rate limiting, admin list and decide endpoints with approve, reject, and resend actions, and the user create hooks that refuse unapproved emails and consume approved requests. Satisfies **AC-2**, **AC-3**, **AC-4**, **AC-9**, **AC-11**.
5. Wire Resend sending for invite, verification, and password reset mails, with the plain sign up link in the invite, failure logging without secret values, and admin error surfacing on failed sends. Satisfies **AC-3**, **AC-5**, **AC-8**.
6. Add forgot password and reset password pages, replace the Clerk user button in the top navigation with an own account menu built on the auth client session, and point unreadable states at the new pages. Satisfies **AC-1**, **AC-5**, **AC-8**.
7. Delete every Clerk remnant: provider wrapper, user button usage, server client waitlist calls, and Clerk env references. Update the how to use page wording and the context docs to the Better Auth flow. Satisfies **AC-10**.
8. Seed approved rows for the founding admin emails, deploy, sign up the first admin, promote by SQL, then announce the waitlist to the team. Satisfies **AC-11**.
9. Set the Google error callback to the sign up status state and show the request sent message only for `ACCESS_NOT_APPROVED`; use generic failure copy for other errors and do not create a request without a usable email. Satisfies **AC-12**.
10. Add conflict safe atomic pending request creation and rejected row revival on the unique normalized email, preserving other request states under concurrent submissions. Satisfies **AC-9**, **AC-14**.
11. Add the admin bell and compact menu to the home and admin headers. Return the exact count and paged request data through the existing guarded endpoint, hide the badge at zero and show the empty state, mark responses not to be cached, keep requests visible after opening, refresh on an interval and page focus, preserve and label the last good data on transient failures, and clear it on unauthorized responses. Remove resolved rows immediately after successful actions and refresh the count. Satisfies **AC-13**.

## Consequences

**Positive**:
1. Sign in works on the live `vercel.app` domain with no domain purchase and no per user auth pricing.
2. Accounts, sessions, and roles sit in the team own database and can be inspected with SQL.
3. Password reset and email confirmation give members self service recovery that PIN entry never had.

**Negative / tradeoffs**:
1. The team operates auth upgrades, mail deliverability, and OAuth credential care that Clerk carried before.
2. Rate limiting on serverless functions stays weaker than a dedicated store, accepted here with database backed limits as the mitigation.
3. An approved email can be registered by whoever clicks the confirmation mail first, mitigated by verification but not eliminated. A signed invite token was declined to keep the flow simple.

**Neutral**:
1. The permission split and the daily scoring flow do not change. Only sign in, account creation, and approval plumbing change.
2. Auth tables are new. The players and score tables and their computed stats triggers are untouched.
3. Docs written for Clerk, including `context/feature-specs/clerk-auth.md`, become history once this ships and should be marked superseded by the sync step.
4. The notification bell reads existing pending requests, so this change needs no database migration or separate notification retention policy.

## Migration plan

**Strategy**: big bang on this branch, justified by the premise note: Clerk exists only as uncommitted code, the live site still runs PIN entry from `main`, and no accounts move. Keeping both auth systems during transition was offered and declined.

**Phases**:
1. Build on `feat/better-auth`, replacing the Clerk diff in place while keeping the branch non Clerk parts such as the keep alive cron.
2. Apply the schema migration to the production Supabase project, set the new env values on Vercel, register the Google callback address, and verify the Resend sending domain. The verified domain is a launch blocker, not an optional step.
3. Seed approved rows for founding admins, deploy, promote the first admin in SQL, and open the waitlist to the team.

**Rollback**: Redeploy the previous `main` build, which restores PIN entry. The new auth tables can stay in place harmlessly, and no cricket data was transformed, so nothing needs reversing in the players or scores tables. Remove the new env values only after the redeploy is confirmed. Accounts and scores created under Better Auth after launch would be stranded by a rollback, which is acceptable only while the launch freeze holds and no announcement has gone out.

**Risks**:
1. A wrong `BETTER_AUTH_URL` or unregistered Google callback breaks sign in on the deployed domain. Mitigation: verify both against the exact deployed origin before announcing.
2. Mail sent from serverless code can be dropped when the function ends. Mitigation: the background task handler from Decision.
3. Drizzle connecting through the Supabase pooler from Vercel can exhaust connections under load. Mitigation: pooler sizing at the framework default and a small server side pool, watched during the first match days.

## Follow-up

1. The four installed implementation skills are not yet named in any `AGENTS.md`. The three Better Auth skills belong in `lib/AGENTS.md` where `lib/auth.ts` lives, and the Supabase Postgres skill belongs in `db/AGENTS.md`. The sync step owns writing those entries.
2. Connect the Supabase MCP server in your own agent config to use it during the build. Server address: `https://mcp.supabase.com/mcp`, then complete the OAuth sign in it asks for. Prefer a scoped or development project for day to day use, and treat production access with care.
3. Declined during discovery and recorded so they are not offered again mid build: the Resend skills and the Vercel React skills, plus the Resend and Vercel devtools MCP servers.
4. The founding admin emails to seed under **AC-11** are known only to the engineer. Supply them at build time before the deploy step runs.
5. Vendor facts that move fast, such as Resend plan limits and Google OAuth setup screens, were taken from knowledge at design time. Confirm them when the keys are created during the build.
6. After launch, watch sign up abuse and mail bounce signs. If either appears, the agreed next step is a shared rate limit store and a signed single use invite token, each as its own small spec.

## Rationale

See [rationale.md](rationale.md) for the context, options considered, and reasoning.

