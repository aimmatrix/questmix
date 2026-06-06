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
  quest_title TEXT,
  image_url TEXT,
  caption TEXT,
  likes INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  tier TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id) REFERENCES users(id)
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
  PRIMARY KEY (group_id, user_id)
);
`;

export function initDb(): void {
  db.exec(DDL);
}
initDb();

const TABLES = [
  "users",
  "quests",
  "completions",
  "teams",
  "team_members",
  "posts",
  "post_likes",
  "messages",
  "groups",
  "group_members",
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
    interests: parseJsonArray(r.interests),
  };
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

export function insertUser(u: TeamMember): TeamMember {
  const id = u.id || newId("u");
  db.prepare(
    `INSERT INTO users (id, name, avatar, score, quests_completed, interests)
     VALUES (@id, @name, @avatar, @score, @questsCompleted, @interests)`,
  ).run({
    id,
    name: u.name,
    avatar: u.avatar ?? "🙂",
    score: u.score ?? 0,
    questsCompleted: u.questsCompleted ?? 0,
    interests: JSON.stringify(u.interests ?? []),
  });
  return getUser(id)!;
}

export function addUserScore(id: string, delta: number): TeamMember | null {
  db.prepare("UPDATE users SET score = score + ? WHERE id = ?").run(delta, id);
  return getUser(id);
}

export function incUserQuests(id: string, by = 1): void {
  db.prepare("UPDATE users SET quests_completed = quests_completed + ? WHERE id = ?").run(by, id);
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
function rowToPost(r: any): CommunityPost {
  const author = getUser(r.author_id) ?? {
    id: r.author_id,
    name: "Unknown",
    avatar: "🙂",
    score: 0,
    questsCompleted: 0,
  };
  return {
    id: r.id,
    author,
    questTitle: r.quest_title ?? "",
    image: r.image_url ?? "",
    caption: r.caption ?? "",
    likes: r.likes ?? 0,
    comments: r.comments ?? 0,
    timestamp: timeAgo(r.created_at),
    tier: (r.tier ?? "bronze") as QuestTier,
  };
}

export function listPosts(page = 1, limit = 20): { posts: CommunityPost[]; total: number } {
  const total = (db.prepare("SELECT COUNT(*) AS n FROM posts").get() as { n: number }).n;
  const offset = (Math.max(1, page) - 1) * limit;
  const posts = db
    .prepare("SELECT * FROM posts ORDER BY created_at DESC LIMIT ? OFFSET ?")
    .all(limit, offset)
    .map(rowToPost);
  return { posts, total };
}

export function getPost(id: string): CommunityPost | null {
  const r = db.prepare("SELECT * FROM posts WHERE id = ?").get(id);
  return r ? rowToPost(r) : null;
}

export function insertPost(p: {
  authorId: string;
  completionId?: string;
  questTitle: string;
  imageUrl?: string;
  caption: string;
  tier: QuestTier;
  createdAt?: string;
}): CommunityPost {
  const id = newId("p");
  if (p.createdAt) {
    db.prepare(
      `INSERT INTO posts (id, author_id, completion_id, quest_title, image_url, caption, likes, comments, tier, created_at)
       VALUES (@id, @authorId, @completionId, @questTitle, @imageUrl, @caption, 0, 0, @tier, @createdAt)`,
    ).run({ id, authorId: p.authorId, completionId: p.completionId ?? null, questTitle: p.questTitle, imageUrl: p.imageUrl ?? null, caption: p.caption, tier: p.tier, createdAt: p.createdAt });
  } else {
    db.prepare(
      `INSERT INTO posts (id, author_id, completion_id, quest_title, image_url, caption, likes, comments, tier)
       VALUES (@id, @authorId, @completionId, @questTitle, @imageUrl, @caption, 0, 0, @tier)`,
    ).run({ id, authorId: p.authorId, completionId: p.completionId ?? null, questTitle: p.questTitle, imageUrl: p.imageUrl ?? null, caption: p.caption, tier: p.tier });
  }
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
}): Message {
  const id = newId("m");
  db.prepare(
    `INSERT INTO messages (id, sender_id, group_id, recipient_id, content)
     VALUES (@id, @senderId, @groupId, @recipientId, @content)`,
  ).run({
    id,
    senderId: m.senderId,
    groupId: m.groupId ?? null,
    recipientId: m.recipientId ?? null,
    content: m.content,
  });
  return rowToMessage(db.prepare("SELECT * FROM messages WHERE id = ?").get(id));
}
