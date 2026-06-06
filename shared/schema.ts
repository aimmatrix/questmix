// QuestMix — Shared type contract (single source of truth)
// Imported by the server (relative) AND the client (via the "@shared/*" alias).
// The domain types (Quest / TeamMember / Team / CommunityPost) are kept
// byte-for-byte compatible with client/src/lib/data.ts so the new client
// glue (lib/api.ts, lib/ai.ts, hooks/useApi.ts) is a drop-in replacement
// for the existing MOCK_* imports.

// ---------------------------------------------------------------------------
// Enums / unions
// ---------------------------------------------------------------------------
export type QuestTier = "bronze" | "silver" | "gold" | "legendary";
export type ProofType = "photo" | "checkin" | "video" | "group_photo";
export type QuestStatus = "available" | "active" | "completed" | "expired";
export type GroupType = "group" | "community";
/** "any" means "let the AI / matcher choose the tier". */
export type Difficulty = "any" | QuestTier;
export type MatchMethod = "random" | "interest_based" | "aicoo";
/** Whether an AI result came from the live model or the deterministic fallback. */
export type AiSource = "ai" | "mock";

// ---------------------------------------------------------------------------
// Domain models (mirror client/src/lib/data.ts)
// ---------------------------------------------------------------------------
export interface Quest {
  id: string;
  title: string;
  description: string;
  category: string;
  tier: QuestTier;
  points: number;
  location?: string;
  timeLimit?: string;
  proof: ProofType;
  status: QuestStatus;
  completedBy?: string[];
  icon: string;
  /** True when the quest was produced by the AI generator. */
  aiGenerated?: boolean;
  createdAt?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  avatar: string;
  score: number;
  questsCompleted: number;
  /** Category ids the user is into — used by teammate matching. */
  interests?: string[];
}

export interface Team {
  id: string;
  name: string;
  members: TeamMember[];
  totalScore: number;
  rank: number;
  streak: number;
}

export interface CommunityPost {
  id: string;
  author: TeamMember;
  questTitle: string;
  image: string;
  caption: string;
  likes: number;
  comments: number;
  /** Human-readable relative time, e.g. "2h ago" (computed from createdAt). */
  timestamp: string;
  tier: QuestTier;
}

export interface Completion {
  id: string;
  questId: string;
  userId: string;
  proofImageUrl?: string;
  aiValidation?: ProofValidation;
  publishedToFeed: boolean;
  caption?: string;
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  type: GroupType;
  description?: string;
  interestTags: string[];
  avatar?: string;
  memberCount: number;
  createdAt: string;
}

export interface Message {
  id: string;
  senderId: string;
  groupId?: string | null;
  recipientId?: string | null;
  content: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// AI result shapes
// ---------------------------------------------------------------------------
export interface ProofValidation {
  valid: boolean;
  /** 0..100 confidence that the proof satisfies the quest. */
  confidence: number;
  reason: string;
}

// ---------------------------------------------------------------------------
// API request / response DTOs
// ---------------------------------------------------------------------------

/** POST /api/quests/generate */
export interface GenerateQuestRequest {
  /** Category ids (see CATEGORIES) the user selected. */
  interests: string[];
  location?: string;
  difficulty?: Difficulty;
  groupSize?: number;
  userId?: string;
}
/** The generate endpoint responds with a bare persisted Quest (status "available", aiGenerated true). */
export type GenerateQuestResponse = Quest;

/** POST /api/quests/:questId/validate (multipart: field "image", or JSON { imageUrl }). */
export interface ValidateProofResponse extends ProofValidation {
  source: AiSource;
  /** Public URL of the stored proof image, when one was uploaded. */
  proofImageUrl?: string;
  /** A ready-to-post caption the user can accept. */
  suggestedCaption?: string;
}

/** POST /api/quests/:questId/complete (multipart: field "image", or JSON { imageUrl, userId, caption }). */
export interface CompleteQuestResponse {
  completion: Completion;
  validation: ValidateProofResponse;
  pointsAwarded: number;
  user: TeamMember | null;
  quest: Quest | null;
}

/** POST /api/teams/match */
export interface MatchTeammatesRequest {
  userId?: string;
  method?: MatchMethod;
  interests?: string[];
  groupSize?: number;
}
export interface MatchedMember extends TeamMember {
  /** 0..100 affinity to the requesting user (interest overlap / AI score). */
  matchScore: number;
  /** Set when method === "aicoo". */
  source?: "aicoo";
}
export interface MatchTeammatesResponse {
  members: MatchedMember[];
  method: MatchMethod;
  reasoning: string;
  source: AiSource;
}

/** POST /api/quests/:id/caption (or used internally by validate/complete). */
export interface GenerateCaptionRequest {
  questId?: string;
  questTitle?: string;
  userId?: string;
  tone?: "hype" | "chill" | "funny" | "proud";
}
export interface GenerateCaptionResponse {
  caption: string;
  source: AiSource;
}

export interface ChatMessageDTO {
  role: "system" | "user" | "assistant";
  content: string;
}
/** POST /api/messages with aiAssist, or POST /api/chat. */
export interface ChatRequest {
  groupId?: string;
  userId?: string;
  content: string;
  history?: ChatMessageDTO[];
}
export interface ChatResponse {
  reply: string;
  source: AiSource;
}

// ---- Leaderboard ----------------------------------------------------------
export interface LeaderboardEntry extends TeamMember {
  rank: number;
  isDailyWinner?: boolean;
}
export interface CommunityLeaderboardEntry {
  id: string;
  name: string;
  avatar?: string;
  memberCount: number;
  totalScore: number;
  rank: number;
}

// ---- Posts ----------------------------------------------------------------
export interface CreatePostRequest {
  authorId: string;
  completionId?: string;
  questTitle: string;
  imageUrl?: string;
  caption: string;
  tier: QuestTier;
}
export interface PostsPage {
  posts: CommunityPost[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}
export interface LikeResponse {
  id: string;
  likes: number;
  liked: boolean;
}

// ---- Messages -------------------------------------------------------------
export interface SendMessageRequest {
  senderId: string;
  groupId?: string;
  recipientId?: string;
  content: string;
  /** When true the server also generates an AI assistant reply. */
  aiAssist?: boolean;
}
export interface SendMessageResponse {
  message: Message;
  /** Present when aiAssist was requested. */
  aiReply?: Message;
}

// ---- Meta -----------------------------------------------------------------
export interface HealthResponse {
  ok: boolean;
  ai: {
    configured: boolean;
    provider: string;
    model: string;
    visionModel: string;
  };
  db: Record<string, number>;
  uptimeSec: number;
}

export interface ApiError {
  error: string;
  detail?: string;
}
