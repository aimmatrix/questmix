# QuestMix — Backend Handoff (Frontend Wiring Guide)

> **Audience:** the agent that owns `client/src/pages/*` and `client/src/components/*`.
> This doc tells you exactly how to swap the hard-coded `MOCK_*` data and fake
> `setTimeout` flows for the real backend. The backend is **done** — REST routes,
> SQLite, file upload, and a graceful AI layer all work. Your job is the glue:
> `client/src/lib/api.ts`, `client/src/lib/ai.ts`, `client/src/hooks/useApi.ts`,
> and the per-page edits below.
>
> **The demo works with NO API key and NO network** — every AI feature falls back
> to a deterministic, convincing mock (`source: "mock"`). Add a key only to flip
> on live AI.

---

## 1. How to run

```bash
pnpm install          # once
pnpm dev              # client (Vite :3000) + server (Express :3001), concurrently

# data helpers
pnpm seed             # seed users/quests/teams/posts/groups (idempotent)
pnpm db:reset         # wipe + reseed (tsx server/seed.ts --reset)
```

- Vite dev server runs on **:3000** and **proxies** `/api` and `/uploads` to the
  Express server on **:3001** (see `vite.config.ts` → `server.proxy`). So in the
  client you call **relative paths** like `fetch("/api/quests")` — no host, no CORS.
- If `:3000` is busy, Vite picks the next free port (`strictPort: false`). The
  proxy still targets `process.env.PORT || 3001`.
- **AI runs in mock mode out of the box.** To enable live AI, copy `.env.example`
  to `.env` and set `AI_API_KEY` to a Z.ai / Orbit key (default model `glm-4-flash`,
  vision `glm-4v-flash`). Any OpenAI-compatible provider works — just change
  `AI_BASE_URL` / `AI_MODEL` / `AI_VISION_MODEL`.
- Check live-vs-mock status any time: `GET /api/health` → `ai.configured`.

---

## 2. Environment variables (from `.env.example`)

| Var | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | Express port. Vite proxy targets this. |
| `NODE_ENV` | `development` | Standard. |
| `DATABASE_URL` | `./db/questmix.db` | SQLite file path. |
| `UPLOAD_DIR` | `./uploads` | Where proof images are stored; served at `/uploads`. |
| `AI_PROVIDER` | `zai` | Label shown in `/api/health`. |
| `AI_BASE_URL` | `https://api.z.ai/api/paas/v4` | OpenAI-compatible Chat Completions base. |
| `AI_API_KEY` | _(empty)_ | **The switch.** Empty → mock mode. Set → live AI. |
| `AI_MODEL` | `glm-4-flash` | Text model (quests, captions, chat). |
| `AI_VISION_MODEL` | `glm-4v-flash` | Vision model (proof validation). |
| `AI_TEMPERATURE` | `0.8` | Default sampling temperature. |
| `AI_TIMEOUT_MS` | `30000` | Per-call timeout before falling back to mock. |
| `VITE_API_URL` | _(empty)_ | **Leave empty in dev** (proxy handles it). Set only for split deploys. |

The adapter also accepts `ZAI_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`,
`ANTHROPIC_API_KEY` if `AI_API_KEY` is unset.

---

## 3. Full API reference

