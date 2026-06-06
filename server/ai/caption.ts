// QuestMix — AI social-caption generation.
//
// generateCaption(input) returns an upbeat, first-person caption (with 1-2
// emoji) celebrating the completion of a quest, honoring the requested tone.
// Live via chat() when the provider is configured; otherwise a templated MOCK
// keyed by tone. Always returns a usable caption with the correct AiSource so
// the demo works with no API key and no network.
//
// Exposes (per the shared contract):
//   generateCaption(input): Promise<GenerateCaptionResponse>

import type { GenerateCaptionResponse } from "@shared/schema";
import { chat, isAiConfigured } from "./provider";

type Tone = "hype" | "chill" | "funny" | "proud";

export interface GenerateCaptionInput {
  questTitle: string;
  tone?: Tone;
  userName?: string;
}

// ---------------------------------------------------------------------------
// Deterministic MOCK templates, keyed by tone. {q} = quest title, {who} = a
// subject phrase derived from userName.
// ---------------------------------------------------------------------------
const MOCK_TEMPLATES: Record<Tone, string[]> = {
  hype: [
    "Just smashed {q}! London, you've been put on notice 🔥⚡",
    "{q}: DONE. Levelled up and feeling unstoppable 🚀🔥",
    "No cap — {q} was a vibe and {who} crushed it 💥🙌",
  ],
  chill: [
    "Ticked off {q} today. Easy, breezy, good times ✌️🌿",
    "Just vibed my way through {q}. London hits different 🌆😌",
    "{q} — checked. Nothing but good energy out here today 🍃",
  ],
  funny: [
    "{q}? Did it. Mum, I'm basically a London legend now 😂🏆",
    "Survived {q} and only got slightly lost twice 🤣📍",
    "{q} complete. My step count is crying but worth it 😅🔥",
  ],
  proud: [
    "Proud to say I completed {q} today 💪✨ One for the books.",
    "Crossed {q} off the list — proper proud of this one 🙌🏅",
    "{q}: achieved. {who} showed up and showed out today 🌟💚",
  ],
};

function subjectPhrase(userName?: string): string {
  const n = (userName ?? "").trim();
  return n ? n : "I";
}

function pickTemplate(tone: Tone, questTitle: string): number {
  // Deterministic index from the title so the same quest reads consistently.
  let seed = 0;
  for (let i = 0; i < questTitle.length; i++) seed = (seed * 31 + questTitle.charCodeAt(i)) >>> 0;
  return seed % MOCK_TEMPLATES[tone].length;
}

function buildMock(input: GenerateCaptionInput): GenerateCaptionResponse {
  const tone: Tone = input.tone ?? "hype";
  const title = (input.questTitle ?? "").trim() || "the quest";
  const templates = MOCK_TEMPLATES[tone] ?? MOCK_TEMPLATES.hype;
  const tpl = templates[pickTemplate(tone, title)];
  const caption = tpl.replace(/\{q\}/g, title).replace(/\{who\}/g, subjectPhrase(input.userName));
  return { caption, source: "mock" };
}

// ---------------------------------------------------------------------------
// Tone guidance for the live model.
// ---------------------------------------------------------------------------
const TONE_GUIDANCE: Record<Tone, string> = {
  hype: "high-energy, hyped, celebratory",
  chill: "relaxed, easygoing, understated cool",
  funny: "playful and self-deprecating, light humour",
  proud: "genuinely proud, warm, accomplished",
};

async function buildLive(input: GenerateCaptionInput): Promise<GenerateCaptionResponse> {
  const tone: Tone = input.tone ?? "hype";
  const title = (input.questTitle ?? "").trim() || "the quest";
  const who = (input.userName ?? "").trim();

  const system = [
    "You write short social-media captions for QuestMix, a real-world questing app set in London.",
    "Write ONE first-person caption celebrating that the user just completed a quest.",
    "Rules: 1 sentence, under 140 characters, include 1-2 relevant emoji, sound human and on-trend (Gen-Z friendly), NO hashtags, NO quotation marks, NO surrounding explanation.",
    "Return ONLY the caption text.",
  ].join(" ");

  const user = [
    `Quest just completed: "${title}".`,
    who ? `Author: ${who} (write as them, first person).` : "Write in first person.",
    `Tone: ${TONE_GUIDANCE[tone]}.`,
  ].join("\n");

  const raw = await chat({ system, user, temperature: 0.9, maxTokens: 80 });
  let caption = raw.trim();
  // Strip wrapping quotes / code fences the model may add.
  caption = caption.replace(/^```[a-z]*\s*/i, "").replace(/```$/i, "").trim();
  caption = caption.replace(/^["'“”]+/, "").replace(/["'“”]+$/, "").trim();
  // Collapse to a single line.
  caption = caption.split(/\r?\n/)[0].trim();
  if (!caption) throw new Error("AI returned empty caption");
  return { caption, source: "ai" };
}

// ---------------------------------------------------------------------------
// Public entry — live when configured, templated mock otherwise/on failure.
// ---------------------------------------------------------------------------
export async function generateCaption(
  input: GenerateCaptionInput,
): Promise<GenerateCaptionResponse> {
  if (isAiConfigured()) {
    try {
      return await buildLive(input);
    } catch {
      // fall through to mock
    }
  }
  return buildMock(input);
}
