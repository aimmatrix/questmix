// QuestMix — AI quest generation.
//
// generateQuests(req) produces 1+ London-specific, real-world-achievable,
// Gen-Z-fun quests that match the Quest shape. When the provider is configured
// it asks the LLM for a strict JSON array and maps the results into full Quest
// objects. On ANY failure (no key, no network, bad JSON, …) it returns a
// deterministic MOCK drawn from a curated London quest bank — so the demo
// always works with no API key and no network.
//
// Exposes (per the shared contract):
//   GenerateResult { quests, reasoning, thinkingSteps, source }
//   generateQuests(req): Promise<GenerateResult>

import { nanoid } from "nanoid";
import type {
  AiSource,
  Difficulty,
  GenerateQuestRequest,
  ProofType,
  Quest,
  QuestTier,
} from "@shared/schema";
import { chatJson, isAiConfigured } from "./provider";

export interface GenerateResult {
  quests: Quest[];
  reasoning: string;
  thinkingSteps: string[];
  source: AiSource;
}

// ---------------------------------------------------------------------------
// Category → emoji (mirrors client/src/lib/data.ts CATEGORIES). Default ✨.
// ---------------------------------------------------------------------------
const CATEGORY_ICONS: Record<string, string> = {
  football: "⚽",
  food: "🍔",
  explore: "🗺️",
  fitness: "💪",
  creative: "🎨",
  social: "🤝",
  karting: "🏎️",
  music: "🎵",
};
const KNOWN_CATEGORIES = Object.keys(CATEGORY_ICONS);
const DEFAULT_ICON = "✨";

function iconForCategory(category: string): string {
  return CATEGORY_ICONS[category] ?? DEFAULT_ICON;
}

// ---------------------------------------------------------------------------
// Tier → point range (per the shared contract).
// ---------------------------------------------------------------------------
const TIER_POINTS: Record<QuestTier, { min: number; max: number }> = {
  bronze: { min: 10, max: 25 },
  silver: { min: 30, max: 50 },
  gold: { min: 60, max: 100 },
  legendary: { min: 150, max: 300 },
};
const TIER_ORDER: QuestTier[] = ["bronze", "silver", "gold", "legendary"];

function clampPointsToTier(tier: QuestTier, points?: number): number {
  const { min, max } = TIER_POINTS[tier];
  if (typeof points === "number" && Number.isFinite(points)) {
    return Math.round(Math.min(max, Math.max(min, points)));
  }
  // Sensible midpoint when the model omitted points.
  return Math.round((min + max) / 2);
}

/** Resolve a requested difficulty into a concrete tier (deterministic). */
function resolveTier(difficulty: Difficulty | undefined, seed: number): QuestTier {
  if (difficulty && difficulty !== "any") return difficulty;
  // "any" / unset → spread across tiers, biased toward the mid tiers.
  const palette: QuestTier[] = ["bronze", "silver", "silver", "gold"];
  return palette[seed % palette.length];
}

/** Proof type: group_photo for social-style group quests, else photo. */
function proofForQuest(category: string, groupSize: number): ProofType {
  const groupCategories = new Set(["social", "football", "karting"]);
  if (groupSize > 1 && groupCategories.has(category)) return "group_photo";
  return "photo";
}

// ---------------------------------------------------------------------------
// London flavor (locations + per-category time limits) for both AI normalizing
// and the mock bank.
// ---------------------------------------------------------------------------
const LONDON_LANDMARKS = [
  "Wembley",
  "Camden Market",
  "Tower Bridge",
  "Hyde Park",
  "Shoreditch",
  "Borough Market",
  "Emirates Stadium",
  "Soho",
  "Brick Lane",
  "Greenwich",
  "Notting Hill",
  "the South Bank",
];

function defaultTimeLimit(tier: QuestTier): string {
  switch (tier) {
    case "bronze":
      return "Today";
    case "silver":
      return "Today";
    case "gold":
      return "48 hours";
    case "legendary":
      return "This week";
  }
}