All routes are under `/api`. Errors return `{ error: string, detail?: string }`
with status `404` (missing entity) or `500` (server error). Types come from
`@shared/schema`.

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/api/health` | — | `HealthResponse` |
| GET | `/api/quests?category&status&tier` | query filters (all optional) | `Quest[]` |
| GET | `/api/quests/:id` | — | `Quest` (404 if missing) |
| POST | `/api/quests` | partial `Quest` | `Quest` |
| PATCH | `/api/quests/:id` | partial `Quest` | `Quest` |
| POST | `/api/quests/generate` | `GenerateQuestRequest` | `Quest` (persisted, `aiGenerated:true`, `status:"available"`) |
| POST | `/api/quests/:questId/caption` | `GenerateCaptionRequest` (optional body) | `GenerateCaptionResponse` |
| POST | `/api/quests/:questId/validate` | **multipart** field `image` **OR** JSON `{ imageUrl?, userId? }` | `ValidateProofResponse` (404 if quest missing) |
| POST | `/api/quests/:questId/complete` | **multipart** field `image` **OR** JSON `{ imageUrl?, userId?, caption? }` | `CompleteQuestResponse` |
| GET | `/api/teams` | — | `Team[]` |
| GET | `/api/teams/:id` | — | `Team` (404 if missing) |
| POST | `/api/teams/match` | `MatchTeammatesRequest` | `MatchTeammatesResponse` |
| GET | `/api/leaderboard/individual` | — | `LeaderboardEntry[]` (ranked, `isDailyWinner` flagged) |
| GET | `/api/leaderboard/teams` | — | `Team[]` (ranks recomputed) |
| GET | `/api/leaderboard/communities` | — | `CommunityLeaderboardEntry[]` |
| GET | `/api/leaderboard/weekly-top` | — | `LeaderboardEntry \| null` |
| GET | `/api/posts?page&limit` | query (default `page=1`, `limit=20`) | `PostsPage` |
| POST | `/api/posts` | `CreatePostRequest` | `CommunityPost` |
| POST | `/api/posts/:id/like` | `{ userId? }` (defaults `u1`) | `LikeResponse` |
| GET | `/api/messages/:groupId` | — | `Message[]` |
| POST | `/api/messages` | `SendMessageRequest` | `SendMessageResponse` |
| GET | `/api/groups?userId` | optional `userId` | `Group[]` |
| POST | `/api/chat` | `ChatRequest` | `ChatResponse` |
| GET | `/api/users` | — | `TeamMember[]` (score-desc) |
| GET | `/api/users/:id` | — | `TeamMember` (404 if missing) |
| GET | `/api/users/:id/completions` | — | `Completion[]` |

**Default user id is `u1`** anywhere `userId` is optional (matches `CURRENT_USER`).

### Key response shapes (cheat sheet)

```ts
// ValidateProofResponse
{ valid: boolean, confidence: number /*0..100*/, reason: string,
  source: "ai" | "mock", proofImageUrl?: string, suggestedCaption?: string }

// CompleteQuestResponse
{ completion: Completion, validation: ValidateProofResponse,
  pointsAwarded: number, user: TeamMember | null, quest: Quest | null }

// MatchTeammatesResponse
{ members: MatchedMember[] /* TeamMember + matchScore + source? */,
  method: "random" | "interest_based" | "aicoo", reasoning: string, source: "ai"|"mock" }

