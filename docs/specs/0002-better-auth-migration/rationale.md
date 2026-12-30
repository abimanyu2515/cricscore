# 0002 rationale

## Context

The app is live on a `vercel.app` subdomain. Clerk production instances require a custom domain, so the Clerk build prepared on branch `feat/better-auth` cannot go live as it stands. That Clerk work is uncommitted, no real Clerk users exist, and the deployed build still uses the older PIN entry from `main`. Scope rows A and B already describe the intent this spec serves: sign in behind admin approval, and an admin role checked on the server.

Constraints in play: one small team, hosting on Vercel, data in one Supabase Postgres project, and support for Google sign in plus email and password sign in. The consequence of not deciding is a branch carrying a dead auth implementation while the live PIN entry stays in place.

> ⚠️ Premise note: Replacing the whole auth layer in one cut is normally risky, since a mistake locks every user out at once. Here the blast radius is small because Clerk never shipped and there are no Clerk accounts to migrate. If real Clerk users existed, the right shape would be building Better Auth alongside Clerk, migrating people gradually, and retiring Clerk last. That path was offered and declined in favour of replacing in place.

## Options considered

### Option 1: Keep Clerk and add a custom domain

Buy a domain, point it at the deployment, and finish the Clerk build as designed.

**Pros**:
1. The prepared Clerk code stays, and invitation mail, dashboards, and user management come hosted.

**Cons**:
1. Production Clerk needs a domain the team owns, so go live waits on buying and configuring one.
2. Auth data and pricing stay with an outside vendor.

### Option 2: Better Auth in this app, Drizzle on Supabase Postgres

Run Better Auth inside the Next.js app with its Drizzle adapter against the existing Postgres database, and keep the waitlist flow on a custom table.

**Pros**:
1. Works on the current `vercel.app` domain with no new domain to buy.
2. User data, sessions, and roles live in the database the team already runs, and the library handles password hashing, sessions, Google sign in, verification, and reset flows.

**Cons**:
1. The team now operates auth software itself, including library upgrades and mail deliverability.
2. Approval invites and reset mails need a mail service, chosen here as Resend.

### Option 3: Supabase Auth, the database platform built in sign in

Use the sign in system that ships with the Supabase project already in use.

**Pros**:
1. One less library, and user management sits beside the tables the app already queries.

**Cons**:
1. The approval gate, role handling, and account linking still need custom hooks and tables, so the saving over Option 2 is smaller than it first looks.
2. Auth behaviour ties to the Supabase dashboard and its settings model.

### Option 4: Roll custom auth on the existing tables

Build sessions, password hashing, and sign in endpoints directly in app code.

**Pros**:
1. No new library and full control over every rule.

**Cons**:
1. Password hashing, token expiry, reset flows, and account linking are exactly the parts teams get wrong, and every fix lands on this team.

## Rationale

The deciding force is the domain constraint from Context. Clerk production cannot run on the live `vercel.app` address, so Option 1 blocks go live on a purchase and DNS project that has nothing to do with cricket scoring. Option 2 removes that blocker while reusing the database and hosting already paid for, and its built in flows cover verification, reset, and linking that Option 4 would leave to hand rolled code. Option 3 was the strongest runner up because the project already runs Supabase, but the approval gate and role rules still need custom tables and hooks either way, and Better Auth keeps auth behaviour in reviewed library code rather than dashboard settings. The engineer preferred an 8 character password minimum over the recommended 12. The shorter floor is accepted here because Google sign in carries much of the team, rate limiting throttles guessing, and the tradeoff is recorded rather than hidden.

## Amendment 3 rationale

An unapproved Google sign in is an expected approval outcome, not a generic provider failure. Better Auth returns the approval error code through the configured OAuth error callback, so the app can show the request sent message only for that case and keep other sign in errors distinct.

Pending `access_requests` rows already provide durable state. Using them for the bell avoids duplicate notification records and makes approve, reject, or delete the natural point at which a notification disappears. The engineer chose bells in the existing home and admin headers rather than introducing a shared header across every page. The tradeoff is that notifications are not visible on other routes. A 30 second refresh and refresh on page focus avoids adding real time infrastructure for this small team.

The existing admin request endpoint already supports 50 row pages, so the bell can reach every pending request through that endpoint without a new table or route. An exact total keeps the badge honest when there are more than 50 rows. Responses are not cached; a transient refresh failure keeps the last good display visible and marked as potentially stale, while an authorization failure clears request data.

The engineer chose a compact menu in the existing headers, with the badge hidden at zero and a “No pending requests” empty state. This keeps the bell useful without taking space from the page headers.

The current user creation hook reads before it inserts or revives a request. Simultaneous attempts for the same email can collide with the unique email constraint. A conflict safe atomic create or revive operation makes those attempts converge on one row, keeps existing pending, approved, and used states intact, and allows the approval gate to return the result for the persisted state.

Only `ACCESS_NOT_APPROVED` is an access request result. Other Google errors use the generic text “Sign in failed. Try again.” If Google provides no usable email, no request row is created. This keeps the request sent message accurate and prevents malformed identities from entering the approval queue.

