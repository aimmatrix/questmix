// QuestMix — Group AI chat assistant ("what should we do today?" coordinator).
//
// chatReply() is the brain behind the group-chat assistant: a hype, on-the-ground
// London quest coordinator that turns a group's vibe into a concrete real-world
// plan (a venue, an activity, a QuestMix-style challenge they can go do now).
//
// Graceful degradation (per the shared contract):
//   - When isAiConfigured() -> call the live provider via chat() with the
//     coordinator persona + conversation history. Returns source:'ai'.
//   - On ANY failure, OR when no key is set -> return a deterministic, convincing
//     MOCK reply that proposes a concrete London plan relevant to input.content,
//     source:'mock'. The demo always works with no key and no network.

import type { ChatMessageDTO, ChatResponse } from "@shared/schema";
import { chat, isAiConfigured } from "./provider";

// ---------------------------------------------------------------------------
// Persona / system prompt
// ---------------------------------------------------------------------------
const SYSTEM_PROMPT = [
  "You are QuestBot, the group coordinator inside QuestMix — a real-world,",
  "London-based social quest app where friend groups complete fun IRL",
  "challenges (quests) together to earn points, climb leaderboards, and share",
  "proof photos to the community feed.",
  "",
  "Your job: read the group's chat and answer the eternal question 'what should",
  "we do today?' with ONE concrete, doable plan. Always suggest a real London",
  "spot or activity (e.g. Camden Market, Wembley, Tower Bridge, Hyde Park,",
  "Shoreditch, Borough Market, Brick Lane, the South Bank, Greenwich, Soho,",
  "Notting Hill, the Emirates) and frame it as a QuestMix quest with rough",
  "points (bronze 10-25, silver 30-50, gold 60-100, legendary 150-300).",
  "",
  "Style: upbeat, friendly, concise (2-4 short sentences max). Be specific and",
  "actionable — name the place, the challenge, and the proof to snap. Match the",
  "group's energy. Never invent app features that don't exist; keep it about",
  "going out and doing the quest.",
].join("\n");

// ---------------------------------------------------------------------------
// chatReply — main entry (contract signature)
// ---------------------------------------------------------------------------
export async function chatReply(input: {
  content: string;
  history?: ChatMessageDTO[];
  groupName?: string;
}): Promise<ChatResponse> {
  const content = (input.content ?? "").trim();

  if (isAiConfigured()) {
    try {
      const user = buildUserPrompt(content, input.history, input.groupName);
      const reply = await chat({
        system: SYSTEM_PROMPT,
        user,
        temperature: 0.8,
        maxTokens: 220,
      });
      const cleaned = (reply ?? "").trim();
      if (cleaned) return { reply: cleaned, source: "ai" };
      // empty -> fall through to mock
    } catch {
      // any provider/network failure -> deterministic mock below
    }
  }

  return { reply: mockReply(content, input.groupName), source: "mock" };
}

// ---------------------------------------------------------------------------
// Live-prompt assembly: fold recent history + the new message into one turn so
// we work with providers that only accept a system+user pair.
// ---------------------------------------------------------------------------
function buildUserPrompt(
  content: string,
  history: ChatMessageDTO[] | undefined,
  groupName: string | undefined,
): string {
  const parts: string[] = [];
  if (groupName) parts.push(`Group chat: "${groupName}".`);

  const recent = (history ?? []).filter((m) => m.role !== "system").slice(-8);
  if (recent.length) {
    parts.push("Recent conversation:");
    for (const m of recent) {
      const who = m.role === "assistant" ? "QuestBot" : "Group";
      parts.push(`${who}: ${m.content}`);
    }
  }

  parts.push(`New message from the group: ${content || "What should we do today?"}`);
  parts.push(
    "Reply as QuestBot with one concrete London quest plan (place + challenge + proof to snap + rough points).",
  );
  return parts.join("\n");
}

// ---------------------------------------------------------------------------
// Deterministic mock: pick a London plan whose theme matches the message, then
// fill a friendly templated reply. Keyword -> theme so the suggestion always
// feels relevant to what the group just said.
// ---------------------------------------------------------------------------
interface MockPlan {
  place: string;
  challenge: string;
  proof: string;
  tier: string;
  points: number;
  emoji: string;
}

