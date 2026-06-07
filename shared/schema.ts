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
  /** @handle shown under names in the UI (e.g. "@ammad_k"). */
  handle?: string;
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
  // ---- Feed enrichment (optional; present on quest-completion posts) -------
  /** "quest_completion" cards show the AI-verified badge + points; "regular" are plain shares. */
  postType?: "quest_completion" | "regular";
  /** Minutes the user took to complete the quest (quest_completion only). */
  completionMinutes?: number;
  /** 0..100 AI proof-validation confidence (quest_completion only). */
  confidenceScore?: number;
  /** Points awarded for the completion (quest_completion only). */
  pointsEarned?: number;
  /** The quest id this post celebrates (quest_completion only). */
  questId?: string;
  /** True when the proof passed AI validation. */
  aiVerified?: boolean;
  /** UI flags the author chose at publish time. */
  showAiBadge?: boolean;
  showPoints?: boolean;
  /** Number of reposts/shares. */
  reposts?: number;
  /** True when the post belongs to the current user. */
  isOwn?: boolean;
}

/** A comment on a feed post. */
export interface Comment {
  id: string;
  postId: string;
  author: TeamMember;
  text: string;
  /** Relative time, e.g. "2m ago". */
  timestamp: string;
  createdAt: string;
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

/** POST /api/quests/:questId/validate (multipart: field "image", or JSON { image: data URL } / { imageUrl }). */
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
  questId?: string;
  questTitle: string;
  imageUrl?: string;
  caption: string;
  tier: QuestTier;
  // Optional enrichment for quest-completion posts.
  postType?: "quest_completion" | "regular";
  completionMinutes?: number;
  confidenceScore?: number;
  pointsEarned?: number;
  aiVerified?: boolean;
  showAiBadge?: boolean;
  showPoints?: boolean;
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
  success: boolean;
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

// ===========================================================================
// Profile (the "logged-in" user) — GET/PUT /api/profile
// ===========================================================================
export interface Profile extends TeamMember {
  /** Login handle, e.g. "ammad_k". */
  username: string;
  /** Display name shown in the header. */
  displayName: string;
  /** Short bio line. */
  bio: string;
  /** Alias of score, named to match the profile UI. */
  questScore: number;
  /** Current day-streak. */
  streak: number;
  /** Level number derived from score. */
  level: number;
  /** Points needed to reach the next level (for the progress bar). */
  nextLevelScore: number;
  followers: number;
  following: number;
}
export interface UpdateProfileRequest {
  displayName?: string;
  bio?: string;
  avatar?: string;
  handle?: string;
  /** Category ids the user is into (see CATEGORIES). Replaces the full list. */
  interests?: string[];
}

// ===========================================================================
// Friends / follows — POST/DELETE /api/users/:id/follow, GET followers/following
// ===========================================================================
/** A user enriched with the current viewer's follow relationship + affinity. */
export interface FriendUser extends TeamMember {
  /** True when the viewer already follows this user. */
  isFollowing?: boolean;
  /** Number of shared interest categories with the viewer (for suggestions). */
  mutualInterests?: number;
}
export interface FollowResponse {
  success: boolean;
  /** True when the viewer now follows the target. */
  following: boolean;
  /** Target user's fresh follower count. */
  followers: number;
  /** Viewer's fresh following count. */
  viewerFollowing: number;
}

// ===========================================================================
// Feed — GET /api/feed (a flat, enriched CommunityPost[])
// ===========================================================================
export type FeedPost = CommunityPost;
export interface CreateCommentRequest {
  userId?: string;
  text: string;
}

// ===========================================================================
// Conversations & enriched chat messages
// ===========================================================================
/** A quest pinned to a group chat (rendered as the chat's "active quest" banner). */
export interface ActiveQuest {
  id: string;
  title: string;
  icon: string;
  tier: QuestTier;
  points: number;
  location?: string;
}
/** GET /api/conversations -> one row per chat/community the user belongs to. */
export interface Conversation {
  id: string;
  type: GroupType; // "group" | "community"
  name: string;
  avatar: string;
  /** Member count (for the badge). */
  members: number;
  /** Up to a few member avatars for stacked display. */
  memberAvatars: string[];
  /** Preview of the most recent message. */
  lastMessage: string;
  /** Relative time of the last message, e.g. "2h ago". */
  timestamp: string;
  /** Unread message count for the current user. */
  unread: number;
  /** The chat's active quest, if one is pinned. */
  activeQuest?: ActiveQuest;
}
/**
 * Enriched chat message: a superset of {@link Message} that also carries the
 * presentation fields the chat UIs read (senderName/senderAvatar/text/isOwn).
 */
export interface ChatMessage extends Message {
  senderName: string;
  senderAvatar: string;
  /** Alias of `content`. */
  text: string;
  /** Relative time, e.g. "2:14 PM" style or "2h ago". */
  timestamp: string;
  /** True when sent by the requesting user. */
  isOwn: boolean;
  /** True for the AI booking-agent assistant. */
  isAssistant: boolean;
}

// ===========================================================================
// Communities — GET /api/communities, GET /api/communities/:id
// ===========================================================================
export interface Community {
  id: string;
  name: string;
  emoji: string;
  tags: string[];
  memberCount: number;
  activeQuests: number;
  description: string;
}
export interface CommunityDetail extends Community {
  members: TeamMember[];
  /** Members ranked by score (community leaderboard). */
  leaderboard: TeamMember[];
  /** Recent posts from community members. */
  posts: FeedPost[];
}

// ===========================================================================
// Teams — POST /api/teams (createTeam)
// ===========================================================================
export interface CreateTeamRequest {
  name: string;
  memberIds?: string[];
}

/** PUT /api/groups/:id — patch a group/community's editable fields. */
export interface UpdateGroupRequest {
  name?: string;
  description?: string;
  avatar?: string;
  /** Category ids the group is about (replaces the full list). */
  interestTags?: string[];
}
/** GET /api/leaderboard/groups -> teams ranked, in a leaderboard-friendly shape. */
export interface GroupLeaderboardEntry {
  id: string;
  name: string;
  memberCount: number;
  totalScore: number;
  rank: number;
  streak: number;
  avatar?: string;
}

// ===========================================================================
// Activities — group plan suggestions (GET /api/activities/discover, vote, book)
// ===========================================================================
export interface ActivityDetails {
  title: string;
  venue: string;
  /** Display date/time, e.g. "Saturday, June 14 · 3:00 PM". */
  date: string;
  /** Per-person price in GBP (0 = free / unknown). */
  price: number;
  image: string;
  bookingUrl: string;
}
export interface Activity extends ActivityDetails {
  id: string;
  /** 0..100 group match score. */
  matchScore: number;
  category: string;
  /** Current vote tally. */
  votes: number;
  /** Whether the requesting user has voted. */
  userHasVoted?: boolean;
  /** Wildcard only: the real activity revealed after the mystery animation. */
  revealedActivity?: ActivityDetails;
}
export interface VoteActivityResponse {
  success: boolean;
  activityId: string;
  votes: number;
  userHasVoted: boolean;
  /** Set when this vote pushed the activity past the win threshold. */
  winnerId?: string;
}
export interface BookActivityResponse {
  success: boolean;
  activityId: string;
  bookingUrl: string;
  /** The calendar event created for the booking. */
  calendarEvent: CalendarEvent;
}

// ===========================================================================
// Calendar — availability grid + scheduled events
// ===========================================================================
export type SlotStatus = "free" | "busy" | "tentative";
export interface CalendarSlot {
  /** "Morning" | "Afternoon" | "Evening". */
  time: string;
  status: SlotStatus;
  label?: string;
}
export interface CalendarDay {
  day: string; // "Mon"
  date: string; // "9 Jun"
  /** How many group members are free this day. */
  freeCount: number;
  slots: CalendarSlot[];
}
/** A concrete scheduled event (a booked activity / plan). */
export interface CalendarEvent {
  id: string;
  teamId?: string;
  title: string;
  /** ISO date (yyyy-mm-dd). */
  date: string;
  /** Display time, e.g. "3:00 PM". */
  time?: string;
  venue?: string;
  /** Source activity id, when created from a booking. */
  activityId?: string;
  /** Emoji / icon for the event. */
  icon?: string;
  /** Google Calendar event link when synced. */
  googleEventUrl?: string;
  createdAt: string;
}
export interface AddCalendarEventRequest {
  teamId?: string;
  title: string;
  date: string;
  time?: string;
  venue?: string;
  activityId?: string;
  icon?: string;
  /** User whose Google Calendar to sync to (optional). */
  userId?: string;
}

// ===========================================================================
// Google Calendar integration — GET /api/integrations/google/*
// ===========================================================================
export interface GoogleCalendarStatus {
  configured: boolean;
  connected: boolean;
  email?: string;
}
export interface GoogleDisconnectResponse {
  success: boolean;
}

// ===========================================================================
// Eventbrite integration — GET /api/integrations/eventbrite/*
// ===========================================================================
export interface EventbriteStatus {
  configured: boolean;
  connected: boolean;
  userId?: string;
  name?: string;
  email?: string;
  error?: string;
}

// ===========================================================================
// Challenges (group-vs-group) — GET /api/challenges, find-opponents, accept
// ===========================================================================
export type ChallengeStatus = "pending" | "active" | "completed";
/** A lightweight member shown participating in a challenge/squad (avatar row). */
export interface ChallengeMember {
  name: string;
  avatar: string;
}
export interface ChallengeGroup {
  id: string;
  name: string;
  avatar: string;
  memberCount: number;
  wins: number;
  losses: number;
  skillLevel: string;
  /** The actual squad members — rendered as a participating-avatars row. */
  members?: ChallengeMember[];
}
export interface Challenge {
  id: string;
  challenger: ChallengeGroup;
  opponent: ChallengeGroup;
  status: ChallengeStatus;
  challengerScore: number;
  opponentScore: number;
  questTitle: string;
  timeRemaining?: string;
  /** Set on completed challenges (from the challenger's perspective). */
  result?: "win" | "loss";
}
export interface FindOpponentsResponse {
  opponent: ChallengeGroup;
}
export interface AcceptChallengeResponse {
  success: boolean;
  challenge: Challenge;
}

// ===========================================================================
// Quest accept — POST /api/quests/:id/accept
// ===========================================================================
export interface AcceptQuestResponse {
  success: boolean;
  quest: Quest | null;
}
