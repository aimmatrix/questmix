// QuestMix — SQLite data layer (better-sqlite3).
// Centralizes ALL database access so the driver is swappable in one file.
// Opens the DB and creates the schema on import; seeding lives in seed.ts.

import Database from "better-sqlite3";
import { nanoid } from "nanoid";
import fs from "node:fs";
import path from "node:path";
import type {
  Quest,
  QuestStatus,
  QuestTier,
  TeamMember,
  Team,
  CommunityPost,
  Completion,
  ProofValidation,
  Group,
  GroupType,
  Message,
  Profile,
  Comment,
  Activity,
  ActivityDetails,
  ChallengeGroup,
  Challenge,
  ChallengeStatus,
  CalendarEvent,
  CalendarDay,
  CalendarSlot,
  Conversation,
  ActiveQuest,
  Community,
  CommunityDetail,
  ChatMessage,
  FriendUser,
} from "@shared/schema";

// ---------------------------------------------------------------------------
// Connection
// ---------------------------------------------------------------------------
const DB_PATH = process.env.DATABASE_URL || path.resolve(process.cwd(), "db", "questmix.db");
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------
const DDL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar TEXT,
  score INTEGER DEFAULT 0,
  quests_completed INTEGER DEFAULT 0,
  interests TEXT,
  handle TEXT,
  bio TEXT,
  streak INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  followers INTEGER DEFAULT 0,
  following INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  tier TEXT NOT NULL,
  points INTEGER NOT NULL,
  location TEXT,
  time_limit TEXT,
  proof_type TEXT NOT NULL,
  status TEXT DEFAULT 'available',
  icon TEXT,
  completed_by TEXT,
  ai_generated INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS completions (
  id TEXT PRIMARY KEY,
  quest_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  proof_image_url TEXT,
  ai_validation TEXT,
  published_to_feed INTEGER DEFAULT 0,
  caption TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (quest_id) REFERENCES quests(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  total_score INTEGER DEFAULT 0,
  streak INTEGER DEFAULT 0,
  rank INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS team_members (
  team_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (team_id, user_id)
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  completion_id TEXT,
  quest_id TEXT,
  quest_title TEXT,
  image_url TEXT,
  caption TEXT,
  likes INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  reposts INTEGER DEFAULT 0,
  tier TEXT,
  post_type TEXT DEFAULT 'regular',
  completion_minutes INTEGER,
  confidence_score INTEGER,
  points_earned INTEGER,
  ai_verified INTEGER DEFAULT 0,
  show_ai_badge INTEGER DEFAULT 1,
  show_points INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  group_id TEXT,
  recipient_id TEXT,
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT,
  interest_tags TEXT,
  avatar TEXT,
  member_count INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  last_read_at DATETIME,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  group_id TEXT,
  title TEXT NOT NULL,
  venue TEXT,
  date TEXT,
  price REAL DEFAULT 0,
  image TEXT,
  booking_url TEXT,
  match_score INTEGER DEFAULT 0,
  category TEXT,
  votes INTEGER DEFAULT 0,
  revealed TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_votes (
  activity_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (activity_id, user_id)
);

CREATE TABLE IF NOT EXISTS challenge_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar TEXT,
  member_count INTEGER DEFAULT 0,
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  skill_level TEXT,
  members TEXT
);

CREATE TABLE IF NOT EXISTS follows (
  follower_id TEXT NOT NULL,
  followee_id TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_id, followee_id)
);

CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  challenger_id TEXT NOT NULL,
  opponent_id TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  challenger_score INTEGER DEFAULT 0,
  opponent_score INTEGER DEFAULT 0,
  quest_title TEXT,
  time_remaining TEXT,
  result TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  team_id TEXT,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT,
  venue TEXT,
  activity_id TEXT,
  icon TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS calendar_availability (
  team_id TEXT NOT NULL,
  day TEXT NOT NULL,
  date TEXT NOT NULL,
  free_count INTEGER DEFAULT 0,
  slots TEXT,
  sort_order INTEGER DEFAULT 0,
  PRIMARY KEY (team_id, date)
);

CREATE TABLE IF NOT EXISTS google_connections (
  user_id TEXT PRIMARY KEY,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  expires_at INTEGER NOT NULL,
  email TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

/**
 * Additive migrations for an existing DB file. CREATE TABLE IF NOT EXISTS only
 * creates missing TABLES — it never adds missing COLUMNS to an existing one. So
 * for each table that gained columns we ADD them if absent (idempotent). Safe to
 * run on every boot; new installs already have the columns from the DDL.
 */
function migrate(): void {
  const columnsOf = (table: string): Set<string> =>
    new Set(
      (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name),
    );
  const addMissing = (table: string, cols: Record<string, string>): void => {
    const have = columnsOf(table);
    for (const [name, ddl] of Object.entries(cols)) {
      if (!have.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl};`);
    }
  };
  addMissing("users", {
    handle: "TEXT",
    bio: "TEXT",
    streak: "INTEGER DEFAULT 0",
    level: "INTEGER DEFAULT 1",
    followers: "INTEGER DEFAULT 0",
    following: "INTEGER DEFAULT 0",
  });
  addMissing("posts", {
    quest_id: "TEXT",
    reposts: "INTEGER DEFAULT 0",
    post_type: "TEXT DEFAULT 'regular'",
    completion_minutes: "INTEGER",
    confidence_score: "INTEGER",
    points_earned: "INTEGER",
    ai_verified: "INTEGER DEFAULT 0",
    show_ai_badge: "INTEGER DEFAULT 1",
    show_points: "INTEGER DEFAULT 1",
  });
  addMissing("group_members", { last_read_at: "DATETIME" });
  addMissing("calendar_events", {
    google_event_id: "TEXT",
    google_event_url: "TEXT",
  });
  addMissing("challenge_groups", { members: "TEXT" });
}

export function initDb(): void {
  db.exec(DDL);
  migrate();
}
initDb();

const TABLES = [
  "users",
  "quests",
  "completions",
  "teams",
  "team_members",
  "posts",
  "comments",
  "post_likes",
  "messages",
  "groups",
  "group_members",
  "activities",
  "activity_votes",
  "challenge_groups",
  "challenges",
  "calendar_events",
  "calendar_availability",
  "google_connections",
  "follows",
];

export function resetDb(): void {
  // PRAGMA foreign_keys is a no-op inside a transaction, so toggle it OUTSIDE
  // the drop transaction — otherwise dropping a parent table (e.g. users) while
  // child rows reference it fails with SQLITE_CONSTRAINT_FOREIGNKEY.
  db.pragma("foreign_keys = OFF");
  const drop = db.transaction(() => {
    for (const t of TABLES) db.exec(`DROP TABLE IF EXISTS ${t};`);
  });
  drop();
  db.pragma("foreign_keys = ON");
  initDb();
}

export function dbCounts(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of TABLES) {
    out[t] = (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  }
  return out;
}

export function isSeeded(): boolean {
  return (db.prepare("SELECT COUNT(*) AS n FROM quests").get() as { n: number }).n > 0;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export const newId = (prefix = ""): string => (prefix ? `${prefix}_${nanoid(8)}` : nanoid(12));

function parseJsonArray(raw: unknown): string[] {
  if (!raw || typeof raw !== "string") return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

/** Format an ISO/SQLite timestamp as a relative string like "2h ago". */
export function timeAgo(iso: string): string {
  const then = new Date(iso.includes("T") || iso.includes("Z") ? iso : iso.replace(" ", "T") + "Z").getTime();
  const diff = Date.now() - then;
  if (Number.isNaN(then) || diff < 0) return "just now";
  const s = Math.floor(diff / 1000);
  if (s < 45) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  const w = Math.floor(d / 7);
  return `${w}w ago`;
}

// ---------------------------------------------------------------------------
// Row mappers
// ---------------------------------------------------------------------------
function rowToQuest(r: any): Quest {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    tier: r.tier as QuestTier,
    points: r.points,
    location: r.location ?? undefined,
    timeLimit: r.time_limit ?? undefined,
    proof: r.proof_type,
    status: r.status as QuestStatus,
    completedBy: parseJsonArray(r.completed_by),
    icon: r.icon ?? "✨",
    aiGenerated: !!r.ai_generated,
    createdAt: r.created_at,
  };
}

function rowToUser(r: any): TeamMember {
  return {
    id: r.id,
    name: r.name,
    avatar: r.avatar ?? "🙂",
    score: r.score ?? 0,
    questsCompleted: r.quests_completed ?? 0,
    handle: r.handle ?? undefined,
    interests: parseJsonArray(r.interests),
  };
}

/** Map a user row into the richer Profile DTO (used by GET/PUT /api/profile). */
function rowToProfile(r: any): Profile {
  const score = r.score ?? 0;
  const level = r.level ?? levelForScore(score);
  return {
    id: r.id,
    name: r.name,
    avatar: r.avatar ?? "🙂",
    score,
    questsCompleted: r.quests_completed ?? 0,
    handle: r.handle ?? `@${r.name}`,
    interests: parseJsonArray(r.interests),
    username: r.name,
    displayName: r.name,
    bio: r.bio ?? "",
    questScore: score,
    streak: r.streak ?? 0,
    level,
    nextLevelScore: nextLevelScore(level),
    followers: r.followers ?? 0,
    following: r.following ?? 0,
  };
}

/** Level thresholds: every 100 score is a level (level 1 = 0..99). */
export function levelForScore(score: number): number {
  return Math.max(1, Math.floor((score ?? 0) / 100) + 1);
}
export function nextLevelScore(level: number): number {
  return level * 100;
}

function rowToCompletion(r: any): Completion {
  let validation: ProofValidation | undefined;
  if (r.ai_validation) {
    try {
      validation = JSON.parse(r.ai_validation);
    } catch {
      validation = undefined;
    }
  }
  return {
    id: r.id,
    questId: r.quest_id,
    userId: r.user_id,
    proofImageUrl: r.proof_image_url ?? undefined,
    aiValidation: validation,
    publishedToFeed: !!r.published_to_feed,
    caption: r.caption ?? undefined,
    createdAt: r.created_at,
  };
}

function rowToGroup(r: any): Group {
  return {
    id: r.id,
    name: r.name,
    type: r.type as GroupType,
    description: r.description ?? undefined,
    interestTags: parseJsonArray(r.interest_tags),
    avatar: r.avatar ?? undefined,
    memberCount: r.member_count ?? 0,
    createdAt: r.created_at,
  };
}

function rowToMessage(r: any): Message {
  return {
    id: r.id,
    senderId: r.sender_id,
    groupId: r.group_id ?? null,
    recipientId: r.recipient_id ?? null,
    content: r.content,
    createdAt: r.created_at,
  };
}

// ===========================================================================
// USERS
// ===========================================================================
export function listUsers(): TeamMember[] {
  return db.prepare("SELECT * FROM users ORDER BY score DESC").all().map(rowToUser);
}

export function getUser(id: string): TeamMember | null {
  const r = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  return r ? rowToUser(r) : null;
}

export function insertUser(
  u: TeamMember & {
    bio?: string;
    streak?: number;
    level?: number;
    followers?: number;
    following?: number;
  },
): TeamMember {
  const id = u.id || newId("u");
  const score = u.score ?? 0;
  db.prepare(
    `INSERT INTO users (id, name, avatar, score, quests_completed, interests, handle, bio, streak, level, followers, following)
     VALUES (@id, @name, @avatar, @score, @questsCompleted, @interests, @handle, @bio, @streak, @level, @followers, @following)`,
  ).run({
    id,
    name: u.name,
    avatar: u.avatar ?? "🙂",
    score,
    questsCompleted: u.questsCompleted ?? 0,
    interests: JSON.stringify(u.interests ?? []),
    handle: u.handle ?? `@${u.name}`,
    bio: u.bio ?? null,
    streak: u.streak ?? 0,
    level: u.level ?? levelForScore(score),
    followers: u.followers ?? 0,
    following: u.following ?? 0,
  });
  return getUser(id)!;
}

/** GET /api/profile — the "logged-in" user as a rich Profile. */
export function getProfile(id: string): Profile | null {
  const r = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  return r ? rowToProfile(r) : null;
}

/** PUT /api/profile — patch the mutable profile fields, return the fresh Profile. */
export function updateProfile(
  id: string,
  patch: { displayName?: string; bio?: string; avatar?: string; handle?: string; interests?: string[] },
): Profile | null {
  const sets: string[] = [];
  const params: any = { id };
  if (typeof patch.displayName === "string") {
    sets.push("name = @name");
    params.name = patch.displayName;
  }
  if (typeof patch.bio === "string") {
    sets.push("bio = @bio");
    params.bio = patch.bio;
  }
  if (typeof patch.avatar === "string") {
    sets.push("avatar = @avatar");
    params.avatar = patch.avatar;
  }
  if (typeof patch.handle === "string") {
    sets.push("handle = @handle");
    params.handle = patch.handle;
  }
  if (Array.isArray(patch.interests)) {
    sets.push("interests = @interests");
    params.interests = JSON.stringify(patch.interests.map(String));
  }
  if (sets.length) {
    db.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = @id`).run(params);
  }
  return getProfile(id);
}

export function addUserScore(id: string, delta: number): TeamMember | null {
  db.prepare("UPDATE users SET score = score + ? WHERE id = ?").run(delta, id);
  return getUser(id);
}

export function incUserQuests(id: string, by = 1): void {
  db.prepare("UPDATE users SET quests_completed = quests_completed + ? WHERE id = ?").run(by, id);
}

// ===========================================================================
// FOLLOWS / FRIENDS
// ===========================================================================
export function isFollowing(followerId: string, followeeId: string): boolean {
  return !!db
    .prepare("SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?")
    .get(followerId, followeeId);
}

export function addFollow(followerId: string, followeeId: string): void {
  if (followerId === followeeId) return;
  if (isFollowing(followerId, followeeId)) return;
  const tx = db.transaction(() => {
    db.prepare("INSERT OR IGNORE INTO follows (follower_id, followee_id) VALUES (?, ?)").run(followerId, followeeId);
    // Tick the cached (decorative) counts so the UI updates believably.
    db.prepare("UPDATE users SET following = following + 1 WHERE id = ?").run(followerId);
    db.prepare("UPDATE users SET followers = followers + 1 WHERE id = ?").run(followeeId);
  });
  tx();
}

export function removeFollow(followerId: string, followeeId: string): void {
  if (!isFollowing(followerId, followeeId)) return;
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM follows WHERE follower_id = ? AND followee_id = ?").run(followerId, followeeId);
    db.prepare("UPDATE users SET following = MAX(0, following - 1) WHERE id = ?").run(followerId);
    db.prepare("UPDATE users SET followers = MAX(0, followers - 1) WHERE id = ?").run(followeeId);
  });
  tx();
}