// LeaderboardEntry  = TeamMember + { rank: number, isDailyWinner?: boolean }
// PostsPage         = { posts: CommunityPost[], page, limit, total, hasMore }
// LikeResponse      = { id: string, likes: number, liked: boolean }
```

---

## 4. Client usage (`@/lib/api`, `@/lib/ai`, `@/hooks/useApi`)

> The types in `@shared/schema` are **byte-for-byte compatible** with the existing
> `client/src/lib/data.ts` types (`Quest`, `TeamMember`, `Team`, `CommunityPost`).
> So the API responses drop straight into your existing components. Prefer importing
> domain types from `@shared/schema` going forward.

These three glue modules are thin and live in the client. Below are the function
shapes to call (create/confirm them in `lib/api.ts`, `lib/ai.ts`, `hooks/useApi.ts`).

```ts
import {
  getQuests, getQuest, generateQuest, validateProof, completeQuest,
  getPosts, createPost, likePost, matchTeammates,
  getIndividualLeaderboard, getTeamLeaderboard, getCommunityLeaderboard, getWeeklyTop,
  getUser, getUserCompletions, getGroups, getMessages, sendMessage, chat,
} from "@/lib/api";
```

### Generate a quest

```ts
const quest = await generateQuest({ interests: ["football", "food"] });
// quest is a persisted Quest with status "available", aiGenerated: true
```

### Validate proof with a `File`

```ts
const fd = new FormData();
fd.append("image", file);          // field name MUST be "image"
const result = await validateProof(questId, fd);
// result.valid, result.confidence, result.reason, result.proofImageUrl, result.suggestedCaption
```

### Complete a quest with a `File` (validate + award points in one call)

```ts
const fd = new FormData();
fd.append("image", file);
fd.append("userId", "u1");         // optional, defaults u1
fd.append("caption", caption);     // optional
const res = await completeQuest(questId, fd);
// res.pointsAwarded, res.validation, res.user (updated score), res.quest (now completed)
```

### Posts

```ts
const page = await getPosts(1, 20);             // PostsPage
const post = await createPost({                  // CreatePostRequest
  authorId: "u1", completionId, questTitle, imageUrl, caption, tier,
});
const { likes, liked } = await likePost(postId); // toggles like for u1
```

### Match teammates

```ts
const match = await matchTeammates({ method: "interest_based" });
// match.members[].matchScore, match.reasoning, match.method
const aicoo = await matchTeammates({ method: "aicoo" });
// aicoo.members[].source === "aicoo"  -> render the Aicoo badge
```

### Leaderboard

```ts
const top = await getIndividualLeaderboard();   // LeaderboardEntry[]; rank + isDailyWinner
const teams = await getTeamLeaderboard();        // Team[]
```

### Chat (group AI booking agent)

```ts
const { reply } = await chat({ content: "Plan a karting night for 4", groupId });
```

### Implementation note (api.ts)

- For **JSON** endpoints: `fetch(path, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) })`.
- For **upload** endpoints (`validate`/`complete`): pass the `FormData` **directly** as `body` and **do not set `Content-Type`** (the browser sets the multipart boundary).
- Always `if (!res.ok) throw new Error((await res.json()).error)`, then `return res.json()`.
- `hooks/useApi.ts` should wrap these in a small `{ data, loading, error }` hook (or React Query if present) so pages can `const { data: quests } = useQuests();`.

---

## 5. Per-page wiring guide

> **You edit the pages/components — I must not.** Below is exactly what to change.
> The visual structure already matches the response types, so most edits are
> "replace the mock source with an `await`."

### `components/QuestGenerator.tsx` — real AI generation

Currently: a fake `setTimeout`-driven `THINKING_STEPS` animation that picks a
**random** quest from the local `AI_GENERATED_QUESTS` array.

Change:
1. **Keep** the `THINKING_STEPS` array and the stepping animation — it's great demo theater.
2. In `handleGenerate`, set `step="generating"` (as now), AND kick off the real call in parallel:
   ```ts
   const handleGenerate = async () => {
     setStep("generating");
     setThinkingStep(0);
     try {
       const quest = await generateQuest({ interests: selectedInterests });
       setGeneratedQuest(quest);     // a persisted Quest
     } catch {
       // api.ts already falls back to mock server-side; this catch is belt-and-suspenders
     }
   };
   ```
3. In the `useEffect` that advances `thinkingStep`: when the steps finish, **only**
   transition to `"result"` once `generatedQuest` is set (race the animation against
   the network — whichever is slower wins). Drop the `AI_GENERATED_QUESTS.filter(...)`
   random-pick block entirely.
4. "Accept Quest" already routes to `/quests/${generatedQuest.id}` — that id is now a
   **real persisted quest id** (e.g. `q_xxx`), so QuestDetail will fetch it successfully.

### `pages/QuestDetail.tsx` — real proof validation + complete + publish

Currently: `quest = MOCK_QUESTS.find(...)`; a `setTimeout(2500)` fakes validation with
a random 88–98 confidence; `handlePublish` writes to `sessionStorage`.

Change:
1. **Load the quest from the API** instead of `MOCK_QUESTS.find`:
   ```ts
   const [quest, setQuest] = useState<Quest | null>(null);
   useEffect(() => { getQuest(id).then(setQuest).catch(() => setQuest(null)); }, [id]);
   ```
2. **Capture the real `File`** in `handleImageSelected` (it currently ignores `_file`):
   ```ts
   const [proofFile, setProofFile] = useState<File | null>(null);
   const handleImageSelected = (file: File, url: string) => {
     setProofFile(file); setProofUrl(url); setValidationResult("pending");
   };
   ```
3. **Replace the fake `setTimeout` validation `useEffect`** with a real `completeQuest`
   call (this validates **and** awards points in one shot):
   ```ts
   const handleSubmitForReview = async () => {
     if (!proofFile) { toast.error("Please upload a proof image first"); return; }
     setQuestState("validating");
     const fd = new FormData();
     fd.append("image", proofFile);
     const res = await completeQuest(quest!.id, fd);
     setAiConfidence(res.validation.confidence);
     setAiReason(res.validation.reason);
     if (res.validation.valid) {
       setValidationResult("verified");
       setPublishCaption(res.validation.suggestedCaption ?? `Just completed "${quest!.title}"!`);
       setShowPointsAnim(true);
       setQuestState("publish");
       toast.success(`Quest verified by AI! +${res.pointsAwarded} pts ✓`);
     } else {
       setFailReason(res.validation.reason);
       setValidationResult("failed");
       setQuestState("active");
     }
   };
   ```
   (If you prefer a two-step "validate, then a separate publish" flow, call
   `validateProof(questId, fd)` here and `completeQuest` on publish instead.)
4. **Show the real validation** in the verified UI: render `aiReason` (now
   `res.validation.reason`) and `aiConfidence` — the markup already exists.
5. **`handlePublish` → `createPost`** instead of `savePostToFeed(sessionStorage)`:
   ```ts
   const handlePublish = async () => {
     await createPost({
       authorId: "u1",
       completionId: completion?.id,            // from the complete response, if you kept it
       questTitle: quest!.title,
       imageUrl: res.validation.proofImageUrl,  // server-stored /uploads/... URL
       caption: publishCaption || `Completed ${quest!.title}!`,
       tier: quest!.tier,
     });
     setQuestState("published");
     toast.success("Published! Your accomplishment is now on The Mix 🎉");
     setTimeout(() => setLocation("/community"), 1200);
   };
   ```

### `pages/Quests.tsx` — real quest list

Currently: `MOCK_QUESTS.filter(...)`.

Change:
```ts
const [quests, setQuests] = useState<Quest[]>([]);
useEffect(() => { getQuests().then(setQuests); }, []);
const filteredQuests = activeCategory
  ? quests.filter(q => q.category === activeCategory && q.status !== "completed")
  : quests.filter(q => q.status !== "completed");
