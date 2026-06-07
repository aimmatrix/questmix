// QuestMix — Database seed.
// Populates SQLite with rich, demo-ready content: profiles, an enriched "The
// Mix" feed (AI-verified completions + regular posts), three Gen-Z group chats
// with realistic histories + unread state, communities, group activity
// suggestions, a group-vs-group challenge ladder, and a two-week shared
// calendar. Idempotent: running twice is a no-op unless { reset:true } / --reset.
//
//   pnpm seed      (seed if empty)
//   pnpm db:reset  (drop + reseed)  -> tsx server/seed.ts --reset
//
// IMPORTANT: import ./env FIRST so DATABASE_URL is resolved before db.ts opens
// the connection at import time.
import "./env";

import {
  MOCK_QUESTS,
  MOCK_USERS,
  MOCK_TEAMS,
  MOCK_ACTIVITIES,
  MOCK_OPPONENTS,
  MOCK_CHALLENGES,
  MOCK_CHALLENGE_HISTORY,
  MY_CHALLENGE_GROUP,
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
  setGroupLastRead,
  insertActivity,
  insertChallengeGroup,
  insertChallenge,
  insertCalendarEvent,
  insertAvailability,
  addFollow,
} from "./db";
import type { QuestTier, ProofType, ChallengeStatus, SlotStatus, CalendarSlot } from "@shared/schema";

const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;
const DAY = 24 * HOUR;

// ---------------------------------------------------------------------------
// Per-user profile enrichment (bio / streak / level). Keyed by user id.
// ---------------------------------------------------------------------------
const PROFILE_EXTRAS: Record<string, { bio: string; streak: number; followers: number; following: number }> = {
  u1: { bio: "London-based builder. Chasing gold-tier quests with the squad ⚡", streak: 5, followers: 128, following: 96 },
  u2: { bio: "Creative soul 🎨 always down for a food adventure", streak: 7, followers: 342, following: 180 },
  u3: { bio: "Exploring every corner of the city 🗺️", streak: 3, followers: 88, following: 140 },
  u4: { bio: "Fitness + creative chaos 💪 currently #1 on the board", streak: 9, followers: 510, following: 60 },
  u5: { bio: "Runner & music head 🎧 catch me at the next gig", streak: 2, followers: 64, following: 120 },
  u6: { bio: "Social butterfly, quest collector 🦋", streak: 4, followers: 210, following: 175 },
  u7: { bio: "Beats by day, karting by night 🏎️🎵", streak: 6, followers: 156, following: 88 },
  u8: { bio: "Foodie on a mission 🍜 will quest for dumplings", streak: 1, followers: 99, following: 132 },
};

// ---------------------------------------------------------------------------
// Enriched feed posts (mix of AI-verified quest completions + regular shares).
// hAgo = hours since `now`; quest_completion posts carry confidence/points/etc.
// ---------------------------------------------------------------------------
type SeedPost = {
  authorId: string;
  questTitle: string;
  image: string;
  caption: string;
  tier: QuestTier;
  hAgo: number;
  likes: number;
  comments: number;
  reposts?: number;
  type: "quest_completion" | "regular";
  questId?: string;
  minutes?: number;
  confidence?: number;
  points?: number;
};

const IMG = {
  wembley: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=600",
  camden: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600",
  tower: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600",
  street: "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=600",
  karting: "https://images.unsplash.com/photo-1547949003-9792a18a2601?w=600",
  busker: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=600",
  food: "https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=600",
  park: "https://images.unsplash.com/photo-1540206395-68808572332f?w=600",
  coffee: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=600",
  sunset: "https://images.unsplash.com/photo-1502134249126-9f3755a50d78?w=600",
};

