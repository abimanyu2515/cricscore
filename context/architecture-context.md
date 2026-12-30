# Architecture Context

## Stack

| Layer            | Technology              | Role                                                           |
| ---------------- | ----------------------- | -------------------------------------------------------------- |
| Framework        | Next.js 16 + TypeScript | Full-stack app with server/client boundaries                   |
| UI               | Tailwind     | Component composition and styling                              |                       |
| Database         | Supabse  + PostgreSQL     | Relational metadata: players, match scores and score computation |
| Authentication   | Better Auth             | Sign-in (Google + email/password), access requests (created on sign up attempt), sessions and the admin role, stored in Postgres via Drizzle |


## System Boundaries

- `app/api` — Authenticated request handlers: input validation, users/admin verification, storing and retrieving players, scores and stats.
- `lib` — Shared infrastructure: Supabase client, access control helpers, and utilities.
- `components` — UI composition: canvas surfaces, sidebars, dialogs, and interactive elements.
- `db` — Database table schema.

## Storage Model

- **Database**: metadata, relationships, scores and stats.
- Players name, role and scores with corresponding matches and computed overall stats in PostgreSQL.
- `matches` table stores team-level fixture/result data (`team_1`, `team_2`, scores, overs, result, location, date, type) for the `/matches` page. It is **standalone** — no foreign key relationship to `score_entries` or `computed_stats`. `team_2` is free text, not a reference to `players` or any team-registry table.
- Deliberate tradeoff: a `match_id` FK on `score_entries` was considered (to guarantee two players' entries refer to the exact same match) but rejected — as opponent teams grow, a dropdown/select sourced from a `teams` or `matches` table becomes unscrollable/unusable in the add-score flow. Free-typed `match_label` + `match_date` on `score_entries` remains the only match identifier at the player-score level.
- Consequence: there is no reliable programmatic join between a `matches` row and the `score_entries` rows for that same match — only a loose match_date correlation. If a "who played in this match" feature is ever needed, it will require a separate design pass (not solved by this decision).

## Auth and Collaboration Model

- Better Auth runs in this app with the Drizzle adapter on Supabase Postgres (`lib/auth.ts`, schema in `lib/auth-schema.ts`). Trying to sign up sends the access request (recorded as pending by the user create hook when no approved request exists; there is no separate request access page). An admin approves it in `/admin` under MANAGE USERS, choosing the role (member or admin) the account receives, and the person signs up again with that email. Only an approved email can create an account; approval is consumed on sign up in the `access_requests` table and its stored role becomes the new user's role. No account exists before approval.
- `proxy.ts` denies by default with an optimistic session cookie check: only the paths in `lib/authRoutes.ts` are reachable signed out. Signed-out pages redirect to `/sign-in`; signed-out API calls get 401. Route handlers and pages make the real checks.
- The admin role is the `role` column on the Better Auth `user` row (`admin` or `member`), set only from SQL and re-read from the database on every guard. Sign up input can never set it.
- `lib/auth.ts` owns the access rules: `requireUser()` and `requireAdmin()` for route handlers, `requireAdminPage()` for server pages and layouts.
- Admin only: access requests, adding matches, adding/editing/deleting players, editing/deleting scores. Any signed-in user: all reads, the assistant, adding scores.
- `useIsAdmin()` only hides controls in the UI. It is never the access check.
- Users, sessions, roles and access requests live in Postgres (`user`, `session`, `account`, `verification`, `access_requests`; generated migration in `db/drizzle/`). App users are not linked to `players`.

## Starter System Designs

- This is a mobile-first web app which was already built and depolyed.
- Admins add players from `/admin`: "+ ADD PLAYER" opens a dialog where the admin enters the name and chooses the role.
- The player data is stored in the DB. A new player card will be added in the home page.
- When the user adds score to a player, the total runs should match the division of runs.
- The personals stats and overall stats are retrieved from computed stats.
- The admins can access the admin section.

## Score Entry Model

### Score Storing

- Input: User single tap on a player card, enters match label, enters batting and bowling scores.
- Execution: Next backend input validation, checks total runs match the division of runs and checks whether the bowler has bowled a ball if runs or wickets taken.
- Output: The scores are stored in the DB and retrieved in home, screen and personal stats via computed_stats.

## Invariants

1. Client components are used only where browser interactivity or real-time state requires them.
2. Every route handler calls a guard from `lib/auth.ts` before any other logic, except `/api/cron/*`, which only Vercel Schedules can invoke.
3. `POST /api/matches` and `POST /api/players` require the admin role.
