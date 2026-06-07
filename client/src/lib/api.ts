// QuestMix — Typed REST API client.
// Thin, fully-typed fetch wrapper the React app imports instead of MOCK_* data.
// Every function maps 1:1 to a route in the server REST table (all under /api).
// In dev, Vite proxies "/api" + "/uploads" to the Express backend (see vite.config.ts),
// so API_BASE is empty by default; set VITE_API_URL to point at a remote backend.
//
// Conventions:
//  - fetchJson<T> sets JSON headers (unless the body is FormData) and throws an
//    Error carrying the server's ApiError.error message (or an HTTP fallback).
//  - Image-bearing endpoints (validate / complete) send multipart when a File is
//    supplied, otherwise JSON.
//  - All domain/DTO types come from the shared contract — never from server files.

import type {
  AcceptChallengeResponse,
  AcceptQuestResponse,
  Activity,
  AddCalendarEventRequest,
  ApiError,
  BookActivityResponse,
  CalendarDay,
  CalendarEvent,
  Challenge,
  CommunityLeaderboardEntry,
  CommunityPost,
  ChatMessage,
  ChatRequest,
  ChatResponse,
  Comment,
  Community,
  CommunityDetail,
  Completion,
  CompleteQuestResponse,
  Conversation,
  CreatePostRequest,
  CreateTeamRequest,
  FeedPost,
  FindOpponentsResponse,
  GenerateCaptionResponse,
  EventbriteStatus,
  GoogleCalendarStatus,
  GoogleDisconnectResponse,
  Group,
  GroupLeaderboardEntry,
  HealthResponse,
  LeaderboardEntry,
  LikeResponse,
  MatchTeammatesRequest,
  MatchTeammatesResponse,
  Message,
  PostsPage,
  Profile,
  Quest,
  QuestStatus,
  QuestTier,
  SendMessageRequest,
  SendMessageResponse,
  Team,
  TeamMember,
  UpdateProfileRequest,
  UpdateGroupRequest,
  FriendUser,
  FollowResponse,
  ValidateProofResponse,
  VoteActivityResponse,
} from "@shared/schema";

// ---------------------------------------------------------------------------
// Base + internal helper
// ---------------------------------------------------------------------------

/** Backend origin. Empty in dev (Vite proxies /api); set VITE_API_URL for remote. */
export const API_BASE: string = import.meta.env.VITE_API_URL || "";

/**
 * Core fetch wrapper. Prefixes API_BASE, attaches JSON headers unless the body
 * is FormData (the browser sets the multipart boundary itself), and on a non-OK
 * response throws an Error using the server's ApiError.error message when present.
 */
