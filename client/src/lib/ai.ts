// QuestMix — thin AI helper layer for the client.
// This is intentionally a paper-thin facade over lib/api.ts: it re-exports the
// AI-flavoured endpoints under friendlier names and adds a little presentation
// metadata (the "thinking" steps + subtitle the AI Quest Generator UI animates
// through while the request is in flight). NO fetch/transport logic lives here —
// every call delegates to api.ts so there is exactly one source of truth.

import type {
  GenerateQuestRequest,
  GenerateQuestResponse,
  ValidateProofResponse,
  GenerateCaptionRequest,
  GenerateCaptionResponse,
  MatchTeammatesRequest,
  MatchTeammatesResponse,
  ChatRequest,
  ChatResponse,
  HealthResponse,
} from "@shared/schema";

// Re-export the AI endpoints from the shared API client. Re-export `type` of the
// args/returns alongside so consumers can `import { generateQuest } from "@/lib/ai"`
// without also reaching into api.ts.
export {
  generateQuest,
  validateProof,
  generateCaption,
  matchTeammates,
  chat,
} from "./api";

export type {
  GenerateQuestRequest,
  GenerateQuestResponse,
  ValidateProofResponse,
  GenerateCaptionRequest,
  GenerateCaptionResponse,
  MatchTeammatesRequest,
  MatchTeammatesResponse,
  ChatRequest,
  ChatResponse,
};

// Steps the AI Quest Generator cycles through while waiting on /quests/generate.
// Kept here (not in api.ts) because it is pure presentation copy.
export const THINKING_STEPS: string[] = [
  "Reading your interests…",
  "Scanning London for nearby spots…",
  "Matching difficulty to your level…",
  "Crafting your quest…",
];

// Subtitle shown under the AI Quest Generator heading.
export const AI_GENERATOR_SUBTITLE =
  "Tell me what you're into — I'll spin up a fresh quest tailored to you and your city.";

// Convenience: fetch the AI provider status block from the health endpoint.
// Returns just the `.ai` sub-object so callers (e.g. an "AI: live/mock" badge)
// don't have to know the wider HealthResponse shape.
export async function aiHealth(): Promise<HealthResponse["ai"]> {
  const { getHealth } = await import("./api");
  const health = await getHealth();
  return health.ai;
}
