# QuestMix — Consolidated Feature Implementation Plan

Hackathon: "Track 2: Vibe with Zymix". Judging weighted toward Gen Z relevance, originality, UX polish, demo polish, and **visible use of AI (z.ai)**. The two strongest directions are **Coordination Helper** (group decision-making) and **Community Builder** — bias effort toward features that make those obvious on screen.

Dev server is running: client http://localhost:3000, API http://localhost:3001/api. Verify with `curl -s http://localhost:3001/api/health`.

---

## 1. Summary Table

| # | Feature | Status | Backend ready? | Effort |
|---|---------|--------|----------------|--------|
| 9 | Live group polling w/ real-time countdown | missing | partial (vote endpoint exists; no timing) | M |
| 11 | Z.ai branding in activity search UI | missing | ready | S |
| 6 (chat) | Show all group members voting/participating (avatars/voters) | partial | no (no voters list returned) | M |
| 6 (VS) | Show ALL group members on VS screen | broken | no (challenge_groups has no members) | M |
| 2 | Loading animation when searching opponent | works | ready | — (none) |
| availability | Group availability heatmap in coordination flows | partial | ready | L |
| heatmap-polish | Heatmap visual polish & accessibility | broken | ready | M (folds into availability) |
| scoring-be | Quest completion & points (backend) | works | ready | — (none) |
| scoring-ui | Score sync after quest completion | partial | ready | S |
| leaderboard-data | Leaderboard shows live scores | partial | ready | S |
| #7 | Leaderboard visual design | partial | ready | M |
| quest-gen-anim | Quest generation loading animation | works | ready | — (none) |
| home-score | User score on Home page | partial | ready | S (optional) |
| #1a | Edit personal interests | broken | no (PUT ignores interests) | M |
| #1b | Edit group/community interest tags | missing | no (no update route) | M |
| #5 | Add friends / follow | broken | no (no follows table) | L |
| #8 | Shared achievements float to top of feed | broken | no (no published_at) | M |
| #4 | Mini-apps / mini-games Discover screen | missing | no (no data/routes) | M |

Effort key: S ≈ <1h, M ≈ 1–3h, L ≈ 3h+.

---

## 2. Per-Feature Detail

> **Verified line references** (snapshot): `GroupChat.tsx` 896 lines — votes state line 186, win check line 294, `handleFindActivity` line 321, loading text line 337, "Vote for your favorite" line 370, `handleVote` line 442, card render w/ `votes=`/`onVote=` lines 689–690, plus-menu handlers lines 828–831. `Leaderboard.tsx` 219 lines — imports MOCK_USERS line 2, `sortedUsers` line 13. `Profile.tsx` 571 lines — `comingSoon` line 265, "My Friends" row lines 431–432. `VSScreen.tsx` 151 lines. `Calendar.tsx` 464 lines. `Community.tsx` 585 lines. `shared/schema.ts` 583 lines. `server/db.ts` 1558 lines.

### Cluster A — Group chat & coordination (#9, #11, #6-chat)

These three all edit **`client/src/pages/GroupChat.tsx`** + **`client/src/components/ActivitySuggestionCard.tsx`**. Do them in ONE pass per file. High demo value (Coordination Helper + visible AI).

#### #9 — Live group polling with real-time countdown (missing, M)
**Current:** `votes: Record<string, number>` (GroupChat.tsx:186). Win triggers silently at `VOTES_TO_WIN` (line 294). No timer, no progress bar, no urgency. Card shows a static count (lines 689–690).
**Gaps:** no countdown component, no start-time state, no progress visual, no end-of-vote banner.
**Plan:**
1. New `client/src/components/VotingCountdown.tsx` — radial/linear SVG or framer-motion progress that fills as 60s elapses; props `remainingSeconds`, `totalSeconds`.
2. In `GroupChat.tsx` `handleFindActivity` (line 321): set `votingStartTime = Date.now()` when activities first render; derive `votingEndTime = start + 60_000`.
3. Add a `useEffect` ticking every 500ms while `votingStartTime` set → `remainingSeconds = Math.max(0, (votingEndTime - Date.now())/1000)`; on 0, freeze voting and show results.
4. `ActivitySuggestionCard.tsx`: accept `remainingSeconds`/`totalSeconds`; render `<VotingCountdown>` near the vote button (current vote button block, card render lines 689–690 pass-through).
5. Update system message (line 370) to "You have 60 seconds to vote! 👍".