const SEED_POSTS: SeedPost[] = [
  { authorId: "u4", questTitle: "Street Art Safari", image: IMG.street, caption: "Shoreditch never disappoints 🎨 found 3 insane murals in one alley, AI said 96% match no notes 🔥", tier: "gold", hAgo: 2, likes: 47, comments: 9, reposts: 4, type: "quest_completion", questId: "q5", minutes: 38, confidence: 96, points: 60 },
  { authorId: "u2", questTitle: "Wembley Selfie", image: IMG.wembley, caption: "made it to wembley with the squad!! that arch is actually massive 🏟️⚽", tier: "silver", hAgo: 4, likes: 31, comments: 6, type: "quest_completion", questId: "q1", minutes: 52, confidence: 92, points: 40 },
  { authorId: "u1", questTitle: "Busker Appreciation", image: IMG.busker, caption: "stopped for a full song at kings cross, dude was unreal 🎷 verified ✅", tier: "bronze", hAgo: 6, likes: 18, comments: 2, type: "quest_completion", questId: "q10", minutes: 12, confidence: 89, points: 15 },
  { authorId: "u6", questTitle: "Camden Culinary Quest", image: IMG.camden, caption: "first time trying ethiopian food and WOW 🤤 injera is elite", tier: "bronze", hAgo: 8, likes: 24, comments: 5, type: "quest_completion", questId: "q2", minutes: 41, confidence: 94, points: 20 },
  { authorId: "u7", questTitle: "", image: IMG.karting, caption: "new pb at teamsport last night 😤 27.4s lap, who's beating that", tier: "bronze", hAgo: 10, likes: 22, comments: 7, reposts: 1, type: "regular" },
  { authorId: "u4", questTitle: "Hyde Park Sprint", image: IMG.park, caption: "2k done before work 🏃‍♀️ streak stays alive 🔥 day 9", tier: "silver", hAgo: 13, likes: 29, comments: 3, type: "quest_completion", questId: "q4", minutes: 14, confidence: 91, points: 35 },
  { authorId: "u3", questTitle: "Tower Bridge Crossing", image: IMG.tower, caption: "caught the bridge mid-lift 🌉 timing was perfect ngl", tier: "gold", hAgo: 19, likes: 38, comments: 8, reposts: 2, type: "quest_completion", questId: "q3", minutes: 27, confidence: 97, points: 75 },
  { authorId: "u8", questTitle: "", image: IMG.coffee, caption: "sunday reset ☕ planning this week's quests, karting is happening", tier: "bronze", hAgo: 22, likes: 14, comments: 1, type: "regular" },
  { authorId: "u2", questTitle: "", image: IMG.sunset, caption: "primrose hill sunset hits different 🌅 london you beauty", tier: "bronze", hAgo: 27, likes: 41, comments: 4, reposts: 3, type: "regular" },
  { authorId: "u5", questTitle: "Busker Appreciation", image: IMG.busker, caption: "camden lock busker scene >>> 🎸 quick 15 pointer ✅", tier: "bronze", hAgo: 31, likes: 16, comments: 2, type: "quest_completion", questId: "q10", minutes: 9, confidence: 88, points: 15 },
  { authorId: "u6", questTitle: "", image: IMG.food, caption: "borough market haul 🧀🥖 the cheese toastie line was worth it fr", tier: "bronze", hAgo: 36, likes: 27, comments: 6, type: "regular" },
  { authorId: "u4", questTitle: "Karting King", image: IMG.karting, caption: "POLE POSITION secured 🏎️🥇 legendary quest down, 200 pts let's gooo", tier: "legendary", hAgo: 44, likes: 73, comments: 14, reposts: 8, type: "quest_completion", questId: "q6", minutes: 63, confidence: 95, points: 200 },
  { authorId: "u1", questTitle: "Camden Culinary Quest", image: IMG.camden, caption: "korean corn dogs at camden 🌽🌭 unreal. AI verified my feast 😌", tier: "bronze", hAgo: 50, likes: 19, comments: 3, type: "quest_completion", questId: "q2", minutes: 33, confidence: 90, points: 20 },
  { authorId: "u3", questTitle: "", image: IMG.tower, caption: "golden hour walk along the thames 🌇 needed this", tier: "bronze", hAgo: 58, likes: 23, comments: 2, type: "regular" },
  { authorId: "u7", questTitle: "Street Art Safari", image: IMG.street, caption: "brick lane murals are unmatched 🎨 collage incoming, 60 pts 🤝", tier: "gold", hAgo: 67, likes: 34, comments: 5, type: "quest_completion", questId: "q5", minutes: 45, confidence: 93, points: 60 },
  { authorId: "u2", questTitle: "Wembley Selfie", image: IMG.wembley, caption: "round 2 at wembley for the cup 🏆 squad photo cleared instantly ✅", tier: "silver", hAgo: 74, likes: 28, comments: 4, reposts: 1, type: "quest_completion", questId: "q1", minutes: 49, confidence: 92, points: 40 },
];

