# Provider adapter & Z.ai call sites — code evidence

All snippets verified against the repo. Paths are relative to repo root; line
references match the commit captured this session.

## 1. Z.ai as the configured primary (`server/ai/provider.ts`)

```ts
// provider.ts:50-54
const DEFAULT_BASE_URL = "https://api.z.ai/api/paas/v4";
const DEFAULT_MODEL = "glm-4.5-flash";        // chat / quest generation
const DEFAULT_VISION_MODEL = "glm-4.5v";       // vision / photo-proof validation
const GEMINI_DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const GEMINI_DEFAULT_MODEL = "gemini-2.5-flash";
```

## 2. Hot-swap chain: Z.ai → Gemini → mock (`provider.ts:124-131, 217-247`)

```ts
// Ordered list of usable providers (those with a key), primary first.
function providerChain(): ProviderCfg[] {
  const chain = [];
  const primary = primaryCfg();          // z.ai by default
  if (primary.apiKey) chain.push(primary);
  const gemini = geminiCfg();            // optional fallback
  if (gemini) chain.push(gemini);
  return chain;
}
// callChatCompletions walks the chain; throws only if EVERY provider fails,
// which each caller treats as "fall back to a mock".
```

## 3. Reasoning-token budget fix (`provider.ts:64-68, 98, 117-120`)

```ts
// GLM-4.5 / Gemini-2.5 are reasoning models; their "thinking" tokens eat the
// small per-feature max_tokens caps (caption=80, chat=220, validate=300),
// leaving empty/truncated content — so thinking is disabled per provider.
extraBody: isZai ? { thinking: { type: "disabled" } } : undefined,  // z.ai
extraBody: { reasoning_effort: "none" },                            // gemini
```

## 4. Quest generation endpoint (`server/routes/quests.ts:115`)

```ts
// POST /api/quests/generate — AI generate + PERSIST one quest, return bare Quest
questsRouter.post("/generate", async (req, res) => {
  const result = await generateQuests(genReq);   // server/ai/quests.ts
  // ...persist (aiGenerated true) and return
});
```

## 5. Photo-proof validation endpoints (`server/routes/quests.ts:217, 257`)

```ts
// POST /api/quests/:questId/validate — validate proof (multipart OR JSON)
questsRouter.post("/:questId/validate", upload.single("image"), async (req, res) => {
  const validation = await validateProof({ quest, imageDataUrl, imageUrl });
  // -> { valid, confidence (0..100), reason, source: "ai" | "mock" }
});
// POST /api/quests/:questId/complete — validate + award points when valid
```

## 6. Vision call construction (`provider.ts:302-313`)

```ts
messages.push({
  role: "user",
  content: [
    { type: "text", text: opts.prompt },
    { type: "image_url", image_url: { url } },   // remote or data: URL
  ],
});
```

## 7. Validity gate & live confidence (verified, corrects the 0.75 claim)

```ts
// server/ai/validate.ts:133-134 — confidence is 0..100; gate is >= 50, not 0.75
const confidence = clampConfidence(verdict.confidence);
const valid = typeof verdict.valid === "boolean" ? verdict.valid : confidence >= 50;
```

```tsx
// client/src/pages/QuestDetail.tsx:399 — confidence shown live (not hardcoded)
{aiConfidence}%
```