```
Or filter server-side: `getQuests({ category: activeCategory, status: "available" })`.
Newly generated quests now appear here automatically (they're persisted).

### `pages/Leaderboard.tsx` — real standings

Currently: sorts `MOCK_USERS` / `MOCK_TEAMS` locally.

Change:
```ts
const [users, setUsers] = useState<LeaderboardEntry[]>([]);
const [teams, setTeams] = useState<Team[]>([]);
useEffect(() => {
  getIndividualLeaderboard().then(setUsers);
  getTeamLeaderboard().then(setTeams);
}, []);
```
- The list is **already ranked** — use `users` directly, don't re-sort.
- **Daily winner banner:** highlight `users.find(u => u.isDailyWinner)` (falls back to rank 1).
- Optional: a third "Communities" tab via `getCommunityLeaderboard()`, and a
  hero via `getWeeklyTop()`.

### `pages/Community.tsx` — real feed + likes + posting

Currently: `MOCK_POSTS` + a hard-coded `ENHANCED_POSTS` array; likes are local state.

Change:
1. **Load posts:**
   ```ts
   const [posts, setPosts] = useState<CommunityPost[]>([]);
   useEffect(() => { getPosts(1, 20).then(p => setPosts(p.posts)); }, []);
   ```
   Drop `ENHANCED_POSTS` / `MOCK_POSTS`. (Add a "load more" using `hasMore`/`page` if you want.)
2. **Like button → `likePost(post.id)`**, then update that post's `likes`/`liked` from the response.
3. **Compose/post box → `createPost(...)`**, then prepend the returned `CommunityPost` to `posts`.

### `pages/Teams.tsx` — real teammate matching + Aicoo badge

Currently: a `SHUFFLE_NAMES`/`SHUFFLE_AVATARS` slot-machine animation that assigns fake names.

Change:
1. **Keep** the shuffle animation as flavor. When it settles, call the real matcher:
   ```ts
   const [matched, setMatched] = useState<MatchedMember[]>([]);
   const runMatch = async (method: MatchMethod) => {
     const res = await matchTeammates({ method });
     setMatched(res.members);
     toast.success(res.reasoning);
   };
   ```
2. **Add three method buttons** — `random`, `interest_based`, `aicoo` — each calling
   `runMatch(method)`.
3. **Render `matchScore`** on each matched member (e.g. a "92% match" chip).
4. **Aicoo:** when `method === "aicoo"`, members carry `source === "aicoo"` — render the
   **"via Aicoo"** badge on them. This is the side-award integration point (see
   `HACKATHON_STRATEGY.md`).

### `pages/Profile.tsx` — real user + completions

Currently: `CURRENT_USER`, `CURRENT_TEAM`, `MOCK_QUESTS.filter(status==="completed")`.

Change:
```ts
const [user, setUser] = useState<TeamMember | null>(null);
const [completions, setCompletions] = useState<Completion[]>([]);
useEffect(() => {
  getUser("u1").then(setUser);
  getUserCompletions("u1").then(setCompletions);
}, []);
```
Use `user.score`, `user.questsCompleted` in the stat cards; render `completions`
as the completed-quest history (each has `questId`, `createdAt`, `proofImageUrl`,
`caption`, `aiValidation`).

---

## 6. Types line up automatically

`client/src/lib/data.ts` defines `Quest`, `TeamMember`, `Team`, `CommunityPost`
with the **same fields** the API returns (they were mirrored in `@shared/schema`
on purpose). So:
- You can keep importing `TIER_CONFIG`, `CATEGORIES`, `MOCK_*` for **layout/constants**.
- Swap `MOCK_*` **data** for `await`-ed API data with no type churn.
- Import richer DTO types (`LeaderboardEntry`, `MatchedMember`, `Completion`,
  `ValidateProofResponse`, etc.) from `@shared/schema`.

Category icons returned by the backend match `CATEGORIES` in `data.ts`
(football ⚽, food 🍔, explore 🗺️, fitness 💪, creative 🎨, social 🤝, karting 🏎️,
music 🎵; default ✨).

---

## 7. 90-second demo checklist (maps to `HACKATHON_STRATEGY.md`)

The winning narrative is **Generate → Accept → Complete → Publish**. Each step is now real:

1. **Home** (15s) — team progress, active quest, streak (already wired to constants; optionally `getUser("u1")`).
2. **Generate** (20s) — `QuestGenerator`: pick interests → thinking animation → `generateQuest()` returns a real, persisted, interest-matched quest. Works with no key (mock).
3. **Team Shuffle** (15s) — `Teams`: hit `interest_based` (or `aicoo` for the side-award badge) → `matchTeammates()` shows scored teammates + reasoning.
4. **Accept → Complete** (15s) — `QuestDetail`: Accept → upload a photo → `completeQuest()` runs AI vision validation, awards `pointsAwarded`, shows `confidence` + `reason`.
5. **Publish** (10s) — `createPost()` pushes the accomplishment card to the feed; redirect to `/community` shows it live with `likePost()`.
6. **Leaderboard** (5s) — `getIndividualLeaderboard()` shows the updated score and the daily winner (`isDailyWinner`).

**Live AI:** set `AI_API_KEY` in `.env` to flip `source` from `"mock"` to `"ai"`
across generate / validate / caption / chat. **No key, no network → it all still works.**
Confirm mode with `GET /api/health`.
