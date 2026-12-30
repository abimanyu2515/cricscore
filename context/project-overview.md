# CricScore

## Overview

CricScore is a Cricket Score Tracker App for a Cricket Team. This is a mobile-first web app. Here the scores and wickets of each player are entered match-wise, the players can go through match history in profile and overall stats to compare & compete. Users sign in with Better Auth (Google or email and password) after an admin approves their access request. Only users with the admin role can open the admin page, add matches, and edit or delete player and score data.

## Goals

1. Every user signs in with Better Auth (Google or email and password). An account can only be created after an admin approves the access request.
2. Any signed-in user can add scores for any existing player. Only admins can create a new player.
3. Anyone can access any players profile stats and team's overall stats.
4. Opening the admin page, adding matches, and editing or deleting existing player and score data is limited to users with the admin role.
5. Admin rights belong to a named user and are checked on the server for every admin action.

## Core User Flow

1. A new user tries to sign up, which sends their access request. An admin approves it in `/admin` (choosing member or admin role), and the user signs up again with the same email. Later visits use `/sign-in`.
2. User can checkout existing players. Admins can create a new player from the admin page.
3. In Add Player Dialog the admin enters player name and their role in the team.
4. For existing players, the user can perform two main things, enter score and checkout their individual stats profile.
5. To enter score for a player, the user can single tap the card containing the respective name of the player and enter the valid scores.
6. To access a players individual stats profile by long pressing the name of the respective player, it shows the runs, average, strike rate, wickets, economy and more along with the match history of the respective player.
7. An admin can edit or delete a player's existing match data from the profile. The match date and match label cannot be changed.
8. The user can see all the players stats with ranks in the overall stats section with has separate tabs for batting and bowling.
9. Admins can open the admin page to approve or reject access requests, edit a player's name and role if entered wrong, or delete a player created by mistake.
10. Every signed-in user can view the Matches page. Only admins can add a match.

## Features

### Add and Manage Players 
- Only admins can add new players.
- Admins manage all the existing players such as editing names/roles and removing players who were created by mistake.

### Overall Stats
- The statistics of all the players present in the team are brought together in a single place.
- Here other players can compare and compete with their teammates.

### Edit / Delete Existing Match Data
- The previous match data of players can be edited if some of the data are mistakenly entered or missed while scoring.
- Only admins can edit the existing data.
- The match date and match label cannot be changed.
- If the player didn't played the match but there is mentioned they have played we delete the particular match data with delete option.

### Matches
- All signed-in users can view team match results.
- Only admins can add a match.

### Add Player Score
- Any signed-in user can add scores to any existing player.
- If the match label is not entered the scores will not be stored.
- If the sum of singles, doubles, triples, fours and sixes didn't match the overall amount of runs the score will not be stored.

## Scope

### In Scope

- Better Auth sign-in (Google or email and password) with admin-approved sign-up.
- Admin role to approve access, add matches, manage existing players and modify existing match data.
- Adding new players (admins) and adding scores for existing players (any signed-in user).
- The new scores will not be stored if the sum of singles, doubles, triples, fours and sixes didn't match the overall amount of runs entered.
- Only admins can edit players name/role and edit existing match data. Also even admins cannot change match date and match label once entered initially.
- Overall stats section to list and rank all the players according to their individual stats.
- Single tap on player card to add score and long press to view individual player profile, stats and match history.

## Success Criteria
1. Nobody can create an account without admin approval, and an approved user can sign in.
2. A user can single click to enter score and long press to view player stats and match history.
3. A user/player can add scores for any existing player.
4. In the match history cards the user can edit/delete one match data if they are also an admin.
5. Overall stats section to list and rank all the players according to their stats.
6. Admins can manage/modify all the existing players in /admin, and only admins can add matches.