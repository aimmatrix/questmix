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
  ApiError,
  CommunityLeaderboardEntry,
  CommunityPost,
  ChatRequest,
  ChatResponse,
  Completion,
  CompleteQuestResponse,
  CreatePostRequest,
  GenerateCaptionResponse,
  Group,
  HealthResponse,
  LeaderboardEntry,
  LikeResponse,
  MatchTeammatesRequest,
  MatchTeammatesResponse,
  Message,
  PostsPage,
  Quest,
  QuestStatus,
  QuestTier,
  SendMessageRequest,
  SendMessageResponse,
  Team,
  TeamMember,
  ValidateProofResponse,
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
  opts: { file?: File; imageUrl?: string; userId?: string },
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
    body: JSON.stringify({ imageUrl: opts.imageUrl, userId: opts.userId }),
  });
}

/**
 * POST /api/quests/:questId/complete.
 * Sends multipart (field "image") when a File is supplied, otherwise JSON.
 */
export async function completeQuest(
  questId: string,
  opts: { file?: File; imageUrl?: string; userId?: string; caption?: string },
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

/** GET /api/messages/:groupId */
export async function getMessages(groupId: string): Promise<Message[]> {
  return fetchJson<Message[]>(
    `/api/messages/${encodeURIComponent(groupId)}`,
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