// ---------------------------------------------------------------------------
// Curated MOCK quest bank — London-specific, indexed by category.
// Used as the deterministic fallback. Each entry is a Quest template; we fill
// id/points/proof/status/aiGenerated at build time.
// ---------------------------------------------------------------------------
interface MockTemplate {
  category: string;
  tier: QuestTier;
  title: string;
  description: string;
  location: string;
}

const MOCK_BANK: MockTemplate[] = [
  // football
  {
    category: "football",
    tier: "silver",
    title: "Wembley Arch Selfie",
    description:
      "Roll up to Wembley Stadium and grab a photo with the iconic arch towering behind you. Bonus cred if you're repping a kit.",
    location: "Wembley Stadium, London",
  },
  {
    category: "football",
    tier: "gold",
    title: "Emirates Pilgrimage",
    description:
      "Head to the Emirates Stadium and snap a pic with the Thierry Henry statue. Strike the same pose for max points!",
    location: "Emirates Stadium, London",
  },
  // food
  {
    category: "food",
    tier: "bronze",
    title: "Camden Culinary Dare",
    description:
      "Find a cuisine you've never tried at Camden Market and order it. Photograph the dish with the stall name in frame.",
    location: "Camden Market, London",
  },
  {
    category: "food",
    tier: "silver",
    title: "Borough Market Taste Run",
    description:
      "Sample 3 different street-food stalls at Borough Market, then post your top pick with a one-line review.",
    location: "Borough Market, London",
  },
  // explore
  {
    category: "explore",
    tier: "gold",
    title: "Tower Bridge Crossing",
    description:
      "Walk across Tower Bridge and capture a creative angle showing both towers. Catch it lifting for legend status.",
    location: "Tower Bridge, London",
  },
  {
    category: "explore",
    tier: "bronze",
    title: "South Bank Stroll",
    description:
      "Wander the South Bank and snap the London skyline from the riverside walk. Golden hour = bonus points.",
    location: "the South Bank, London",
  },
  // fitness
  {
    category: "fitness",
    tier: "silver",
    title: "Hyde Park 2K",
    description:
      "Knock out a 2km run loop in Hyde Park. Screenshot your tracker showing distance and time as proof.",
    location: "Hyde Park, London",
  },
  {
    category: "fitness",
    tier: "gold",
    title: "Greenwich Hill Climb",
    description:
      "Power up Greenwich Park's hill to the Observatory. Photo at the top with the city sprawled out behind you.",
    location: "Greenwich Park, London",
  },
  // creative
  {
    category: "creative",
    tier: "gold",
    title: "Shoreditch Street-Art Safari",
    description:
      "Hunt down 3 different murals around Shoreditch and post them as a collage. The bolder the better!",
    location: "Shoreditch, London",
  },
  {
    category: "creative",
    tier: "bronze",
    title: "Brick Lane Frame",
    description:
      "Capture one striking, colour-popping shot somewhere on Brick Lane — graffiti, market, or vintage shopfront.",
    location: "Brick Lane, London",
  },
  // social
  {
    category: "social",
    tier: "gold",
    title: "Stranger Connection",
    description:
      "Have a genuine 5-minute chat with someone new in Soho. Grab a photo together (with permission) and share one thing you learned.",
    location: "Soho, London",
  },
  {
    category: "social",
    tier: "silver",
    title: "Notting Hill Squad-Up",
    description:
      "Gather the crew in Notting Hill and snap a group shot in front of the most colourful row of houses you can find.",
    location: "Notting Hill, London",
  },
  // karting
  {
    category: "karting",
    tier: "legendary",
    title: "Pole Position Sprint",
    description:
      "Book a karting session and qualify on pole. Photo the qualifying timing sheet to prove you topped the grid.",
    location: "TeamSport Karting, London",
  },
  {
    category: "karting",
    tier: "gold",
    title: "Ten-Overtake Run",
    description:
      "In a single karting race, pull off at least 10 clean overtakes. Get a teammate to film it as proof.",
    location: "Any London karting venue",
  },
  // music
  {
    category: "music",
    tier: "bronze",
    title: "Busker Appreciation",
    description:
      "Catch a street musician on the South Bank, listen to a full song, then post a short clip and tag the spot.",
    location: "the South Bank, London",
  },
  {
    category: "music",
    tier: "silver",
    title: "Soho Sound Hunt",
    description:
      "Find live music in Soho — a bar, a busker, a record shop session — and capture a 15-second clip of the vibe.",
    location: "Soho, London",
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function newQuestId(): string {
  return "ai_" + nanoid(8);
}

function normalizeInterests(interests: string[] | undefined): string[] {
  const list = (interests ?? []).map((s) => String(s).toLowerCase().trim()).filter(Boolean);
  return list.length ? list : [];
}

function humanInterests(interests: string[]): string {
  if (!interests.length) return "a mix of London adventures";
  if (interests.length === 1) return interests[0];
  if (interests.length === 2) return `${interests[0]} and ${interests[1]}`;
  return `${interests.slice(0, -1).join(", ")} and ${interests[interests.length - 1]}`;
}

function thinkingFor(interests: string[]): string[] {
  return [
    `Analyzing your interests (${humanInterests(interests)})...`,
    "Scouting real-world London spots that fit...",
    "Calibrating difficulty and points...",
    "Polishing a quest worth posting...",
  ];
}

// ---------------------------------------------------------------------------
// MOCK generation (deterministic, always succeeds)
// ---------------------------------------------------------------------------
function buildMock(req: GenerateQuestRequest): GenerateResult {
  const interests = normalizeInterests(req.interests);
  const groupSize = req.groupSize && req.groupSize > 0 ? req.groupSize : 1;
  const count = 1; // default to 1 quest

  // Filter the bank by requested interests; fall back to the whole bank.
  let pool = MOCK_BANK.filter((t) => interests.includes(t.category));
  if (!pool.length) pool = [...MOCK_BANK];

  // Respect difficulty: prefer exact tier matches, otherwise keep the pool.
  if (req.difficulty && req.difficulty !== "any") {
    const matched = pool.filter((t) => t.tier === req.difficulty);
    if (matched.length) pool = matched;
  }

  // Deterministic pick: seed off the joined interests + count, so the same
  // request yields the same quest while different requests vary.
  const seedStr = interests.join(",") + "|" + (req.difficulty ?? "any") + "|" + groupSize;
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;

  const quests: Quest[] = [];
  const used = new Set<number>();
  for (let i = 0; i < count; i++) {
    let idx = (seed + i * 7) % pool.length;
    // avoid dupes if we ever generate >1
    let guard = 0;
    while (used.has(idx) && guard < pool.length) {
      idx = (idx + 1) % pool.length;
      guard++;
    }
    used.add(idx);
    const t = pool[idx];
    const tier = t.tier;
    quests.push({
      id: newQuestId(),
      title: t.title,
      description: t.description,
      category: t.category,
      tier,
      points: clampPointsToTier(tier),
      location: t.location,
      timeLimit: defaultTimeLimit(tier),
      proof: proofForQuest(t.category, groupSize),
      status: "available",
      icon: iconForCategory(t.category),
      aiGenerated: true,
      createdAt: new Date().toISOString(),
    });
  }

  const reasoning = `Picked a ${humanInterests(interests)} quest set in London, tuned to your vibe.`;
  return { quests, reasoning, thinkingSteps: thinkingFor(interests), source: "mock" };
}

// ---------------------------------------------------------------------------
// AI generation (live; throws → caller falls back to mock)
// ---------------------------------------------------------------------------
interface AiQuestRaw {
  title?: string;
  description?: string;
  category?: string;
  tier?: string;
  points?: number;
  location?: string;
  timeLimit?: string;
}
interface AiQuestEnvelope {
  quests?: AiQuestRaw[];
  reasoning?: string;
}

function coerceTier(raw: string | undefined, difficulty: Difficulty | undefined, seed: number): QuestTier {
  const t = (raw ?? "").toLowerCase().trim();
  if ((TIER_ORDER as string[]).includes(t)) return t as QuestTier;
  return resolveTier(difficulty, seed);
}

function coerceCategory(raw: string | undefined, interests: string[]): string {
  const c = (raw ?? "").toLowerCase().trim();
  if (KNOWN_CATEGORIES.includes(c)) return c;
  // Fall back to a requested interest that is a known category, else "explore".
  const fromInterest = interests.find((i) => KNOWN_CATEGORIES.includes(i));
  return fromInterest ?? "explore";
}

async function buildLive(req: GenerateQuestRequest): Promise<GenerateResult> {
  const interests = normalizeInterests(req.interests);
  const groupSize = req.groupSize && req.groupSize > 0 ? req.groupSize : 1;
  const count = 1;
  const location = req.location?.trim() || "London";
  const difficultyLabel = req.difficulty && req.difficulty !== "any" ? req.difficulty : "any (you choose)";

  const system = [
    "You are QuestMix's quest designer — a hyped, Gen-Z-savvy local who turns London into a real-world game.",
    "Design quests that are SPECIFIC, SAFE, achievable in a day, and genuinely fun to do and post about.",
    "Quests must reference real London places (e.g. " + LONDON_LANDMARKS.join(", ") + ").",
    "Valid categories: " + KNOWN_CATEGORIES.join(", ") + ".",
    "Tiers and their point ranges: bronze 10-25, silver 30-50, gold 60-100, legendary 150-300.",
    "Each quest needs a punchy title (<= 6 words), a 1-2 sentence description telling the player exactly what to do and what photo/video proof to capture, a category from the list, a tier, an integer points value inside that tier's range, a London location, and a short timeLimit (e.g. 'Today', '48 hours', 'This week').",
    "Return STRICT JSON only, no prose, shaped exactly as:",
    '{ "quests": [ { "title": string, "description": string, "category": string, "tier": "bronze|silver|gold|legendary", "points": number, "location": string, "timeLimit": string } ], "reasoning": string }',
  ].join("\n");

  const user = [
    `Create ${count} quest${count > 1 ? "s" : ""} for a player in ${location}.`,
    `Interests: ${interests.length ? interests.join(", ") : "open to anything"}.`,
    `Difficulty: ${difficultyLabel}.`,
    `Group size: ${groupSize}.`,
    "Make it something they'd brag about completing tonight.",
  ].join("\n");

  const env = await chatJson<AiQuestEnvelope>({ system, user, temperature: 0.9 });
  const rawList = Array.isArray(env?.quests) ? env.quests : [];
  if (!rawList.length) throw new Error("AI returned no quests");

  const quests: Quest[] = rawList.slice(0, Math.max(1, count)).map((raw, i) => {
    const category = coerceCategory(raw.category, interests);
    const tier = coerceTier(raw.tier, req.difficulty, i + interests.length);
    const title = (raw.title ?? "").trim() || "London Quest";
    const description =
      (raw.description ?? "").trim() ||
      "Get out into London, complete the challenge, and snap a photo as proof.";
    return {
      id: newQuestId(),
      title,
      description,
      category,
      tier,
      points: clampPointsToTier(tier, raw.points),
      location: (raw.location ?? "").trim() || `${location}`,
      timeLimit: (raw.timeLimit ?? "").trim() || defaultTimeLimit(tier),
      proof: proofForQuest(category, groupSize),
      status: "available",
      icon: iconForCategory(category),
      aiGenerated: true,
      createdAt: new Date().toISOString(),
    };
  });

  if (!quests.length) throw new Error("AI produced no usable quests");

  const reasoning =
    (env?.reasoning ?? "").trim() ||
    `Crafted a ${humanInterests(interests)} quest set in ${location} to match your vibe.`;
  return { quests, reasoning, thinkingSteps: thinkingFor(interests), source: "ai" };
}

// ---------------------------------------------------------------------------
// Public entry — live when configured, deterministic mock otherwise/on failure.
// ---------------------------------------------------------------------------
export async function generateQuests(req: GenerateQuestRequest): Promise<GenerateResult> {
  if (isAiConfigured()) {
    try {
      return await buildLive(req);
    } catch {
      // fall through to mock
    }
  }
  return buildMock(req);
}