const KEYWORD_PLANS: { keys: string[]; plan: MockPlan }[] = [
  {
    keys: ["food", "eat", "hungry", "lunch", "dinner", "brunch", "snack", "restaurant", "drink", "coffee", "bite"],
    plan: {
      place: "Borough Market",
      challenge: "each grab a dish from a cuisine you've never tried and rate them head-to-head",
      proof: "a group photo of the spread with the stall sign in shot",
      tier: "silver",
      points: 45,
      emoji: "🍔",
    },
  },
  {
    keys: ["football", "match", "stadium", "kick", "soccer", "wembley", "arsenal", "emirates"],
    plan: {
      place: "the Emirates Stadium",
      challenge: "recreate a goal celebration outside the ground",
      proof: "a group action shot with the stadium behind you",
      tier: "silver",
      points: 50,
      emoji: "⚽",
    },
  },
  {
    keys: ["explore", "walk", "sightsee", "tourist", "view", "bridge", "river", "landmark", "wander", "where"],
    plan: {
      place: "Tower Bridge & the South Bank",
      challenge: "walk the bridge and snap the best skyline shot, then keep going to the South Bank",
      proof: "a group photo with Tower Bridge framed behind you",
      tier: "gold",
      points: 65,
      emoji: "🗺️",
    },
  },
  {
    keys: ["fitness", "run", "gym", "workout", "active", "sport", "exercise", "park", "cycle", "bike"],
    plan: {
      place: "Hyde Park",
      challenge: "do a lap together — run, jog or power-walk it",
      proof: "a sweaty group selfie at the Serpentine",
      tier: "silver",
      points: 40,
      emoji: "💪",
    },
  },
  {
    keys: ["creative", "art", "paint", "draw", "design", "make", "craft", "graffiti", "mural", "photo"],
    plan: {
      place: "Shoreditch",
      challenge: "hunt down the best street-art mural and pose to match the artwork",
      proof: "a group photo styled to the mural",
      tier: "silver",
      points: 45,
      emoji: "🎨",
    },
  },
  {
    keys: ["social", "meet", "chill", "hang", "people", "friends", "vibe", "fun", "together", "group"],
    plan: {
      place: "Camden Market",
      challenge: "split up, each find a stranger to high-five, then regroup",
      proof: "a group photo in the heart of the market",
      tier: "bronze",
      points: 25,
      emoji: "🤝",
    },
  },
  {
    keys: ["karting", "kart", "race", "drive", "speed", "track", "fast", "go kart", "go-kart"],
    plan: {
      place: "an indoor karting track in East London",
      challenge: "race a full grid and crown your group champion",
      proof: "a podium photo with the fastest lap on screen",
      tier: "gold",
      points: 80,
      emoji: "🏎️",
    },
  },
  {
    keys: ["music", "gig", "concert", "live", "band", "dj", "dance", "song", "sing", "festival"],
    plan: {
      place: "Soho",
      challenge: "find a live act or busker and film a 15-second group dance",
      proof: "a video clip of the whole crew moving",
      tier: "silver",
      points: 45,
      emoji: "🎵",
    },
  },
];

// Default rotation when nothing matches — still concrete + London.
const DEFAULT_PLANS: MockPlan[] = [
  {
    place: "Camden Market",
    challenge: "try a dish none of you have had before and rate it out of 10",
    proof: "a group photo with the stall name visible",
    tier: "silver",
    points: 40,
    emoji: "🍔",
  },
  {
    place: "the South Bank",
    challenge: "stroll from the London Eye to Tower Bridge and snap the skyline",
    proof: "a group photo with the river behind you",
    tier: "gold",
    points: 60,
    emoji: "🗺️",
  },
  {
    place: "Brick Lane",
    challenge: "find the boldest piece of street art and pose to match it",
    proof: "a group photo styled to the artwork",
    tier: "silver",
    points: 45,
    emoji: "🎨",
  },
];

function pickPlan(content: string): MockPlan {
  const lc = content.toLowerCase();
  for (const entry of KEYWORD_PLANS) {
    if (entry.keys.some((k) => lc.includes(k))) return entry.plan;
  }
  // Deterministic pick from the default rotation based on message length so the
  // same prompt always yields the same suggestion (good for demos & snapshots).
  const idx = content.length % DEFAULT_PLANS.length;
  return DEFAULT_PLANS[idx];
}

function mockReply(content: string, groupName?: string): string {
  const plan = pickPlan(content);
  const crew = groupName ? `${groupName} crew` : "team";
  return (
    `${plan.emoji} Right then, ${crew} — here's the move: head to ${plan.place} and ` +
    `${plan.challenge}. Snap ${plan.proof} for your proof and that's a ${plan.tier} ` +
    `quest worth ~${plan.points} points. Who's in?`
  );
}
