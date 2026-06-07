# Build story — QuestMix

Builder: **Muhammad Usman** (solo) · Track: Community · Z.ai × Orbit.

> Two integration claims in the original notes were corrected against the repo
> before being recorded here (see "Z.ai product integration" — flagged inline).
> Everything tagged _self-report_ is the builder's account and was not
> independently verified in this session; everything tagged _verified_ is cited
> to a file and line.

## Workflow timeline

1. **Analyzed the host app as a real user** — identified the "Coordination Helper"
   pain point (groups stall at "what should we do this weekend?"). _self-report_
2. **Manus → design-system extraction** from 25 screenshots → exact tokens,
   spacing, nav style. _self-report_ (corroborated by light-theme tokens in
   shipped UI: `bg-white`, `#F5F5F7`, `--qm-green`).
3. **Manus → parallel build prompts** with strict file-ownership boundaries
   (zero-conflict lanes). _self-report_
4. **Phase 1 — simultaneous build:** Claude Code (backend) + 2 Cursor agents
   (frontend) built in parallel. _self-report_ (corroborated by the distinct,
   non-colliding component/page files in the tree).
5. **QA pass (Claude browser extension)** caught 4 demo-blocking bugs. _self-report_
6. **Phase 2 — reskin:** 3 agents restyled the whole app to the host visual
   language. _self-report_
7. **Phase 3 — feature wiring:** activity discovery, live quest mode, VS screen,
   quest reveal. _self-report_ (files present: `LiveQuestMode.tsx`, `VSScreen.tsx`,
   `QuestReveal.tsx`, `ActivitySuggestionCard.tsx`).
8. **Phase 4 — API wiring:** front end connected to the real backend with Z.ai
   integration. _verified_ (routes + provider adapter below).
9. **Final QA** → remaining fixes → demo-ready. _self-report_

## Z.ai product integration (in shipped code)

- **Quest generation:** Z.ai **GLM-4.5** (`glm-4.5-flash`) via
  `POST /api/quests/generate`. _verified_ — `server/routes/quests.ts:115` →
  `server/ai/quests.ts:453` (`generateQuests`).
- **Photo-proof validation:** Z.ai **GLM-4.5V** (`glm-4.5v`, vision) via
  `POST /api/quests/:questId/validate` and `POST /api/quests/:questId/complete`.
  _verified_ — `server/routes/quests.ts:217,257` → `server/ai/validate.ts`.
  **Correction:** the endpoint is `/:questId/validate`, **not** `/validate-proof`.
- **Provider adapter** hot-swaps Z.ai → Gemini → deterministic mock, so the
  product runs with no key/network. _verified_ — `server/ai/provider.ts`.
- **AI confidence shown live, not hardcoded:** the API returns an integer 0–100
  confidence that the UI renders as `{aiConfidence}%`. _verified_ —
  `client/src/pages/QuestDetail.tsx:148,399`.
- **"AI Verified ✓" badge:** shown on AI-validated quest completions and
  **user-toggleable** (`aiVerified && showAiBadge`, default on). _verified_ —
  `client/src/pages/Community.tsx:122`, `QuestDetail.tsx:402`.
  **Correction:** there is **no `confidence > 0.75` gate**. Validity/points are
  awarded when `confidence >= 50` on the 0–100 scale (`server/ai/validate.ts:134`).

## Z.ai workflow use (during the build) — _self-report_

- Researched Gen-Z social patterns during ideation.
- Debugged API response-format mismatches.
- Iterated on prompt engineering for quest-generation quality.
- Compared prompt strategies for photo-validation accuracy.

## Failures & pivots

- Duplicate `useState` import clash in `Home.tsx` (resolved by the owning agent
  overwriting the file). _self-report_
- Broken image URLs in mock data (fixed in QA). _self-report_
- Live Quest Mode broke out of the 430px mobile shell — fixed by containment
  (`max-w-[430px]`, `.iphone-screen` portal target). _self-report_ (containment
  visible in `client/src/components/QuestGenerator.tsx:117,145`).
- Feed/Profile scroll-position bug on direct navigation — `useEffect` fix.
  _self-report_
- **Theme pivot:** started dark, switched to light after screenshot analysis. _self-report_
- **Framing pivot:** "companion app" → "this IS what the platform should ship." _self-report_

## Learnings

- Parallel AI agents scale when work is split by strict file ownership.
- Analyzing the real reference app before designing prevents large rework.
- A convincing mock backend beats a fragile real one for a demo (and the
  provider adapter lets the real Z.ai path drop in cleanly).
- The chat "+" menu as a command center is the right UX for social coordination.
- Gamification (quests) on top of coordination (planning) creates the retention
  loop a pure planner lacks.