#### #11 — Z.ai branding in search UI (missing, S — do first, biggest ROI/effort)
**Current:** generic "Finding activities based on your group's interests..." (GroupChat.tsx:337). No mention of z.ai anywhere in chat. Provider is live (`server/ai/provider.ts`, model glm-4.5-flash).
**Plan:**
1. Replace loading text at line 337 with branded copy: "✨ Searching with Z.ai…" / "Powered by Z.ai — finding activities".
2. (Optional) Add a small Z.ai badge to the loading bubble render.
3. (Optional, later) Have `discoverActivities` return a `source: "zai"|"mock"` field so the UI can show "Z.ai" vs "Mock" honestly — not required for MVP.

#### #6-chat — Show who voted (partial, M)
**Current:** only the current user's tally is tracked; no per-voter avatars during the voting phase. `ActivityVoteResults.tsx` shows members but it's simulated, not driven by real votes. Backend `POST /api/activities/:id/vote` accepts a userId but the response/storage of voter list is not exposed.
**Plan:**
1. (Backend) Ensure `activity_votes` stores `(activity_id, user_id, created_at)` and add `GET /api/activities/:id/votes` → `{ votes, voters: [{userId,name,avatar}] }` in `server/routes/activities.ts`.
2. (Client) Change votes state to `Record<string, {count:number; voters:string[]}>`.
3. `ActivitySuggestionCard.tsx`: new `voters` prop → render an avatar row under the vote button.
4. `handleVote` (GroupChat.tsx:442): optimistically push current user into voters; optional 1–2s poll of `/votes` to surface other members in real time.

> **CONFLICT NOTE:** #9, #11, #6-chat all touch GroupChat.tsx (lines 186, 321, 337, 370, 442, 689–690) and ActivitySuggestionCard.tsx. Implement together in a single coordinated edit pass to avoid rework.

---

### Cluster B — Availability heatmap (availability + heatmap-polish)

Both center on a NEW reusable component extracted from `Calendar.tsx`. Treat as one workstream. High Coordination-Helper value but **L effort** — schedule after the cheaper wins.

#### Heatmap (partial→full, L) + polish (broken, M)
**Current:** weekly grid w/ tiny 1.5px dots in `Calendar.tsx` (~lines 250–301); API `/api/calendar/availability` fully works (returns `CalendarDay[]` with `freeCount`/slot status). Not surfaced in `Teams.tsx` or `GroupChat.tsx`. Group-availability section (lines ~430–458) shows only binary per-member status, no per-member grid. Dots too small to tap, no legend, no a11y labels.
**Plan:**
1. New `client/src/components/AvailabilityHeatmap.tsx` — extract grid from Calendar.tsx; props `days: CalendarDay[]`, `onDaySelect?`. Bigger tap targets (≥40×40), 3 slot boxes (morning/afternoon/evening) per day.
2. Add legend + `aria-label`/`title` per slot ("Mon morning: 2 of 4 free"); ⭐/"All free!" badge when `freeCount === memberCount`; `freeCount` label per day.
3. Member-breakdown mode on day select: avatars + 🟢/🟡/🔴 status.
4. Embed in `Teams.tsx` above "Find Opponents" ("Squad Availability") using the `useCalendar` hook pattern from Calendar.tsx; tap a slot → persist to sessionStorage and pre-fill challenge time.
5. Embed in `GroupChat.tsx` ("Plan when" collapsible) — tap green slot → `addCalendarEvent` + toast.
6. Replace Calendar.tsx group-availability list with the per-member mini grid; use framer-motion stagger on reveal.

> **CONFLICT NOTE:** Step 5 adds another touch to GroupChat.tsx. If doing this, fold it into the Cluster A GroupChat pass.

---

### Cluster C — Challenge / VS participation (#6-VS, #2)

