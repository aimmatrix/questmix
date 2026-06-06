// QuestMix — Database seed.
// Populates SQLite from the client's MOCK_* demo data so the API serves the
// exact same content the original mock UI showed. Idempotent: running twice is
// a no-op unless { reset:true } / --reset is passed.
//
// Run directly:   pnpm seed            (seed if empty)
//                 pnpm db:reset        (drop + reseed)  -> tsx server/seed.ts --reset
//
// IMPORTANT: import ./env FIRST so DATABASE_URL is resolved before db.ts opens
// the connection at import time.
import "./env";

import {
  MOCK_QUESTS,
  MOCK_USERS,
  MOCK_TEAMS,
  MOCK_POSTS,
  CATEGORIES,
  CURRENT_USER,
} from "../client/src/lib/data";
import {
  resetDb,
  isSeeded,
  dbCounts,
  insertUser,
  insertQuest,
  insertTeam,
  addTeamMember,
  recomputeTeamRanks,
  insertPost,
  insertGroup,
  addGroupMember,
  insertMessage,
} from "./db";
import type { Quest, QuestTier, ProofType } from "@shared/schema";

// All category ids, used to deterministically assign interests to users.
const CATEGORY_IDS: string[] = CATEGORIES.map((c) => c.id);

/**
 * Deterministically pick 2-3 interests for a user from CATEGORIES, keyed by the
 * user's index so the assignment is stable across runs and gives the teammate
 * matcher real overlap to work with.
 */
function interestsForIndex(index: number): string[] {
  const n = CATEGORY_IDS.length;
  // 2 or 3 interests, alternating, so different users share some categories.
  const count = index % 2 === 0 ? 3 : 2;
  const picks: string[] = [];
  for (let k = 0; k < count; k++) {
    picks.push(CATEGORY_IDS[(index + k) % n]);
  }
  return picks;
}

/**
 * Seed the database with demo content.
 * @param opts.reset  When true, drops & recreates all tables before seeding.
 */
export function seed(opts: { reset?: boolean } = {}): void {
  if (opts.reset) {
    console.log("[seed] reset requested — dropping all tables…");
    resetDb();
  }

  if (isSeeded() && !opts.reset) {
    console.log("[seed] database already seeded — skipping. (use --reset to wipe)");
    console.log("[seed] counts:", dbCounts());
    return;
  }

  const now = Date.now();

  // --- Users (assign deterministic interests) ------------------------------
  MOCK_USERS.forEach((u, i) => {
    insertUser({
      id: u.id,
      name: u.name,
      avatar: u.avatar,
      score: u.score,
      questsCompleted: u.questsCompleted,
      interests: interestsForIndex(i),
    });
  });

  // --- Quests (mark ids starting with "ai" as AI-generated) ----------------
  MOCK_QUESTS.forEach((q) => {
    insertQuest({
      id: q.id,
      title: q.title,
      description: q.description,
      category: q.category,
      tier: q.tier as QuestTier,
      points: q.points,
      location: q.location,
      timeLimit: q.timeLimit,
      proof: q.proof as ProofType,
      status: q.status,
      icon: q.icon,
      completedBy: q.completedBy ?? [],
      aiGenerated: q.id.startsWith("ai"),
    });
  });

  // --- Teams + membership --------------------------------------------------
  MOCK_TEAMS.forEach((t) => {
    insertTeam({
      id: t.id,
      name: t.name,
      totalScore: t.totalScore,
      streak: t.streak,
      rank: t.rank,
    });
    for (const m of t.members) addTeamMember(t.id, m.id);
  });
  recomputeTeamRanks();

  // --- Posts (back-date so timeAgo renders "2h ago" etc.) ------------------
  // Offsets in hours, mirroring the original mock timestamps (2h / 4h / 6h …).
  const HOUR = 60 * 60 * 1000;
  const POST_OFFSET_HOURS = [2, 4, 6, 9, 13];
  MOCK_POSTS.forEach((p, i) => {
    const offsetHours = POST_OFFSET_HOURS[i % POST_OFFSET_HOURS.length] + Math.floor(i / POST_OFFSET_HOURS.length) * 24;
    const createdAt = new Date(now - offsetHours * HOUR).toISOString();
    insertPost({
      authorId: p.author.id,
      questTitle: p.questTitle,
      imageUrl: p.image,
      caption: p.caption,
      tier: p.tier as QuestTier,
      createdAt,
    });
  });

  // --- Invite-only group chat ('group') with the first team's members ------
  const firstTeam = MOCK_TEAMS[0];
  if (firstTeam) {
    const chat = insertGroup({
      name: "London Legends Chat",
      type: "group",
      description: "Private squad chat for the London Legends. Plan quests, share wins.",
      interestTags: ["football", "explore"],
      avatar: "🏆",
    });
    for (const m of firstTeam.members) addGroupMember(chat.id, m.id);

    // A couple of welcome messages so the chat view isn't empty on first load.
    // CURRENT_USER is the demo's "me" and is the first member of the first team.
    const captain = firstTeam.members[0] ?? CURRENT_USER;
    const second = firstTeam.members[1] ?? captain;
    if (captain) {
      insertMessage({
        senderId: captain.id,
        groupId: chat.id,
        content: "Yo team! Who's up for the Wembley Selfie quest this weekend? 🏟️",
      });
    }
    if (second) {
      insertMessage({
        senderId: second.id,
        groupId: chat.id,
        content: "I'm in! Let's smash the leaderboard 🔥",
      });
    }
  }

  // --- Communities ('community') with interest tags + members --------------
  const communities: {
    name: string;
    description: string;
    interestTags: string[];
    avatar: string;
    members: string[];
  }[] = [
    {
      name: "London Footie Fans",
      description: "Matchday quests, stadium tours and five-a-side legends across London.",
      interestTags: ["football", "fitness", "social"],
      avatar: "⚽",
      members: ["u1", "u2", "u3", "u7"],
    },
    {
      name: "Foodies of London",
      description: "Borough Market crawls, hidden gems and every cuisine the city has to offer.",
      interestTags: ["food", "explore", "creative"],
      avatar: "🍔",
      members: ["u2", "u4", "u6", "u8"],
    },
    {
      name: "Karting Crew",
      description: "Apex hunters and pole-position chasers. Fastest lap wins glory.",
      interestTags: ["karting", "fitness", "social"],
      avatar: "🏎️",
      members: ["u1", "u4", "u5", "u7"],
    },
  ];

  for (const c of communities) {
    const g = insertGroup({
      name: c.name,
      type: "community",
      description: c.description,
      interestTags: c.interestTags,
      avatar: c.avatar,
    });
    for (const uid of c.members) addGroupMember(g.id, uid);
  }

  console.log("[seed] done. counts:", dbCounts());
}

// ---------------------------------------------------------------------------
// CLI entrypoint — run when executed directly (e.g. `tsx server/seed.ts`).
// ---------------------------------------------------------------------------
const isDirectRun = (() => {
  const invoked = process.argv[1] ?? "";
  // Robust across tsx/node: the invoked script path ends with seed.ts and this
  // module's URL points at the same file.
  return invoked.endsWith("seed.ts") && import.meta.url.endsWith("seed.ts");
})();

if (isDirectRun) {
  const reset = process.argv.includes("--reset");
  seed({ reset });
}

// Type-only re-export to keep Quest available for downstream tooling if needed.
export type { Quest };
