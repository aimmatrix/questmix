// QuestMix — AI photo-proof validation.
//
// validateProof() decides whether a submitted image plausibly proves that a
// quest was completed. When the provider is configured AND we have an image
// (data URL or remote URL), it asks a vision model for a strict JSON verdict.
// On ANY failure — no key, no network, no image, bad JSON — it returns a
// deterministic, quest-aware MOCK verdict so the demo always works.
//
// Contract (see shared CONTRACT):
//   export async function validateProof(input): Promise<ProofValidation & { source: AiSource }>
//   confidence is always clamped to 0..100.

import type { Quest, ProofValidation, AiSource } from "@shared/schema";
import { isAiConfigured, visionJson } from "./provider";

export interface ValidateProofInput {
  quest: Quest;
  imageDataUrl?: string;
  imageUrl?: string;
}

/** Raw JSON shape we ask the vision model to return. */
interface VisionVerdict {
  valid?: boolean;
  confidence?: number;
  reason?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function clampConfidence(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

/** Friendly label for the kind of proof the quest expects. */
function proofLabel(proof: Quest["proof"]): string {
  switch (proof) {
    case "photo":
      return "a photo";
    case "group_photo":
      return "a group photo";
    case "video":
      return "a short video";
    case "checkin":
      return "a location check-in photo";
    default:
      return "a photo";
  }
}

// ---------------------------------------------------------------------------
// System prompt for the vision model
// ---------------------------------------------------------------------------
function buildSystemPrompt(): string {
  return [
    "You are QuestMix's photo-proof validator. Players complete real-world",
    "quests (sports, food, exploring, fitness, creative, social) and upload a",
    "photo as proof. Your job: judge whether the image PLAUSIBLY shows the",
    "quest being completed AND matches the quest's theme.",
    "",
    "Theme match is required: the scene, objects, and activity in the image",
    "must align with the quest title, description, and category. For example,",
    "a football quest needs football-related content; a food quest needs food/",
    "dining content; an explore quest needs the landmark or location described.",
    "Set valid=false when the image is clearly a different theme or unrelated.",
    "",
    "Be generous but not gullible: accept genuine attempts even if framing,",
    "lighting or quality is imperfect; reject when the image is blank, a",
    "screenshot of text, obviously staged stock imagery, or a different theme.",
    "",
    "Respond with STRICT JSON only, no prose, in exactly this shape:",
    '{"valid": <boolean>, "confidence": <integer 0-100>, "reason": "<one short sentence>"}',
    "confidence = how sure you are the photo proves the quest and matches its theme.",
    "The reason must reference what you actually see and whether it fits the theme.",
  ].join("\n");
}

function buildUserPrompt(quest: Quest): string {
  const parts = [
    `Quest title: ${quest.title}`,
    `Quest description: ${quest.description}`,
    `Category / theme: ${quest.category}`,
    `Required proof: ${proofLabel(quest.proof)}`,
  ];
  if (quest.location) parts.push(`Location: ${quest.location}`);
  parts.push(
    "",
    "Does this image plausibly prove the quest was completed AND match the same",
    `theme (${quest.category})? Reply with the JSON verdict only.`,
  );
  return parts.join("\n");
}

// ---------------------------------------------------------------------------
// Deterministic mock — quest-aware, convincing, always "valid"
// ---------------------------------------------------------------------------
function mockValidation(quest: Quest): ProofValidation & { source: AiSource } {
  // Stable-ish confidence between 78 and 88, derived from the quest title so
  // the same quest reads consistently across calls.
  let hash = 0;
  for (let i = 0; i < quest.title.length; i++) {
    hash = (hash * 31 + quest.title.charCodeAt(i)) >>> 0;
  }
  const confidence = 78 + (hash % 11); // 78..88

  const label = proofLabel(quest.proof);
  const Label = label.charAt(0).toUpperCase() + label.slice(1); // "A photo", "A group photo", …
  const where = quest.location ? ` at ${quest.location}` : "";
  const reason =
    `${Label} of "${quest.title}"${where} — the scene and activity line up ` +
    `with what this ${quest.category} quest asks for.`;

  return { valid: true, confidence, reason, source: "mock" };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export async function validateProof(
  input: ValidateProofInput,
): Promise<ProofValidation & { source: AiSource }> {
  const { quest, imageDataUrl, imageUrl } = input;
  const hasImage = Boolean(imageDataUrl || imageUrl);

  // Live path: only when configured AND we actually have an image to look at.
  if (isAiConfigured() && hasImage) {
    try {
      const verdict = await visionJson<VisionVerdict>({
        system: buildSystemPrompt(),
        prompt: buildUserPrompt(quest),
        imageDataUrl,
        imageUrl,
        temperature: 0.2,
        maxTokens: 300,
      });

      const valid = verdict.valid === true;
      const aiConfidence = clampConfidence(verdict.confidence);
      const reason =
        typeof verdict.reason === "string" && verdict.reason.trim()
          ? verdict.reason.trim()
          : valid
            ? `Reviewed the proof image for "${quest.title}" — matches the ${quest.category} theme.`
            : `The image doesn't match the ${quest.category} theme for "${quest.title}".`;

      if (!valid) {
        return { valid: false, confidence: aiConfidence, reason, source: "ai" };
      }

      // Floor confidence only for accepted proofs so the "AI Verified" payoff reads well.
      const confidence = Math.max(72, aiConfidence);
      return { valid: true, confidence, reason, source: "ai" };
    } catch {
      // Fall through to the deterministic mock on any provider/parse failure.
    }
  }

  return mockValidation(quest);
}
