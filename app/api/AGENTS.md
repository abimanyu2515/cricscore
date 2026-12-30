# API Routes

## Overview

Authenticated request handlers for the CricScore app. Handles access requests, player CRUD, score entry with validation, match fixtures, and the AI assistant endpoint. Better Auth provides sign-in (handler mounted at `api/auth/[...all]` backed by database sessions); `proxy.ts` makes an optimistic signed-out check and each handler makes the real session and role check through `lib/auth.ts`.

## Key files

| File | Owns |
|---|---|
| `auth/[...all]/route.ts` | Better Auth handler, mounted by the Next.js handler helper (public; Better Auth rate limiting on) |
| `access-requests/route.ts` | GET access requests by status filter, defaulting to pending (admin). No public POST: sign up attempts record requests in the `lib/auth.ts` user create hook |
| `access-requests/[id]/route.ts` | PATCH approve (with chosen role member/admin) or reject an access request (admin); DELETE an unconverted request (admin, `used` rows answer 409) |
| `admin/users/[id]/route.ts` | DELETE an app user behind a used request (admin; deleting your own account is refused 409; sessions and accounts cascade) |
| `cron/keepalive/route.ts` | Keep-alive invoked by Vercel Schedules (public path, no signed-in user, no `requireUser` guard) |
| `players/route.ts` | GET all players with computed stats, POST new player (admin) |
| `players/[id]/route.ts` | GET single player, PATCH name/role (admin), DELETE player (admin) |
| `players/[id]/scores/route.ts` | POST new score entry with run-division validation |
| `players/[id]/scores/[entryId]/route.ts` | PATCH score (admin), DELETE score (admin) |
| `matches/route.ts` | GET all matches, POST new match (admin) |
| `assistant/route.ts` | AI assistant endpoint (Tier 1/2/3 tools, dual Gemini models) |

## Commands

Same as root: `npm run dev`, `npm run build`, `npm run lint -- --fix`, `npm run format`

## Conventions

- Every handler starts with `const denied = await requireUser()` (or `requireAdmin()`) and returns `denied` if it is not null. The exceptions are `auth/[...all]` (the Better Auth handler itself) and `cron/*` (keep-alive invoked by Vercel Schedules with no signed-in user)
- Admin routes: access requests list/decide/delete, admin user delete, player POST/PATCH/DELETE, score PATCH/DELETE, matches POST
- Request validation happens before any logic: parse JSON, check required fields, return 400 for invalid input
- Supabase access: use `supabase` (anon client) for reads, `supabaseAdmin` (service role) for writes that bypass RLS
- Response shape: `{ data: ... }` on success, `{ error: string }` on failure with appropriate HTTP status
- Route handlers stay thin — push complex logic to `lib/` (e.g., `lib/assistant/orchestrator.ts`, `lib/playerRoster.ts`)
- No `any` types — explicit interfaces in `types/` for request/response payloads
- Date handling: `match_date` stored as `date` (no timezone), parsed with `new Date()` in server context

## Gotchas

- **401 vs 403**: 401 = not signed in, 403 = signed in without the admin role. The role is re-read from the `user` row on every guard call (session cookie cache off), so a SQL role change applies on the next request with no redeploy and no re-login.
- **Run division validation**: `players/[id]/scores/route.ts` enforces `singles + doubles*2 + triples*3 + fours*4 + sixes*6 === runs` before insert
- **Bowling validation**: If `overs_bowled > 0` then `runs_given` and `wickets` must be present; if `wickets > 0` then `overs_bowled` must be > 0
- **Computed stats trigger**: `score_entries` insert/update/delete fires `trigger_recalculate()` which updates `computed_stats` — do not manually compute in routes
- **Match-label uniqueness**: `score_entries` has unique constraint on `(player_id, match_date, match_label)` — duplicate entries for same player/date/label will 409
- **AI assistant tool loop**: `assistant/route.ts` calls `runAssistantTurn` (max 4 rounds, temperature 0). Tool declarations in `lib/assistant/tools.ts` (12 tools across 3 tiers)
- **No match_id FK**: `score_entries` uses free-text `match_label` + `match_date`; `matches` table is standalone. Do not attempt to join them.

## Agent skills

None specific to this area.

## Related specs

- `docs/specs/0002-better-auth-migration/index.md` (Better Auth; supersedes `context/feature-specs/clerk-auth.md`)
- `context/feature-specs/player-role-expansion.md`
- `context/feature-specs/match-history-filter.md`
- `context/feature-specs/ai-assistant.md`
- `context/feature-specs/add-matches-section.md`

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._