/** Users that `userId` follows. */
export function listFollowing(userId: string): TeamMember[] {
  return db
    .prepare(
      `SELECT u.* FROM follows f JOIN users u ON u.id = f.followee_id
       WHERE f.follower_id = ? ORDER BY u.score DESC`,
    )
    .all(userId)
    .map(rowToUser);
}

/** Users that follow `userId`. */
export function listFollowers(userId: string): TeamMember[] {
  return db
    .prepare(
      `SELECT u.* FROM follows f JOIN users u ON u.id = f.follower_id
       WHERE f.followee_id = ? ORDER BY u.score DESC`,
    )
    .all(userId)
    .map(rowToUser);
}

/** Everyone except the viewer, annotated with follow state + shared interests. */
export function listFriendsWithState(viewerId: string): FriendUser[] {
  const viewer = getUser(viewerId);
  const viewerInterests = new Set(viewer?.interests ?? []);
  const followingIds = new Set(
    (db.prepare("SELECT followee_id FROM follows WHERE follower_id = ?").all(viewerId) as { followee_id: string }[]).map(
      (r) => r.followee_id,
    ),
  );
  return db
    .prepare("SELECT * FROM users WHERE id != ? ORDER BY score DESC")
    .all(viewerId)
    .map(rowToUser)
    .map((u) => ({
      ...u,
      isFollowing: followingIds.has(u.id),
      mutualInterests: (u.interests ?? []).filter((i) => viewerInterests.has(i)).length,
    }));
}