async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && init?.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });

  if (!res.ok) {
    let message = `Request failed: ${res.status} ${res.statusText}`;
    try {
      const data = (await res.json()) as ApiError;
      if (data && typeof data.error === "string" && data.error) {
        message = data.detail ? `${data.error}: ${data.detail}` : data.error;
      }
    } catch {
      /* response had no JSON body — keep the HTTP status message */
    }
    throw new Error(message);
  }

  // 204 / empty bodies: return undefined cast to T.
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Build a query string from a filter object, skipping undefined/empty values. */
function qs(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------

/** GET /api/health */
export async function getHealth(): Promise<HealthResponse> {
  return fetchJson<HealthResponse>("/api/health");
}

// ---------------------------------------------------------------------------
// Quests
// ---------------------------------------------------------------------------

/** GET /api/quests?category&status&tier */
export async function getQuests(filter?: {
  category?: string;
  status?: QuestStatus;
  tier?: QuestTier;
}): Promise<Quest[]> {
  return fetchJson<Quest[]>(
    `/api/quests${qs({
      category: filter?.category,
      status: filter?.status,
      tier: filter?.tier,
    })}`,
  );
}

/** GET /api/quests/:id */
export async function getQuest(id: string): Promise<Quest> {
  return fetchJson<Quest>(`/api/quests/${encodeURIComponent(id)}`);
}

/** POST /api/quests (partial Quest body) */
export async function createQuest(quest: Partial<Quest>): Promise<Quest> {
  return fetchJson<Quest>("/api/quests", {
    method: "POST",
    body: JSON.stringify(quest),
  });
}

/** PATCH /api/quests/:id (partial body) */
export async function updateQuest(
  id: string,
  patch: Partial<Quest>,
): Promise<Quest> {
  return fetchJson<Quest>(`/api/quests/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

/** POST /api/quests/generate (GenerateQuestRequest) -> persisted Quest */
export async function generateQuest(params: {
  interests: string[];
  location?: string;
  difficulty?: string;
  groupSize?: number;
}): Promise<Quest> {
  return fetchJson<Quest>("/api/quests/generate", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

/** POST /api/quests/:questId/caption */
export async function generateCaption(
  questId: string,
  tone?: "hype" | "chill" | "funny" | "proud",
): Promise<GenerateCaptionResponse> {
  return fetchJson<GenerateCaptionResponse>(
    `/api/quests/${encodeURIComponent(questId)}/caption`,
    {
      method: "POST",
      body: JSON.stringify(tone ? { tone } : {}),
    },
  );
}

/**
 * POST /api/quests/:questId/validate.
 * Sends multipart (field "image") when a File is supplied, otherwise JSON.
 */
export async function validateProof(
  questId: string,
  opts: { file?: File; image?: string; imageUrl?: string; userId?: string },
): Promise<ValidateProofResponse> {
  const path = `/api/quests/${encodeURIComponent(questId)}/validate`;
  if (opts.file) {
    const form = new FormData();
    form.append("image", opts.file);
    if (opts.userId) form.append("userId", opts.userId);
    return fetchJson<ValidateProofResponse>(path, {
      method: "POST",
      body: form,
    });
  }
  return fetchJson<ValidateProofResponse>(path, {
    method: "POST",
    body: JSON.stringify({ image: opts.image, imageUrl: opts.imageUrl, userId: opts.userId }),
  });
}

/**
 * POST /api/quests/:questId/complete.
 * Sends multipart (field "image") when a File is supplied, otherwise JSON.
 */
export async function completeQuest(
  questId: string,
  opts: { file?: File; image?: string; imageUrl?: string; userId?: string; caption?: string },
): Promise<CompleteQuestResponse> {
  const path = `/api/quests/${encodeURIComponent(questId)}/complete`;
  if (opts.file) {
    const form = new FormData();
    form.append("image", opts.file);
    if (opts.userId) form.append("userId", opts.userId);
    if (opts.caption) form.append("caption", opts.caption);
    return fetchJson<CompleteQuestResponse>(path, {
      method: "POST",
      body: form,
    });
  }
  return fetchJson<CompleteQuestResponse>(path, {
    method: "POST",
    body: JSON.stringify({
      image: opts.image,
      imageUrl: opts.imageUrl,
      userId: opts.userId,
      caption: opts.caption,
    }),
  });
}

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

/** GET /api/teams */
export async function getTeams(): Promise<Team[]> {
  return fetchJson<Team[]>("/api/teams");
}

/** GET /api/teams/:id */
export async function getTeam(id: string): Promise<Team> {
  return fetchJson<Team>(`/api/teams/${encodeURIComponent(id)}`);
}

/** POST /api/teams/match (MatchTeammatesRequest) */
export async function matchTeammates(
  params: MatchTeammatesRequest,
): Promise<MatchTeammatesResponse> {
  return fetchJson<MatchTeammatesResponse>("/api/teams/match", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

// ---------------------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------------------

/** GET /api/leaderboard/individual */
export async function getIndividualLeaderboard(): Promise<LeaderboardEntry[]> {
  return fetchJson<LeaderboardEntry[]>("/api/leaderboard/individual");
}

/** GET /api/leaderboard/teams */
export async function getTeamLeaderboard(): Promise<Team[]> {
  return fetchJson<Team[]>("/api/leaderboard/teams");
}

/** GET /api/leaderboard/communities */
export async function getCommunityLeaderboard(): Promise<
  CommunityLeaderboardEntry[]
> {
  return fetchJson<CommunityLeaderboardEntry[]>("/api/leaderboard/communities");
}

/** GET /api/leaderboard/weekly-top */
export async function getWeeklyTop(): Promise<LeaderboardEntry | null> {
  return fetchJson<LeaderboardEntry | null>("/api/leaderboard/weekly-top");
}

// ---------------------------------------------------------------------------
// Posts (community feed)
// ---------------------------------------------------------------------------

/** GET /api/posts?page&limit -> returns just the posts array. */
export async function getPosts(params?: {
  page?: number;
  limit?: number;
}): Promise<CommunityPost[]> {
  const page = await getPostsPage(params);
  return page.posts;
}

/** GET /api/posts?page&limit -> the full paginated envelope. */
export async function getPostsPage(params?: {
  page?: number;
  limit?: number;
}): Promise<PostsPage> {
  return fetchJson<PostsPage>(
    `/api/posts${qs({ page: params?.page, limit: params?.limit })}`,
  );
}

/** POST /api/posts (CreatePostRequest) */
export async function createPost(
  req: CreatePostRequest,
): Promise<CommunityPost> {
  return fetchJson<CommunityPost>("/api/posts", {
    method: "POST",
    body: JSON.stringify(req),
  });
}

/** POST /api/posts/:id/like */
export async function likePost(
  id: string,
  userId?: string,
): Promise<LikeResponse> {
  return fetchJson<LikeResponse>(`/api/posts/${encodeURIComponent(id)}/like`, {
    method: "POST",
    body: JSON.stringify(userId ? { userId } : {}),
  });
}

// ---------------------------------------------------------------------------
// Messages / Groups / Chat
// ---------------------------------------------------------------------------

/** GET /api/messages/:groupId — returns enriched ChatMessage[] (also marks read). */
export async function getMessages(
  groupId: string,
  userId?: string,
): Promise<ChatMessage[]> {
  return fetchJson<ChatMessage[]>(
    `/api/messages/${encodeURIComponent(groupId)}${qs({ userId })}`,
  );
}

/** POST /api/messages (SendMessageRequest) */
export async function sendMessage(
  req: SendMessageRequest,
): Promise<SendMessageResponse> {
  return fetchJson<SendMessageResponse>("/api/messages", {
    method: "POST",
    body: JSON.stringify(req),
  });
}

/** GET /api/groups?userId */
export async function getGroups(userId?: string): Promise<Group[]> {
  return fetchJson<Group[]>(`/api/groups${qs({ userId })}`);
}

/** GET /api/groups/:id */
export async function getGroup(id: string): Promise<Group> {
  return fetchJson<Group>(`/api/groups/${encodeURIComponent(id)}`);
}

/** GET /api/groups/:id/members -> everyone in the group. */
export async function getGroupMembers(id: string): Promise<TeamMember[]> {
  return fetchJson<TeamMember[]>(`/api/groups/${encodeURIComponent(id)}/members`);
}

/** PUT /api/groups/:id (UpdateGroupRequest) */
export async function updateGroup(id: string, data: UpdateGroupRequest): Promise<Group> {
  return fetchJson<Group>(`/api/groups/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

/** POST /api/chat (ChatRequest) */
export async function chat(req: ChatRequest): Promise<ChatResponse> {
  return fetchJson<ChatResponse>("/api/chat", {
    method: "POST",
    body: JSON.stringify(req),
  });
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

/** GET /api/users */
export async function getUsers(): Promise<TeamMember[]> {
  return fetchJson<TeamMember[]>("/api/users");
}

/** GET /api/users/:id */
export async function getUser(id: string): Promise<TeamMember> {
  return fetchJson<TeamMember>(`/api/users/${encodeURIComponent(id)}`);
}

/** GET /api/users/:id/completions */
export async function getUserCompletions(id: string): Promise<Completion[]> {
  return fetchJson<Completion[]>(
    `/api/users/${encodeURIComponent(id)}/completions`,
  );
}

// ---------------------------------------------------------------------------
// Friends / follows
// ---------------------------------------------------------------------------

/** GET /api/users/:id/friends -> everyone with follow state + mutual interests. */
export async function getFriends(viewerId = "u1"): Promise<FriendUser[]> {
  return fetchJson<FriendUser[]>(`/api/users/${encodeURIComponent(viewerId)}/friends`);
}

/** GET /api/users/:id/following */
export async function getFollowing(userId = "u1"): Promise<TeamMember[]> {
  return fetchJson<TeamMember[]>(`/api/users/${encodeURIComponent(userId)}/following`);
}

/** GET /api/users/:id/followers */
export async function getFollowers(userId = "u1"): Promise<TeamMember[]> {
  return fetchJson<TeamMember[]>(`/api/users/${encodeURIComponent(userId)}/followers`);
}

/** POST /api/users/:id/follow — viewer follows targetId. */
export async function followUser(targetId: string, viewerId = "u1"): Promise<FollowResponse> {
  return fetchJson<FollowResponse>(`/api/users/${encodeURIComponent(targetId)}/follow`, {
    method: "POST",
    body: JSON.stringify({ viewerId }),
  });
}

/** DELETE /api/users/:id/follow — viewer unfollows targetId. */
export async function unfollowUser(targetId: string, viewerId = "u1"): Promise<FollowResponse> {
  return fetchJson<FollowResponse>(`/api/users/${encodeURIComponent(targetId)}/follow`, {
    method: "DELETE",
    body: JSON.stringify({ viewerId }),
  });
}

// ---------------------------------------------------------------------------
// Profile (the "logged-in" user)
// ---------------------------------------------------------------------------

/** GET /api/profile */
export async function getProfile(): Promise<Profile> {
  return fetchJson<Profile>("/api/profile");
}

/** PUT /api/profile */
export async function updateProfile(data: UpdateProfileRequest): Promise<Profile> {
  return fetchJson<Profile>("/api/profile", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

// ---------------------------------------------------------------------------
// Quests — accept
// ---------------------------------------------------------------------------

/** POST /api/quests/:id/accept */
export async function acceptQuest(questId: string): Promise<AcceptQuestResponse> {
  return fetchJson<AcceptQuestResponse>(
    `/api/quests/${encodeURIComponent(questId)}/accept`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

// ---------------------------------------------------------------------------
// Feed (enriched community posts) + comments
// ---------------------------------------------------------------------------

/** GET /api/feed -> flat, enriched FeedPost[] (newest first). */
export async function getFeed(params?: {
  page?: number;
  limit?: number;
}): Promise<FeedPost[]> {
  return fetchJson<FeedPost[]>(`/api/feed${qs({ page: params?.page, limit: params?.limit })}`);
}

/** GET /api/posts/:id/comments */
export async function getComments(postId: string): Promise<Comment[]> {
  return fetchJson<Comment[]>(`/api/posts/${encodeURIComponent(postId)}/comments`);
}

/** POST /api/posts/:id/comment */
export async function commentOnPost(
  postId: string,
  text: string,
  userId?: string,
): Promise<Comment> {
  return fetchJson<Comment>(`/api/posts/${encodeURIComponent(postId)}/comment`, {
    method: "POST",
    body: JSON.stringify({ text, userId }),
  });
}

// ---------------------------------------------------------------------------
// Conversations (chat inbox)
// ---------------------------------------------------------------------------

/** GET /api/conversations?userId */
export async function getConversations(userId?: string): Promise<Conversation[]> {
  return fetchJson<Conversation[]>(`/api/conversations${qs({ userId })}`);
}

/** POST /api/conversations/:id/read */
export async function markConversationRead(
  conversationId: string,
  userId?: string,
): Promise<{ success: boolean }> {
  return fetchJson<{ success: boolean }>(
    `/api/conversations/${encodeURIComponent(conversationId)}/read`,
    { method: "POST", body: JSON.stringify(userId ? { userId } : {}) },
  );
}

// ---------------------------------------------------------------------------
// Communities
// ---------------------------------------------------------------------------

/** GET /api/communities */
export async function getCommunities(): Promise<Community[]> {
  return fetchJson<Community[]>("/api/communities");
}

/** GET /api/communities/:id */
export async function getCommunityById(id: string): Promise<CommunityDetail> {
  return fetchJson<CommunityDetail>(`/api/communities/${encodeURIComponent(id)}`);
}

/** POST /api/communities/:id/join */
export async function joinCommunity(
  id: string,
  userId?: string,
): Promise<{ success: boolean; joined: boolean }> {
  return fetchJson<{ success: boolean; joined: boolean }>(
    `/api/communities/${encodeURIComponent(id)}/join`,
    { method: "POST", body: JSON.stringify(userId ? { userId } : {}) },
  );
}

// ---------------------------------------------------------------------------
// Teams — create
// ---------------------------------------------------------------------------

/** POST /api/teams (CreateTeamRequest) */
export async function createTeam(data: CreateTeamRequest): Promise<Team> {
  return fetchJson<Team>("/api/teams", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

// ---------------------------------------------------------------------------
// Leaderboard — timeframe + groups
// ---------------------------------------------------------------------------

/** GET /api/leaderboard?timeframe=weekly|daily|all-time */
export async function getLeaderboard(timeframe?: string): Promise<LeaderboardEntry[]> {
  return fetchJson<LeaderboardEntry[]>(`/api/leaderboard${qs({ timeframe })}`);
}

/** GET /api/leaderboard/groups */
export async function getGroupLeaderboard(): Promise<GroupLeaderboardEntry[]> {
  return fetchJson<GroupLeaderboardEntry[]>("/api/leaderboard/groups");
}

// ---------------------------------------------------------------------------
// Activities
// ---------------------------------------------------------------------------

/** GET /api/activities/discover?groupId&wildcard */
export async function discoverActivities(
  groupId?: string,
  options?: { wildcard?: boolean },
): Promise<Activity[]> {
  return fetchJson<Activity[]>(
    `/api/activities/discover${qs({
      groupId,
      wildcard: options?.wildcard ? "1" : undefined,
    })}`,
  );
}

/** GET /api/integrations/eventbrite/status */
export async function getEventbriteStatus(): Promise<EventbriteStatus> {
  return fetchJson<EventbriteStatus>("/api/integrations/eventbrite/status");
}

/** POST /api/activities/:id/vote */
export async function voteActivity(
  activityId: string,
  userId?: string,
): Promise<VoteActivityResponse> {
  return fetchJson<VoteActivityResponse>(
    `/api/activities/${encodeURIComponent(activityId)}/vote`,
    { method: "POST", body: JSON.stringify(userId ? { userId } : {}) },
  );
}

/** POST /api/activities/:id/book */
export async function bookActivity(
  activityId: string,
  teamId?: string,
): Promise<BookActivityResponse> {
  return fetchJson<BookActivityResponse>(
    `/api/activities/${encodeURIComponent(activityId)}/book`,
    { method: "POST", body: JSON.stringify(teamId ? { teamId } : {}) },
  );
}

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

/** GET /api/calendar/events?teamId */
export async function getCalendarEvents(teamId?: string): Promise<CalendarEvent[]> {
  return fetchJson<CalendarEvent[]>(`/api/calendar/events${qs({ teamId })}`);
}

/** POST /api/calendar/events */
export async function addCalendarEvent(data: AddCalendarEventRequest): Promise<CalendarEvent> {
  return fetchJson<CalendarEvent>("/api/calendar/events", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/** GET /api/calendar/availability?teamId -> the week grid the Calendar page renders. */
export async function getCalendarAvailability(teamId?: string): Promise<CalendarDay[]> {
  return fetchJson<CalendarDay[]>(`/api/calendar/availability${qs({ teamId })}`);
}

// ---------------------------------------------------------------------------
// Google Calendar integration
// ---------------------------------------------------------------------------

/** GET /api/integrations/google/status?userId */
export async function getGoogleStatus(userId?: string): Promise<GoogleCalendarStatus> {
  return fetchJson<GoogleCalendarStatus>(`/api/integrations/google/status${qs({ userId })}`);
}

/** Redirect the browser to Google OAuth (full-page navigation). */
export function connectGoogle(userId?: string): void {
  const q = userId ? `?userId=${encodeURIComponent(userId)}` : "";
  window.location.href = `${API_BASE}/api/integrations/google/connect${q}`;
}

/** POST /api/integrations/google/disconnect */
export async function disconnectGoogle(userId?: string): Promise<GoogleDisconnectResponse> {
  return fetchJson<GoogleDisconnectResponse>("/api/integrations/google/disconnect", {
    method: "POST",
    body: JSON.stringify(userId ? { userId } : {}),
  });
}

// ---------------------------------------------------------------------------
// Challenges
// ---------------------------------------------------------------------------

/** GET /api/challenges -> active + pending. */
export async function getChallenges(): Promise<Challenge[]> {
  return fetchJson<Challenge[]>("/api/challenges");
}

/** GET /api/challenges/history -> completed. */
export async function getChallengeHistory(): Promise<Challenge[]> {
  return fetchJson<Challenge[]>("/api/challenges/history");
}

/** GET /api/challenges/find-opponents?groupId */
export async function findOpponents(groupId?: string): Promise<FindOpponentsResponse> {
  return fetchJson<FindOpponentsResponse>(`/api/challenges/find-opponents${qs({ groupId })}`);
}

/** POST /api/challenges/:id/accept (id = challenge id OR opponent group id). */
export async function acceptChallenge(challengeId: string): Promise<AcceptChallengeResponse> {
  return fetchJson<AcceptChallengeResponse>(
    `/api/challenges/${encodeURIComponent(challengeId)}/accept`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

/** GET /api/challenges/:id -> the challenge (its current status/scores). */
export async function getChallengeStatus(challengeId: string): Promise<Challenge> {
  return fetchJson<Challenge>(`/api/challenges/${encodeURIComponent(challengeId)}`);
}

// ---------------------------------------------------------------------------
// Aggregate `api` object
// ---------------------------------------------------------------------------
// A single namespaced surface so pages can `import { api } from "@/lib/api"` and
// call `api.getProfile()`, `api.getFeed()`, … Every method maps 1:1 to one of
// the typed helpers above (the named exports remain available individually too).

export const api = {
  // meta
  getHealth,
  // auth / profile
  getProfile,
  updateProfile,
  // quests
  getQuests,
  getQuestById: getQuest,
  getQuest,
  createQuest,
  updateQuest,
  generateQuest,
  generateCaption,
  acceptQuest,
  /** Validate proof. Pass a File, an image URL/data URL, or the full opts object. */
  validateProof: (questId: string, proof?: File | string | { file?: File; image?: string; imageUrl?: string; userId?: string }) =>
    validateProof(
      questId,
      proof instanceof File
        ? { file: proof }
        : typeof proof === "string" && proof.startsWith("data:image/")
          ? { image: proof }
          : typeof proof === "string"
            ? { imageUrl: proof }
            : proof ?? {},
    ),
  /** Complete a quest. Pass a File, an image URL/data URL, or the full opts object. */
  completeQuest: (
    questId: string,
    proof?: File | string | { file?: File; image?: string; imageUrl?: string; userId?: string; caption?: string },
  ) =>
    completeQuest(
      questId,
      proof instanceof File
        ? { file: proof }
        : typeof proof === "string" && proof.startsWith("data:image/")
          ? { image: proof }
          : typeof proof === "string"
            ? { imageUrl: proof }
            : proof ?? {},
    ),
  // feed / the mix
  getFeed,
  getPosts,
  getPostsPage,
  createPost,
  likePost,
  getComments,
  commentOnPost,
  // chat / messages
  getConversations,
  markConversationRead,
  getMessages,
  sendMessage: (conversationId: string, content: string, opts?: { senderId?: string; aiAssist?: boolean }) =>
    sendMessage({
      senderId: opts?.senderId ?? "u1",
      groupId: conversationId,
      content,
      aiAssist: opts?.aiAssist,
    }),
  getCommunities,
  getCommunityById,
  joinCommunity,
  getGroups,
  getGroup,
  getGroupMembers,
  updateGroup,
  chat,
  // teams / groups
  getTeams,
  getTeamById: getTeam,
  getTeam,
  createTeam,
  matchTeammates,
  // leaderboard
  getLeaderboard,
  getGroupLeaderboard,
  getIndividualLeaderboard,
  getTeamLeaderboard,
  getCommunityLeaderboard,
  getWeeklyTop,
  // activities
  discoverActivities,
  voteActivity,
  bookActivity,
  // calendar
  getCalendarEvents,
  addCalendarEvent,
  getCalendarAvailability,
  getGoogleStatus,
  connectGoogle,
  disconnectGoogle,
  // challenges
  getChallenges,
  getChallengeHistory,
  findOpponents,
  acceptChallenge,
  getChallengeStatus,
  // users
  getUsers,
  getUser,
  getUserCompletions,
  // friends / follows
  getFriends,
  getFollowing,
  getFollowers,
  followUser,
  unfollowUser,
};

export type Api = typeof api;
export default api;