// ---------------------------------------------------------------------------
// Group chats (type 'group') — realistic Gen-Z histories. minAgo = minutes ago.
// readUpToMinAgo: u1 has read everything OLDER than this -> newer msgs from
// others count as unread (drives the inbox badges).
// ---------------------------------------------------------------------------
type ChatMsg = { sender: string; text: string; minAgo: number };
type SeedChat = {
  name: string;
  avatar: string;
  description: string;
  tags: string[];
  members: string[];
  messages: ChatMsg[];
  readUpToMinAgo?: number; // omit -> fully read
};

const SEED_CHATS: SeedChat[] = [
  {
    name: "London Legends",
    avatar: "🏆",
    description: "The OG squad. Plan quests, flex wins, top the leaderboard.",
    tags: ["football", "explore", "social"],
    members: ["u1", "u2", "u4", "u6"],
    readUpToMinAgo: 90,
    messages: [
      { sender: "u4", text: "ok who's actually free this weekend 👀", minAgo: 2 * 24 * 60 },
      { sender: "u6", text: "me!! down for literally anything tbh", minAgo: 2 * 24 * 60 - 12 },
      { sender: "u2", text: "the wembley selfie quest is calling our names fr 🏟️", minAgo: 1 * 24 * 60 + 200 },
      { sender: "u1", text: "bet. saturday arvo? ☀️ i'll sort the route", minAgo: 1 * 24 * 60 + 120 },
      { sender: "u4", text: "perfect i'll bring the aux 🔊", minAgo: 1 * 24 * 60 + 60 },
      { sender: "u2", text: "btw karting one is 200 pts 🏎️💨 we'd lap the leaderboard", minAgo: 45 },
      { sender: "u6", text: "say lesss we're topping that board this week 📈🔥", minAgo: 25 },
    ],
  },
  {
    name: "Karting Crew",
    avatar: "🏎️",
    description: "Apex hunters & pole-position chasers. Fastest lap takes glory.",
    tags: ["karting", "fitness", "social"],
    members: ["u1", "u4", "u5", "u7"],
    readUpToMinAgo: 120,
    messages: [
      { sender: "u7", text: "new pb last night 😤 27.4s at teamsport", minAgo: 3 * 24 * 60 },
      { sender: "u5", text: "no wayyy 😭 i need a rematch immediately", minAgo: 3 * 24 * 60 - 30 },
      { sender: "u4", text: "the back to front challenge is 150 pts lads 👀", minAgo: 2 * 24 * 60 },
      { sender: "u1", text: "booking a session friday eve, who's in?", minAgo: 200 },
      { sender: "u7", text: "in 💯 pole is mine this time", minAgo: 95 },
      { sender: "u5", text: "we'll see about that 😏 loser buys the food", minAgo: 40 },
    ],
  },
  {
    name: "Uni Squad",
    avatar: "🎓",
    description: "Survived deadlines together. Now we quest together.",
    tags: ["food", "explore", "social"],
    members: ["u1", "u3", "u6", "u8"],
    // fully read -> no unread badge
    messages: [
      { sender: "u3", text: "DEADLINES DONE ✅ freedom tastes amazing", minAgo: 4 * 24 * 60 },
      { sender: "u8", text: "celebration food crawl?? borough market 🥟🍜", minAgo: 4 * 24 * 60 - 20 },
      { sender: "u6", text: "yesss i've been wanting to do that quest forever", minAgo: 3 * 24 * 60 },
      { sender: "u1", text: "thursday evening works for me 🙌", minAgo: 2 * 24 * 60 },
      { sender: "u3", text: "locked in 📅 adding to the group calendar now", minAgo: 1 * 24 * 60 },
      { sender: "u8", text: "i'll make the reservation 😌 dumplings here we come", minAgo: 300 },
    ],
  },
];

