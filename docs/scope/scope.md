# Scope: CricScore

CricScore is a Cricket Score Tracker App for a Cricket Team. A mobile-first web app where players enter scores match-wise, view profiles and stats, and admins approve new users and manage data.

**Build approach:** Skateboard (get a working slice fast, iterate in small steps)
**Workflow:** Alpha (after /develop run /check verify; Prototype features skip verify)

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use /develop and skip /architect. You decide when a feature is done._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| A | Better Auth sign in with admin approval | Foundation | in-progress |
| B | Admin role | Foundation | in-progress |
| C | Add and manage players | Foundation | existing |
| D | Add player score | Foundation | existing |
| E | Player profile and match history | Foundation | existing |
| F | Overall stats leaderboard | Foundation | existing |
| G | Edit or delete existing match data | Foundation | existing |
| H | Matches page (team fixtures) | Foundation | existing |
| I | How to Use guide for new users | Enhancement | in-progress |

## Foundations (existing)

### A. Better Auth sign in with admin approval · in-progress
Replaces Clerk, whose production form cannot run on the live `vercel.app` domain, and before that the 5-digit pin. Users sign in with Google or email and password; accounts need an approved access request. Spec: [0002](../specs/0002-better-auth-migration/index.md) (supersedes `context/feature-specs/clerk-auth.md`). code in `proxy.ts` `lib/auth.ts` `app/sign-in/` `app/sign-up/` `app/api/access-requests/` `components/admin/` `components/ui/TopNav.tsx` `types/accessRequestProps.ts`

- [x] Design it (spec): `/architect replace Clerk auth with Better Auth`
- [ ] Build it: `/develop better auth migration`
   - [x] Auth core tables, Better Auth server, and guards over the new session (AC-1, AC-5, AC-6, AC-8) — migration `db/drizzle/0000_cynical_synch.sql` applied and verified live 2026-12-30 (Supabase migration `add_better_auth_tables`)
   - [x] Pending request approval and consume on sign up (AC-2, AC-3, AC-4, AC-9, AC-11)
   - [x] Google request feedback and safe concurrent request creation (AC-9, AC-12, AC-14)
   - [x] Admin request bell with exact count, paging, refresh, and decision updates (AC-13)
   - [ ] Clerk removal, docs update, and launch seeding (AC-10, AC-11) — Clerk code removed and docs updated; launch seeding pending env and migration
- [ ] Verify it: `/check verify better auth migration`

Spec 0002 · code in `lib/auth.ts` `lib/auth-schema.ts` `lib/db.ts` `lib/mail.ts` `app/api/auth/` `app/api/access-requests/` `components/auth/` `components/admin/` `components/ui/TopNav.tsx` `types/accessRequestProps.ts` `db/drizzle/` `drizzle.config.ts`

### B. Admin role · in-progress
Replaces the 4-digit pin. A per-user role column on the Better Auth user, checked on the server and set by SQL only. Spec: [0002](../specs/0002-better-auth-migration/index.md) (shared with row A). code in `lib/auth.ts` `app/admin/` `components/admin/`

### C. Add and manage players · existing
Only admins can create players, edit name or role, or delete players created by mistake. code in `app/api/players/` `components/addScore/` `app/admin/`

### D. Add player score · existing
Single tap on player card opens score entry. Validates runs breakdown matches total. Stores to DB with computed stats update. code in `app/player/[id]/add-score/` `app/api/players/[id]/scores/`

### E. Player profile and match history · existing
Long press on player card opens profile with runs, average, strike rate, wickets, economy, and match history cards. code in `app/player/[id]/profile/` `components/profile/`

### F. Overall stats leaderboard · existing
Ranks all players with separate batting and bowling tabs. code in `app/leaderboard/` `components/leaderboard/`

### G. Edit or delete existing match data · existing
Admins can edit score entries (except match date and label). Can delete entries for matches player did not play. code in `app/player/[id]/add-score/[entryId]/edit/` `app/api/players/[id]/scores/[entryId]/`

### H. Matches page (team fixtures) · existing
Standalone matches table for team-level fixtures and results (team_1, team_2, scores, overs, result, location, date, type). No FK to score_entries. Only admins can add matches. code in `app/matches/` `db/`

## Enhancements

### I. How to Use guide for new users · in-progress
A dedicated `/how-to-use` route that walks new users through the app's core flows: getting access, adding players, scoring (single tap), viewing profiles (long press), leaderboard, matches page, and admin actions. Keeps onboarding self-serve and reduces support questions.

**Done when:** visiting `/how-to-use` shows a clear, step-by-step guide with visual cues for each primary action; accessible from the home page and login screen; works on mobile and desktop.

- [x] Design it (spec): `/architect how-to-use guide`
- [ ] Build it: `/develop how-to-use guide`
   - [ ] Create guide page with expandable stepper cards
   - [ ] Add TopNav link (desktop) and Sidebar item (mobile)
   - [ ] Verify public access and responsive layout
- [ ] Verify it: `/check verify how-to-use guide`
- [ ] Test it: `/test how-to-use guide`
Spec 0001 · code (filled by /develop)