#### #6-VS — Show ALL group members on VS screen (broken, M)
**Current:** `VSScreen.tsx:13–17` calls `memberAvatarsForGroup(groupId)` which only matches `MOCK_TEAMS` in client `data.ts`; real opponent ids (e.g. `o1`,`o2`) from `/api/challenges/find-opponents` have no members. `ChallengeGroup` schema (shared/schema.ts ~548) has only `memberCount`; `challenge_groups` table (server/db.ts ~199) stores no member ids; `rowToChallengeGroup` (~1298) hydrates only 7 aggregate fields; seed (~355–388) has no member linkage.
**Plan:**
1. Add `members?: TeamMember[]` to `ChallengeGroup` (shared/schema.ts ~548).
2. Store members as a JSON column on `challenge_groups` OR a `challenge_group_members` junction table (server/db.ts ~199).
3. `rowToChallengeGroup` (~1298): hydrate `members`.
4. seed.ts (~355–388): link challenge groups to real member avatars.
5. `VSScreen.tsx:13–17`: consume `group.members` directly instead of MOCK_TEAMS lookup.
6. Verify: `curl /api/challenges/find-opponents` → `opponent.members` populated.

#### #2 — Opponent search loading animation (works, none)
Already polished (`Teams.tsx` ~175, ~231–290). No changes.

---

### Cluster D — Quests & scoring (scoring-ui, leaderboard-data, home-score; backend + gen-anim done)

#### scoring-be (works), quest-gen-anim (works) — no changes.

#### scoring-ui — Score sync after completion (partial, S)
**Current:** `QuestDetail.tsx` (handlePublish ~184, handleKeepPrivate ~220) calls `completeQuest()` but ignores `completeRes.user` and never refreshes auth → profile/leaderboard show stale score until reload.
**Plan:** import `useAuth` from `@/contexts/AuthContext` (top), destructure `refresh` (~line 76), `await refreshAuth()` after both publish (~210) and keep-private (~228).

#### leaderboard-data — Live leaderboard data (partial, S)
**Current:** `Leaderboard.tsx:2` imports MOCK_USERS/MOCK_TEAMS/MOCK_COMMUNITIES; `sortedUsers` from MOCK at line 13. `useLeaderboard` hook exists but unused. Backend `/api/leaderboard/*` works.
**Plan:** add `useEffect`; fetch `getLeaderboard`/`getLeaderboardGroups`/`getLeaderboardCommunities` from `@/lib/api`; remove MOCK imports; add loading skeletons; refetch on tab change.

#### home-score — Score on Home (partial, S, optional)
Add a small stats card to `Home.tsx` from `useAuth().user` (score/level/streak). Low priority.

