# Z.ai × Orbit evidence — questmix-architect

Builder: **Muhammad Usman** (solo) · Team: **QuestMix**.

Dimensions D1–D5. Each entry carries a concrete citation and a confidence tier:
**articulated** (explicit in code/statement) · **scaffold-ready** (reasonable
inference) · **no evidence** (absent in session). Quotes are kept ≤125 chars.
No data, counts, or URLs are invented; gaps are recorded as gaps.

> **Two builder-supplied claims were corrected against the repo** (no-invention
> rule). See the "Corrections" note at the bottom — they are reflected accurately
> below.

---

**D1 — Meaningful Use** _(why Z.ai/GLM, not a generic fallback)_ — **articulated**
- Z.ai is the *configured primary*, not an afterthought. `server/ai/provider.ts:50`:
  `DEFAULT_BASE_URL = "https://api.z.ai/api/paas/v4"`
- Distinct models picked per job — chat vs vision. `provider.ts:51-52`:
  `glm-4.5-flash` (chat) / `glm-4.5v` (vision, for photo proof).

**D2 — Workflow Clarity** _(where Z.ai sits; role vs other tools)_ — **articulated**
- **Product facet (shipped code):** `/api` router mounts `/quests` (`server/routes/index.ts:26`);
  quest + proof endpoints call the `server/ai/*` modules backed by `provider.ts`.
- **Workflow facet (build process):** Z.ai/GLM = the product's *runtime*
  intelligence; build-time agents were distinct — Manus (planning), Claude Code
  (backend/DB/AI-layer/wiring), Cursor ×2 (UI).
- **Honest scope:** client `QuestGenerator` modal is a demo mock; live GLM calls
  are server-side. `client/src/components/QuestGenerator.tsx:91-99`. — scaffold-ready

**D3 — Real-World Value** _(concrete problem solved + viability)_ — **articulated**
- Problem: group-chat coordination paralysis — "40 messages into one plan." Z.ai
  generates quests and validates photo proof, closing the loop.
- Viability fix: reasoning tokens were eating tiny `max_tokens` caps
  (caption=80, chat=220, validate=300); disabling "thinking" made short
  completions return content. `provider.ts:64-68`, `provider.ts:98`.
- Validity gate is real, not cosmetic: `valid = confidence >= 50` on a 0–100
  scale. `server/ai/validate.ts:134`.

**D4 — Evidence Quality** _(API usage, model comparison, artifacts)_ — **articulated**
- Quest generation endpoint. `server/routes/quests.ts:115`:
  `questsRouter.post("/generate", ...)` → `generateQuests()` (`server/ai/quests.ts:453`).
- Proof validation endpoints (vision). `server/routes/quests.ts:217` & `:257`:
  `POST /:questId/validate` and `POST /:questId/complete` → `validateProof()`.
- API usage: OpenAI-compatible Chat Completions, Bearer auth. `provider.ts:188-196`.
- Multimodal vision request. `provider.ts:307-313`: `content: [text, image_url]`.
- Model comparison: GLM-4.5 and Gemini-2.5 both handled as reasoning models.
  `provider.ts:117-120` (`reasoning_effort: "none"`).
- Live confidence shown to users. `client/src/pages/QuestDetail.tsx:399`: `{aiConfidence}%`.
- Architecture diagram: `evidence/zai-architecture.png` (rendered from `zai-architecture.svg` source).
- Demo recording: **no evidence in session** — add before submission.

**D5 — Case-Study** _(build-in-public narrative + Q6 consent)_ — **articulated**
- Full narrative: `evidence/build-story.md` (9-step timeline, failures, pivots,
  learnings; Z.ai product- and workflow-facet detail).
- "AI Verified ✓" badge is opt-in. `client/src/pages/Community.tsx:122`:
  `post.aiVerified && post.showAiBadge !== false`.
- **Q6 interview consent: yes.** Source: explicit consent from this builder.

---

### Corrections applied (no-invention rule)

1. Proof endpoint is `POST /api/quests/:questId/validate` (and `/complete`), **not**
   `/api/quests/validate-proof`. Verified: `server/routes/quests.ts:217,257`.
2. **No `confidence > 0.75` gate exists.** Confidence is an integer 0–100; the
   validity/points gate is `confidence >= 50` (`validate.ts:134`), and the
   "AI Verified ✓" badge is a user-toggleable flag (`aiVerified && showAiBadge`,
   default on), not a 0.75 threshold. Verified: `client/src/pages/Community.tsx:122`,
   `client/src/pages/QuestDetail.tsx:402`.

### Stat-count definitions (Degraded-Path, narrative-derived)

No automated interaction/tool-switch log exists, so these `stats.json` counts are
tabulated from explicitly-stated workflow facts, not invented:
- `agent_interactions: 5` = distinct AI agents (Manus, Claude Code, Cursor-A, Cursor-B, Z.ai/GLM).
- `tool_switch_events: 7` = documented phase/tool handoffs in the 9-step timeline.
- `summons_count: 2` = capture + this update. `commits: 1` measured directly.