// ===========================================================================
// QUESTS
// ===========================================================================
export function listQuests(filter: { category?: string; status?: string; tier?: string } = {}): Quest[] {
  const where: string[] = [];
  const params: any[] = [];
  if (filter.category) {
    where.push("category = ?");
    params.push(filter.category);
  }
  if (filter.status) {
    where.push("status = ?");
    params.push(filter.status);
  }
  if (filter.tier) {
    where.push("tier = ?");
    params.push(filter.tier);
  }
  const sql =
    "SELECT * FROM quests" +
    (where.length ? ` WHERE ${where.join(" AND ")}` : "") +
    " ORDER BY ai_generated DESC, created_at DESC";
  return db.prepare(sql).all(...params).map(rowToQuest);
}

export function getQuest(id: string): Quest | null {
  const r = db.prepare("SELECT * FROM quests WHERE id = ?").get(id);
  return r ? rowToQuest(r) : null;
}

export function insertQuest(q: Partial<Quest> & { title: string; description: string; category: string; tier: QuestTier; points: number; proof: Quest["proof"] }): Quest {
  const id = q.id || newId("q");
  db.prepare(
    `INSERT INTO quests
      (id, title, description, category, tier, points, location, time_limit, proof_type, status, icon, completed_by, ai_generated)
     VALUES
      (@id, @title, @description, @category, @tier, @points, @location, @timeLimit, @proof, @status, @icon, @completedBy, @aiGenerated)`,
  ).run({
    id,
    title: q.title,
    description: q.description,
    category: q.category,
    tier: q.tier,
    points: q.points,
    location: q.location ?? null,
    timeLimit: q.timeLimit ?? null,
    proof: q.proof,
    status: q.status ?? "available",
    icon: q.icon ?? "✨",
    completedBy: JSON.stringify(q.completedBy ?? []),
    aiGenerated: q.aiGenerated ? 1 : 0,
  });
  return getQuest(id)!;
}

export function setQuestStatus(id: string, status: QuestStatus): void {
  db.prepare("UPDATE quests SET status = ? WHERE id = ?").run(status, id);
}

export function addCompletedBy(id: string, userId: string): void {
  const q = getQuest(id);
  if (!q) return;
  const set = new Set(q.completedBy ?? []);
  set.add(userId);
  db.prepare("UPDATE quests SET completed_by = ? WHERE id = ?").run(JSON.stringify([...set]), id);
}

// ===========================================================================
// TEAMS
// ===========================================================================
export function getTeamMembers(teamId: string): TeamMember[] {
  return db
    .prepare(
      `SELECT u.* FROM team_members tm JOIN users u ON u.id = tm.user_id
       WHERE tm.team_id = ? ORDER BY u.score DESC`,
    )
    .all(teamId)
    .map(rowToUser);
}

function rowToTeam(r: any): Team {
  return {
    id: r.id,
    name: r.name,
    members: getTeamMembers(r.id),
    totalScore: r.total_score ?? 0,
    rank: r.rank ?? 0,
    streak: r.streak ?? 0,
  };
}

export function listTeams(): Team[] {
  return db.prepare("SELECT * FROM teams ORDER BY total_score DESC").all().map(rowToTeam);
}

export function getTeam(id: string): Team | null {
  const r = db.prepare("SELECT * FROM teams WHERE id = ?").get(id);
  return r ? rowToTeam(r) : null;
}

export function insertTeam(t: Partial<Team> & { name: string }): Team {
  const id = t.id || newId("t");
  db.prepare(
    `INSERT INTO teams (id, name, total_score, streak, rank) VALUES (@id, @name, @totalScore, @streak, @rank)`,
  ).run({
    id,
    name: t.name,
    totalScore: t.totalScore ?? 0,
    streak: t.streak ?? 0,
    rank: t.rank ?? 0,
  });
  return getTeam(id)!;
}

export function addTeamMember(teamId: string, userId: string): void {
  db.prepare("INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)").run(teamId, userId);
}

export function addTeamScore(teamId: string, delta: number): void {
  db.prepare("UPDATE teams SET total_score = total_score + ? WHERE id = ?").run(delta, teamId);
}