> **CONFLICT NOTE:** leaderboard-data (#data) and #7 (design) BOTH edit `Leaderboard.tsx`. Do data wiring first, then restyle in the same pass.

---

### Cluster E — Leaderboard design & community feed & discover (#7, #8, #4)

#### #7 — Leaderboard visual design (partial, M)
**Current:** 3 tabs + top-3 podium render; styling basic, no medal overlays, no tab transitions, no profile CTAs.
**Plan (Leaderboard.tsx):** podium (~62–131) medal badges 🥇🥈🥉 + glow + staggered scale; ranking list (~136–162) streak 🔥 + top-10 gradient + per-entry motion; tab pills (~42–57) larger/bolder + active glow; `AnimatePresence` keyed by `tab` for content (~60–216); team/community avatars instead of generic icons (~167–215).
**Pair with leaderboard-data — same file.**

#### #8 — Shared achievements float to top of feed (broken, M)
**Current:** `getPosts()` → `/api/posts` ORDER BY created_at DESC; new posts prepended locally (Community.tsx ~401) but no reorder/priority. No `published_at`/`is_pinned`.
**Plan:**
1. Add `published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP` to posts (server/db.ts migration).
2. `insertPost()` accepts optional `publishedAt`.
3. `CreatePostRequest` (shared/schema.ts) optional `publishedAt`.
4. `listPosts()` → `ORDER BY published_at DESC, created_at DESC`.
5. `createPost` in Community.tsx (~390–410) passes `publishedAt = now`.
6. Quest-completion publish path inserts post with `publishedAt = now` (server/routes/quests.ts or posts route).
7. (Optional) client re-sort + highlight animation (Community.tsx ~548–582).

#### #4 — Mini-apps / mini-games Discover screen (missing, M)
**Current:** none. Quests page is titled "Discover" but shows only quests.
**Plan:**
1. `shared/schema.ts`: `MiniApp` + `MiniGame` interfaces (id, name, emoji, category, description, url, tags, rarity).
2. `client/src/lib/data.ts`: `MINI_APPS` (Tarot It 🔮, Eva Diamonds 💎, Divine Time ⏰, Treasure Hunt 🗺️, News 📰, Point Mall 🏪) + `MINI_GAMES` (Match My Sheep 🐑, Sort Water Fix 💧, Falling Block ⬜, ZYBlock 🟦, Jelly Smash 🟫, Fish Rescue 🐠, Dr. Screw 🔧, Yarn Match 🧶, Slim Fit Studio 💪, Idle Tycoon 💰, Bay Exit Logic 🎮).
3. New `MiniAppCard.tsx` + `MiniGameCard.tsx` (emoji, name, category/rarity badge, Open/Play CTA).
4. Add "Mini Apps" + "Mini Games" sections to Quests/Discover page; optional `/mini-app/:id` modal route in `App.tsx`.
5. Optional backend stub routes returning the mock lists.
6. If renaming Quests→Discover, update `BottomNav.tsx` label + active-path logic.

---

### Cluster F — Profile, interests, friends (#1a, #1b, #5)

#### #1a — Edit personal interests (broken, M)
**Current:** `interests` stored + returned by `/api/profile`, but no edit UI and PUT ignores it. `updateProfile()` (server/db.ts ~543–569) handles only displayName/bio/avatar/handle.
**Plan:** add `interests?: string[]` to `UpdateProfileRequest` (shared/schema.ts ~330); handle in server `updateProfile()` (~543–569, JSON.stringify); pass through in client `api.ts` `updateProfile` (~414); new `InterestPicker.tsx` (CATEGORIES grid toggles); add edit section in Profile.tsx (~after bio) + state + `handleSaveInterests`.

#### #1b — Edit group/community interest tags (missing, M)
**Current:** `interestTags` stored (groups table ~164) + shown read-only in CommunityView; no update route/fn/UI.
**Plan:** add `updateGroup()` (server/db.ts, mirror updateProfile ~543); `UpdateGroupRequest` DTO (shared/schema.ts); `PUT /api/groups/:id` (server/routes/communities.ts) + mount in routes/index.ts; client `updateGroup()` in api.ts; CommunityView.tsx edit toggle reusing `InterestPicker` (shared with #1a) + Save/Cancel; gate by owner (demo: always allow).

> **CONFLICT NOTE:** #1a and #1b share `InterestPicker.tsx`, `shared/schema.ts`, `server/db.ts`, and `client/lib/api.ts`. Build the picker once.

#### #5 — Add friends / follow (broken, L)
**Current:** only static follower/following counts; no follows table, routes, or UI. Profile "My Friends" (line 431–432) → `comingSoon` toast.
**Plan:**
1. `follows` table (server/db.ts DDL ~51+) PK(follower_id, followee_id) + migration.
2. DB fns: addFollow/removeFollow/getUserFollowers/getUserFollowing/isFollowing.
3. Routes: POST `/api/users/:id/follow`, DELETE `/unfollow`, GET `/followers`, `/following` (update counts on change).
4. Client api.ts: followUser/unfollowUser/getUserFollowers/getUserFollowing/checkIsFollowing.
5. New `client/src/pages/Friends.tsx` (Followers/Following/Suggestions tabs).
6. Profile.tsx line 431–432: navigate to `/friends` instead of toast; add `/friends` route in App.tsx.
7. Update counts in AuthContext/profile on follow/unfollow.

---

## 3. Recommended Implementation Order

Front-load schema/backend, then do ONE pass per shared frontend file. Quick high-ROI demo wins first.

**Phase 0 — Backend & schema (do all before frontend; minimizes churn):**
1. `shared/schema.ts`: add `interests` to UpdateProfileRequest (#1a); `UpdateGroupRequest` (#1b); `ChallengeGroup.members` (#6-VS); `publishedAt` on CreatePostRequest (#8); `MiniApp`/`MiniGame` (#4).
2. `server/db.ts`: `follows` table + fns (#5); `updateProfile` interests (#1a); `updateGroup` (#1b); challenge_groups members storage + `rowToChallengeGroup` (#6-VS); posts `published_at` + `insertPost`/`listPosts` (#8); `activity_votes` voters query (#6-chat).
3. `server/routes/*`: follow routes (#5); `PUT /api/groups/:id` (#1b); `GET /api/activities/:id/votes` (#6-chat); quest-completion post uses publishedAt (#8); mount new routes in `routes/index.ts`. Optional mini-app stubs (#4).
4. `server/seed.ts`: link challenge group members (#6-VS).

**Phase 1 — Quick frontend wins (S, big demo payoff):**
5. #11 Z.ai branding (GroupChat.tsx:337) — trivial, high judge impact.
6. scoring-ui (QuestDetail.tsx) — score syncs.
7. leaderboard-data (Leaderboard.tsx) — real scores.

**Phase 2 — Per-file frontend passes (group by file):**
8. **GroupChat.tsx + ActivitySuggestionCard.tsx** — ONE pass for #9 (countdown), #6-chat (voters), and heatmap embed step (if doing Cluster B). #11 already done in Phase 1.
9. **Leaderboard.tsx** — #7 visual design (data already wired in Phase 1).
10. **VSScreen.tsx** — #6-VS consume `group.members`.
11. **Profile.tsx + InterestPicker.tsx + api.ts** — #1a; reuse picker in **CommunityView.tsx** for #1b.
12. **Community.tsx** — #8 client re-sort/highlight.
13. New components/pages — Friends.tsx (#5), Discover sections + MiniApp/MiniGameCard (#4).

**Phase 3 — Larger / optional:**
14. Cluster B heatmap (AvailabilityHeatmap.tsx + Calendar/Teams/GroupChat embeds) — L; do if time allows.
15. #5 Friends UI completion; home-score card.

---

## 4. Backend / Schema Additions Required

**New DB tables (server/db.ts DDL + migrate()):**
- `follows (follower_id, followee_id, created_at, PK(follower_id,followee_id))` — #5.
- `challenge_group_members` junction OR a `members` JSON column on `challenge_groups` — #6-VS.
- (Verify/ensure) `activity_votes (activity_id, user_id, created_at)` — #6-chat.

**New columns:**
- `posts.published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP` — #8.

**New DB functions (server/db.ts):**
- `addFollow`, `removeFollow`, `getUserFollowers`, `getUserFollowing`, `isFollowing` — #5.
- `updateGroup(groupId, patch)` — #1b.
- `updateProfile` extended to persist `interests` — #1a.
- `rowToChallengeGroup` hydrates `members` — #6-VS.
- `insertPost(publishedAt?)` / `listPosts` reordered by `published_at` — #8.

**New routes (server/routes/*, mounted in routes/index.ts):**
- `POST /api/users/:id/follow`, `DELETE /api/users/:id/unfollow`, `GET /api/users/:id/followers`, `GET /api/users/:id/following` — #5.
- `PUT /api/groups/:id` — #1b.
- `GET /api/activities/:id/votes` (+ optionally have vote endpoint return voters) — #6-chat.
- Quest-completion publish path sets `publishedAt = now` — #8.
- Optional `GET /api/mini-apps`, `GET /api/mini-games` stubs — #4.

**New / extended types (shared/schema.ts):**
- `UpdateProfileRequest.interests?: string[]` — #1a.
- `UpdateGroupRequest { name?; description?; interestTags?; avatar? }` — #1b.
- `ChallengeGroup.members?: TeamMember[]` — #6-VS.
- `CreatePostRequest.publishedAt?: string` — #8.
- `MiniApp` + `MiniGame` interfaces — #4.

**Already backend-ready (no API work):** #9, #11, scoring-ui, leaderboard-data, #7, availability heatmap, home-score.