// ---------------------------------------------------------------------------
// Communities (type 'community').
// ---------------------------------------------------------------------------
const SEED_COMMUNITIES: { name: string; avatar: string; description: string; tags: string[]; members: string[] }[] = [
  { name: "London Explorers", avatar: "🗺️", description: "Discovering the city's hidden corners, one quest at a time.", tags: ["explore", "social"], members: ["u1", "u3", "u6", "u8"] },
  { name: "Foodie Collective", avatar: "🍔", description: "Borough Market crawls, hidden gems, and every cuisine London offers.", tags: ["food", "explore", "creative"], members: ["u2", "u4", "u6", "u8"] },
  { name: "Fitness Freaks", avatar: "💪", description: "Run clubs, park workouts and step challenges across the city.", tags: ["fitness", "social"], members: ["u1", "u4", "u5"] },
  { name: "Music Heads", avatar: "🎵", description: "Gig hopping, busker hunts and vinyl digs.", tags: ["music", "creative"], members: ["u3", "u5", "u7"] },
];

// ---------------------------------------------------------------------------
// Calendar availability generator — two weeks from today for the squad.
// ---------------------------------------------------------------------------
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function slotsForDay(dow: number): { slots: CalendarSlot[]; freeCount: number } {
  // Weekends: very free. Weekdays: busy mornings/afternoons, freer evenings.
  const isWeekend = dow === 0 || dow === 6;
  let slots: CalendarSlot[];
  if (isWeekend) {
    slots = [
      { time: "Morning", status: "free" as SlotStatus },
      { time: "Afternoon", status: "free" as SlotStatus, label: dow === 6 ? "Everyone free!" : undefined },
      { time: "Evening", status: "free" as SlotStatus },
    ];
  } else if (dow === 5) {
    slots = [
      { time: "Morning", status: "busy" as SlotStatus },
      { time: "Afternoon", status: "free" as SlotStatus },
      { time: "Evening", status: "free" as SlotStatus, label: "Night out?" },
    ];
  } else {
    const eveTentative = dow % 2 === 0;
    slots = [
      { time: "Morning", status: "busy" as SlotStatus, label: "Work / Uni" },
      { time: "Afternoon", status: "busy" as SlotStatus },
      { time: "Evening", status: (eveTentative ? "tentative" : "free") as SlotStatus, label: eveTentative ? "Maybe gym" : undefined },
    ];
  }
  const freeCount = slots.filter((s) => s.status === "free").length + (isWeekend ? 1 : 0);
  return { slots, freeCount: Math.min(4, freeCount) };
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
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();

  // --- Users (rich profiles) -----------------------------------------------
  MOCK_USERS.forEach((u) => {
    const extra = PROFILE_EXTRAS[u.id] ?? { bio: "", streak: 0, followers: 0, following: 0 };
    insertUser({
      id: u.id,
      name: u.name,
      avatar: u.avatar,
      score: u.score,
      questsCompleted: u.questsCompleted,
      handle: u.handle ?? `@${u.name}`,
      interests: u.interests ?? [],
      bio: extra.bio,
      streak: extra.streak,
      followers: extra.followers,
      following: extra.following,
    });
  });

  // --- Quests (ids starting with "ai" are AI-generated) --------------------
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
    insertTeam({ id: t.id, name: t.name, totalScore: t.totalScore, streak: t.streak, rank: t.rank });
    for (const m of t.members) addTeamMember(t.id, m.id);
  });
  recomputeTeamRanks();

  // --- Feed posts (enriched) -----------------------------------------------
  SEED_POSTS.forEach((p) => {
    insertPost({
      authorId: p.authorId,
      questId: p.questId,
      questTitle: p.questTitle,
      imageUrl: p.image,
      caption: p.caption,
      tier: p.tier,
      createdAt: iso(p.hAgo * HOUR),
      postType: p.type,
      completionMinutes: p.minutes,
      confidenceScore: p.confidence,
      pointsEarned: p.points,
      aiVerified: p.type === "quest_completion",
      showAiBadge: p.type === "quest_completion",
      showPoints: p.type === "quest_completion",
      likes: p.likes,
      comments: p.comments,
      reposts: p.reposts ?? 0,
    });
  });

  // --- Group chats (with histories + unread state) -------------------------
  SEED_CHATS.forEach((c) => {
    const g = insertGroup({ name: c.name, type: "group", description: c.description, interestTags: c.tags, avatar: c.avatar });
    for (const uid of c.members) addGroupMember(g.id, uid);
    for (const m of c.messages) {
      insertMessage({ senderId: m.sender, groupId: g.id, content: m.text, createdAt: iso(m.minAgo * MIN) });
    }
    if (c.readUpToMinAgo != null) {
      setGroupLastRead(g.id, "u1", iso(c.readUpToMinAgo * MIN));
    } else {
      setGroupLastRead(g.id, "u1", iso(0)); // fully caught up
    }
  });

  // --- Communities ---------------------------------------------------------
  SEED_COMMUNITIES.forEach((c) => {
    const g = insertGroup({ name: c.name, type: "community", description: c.description, interestTags: c.tags, avatar: c.avatar });
    for (const uid of c.members) addGroupMember(g.id, uid);
  });

  // --- Activity suggestions (group plan picks; global pool, group_id null) --
  MOCK_ACTIVITIES.forEach((a, i) => {
    insertActivity({
      id: a.id,
      title: a.title,
      venue: a.venue,
      date: a.date,
      price: a.price,
      image: a.image,
      bookingUrl: a.bookingUrl,
      matchScore: a.matchScore,
      category: a.category,
      votes: i === 0 ? 2 : i === 1 ? 1 : 0,
      revealed: a.revealedActivity,
    });
  });

  // --- Challenges (group-vs-group ladder) ----------------------------------
  // Squad member rosters so the VS screen can show EVERYONE participating.
  const SQUAD_FACES: Record<string, { name: string; avatar: string }[]> = {
    cg_me: [
      { name: "ammad_k", avatar: "🧑‍💻" },
      { name: "priya.creates", avatar: "👩‍🎨" },
      { name: "zara_vibes", avatar: "👩‍🔬" },
      { name: "jess.explores", avatar: "👩‍💼" },
    ],
    o1: [
      { name: "deng", avatar: "🧑🏾‍🎤" },
      { name: "remi", avatar: "🧑🏻‍🦱" },
      { name: "tay", avatar: "👨🏽" },
      { name: "noor", avatar: "🧕🏽" },
    ],
    o2: [
      { name: "leo", avatar: "🧑‍🚀" },
      { name: "mara", avatar: "👩🏼‍🦰" },
      { name: "kit", avatar: "🧑🏿" },
    ],
    o3: [
      { name: "sam", avatar: "🧑🏻‍🎓" },
      { name: "bex", avatar: "👩🏾‍🎓" },
      { name: "ola", avatar: "🧑🏿‍🎓" },
      { name: "fin", avatar: "👨🏼‍🎓" },
      { name: "ivy", avatar: "👩🏻‍🎓" },
    ],
    o4: [
      { name: "max", avatar: "🦸🏻" },
      { name: "zee", avatar: "🦸🏾‍♀️" },
      { name: "ash", avatar: "🦹🏽" },
      { name: "rio", avatar: "🦸🏿‍♂️" },
    ],
  };
  const facesFor = (id: string, count: number): { name: string; avatar: string }[] => {
    const pool = ["🧑🏽", "👩🏻", "🧑🏿", "👨🏼", "👩🏾", "🧑🏻", "👩🏼", "🧑🏾"];
    const base = SQUAD_FACES[id];
    if (base) return base;
    return Array.from({ length: Math.max(1, count) }, (_, i) => ({
      name: `member${i + 1}`,
      avatar: pool[i % pool.length],
    }));
  };

  // "My" group is seeded with the canonical id used by the challenges router.
  insertChallengeGroup({
    id: "cg_me",
    name: MY_CHALLENGE_GROUP.name,
    avatar: MY_CHALLENGE_GROUP.avatar,
    memberCount: MY_CHALLENGE_GROUP.memberCount,
    wins: MY_CHALLENGE_GROUP.wins,
    losses: MY_CHALLENGE_GROUP.losses,
    skillLevel: MY_CHALLENGE_GROUP.skillLevel,
    members: SQUAD_FACES.cg_me,
  });

  // Collect every opponent referenced by the mock challenges (incl. inline ones).
  const opponentMap = new Map<string, { id: string; name: string; avatar: string; memberCount: number; wins: number; losses: number; skillLevel: string }>();
  for (const o of MOCK_OPPONENTS) opponentMap.set(o.id, o);
  for (const ch of [...MOCK_CHALLENGES, ...MOCK_CHALLENGE_HISTORY]) {
    const o = ch.opponent;
    if (!opponentMap.has(o.id)) opponentMap.set(o.id, o);
  }
  for (const o of opponentMap.values()) {
    insertChallengeGroup({ id: o.id, name: o.name, avatar: o.avatar, memberCount: o.memberCount, wins: o.wins, losses: o.losses, skillLevel: o.skillLevel, members: facesFor(o.id, o.memberCount) });
  }

  for (const ch of [...MOCK_CHALLENGES, ...MOCK_CHALLENGE_HISTORY]) {
    insertChallenge({
      id: ch.id,
      challengerId: "cg_me",
      opponentId: ch.opponent.id,
      status: ch.status as ChallengeStatus,
      challengerScore: ch.challengerScore,
      opponentScore: ch.opponentScore,
      questTitle: ch.questTitle,
      timeRemaining: ch.timeRemaining,
      result: ch.result,
    });
  }

  // --- Calendar: two-week availability grid + a couple booked events -------
  const TEAM_ID = "t1";
  let nextSaturdayIso = "";
  for (let i = 0; i < 14; i++) {
    const d = new Date(now + i * DAY);
    const dow = d.getDay();
    const day = DOW[dow];
    const date = `${d.getDate()} ${MON[d.getMonth()]}`;
    const { slots, freeCount } = slotsForDay(dow);
    insertAvailability({ teamId: TEAM_ID, day, date, freeCount, slots, sortOrder: i });
    if (dow === 6 && !nextSaturdayIso) {
      nextSaturdayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
  }
  const satIso = nextSaturdayIso || new Date(now + 5 * DAY).toISOString().slice(0, 10);
  insertCalendarEvent({ teamId: TEAM_ID, title: "Go Karting Championship", date: satIso, time: "3:00 PM", venue: "TeamSport Karting, Bermondsey", activityId: "act1", icon: "🏎️" });
  insertCalendarEvent({ teamId: TEAM_ID, title: "Borough Market Food Tour", date: satIso, time: "12:00 PM", venue: "Borough Market, London Bridge", activityId: "act2", icon: "🍔" });

  // --- Friends graph: u1 already follows a few squad-mates ------------------
  // (so the Friends "Following" tab has content; others appear as suggestions).
  for (const followeeId of ["u2", "u4", "u6"]) addFollow("u1", followeeId);
  // A handful of people already follow u1 too.
  for (const followerId of ["u2", "u3", "u5", "u7"]) addFollow(followerId, "u1");

  console.log("[seed] done. counts:", dbCounts());
}

// ---------------------------------------------------------------------------
// CLI entrypoint — run when executed directly (e.g. `tsx server/seed.ts`).
// ---------------------------------------------------------------------------
const isDirectRun = (() => {
  const invoked = process.argv[1] ?? "";
  return invoked.endsWith("seed.ts") && import.meta.url.endsWith("seed.ts");
})();

if (isDirectRun) {
  const reset = process.argv.includes("--reset");
  seed({ reset });
}