/** Recompute team ranks by total_score (1 = highest). */
export function recomputeTeamRanks(): void {
  const teams = db.prepare("SELECT id FROM teams ORDER BY total_score DESC").all() as { id: string }[];
  const tx = db.transaction(() => {
    teams.forEach((t, i) => db.prepare("UPDATE teams SET rank = ? WHERE id = ?").run(i + 1, t.id));
  });
  tx();
}

export function getUserTeams(userId: string): Team[] {
  const rows = db
    .prepare(
      `SELECT t.* FROM team_members tm JOIN teams t ON t.id = tm.team_id
       WHERE tm.user_id = ? ORDER BY t.total_score DESC`,
    )
    .all(userId);
  return rows.map(rowToTeam);
}

// ===========================================================================
// COMPLETIONS
// ===========================================================================
export function insertCompletion(c: {
  questId: string;
  userId: string;
  proofImageUrl?: string;
  aiValidation?: ProofValidation;
  caption?: string;
  publishedToFeed?: boolean;
}): Completion {
  const id = newId("c");
  db.prepare(
    `INSERT INTO completions (id, quest_id, user_id, proof_image_url, ai_validation, published_to_feed, caption)
     VALUES (@id, @questId, @userId, @proofImageUrl, @aiValidation, @publishedToFeed, @caption)`,
  ).run({
    id,
    questId: c.questId,
    userId: c.userId,
    proofImageUrl: c.proofImageUrl ?? null,
    aiValidation: c.aiValidation ? JSON.stringify(c.aiValidation) : null,
    publishedToFeed: c.publishedToFeed ? 1 : 0,
    caption: c.caption ?? null,
  });
  return getCompletion(id)!;
}

export function getCompletion(id: string): Completion | null {
  const r = db.prepare("SELECT * FROM completions WHERE id = ?").get(id);
  return r ? rowToCompletion(r) : null;
}

