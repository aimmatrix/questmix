# Evidence — code excerpts (optional supporting file)

Concrete, in-repo citations backing `zai-orbit-evidence.md`. Each quote ≤125
chars. Paths are relative to the repo root.

## Z.ai as configured primary (D1)
- `server/ai/provider.ts:50` — `const DEFAULT_BASE_URL = "https://api.z.ai/api/paas/v4";`
- `server/ai/provider.ts:51` — `const DEFAULT_MODEL = "glm-4.5-flash";`
- `server/ai/provider.ts:52` — `const DEFAULT_VISION_MODEL = "glm-4.5v";`

## Graceful degradation philosophy (D2 / engineering habit)
- `server/ai/provider.ts:6-8` — caller contract: "treat a thrown error as fall back to a mock"
- `server/ai/provider.ts:124-131` — `providerChain()` builds primary → Gemini order
- `server/ai/provider.ts:217-247` — failover loop; throws only when every provider fails

## Reasoning-token budget fix (D3 / engineering habit)
- `server/ai/provider.ts:64-68` — comment: reasoning tokens eat caps (caption=80, chat=220, validate=300)
- `server/ai/provider.ts:98` — `extraBody: isZai ? { thinking: { type: "disabled" } } : undefined`
- `server/ai/provider.ts:117-120` — Gemini equivalent: `reasoning_effort: "none"`

## API + vision usage (D4)
- `server/ai/provider.ts:188-196` — POST `${baseUrl}/chat/completions`, Bearer auth
- `server/ai/provider.ts:307-313` — multimodal `content: [text, image_url]` for photo proof

## Demo-grade mock, honestly scoped (D2 honesty / engineering habit)
- `client/src/components/QuestGenerator.tsx:91-99` — curated pool + random shuffle, not a live call
- `client/src/components/QuestGenerator.tsx:117` — `.iphone-screen` portal target (shell containment)
- `client/src/components/QuestGenerator.tsx:145` — `max-w-[430px]` mobile shell width

> To strengthen D4: add a demo screen-recording and a provider-chain diagram to
> this `evidence/` folder before packaging.