export function listCompletionsByUser(userId: string): Completion[] {
  return db
    .prepare("SELECT * FROM completions WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId)
    .map(rowToCompletion);
}

/** Completions created since local midnight (UTC) — used for the daily winner. */
export function userPointsToday(): Record<string, number> {
  const rows = db
    .prepare(
      `SELECT c.user_id AS uid, q.points AS pts
       FROM completions c JOIN quests q ON q.id = c.quest_id
       WHERE c.created_at >= datetime('now', 'start of day')`,
    )
    .all() as { uid: string; pts: number }[];
  const out: Record<string, number> = {};
  for (const r of rows) out[r.uid] = (out[r.uid] ?? 0) + (r.pts ?? 0);
  return out;
}

export function markCompletionPublished(id: string): void {
  db.prepare("UPDATE completions SET published_to_feed = 1 WHERE id = ?").run(id);
}

// ===========================================================================
// POSTS (The Mix feed)
// ===========================================================================
function rowToPost(r: any, currentUserId = "u1"): CommunityPost {
  const author = getUser(r.author_id) ?? {
    id: r.author_id,
    name: "Unknown",
    avatar: "🙂",
    score: 0,
    questsCompleted: 0,
  };
  const postType = (r.post_type ?? "regular") as "quest_completion" | "regular";
  return {
    id: r.id,
    author,
    questTitle: r.quest_title ?? "",
    image: r.image_url ?? "",
    caption: r.caption ?? "",
    likes: r.likes ?? 0,
    comments: r.comments ?? 0,
    reposts: r.reposts ?? 0,
    timestamp: timeAgo(r.created_at),
    tier: (r.tier ?? "bronze") as QuestTier,
    postType,
    questId: r.quest_id ?? undefined,
    completionMinutes: r.completion_minutes ?? undefined,
    confidenceScore: r.confidence_score ?? undefined,
    pointsEarned: r.points_earned ?? undefined,
    aiVerified: r.ai_verified == null ? undefined : !!r.ai_verified,
    showAiBadge: r.show_ai_badge == null ? undefined : !!r.show_ai_badge,
    showPoints: r.show_points == null ? undefined : !!r.show_points,
    isOwn: author.id === currentUserId,
  };
}

export function listPosts(page = 1, limit = 20, currentUserId = "u1"): { posts: CommunityPost[]; total: number } {
  const total = (db.prepare("SELECT COUNT(*) AS n FROM posts").get() as { n: number }).n;
  const offset = (Math.max(1, page) - 1) * limit;
  // Order by NORMALISED time: seeded posts store ISO timestamps ("…T…Z") while
  // newly inserted posts use SQLite's CURRENT_TIMESTAMP ("… …"). A plain string
  // sort would rank 'T' above ' ', burying brand-new posts — so normalise both
  // with datetime() so a freshly shared achievement always lands on top.
  const posts = db
    .prepare("SELECT * FROM posts ORDER BY datetime(created_at) DESC, created_at DESC LIMIT ? OFFSET ?")
    .all(limit, offset)
    .map((r) => rowToPost(r, currentUserId));
  return { posts, total };
}

export function getPost(id: string, currentUserId = "u1"): CommunityPost | null {
  const r = db.prepare("SELECT * FROM posts WHERE id = ?").get(id);
  return r ? rowToPost(r, currentUserId) : null;
}

export function insertPost(p: {
  authorId: string;
  completionId?: string;
  questId?: string;
  questTitle: string;
  imageUrl?: string;
  caption: string;
  tier: QuestTier;
  createdAt?: string;
  // Enrichment (quest-completion posts)
  postType?: "quest_completion" | "regular";
  completionMinutes?: number;
  confidenceScore?: number;
  pointsEarned?: number;
  aiVerified?: boolean;
  showAiBadge?: boolean;
  showPoints?: boolean;
  likes?: number;
  comments?: number;
  reposts?: number;
}): CommunityPost {
  const id = newId("p");
  db.prepare(
    `INSERT INTO posts
      (id, author_id, completion_id, quest_id, quest_title, image_url, caption, likes, comments, reposts, tier,
       post_type, completion_minutes, confidence_score, points_earned, ai_verified, show_ai_badge, show_points
       ${p.createdAt ? ", created_at" : ""})
     VALUES
      (@id, @authorId, @completionId, @questId, @questTitle, @imageUrl, @caption, @likes, @comments, @reposts, @tier,
       @postType, @completionMinutes, @confidenceScore, @pointsEarned, @aiVerified, @showAiBadge, @showPoints
       ${p.createdAt ? ", @createdAt" : ""})`,
  ).run({
    id,
    authorId: p.authorId,
    completionId: p.completionId ?? null,
    questId: p.questId ?? null,
    questTitle: p.questTitle,
    imageUrl: p.imageUrl ?? null,
    caption: p.caption,
    likes: p.likes ?? 0,
    comments: p.comments ?? 0,
    reposts: p.reposts ?? 0,
    tier: p.tier,
    postType: p.postType ?? "regular",
    completionMinutes: p.completionMinutes ?? null,
    confidenceScore: p.confidenceScore ?? null,
    pointsEarned: p.pointsEarned ?? null,
    aiVerified: p.aiVerified ? 1 : 0,
    showAiBadge: p.showAiBadge === false ? 0 : 1,
    showPoints: p.showPoints === false ? 0 : 1,
    ...(p.createdAt ? { createdAt: p.createdAt } : {}),
  });
  return getPost(id)!;
}

export function togglePostLike(postId: string, userId: string): { likes: number; liked: boolean } {
  const exists = db.prepare("SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?").get(postId, userId);
  const tx = db.transaction(() => {
    if (exists) {
      db.prepare("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?").run(postId, userId);
      db.prepare("UPDATE posts SET likes = MAX(0, likes - 1) WHERE id = ?").run(postId);
    } else {
      db.prepare("INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)").run(postId, userId);
      db.prepare("UPDATE posts SET likes = likes + 1 WHERE id = ?").run(postId);
    }
  });
  tx();
  const likes = (db.prepare("SELECT likes FROM posts WHERE id = ?").get(postId) as { likes: number } | undefined)?.likes ?? 0;
  return { likes, liked: !exists };
}

// ===========================================================================
// GROUPS & MEMBERSHIP
// ===========================================================================
export function listGroups(userId?: string): Group[] {
  if (userId) {
    return db
      .prepare(
        `SELECT g.* FROM group_members gm JOIN groups g ON g.id = gm.group_id
         WHERE gm.user_id = ? ORDER BY g.created_at DESC`,
      )
      .all(userId)
      .map(rowToGroup);
  }
  return db.prepare("SELECT * FROM groups ORDER BY created_at DESC").all().map(rowToGroup);
}

export function getGroup(id: string): Group | null {
  const r = db.prepare("SELECT * FROM groups WHERE id = ?").get(id);
  return r ? rowToGroup(r) : null;
}

export function insertGroup(g: Partial<Group> & { name: string; type: GroupType }): Group {
  const id = g.id || newId("g");
  db.prepare(
    `INSERT INTO groups (id, name, type, description, interest_tags, avatar, member_count)
     VALUES (@id, @name, @type, @description, @interestTags, @avatar, @memberCount)`,
  ).run({
    id,
    name: g.name,
    type: g.type,
    description: g.description ?? null,
    interestTags: JSON.stringify(g.interestTags ?? []),
    avatar: g.avatar ?? null,
    memberCount: g.memberCount ?? 0,
  });
  return getGroup(id)!;
}

export function addGroupMember(groupId: string, userId: string): void {
  const existed = db.prepare("SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?").get(groupId, userId);
  db.prepare("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)").run(groupId, userId);
  if (!existed) db.prepare("UPDATE groups SET member_count = member_count + 1 WHERE id = ?").run(groupId);
}

/** PUT /api/groups/:id — patch a group/community's editable fields. */
export function updateGroup(
  id: string,
  patch: { name?: string; description?: string; avatar?: string; interestTags?: string[] },
): Group | null {
  const sets: string[] = [];
  const params: any = { id };
  if (typeof patch.name === "string") {
    sets.push("name = @name");
    params.name = patch.name;
  }
  if (typeof patch.description === "string") {
    sets.push("description = @description");
    params.description = patch.description;
  }
  if (typeof patch.avatar === "string") {
    sets.push("avatar = @avatar");
    params.avatar = patch.avatar;
  }
  if (Array.isArray(patch.interestTags)) {
    sets.push("interest_tags = @interestTags");
    params.interestTags = JSON.stringify(patch.interestTags.map(String));
  }
  if (sets.length) {
    db.prepare(`UPDATE groups SET ${sets.join(", ")} WHERE id = @id`).run(params);
  }
  return getGroup(id);
}

export function listGroupMembers(groupId: string): TeamMember[] {
  return db
    .prepare(
      `SELECT u.* FROM group_members gm JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = ? ORDER BY u.score DESC`,
    )
    .all(groupId)
    .map(rowToUser);
}

/** Communities (groups of type "community") ranked by summed member scores. */
export function listCommunitiesWithScores(): { id: string; name: string; avatar?: string; memberCount: number; totalScore: number }[] {
  const groups = db.prepare("SELECT * FROM groups WHERE type = 'community'").all().map(rowToGroup);
  const scored = groups.map((g) => {
    const row = db
      .prepare(
        `SELECT COALESCE(SUM(u.score), 0) AS total
         FROM group_members gm JOIN users u ON u.id = gm.user_id WHERE gm.group_id = ?`,
      )
      .get(g.id) as { total: number };
    return { id: g.id, name: g.name, avatar: g.avatar, memberCount: g.memberCount, totalScore: row.total };
  });
  return scored.sort((a, b) => b.totalScore - a.totalScore);
}

// ===========================================================================
// MESSAGES
// ===========================================================================
export function listMessages(groupId: string): Message[] {
  return db
    .prepare("SELECT * FROM messages WHERE group_id = ? ORDER BY created_at ASC")
    .all(groupId)
    .map(rowToMessage);
}

export function insertMessage(m: {
  senderId: string;
  groupId?: string | null;
  recipientId?: string | null;
  content: string;
  createdAt?: string;
}): Message {
  const id = newId("m");
  db.prepare(
    `INSERT INTO messages (id, sender_id, group_id, recipient_id, content${m.createdAt ? ", created_at" : ""})
     VALUES (@id, @senderId, @groupId, @recipientId, @content${m.createdAt ? ", @createdAt" : ""})`,
  ).run({
    id,
    senderId: m.senderId,
    groupId: m.groupId ?? null,
    recipientId: m.recipientId ?? null,
    content: m.content,
    ...(m.createdAt ? { createdAt: m.createdAt } : {}),
  });
  return rowToMessage(db.prepare("SELECT * FROM messages WHERE id = ?").get(id));
}

/** Parse an ISO/SQLite timestamp to epoch ms (mirrors timeAgo's parsing). */
function tsMs(iso: string): number {
  if (!iso) return 0;
  return new Date(iso.includes("T") || iso.includes("Z") ? iso : iso.replace(" ", "T") + "Z").getTime();
}

/** The AI booking assistant's display identity (senderId "assistant"). */
const ASSISTANT = { name: "Aicoo", avatar: "🤖" };

/** Enrich a raw Message into the presentation-ready ChatMessage shape. */
export function enrichMessage(m: Message, currentUserId: string): ChatMessage {
  const isAssistant = m.senderId === "assistant";
  const sender = isAssistant ? ASSISTANT : getUser(m.senderId);
  return {
    ...m,
    senderName: sender?.name ?? m.senderId,
    senderAvatar: sender?.avatar ?? "🙂",
    text: m.content,
    timestamp: timeAgo(m.createdAt),
    isOwn: m.senderId === currentUserId,
    isAssistant,
  };
}

/** All messages in a group, enriched for the chat UI (sender name/avatar/isOwn). */
export function listChatMessages(groupId: string, currentUserId: string): ChatMessage[] {
  return listMessages(groupId).map((m) => enrichMessage(m, currentUserId));
}

/** Mark a group's messages as read for a user (resets the unread counter). */
export function setGroupLastRead(groupId: string, userId: string, iso?: string): void {
  if (iso) {
    db.prepare("UPDATE group_members SET last_read_at = ? WHERE group_id = ? AND user_id = ?").run(iso, groupId, userId);
  } else {
    db.prepare("UPDATE group_members SET last_read_at = CURRENT_TIMESTAMP WHERE group_id = ? AND user_id = ?").run(groupId, userId);
  }
}

// ===========================================================================
// COMMENTS
// ===========================================================================
function rowToComment(r: any): Comment {
  const author = getUser(r.user_id) ?? { id: r.user_id, name: "Unknown", avatar: "🙂", score: 0, questsCompleted: 0 };
  return {
    id: r.id,
    postId: r.post_id,
    author,
    text: r.text,
    timestamp: timeAgo(r.created_at),
    createdAt: r.created_at,
  };
}

export function listCommentsByPost(postId: string): Comment[] {
  return db.prepare("SELECT * FROM comments WHERE post_id = ? ORDER BY created_at ASC").all(postId).map(rowToComment);
}

export function insertComment(c: { postId: string; userId: string; text: string }): Comment {
  const id = newId("cm");
  const tx = db.transaction(() => {
    db.prepare("INSERT INTO comments (id, post_id, user_id, text) VALUES (@id, @postId, @userId, @text)").run({
      id,
      postId: c.postId,
      userId: c.userId,
      text: c.text,
    });
    db.prepare("UPDATE posts SET comments = comments + 1 WHERE id = ?").run(c.postId);
  });
  tx();
  return rowToComment(db.prepare("SELECT * FROM comments WHERE id = ?").get(id));
}

// ===========================================================================
// CONVERSATIONS (groups + last message + unread + members)
// ===========================================================================
/** Pick the highest-value available quest matching a group's interest tags. */
function pickActiveQuestForTags(tags: string[]): ActiveQuest | undefined {
  if (!tags || tags.length === 0) return undefined;
  const placeholders = tags.map(() => "?").join(",");
  const r = db
    .prepare(`SELECT * FROM quests WHERE category IN (${placeholders}) AND status = 'available' ORDER BY points DESC LIMIT 1`)
    .get(...tags);
  if (!r) return undefined;
  const q = rowToQuest(r);
  return { id: q.id, title: q.title, icon: q.icon, tier: q.tier, points: q.points, location: q.location };
}

export function listConversations(userId: string): Conversation[] {
  // The inbox is group CHATS only — communities have their own endpoint.
  const groups = listGroups(userId).filter((g) => g.type === "group");
  const convos = groups.map((g) => {
    const members = listGroupMembers(g.id);
    const msgs = listMessages(g.id);
    const last = msgs.length ? msgs[msgs.length - 1] : undefined;
    const readRow = db
      .prepare("SELECT last_read_at FROM group_members WHERE group_id = ? AND user_id = ?")
      .get(g.id, userId) as { last_read_at?: string } | undefined;
    const lastRead = readRow?.last_read_at ?? null;
    const unread = msgs.filter(
      (m) => m.senderId !== userId && (!lastRead || tsMs(m.createdAt) > tsMs(lastRead)),
    ).length;
    const lastText = last ? (last.senderId === "assistant" ? `🤖 ${last.content}` : last.content) : "No messages yet";
    return {
      conversation: {
        id: g.id,
        type: g.type,
        name: g.name,
        avatar: g.avatar ?? (g.type === "community" ? "🌐" : "💬"),
        members: g.memberCount || members.length,
        memberAvatars: members.slice(0, 4).map((m) => m.avatar),
        lastMessage: lastText,
        timestamp: timeAgo(last ? last.createdAt : g.createdAt),
        unread,
        activeQuest: pickActiveQuestForTags(g.interestTags),
      } as Conversation,
      sortKey: last ? tsMs(last.createdAt) : tsMs(g.createdAt),
    };
  });
  return convos.sort((a, b) => b.sortKey - a.sortKey).map((c) => c.conversation);
}

// ===========================================================================
// COMMUNITIES (groups of type "community") -> Community / CommunityDetail
// ===========================================================================
function countAvailableQuestsForTags(tags: string[]): number {
  if (!tags || tags.length === 0) return 0;
  const placeholders = tags.map(() => "?").join(",");
  const row = db
    .prepare(`SELECT COUNT(*) AS n FROM quests WHERE category IN (${placeholders}) AND status = 'available'`)
    .get(...tags) as { n: number };
  return row.n;
}

function communityFromGroup(g: Group): Community {
  return {
    id: g.id,
    name: g.name,
    emoji: g.avatar ?? "🌐",
    tags: g.interestTags,
    memberCount: g.memberCount,
    activeQuests: countAvailableQuestsForTags(g.interestTags),
    description: g.description ?? "",
  };
}

export function listCommunities(): Community[] {
  const groups = db.prepare("SELECT * FROM groups WHERE type = 'community' ORDER BY member_count DESC").all().map(rowToGroup);
  return groups.map(communityFromGroup);
}

export function getCommunityDetail(id: string, currentUserId = "u1"): CommunityDetail | null {
  const g = getGroup(id);
  if (!g || g.type !== "community") return null;
  const members = listGroupMembers(id);
  const leaderboard = [...members].sort((a, b) => b.score - a.score);
  const memberIds = members.map((m) => m.id);
  const posts = memberIds.length
    ? db
        .prepare(`SELECT * FROM posts WHERE author_id IN (${memberIds.map(() => "?").join(",")}) ORDER BY datetime(created_at) DESC, created_at DESC LIMIT 20`)
        .all(...memberIds)
        .map((r) => rowToPost(r, currentUserId))
    : [];
  return { ...communityFromGroup(g), members, leaderboard, posts };
}

// ===========================================================================
// ACTIVITIES (group plan suggestions)
// ===========================================================================
function rowToActivity(r: any): Activity {
  let revealed: ActivityDetails | undefined;
  if (r.revealed) {
    try {
      revealed = JSON.parse(r.revealed);
    } catch {
      revealed = undefined;
    }
  }
  return {
    id: r.id,
    title: r.title,
    venue: r.venue ?? "",
    date: r.date ?? "",
    price: r.price ?? 0,
    image: r.image ?? "",
    bookingUrl: r.booking_url ?? "",
    matchScore: r.match_score ?? 0,
    category: r.category ?? "",
    votes: r.votes ?? 0,
    revealedActivity: revealed,
  };
}

export function insertActivity(a: {
  id?: string;
  groupId?: string;
  title: string;
  venue?: string;
  date?: string;
  price?: number;
  image?: string;
  bookingUrl?: string;
  matchScore?: number;
  category?: string;
  votes?: number;
  revealed?: ActivityDetails;
}): Activity {
  const id = a.id || newId("act");
  db.prepare(
    `INSERT INTO activities (id, group_id, title, venue, date, price, image, booking_url, match_score, category, votes, revealed)
     VALUES (@id, @groupId, @title, @venue, @date, @price, @image, @bookingUrl, @matchScore, @category, @votes, @revealed)`,
  ).run({
    id,
    groupId: a.groupId ?? null,
    title: a.title,
    venue: a.venue ?? null,
    date: a.date ?? null,
    price: a.price ?? 0,
    image: a.image ?? null,
    bookingUrl: a.bookingUrl ?? null,
    matchScore: a.matchScore ?? 0,
    category: a.category ?? null,
    votes: a.votes ?? 0,
    revealed: a.revealed ? JSON.stringify(a.revealed) : null,
  });
  return getActivity(id)!;
}

/** Insert or refresh metadata; preserves existing vote tally. */
export function upsertActivity(a: {
  id: string;
  groupId?: string;
  title: string;
  venue?: string;
  date?: string;
  price?: number;
  image?: string;
  bookingUrl?: string;
  matchScore?: number;
  category?: string;
  revealed?: ActivityDetails;
}): Activity {
  const existing = getActivity(a.id);
  if (existing) {
    db.prepare(
      `UPDATE activities
       SET title = @title, venue = @venue, date = @date, price = @price, image = @image,
           booking_url = @bookingUrl, match_score = @matchScore, category = @category, revealed = @revealed
       WHERE id = @id`,
    ).run({
      id: a.id,
      title: a.title,
      venue: a.venue ?? null,
      date: a.date ?? null,
      price: a.price ?? 0,
      image: a.image ?? null,
      bookingUrl: a.bookingUrl ?? null,
      matchScore: a.matchScore ?? existing.matchScore,
      category: a.category ?? null,
      revealed: a.revealed ? JSON.stringify(a.revealed) : null,
    });
    return getActivity(a.id)!;
  }
  return insertActivity({ ...a, votes: 0 });
}

export function getActivity(id: string): Activity | null {
  const r = db.prepare("SELECT * FROM activities WHERE id = ?").get(id);
  return r ? rowToActivity(r) : null;
}

export function listActivities(groupId?: string): Activity[] {
  let rows: any[];
  if (groupId) {
    rows = db.prepare("SELECT * FROM activities WHERE group_id = ? OR group_id IS NULL ORDER BY match_score DESC").all(groupId);
    if (rows.length === 0) rows = db.prepare("SELECT * FROM activities ORDER BY match_score DESC").all();
  } else {
    rows = db.prepare("SELECT * FROM activities ORDER BY match_score DESC").all();
  }
  return rows.map(rowToActivity);
}

/** Record a user's vote (one per user). Returns the fresh tally + whether they'd voted. */
export function voteActivity(activityId: string, userId: string): { votes: number; userHasVoted: boolean } {
  const already = db.prepare("SELECT 1 FROM activity_votes WHERE activity_id = ? AND user_id = ?").get(activityId, userId);
  if (!already) {
    const tx = db.transaction(() => {
      db.prepare("INSERT OR IGNORE INTO activity_votes (activity_id, user_id) VALUES (?, ?)").run(activityId, userId);
      db.prepare("UPDATE activities SET votes = votes + 1 WHERE id = ?").run(activityId);
    });
    tx();
  }
  const votes = (db.prepare("SELECT votes FROM activities WHERE id = ?").get(activityId) as { votes: number } | undefined)?.votes ?? 0;
  return { votes, userHasVoted: true };
}

// ===========================================================================
// CHALLENGE GROUPS & CHALLENGES (group-vs-group)
// ===========================================================================
function rowToChallengeGroup(r: any): ChallengeGroup {
  let members: ChallengeGroup["members"];
  if (r.members) {
    try {
      const parsed = JSON.parse(r.members);
      if (Array.isArray(parsed)) members = parsed;
    } catch {
      members = undefined;
    }
  }
  return {
    id: r.id,
    name: r.name,
    avatar: r.avatar ?? "🏆",
    memberCount: r.member_count ?? 0,
    wins: r.wins ?? 0,
    losses: r.losses ?? 0,
    skillLevel: r.skill_level ?? "Bronze I",
    members,
  };
}

export function insertChallengeGroup(cg: ChallengeGroup): ChallengeGroup {
  db.prepare(
    `INSERT OR REPLACE INTO challenge_groups (id, name, avatar, member_count, wins, losses, skill_level, members)
     VALUES (@id, @name, @avatar, @memberCount, @wins, @losses, @skillLevel, @members)`,
  ).run({
    id: cg.id,
    name: cg.name,
    avatar: cg.avatar,
    memberCount: cg.memberCount,
    wins: cg.wins,
    losses: cg.losses,
    skillLevel: cg.skillLevel,
    members: cg.members ? JSON.stringify(cg.members) : null,
  });
  return getChallengeGroup(cg.id)!;
}

export function getChallengeGroup(id: string): ChallengeGroup | null {
  const r = db.prepare("SELECT * FROM challenge_groups WHERE id = ?").get(id);
  return r ? rowToChallengeGroup(r) : null;
}

/** Candidate opponents = all challenge groups except the given one. */
export function listOpponents(excludeId: string): ChallengeGroup[] {
  return db.prepare("SELECT * FROM challenge_groups WHERE id != ?").all(excludeId).map(rowToChallengeGroup);
}

function rowToChallenge(r: any): Challenge | null {
  const challenger = getChallengeGroup(r.challenger_id);
  const opponent = getChallengeGroup(r.opponent_id);
  if (!challenger || !opponent) return null;
  return {
    id: r.id,
    challenger,
    opponent,
    status: r.status as ChallengeStatus,
    challengerScore: r.challenger_score ?? 0,
    opponentScore: r.opponent_score ?? 0,
    questTitle: r.quest_title ?? "",
    timeRemaining: r.time_remaining ?? undefined,
    result: (r.result ?? undefined) as Challenge["result"],
  };
}

export function insertChallenge(c: {
  id?: string;
  challengerId: string;
  opponentId: string;
  status?: ChallengeStatus;
  challengerScore?: number;
  opponentScore?: number;
  questTitle: string;
  timeRemaining?: string;
  result?: "win" | "loss";
}): Challenge {
  const id = c.id || newId("ch");
  db.prepare(
    `INSERT INTO challenges (id, challenger_id, opponent_id, status, challenger_score, opponent_score, quest_title, time_remaining, result)
     VALUES (@id, @challengerId, @opponentId, @status, @challengerScore, @opponentScore, @questTitle, @timeRemaining, @result)`,
  ).run({
    id,
    challengerId: c.challengerId,
    opponentId: c.opponentId,
    status: c.status ?? "pending",
    challengerScore: c.challengerScore ?? 0,
    opponentScore: c.opponentScore ?? 0,
    questTitle: c.questTitle,
    timeRemaining: c.timeRemaining ?? null,
    result: c.result ?? null,
  });
  const created = getChallenge(id);
  if (!created) {
    throw new Error(`Failed to create challenge ${id}: challenger (${c.challengerId}) or opponent (${c.opponentId}) group not found`);
  }
  return created;
}

export function getChallenge(id: string): Challenge | null {
  const r = db.prepare("SELECT * FROM challenges WHERE id = ?").get(id);
  return r ? rowToChallenge(r) : null;
}

export function listChallenges(): Challenge[] {
  return db
    .prepare("SELECT * FROM challenges WHERE status IN ('active','pending') ORDER BY created_at DESC")
    .all()
    .map(rowToChallenge)
    .filter((c): c is Challenge => c !== null);
}

export function listChallengeHistory(): Challenge[] {
  return db
    .prepare("SELECT * FROM challenges WHERE status = 'completed' ORDER BY created_at DESC")
    .all()
    .map(rowToChallenge)
    .filter((c): c is Challenge => c !== null);
}

export function setChallengeStatus(id: string, status: ChallengeStatus): Challenge | null {
  db.prepare("UPDATE challenges SET status = ? WHERE id = ?").run(status, id);
  return getChallenge(id);
}

// ===========================================================================
// CALENDAR (scheduled events + weekly availability grid)
// ===========================================================================
function rowToCalendarEvent(r: any): CalendarEvent {
  return {
    id: r.id,
    teamId: r.team_id ?? undefined,
    title: r.title,
    date: r.date,
    time: r.time ?? undefined,
    venue: r.venue ?? undefined,
    activityId: r.activity_id ?? undefined,
    icon: r.icon ?? undefined,
    googleEventUrl: r.google_event_url ?? undefined,
    createdAt: r.created_at,
  };
}

// ===========================================================================
// GOOGLE CALENDAR CONNECTIONS
// ===========================================================================
export interface GoogleConnection {
  userId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  email?: string;
}

function rowToGoogleConnection(r: any): GoogleConnection {
  return {
    userId: r.user_id,
    accessToken: r.access_token,
    refreshToken: r.refresh_token ?? undefined,
    expiresAt: r.expires_at,
    email: r.email ?? undefined,
  };
}

export function getGoogleConnection(userId: string): GoogleConnection | null {
  const row = db.prepare("SELECT * FROM google_connections WHERE user_id = ?").get(userId);
  return row ? rowToGoogleConnection(row) : null;
}

export function upsertGoogleConnection(conn: {
  userId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  email?: string;
}): GoogleConnection {
  db.prepare(
    `INSERT INTO google_connections (user_id, access_token, refresh_token, expires_at, email, updated_at)
     VALUES (@userId, @accessToken, @refreshToken, @expiresAt, @email, CURRENT_TIMESTAMP)
     ON CONFLICT(user_id) DO UPDATE SET
       access_token = excluded.access_token,
       refresh_token = COALESCE(excluded.refresh_token, google_connections.refresh_token),
       expires_at = excluded.expires_at,
       email = COALESCE(excluded.email, google_connections.email),
       updated_at = CURRENT_TIMESTAMP`,
  ).run({
    userId: conn.userId,
    accessToken: conn.accessToken,
    refreshToken: conn.refreshToken ?? null,
    expiresAt: conn.expiresAt,
    email: conn.email ?? null,
  });
  return getGoogleConnection(conn.userId)!;
}

export function deleteGoogleConnection(userId: string): boolean {
  const result = db.prepare("DELETE FROM google_connections WHERE user_id = ?").run(userId);
  return result.changes > 0;
}

export function updateCalendarEventGoogle(
  eventId: string,
  googleEventId: string,
  googleEventUrl: string,
): CalendarEvent | null {
  db.prepare(
    `UPDATE calendar_events SET google_event_id = @googleEventId, google_event_url = @googleEventUrl WHERE id = @id`,
  ).run({ id: eventId, googleEventId, googleEventUrl });
  const row = db.prepare("SELECT * FROM calendar_events WHERE id = ?").get(eventId);
  return row ? rowToCalendarEvent(row) : null;
}

export function insertCalendarEvent(e: {
  id?: string;
  teamId?: string;
  title: string;
  date: string;
  time?: string;
  venue?: string;
  activityId?: string;
  icon?: string;
}): CalendarEvent {
  const id = e.id || newId("ce");
  db.prepare(
    `INSERT INTO calendar_events (id, team_id, title, date, time, venue, activity_id, icon)
     VALUES (@id, @teamId, @title, @date, @time, @venue, @activityId, @icon)`,
  ).run({
    id,
    teamId: e.teamId ?? null,
    title: e.title,
    date: e.date,
    time: e.time ?? null,
    venue: e.venue ?? null,
    activityId: e.activityId ?? null,
    icon: e.icon ?? null,
  });
  return rowToCalendarEvent(db.prepare("SELECT * FROM calendar_events WHERE id = ?").get(id));
}

export function listCalendarEvents(teamId?: string): CalendarEvent[] {
  const rows = teamId
    ? db.prepare("SELECT * FROM calendar_events WHERE team_id = ? OR team_id IS NULL ORDER BY date ASC").all(teamId)
    : db.prepare("SELECT * FROM calendar_events ORDER BY date ASC").all();
  return rows.map(rowToCalendarEvent);
}

export function insertAvailability(row: { teamId: string; day: string; date: string; freeCount: number; slots: CalendarSlot[]; sortOrder: number }): void {
  db.prepare(
    `INSERT OR REPLACE INTO calendar_availability (team_id, day, date, free_count, slots, sort_order)
     VALUES (@teamId, @day, @date, @freeCount, @slots, @sortOrder)`,
  ).run({
    teamId: row.teamId,
    day: row.day,
    date: row.date,
    freeCount: row.freeCount,
    slots: JSON.stringify(row.slots),
    sortOrder: row.sortOrder,
  });
}

export function listAvailability(teamId: string): CalendarDay[] {
  const rows = db.prepare("SELECT * FROM calendar_availability WHERE team_id = ? ORDER BY sort_order ASC").all(teamId) as any[];
  return rows.map((r) => {
    let slots: CalendarSlot[] = [];
    try {
      slots = JSON.parse(r.slots);
    } catch {
      slots = [];
    }
    return { day: r.day, date: r.date, freeCount: r.free_count ?? 0, slots };
  });
}
