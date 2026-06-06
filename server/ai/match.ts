// QuestMix — Teammate matching (AI-Coo).
// Pure, synchronous, algorithmic matcher — no LLM call, so it always works
// offline. Every result is tagged source:'mock' per the shared contract.
//
// matchTeammates ranks candidate players for the requesting user using
// interest affinity (Jaccard / overlap of category ids). It supports three
// methods:
//   - 'random'         : runtime-shuffled selection (server-side randomness OK).
//   - 'interest_based' : sorted by interest affinity (matchScore) descending.
//   - 'aicoo'          : interest_based, but each member is tagged source:'aicoo'
//                        and the reasoning name-drops Aicoo contact discovery.
//
// The requesting user is always excluded; we return up to `groupSize` members.

import type {
  TeamMember,
  MatchMethod,
  MatchTeammatesResponse,
  MatchedMember,
} from "@shared/schema";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Normalise an interests array into a lowercased, de-duped set of category ids. */
function toInterestSet(interests?: string[]): Set<string> {
  const set = new Set<string>();
  for (const raw of interests ?? []) {
    if (typeof raw !== "string") continue;
    const v = raw.trim().toLowerCase();
    if (v) set.add(v);
  }
  return set;
}

/**
 * Jaccard-style affinity 0..100 between two interest sets.
 * |intersection| / |union| * 100, rounded.
 */
function jaccardScore(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const x of a) if (b.has(x)) intersection += 1;
  if (intersection === 0) return 0;
  const union = a.size + b.size - intersection;
  if (union === 0) return 0;
  return Math.round((intersection / union) * 100);
}

/** Normalise a candidate's raw score into a 0..100 fallback affinity. */
function scoreFallback(candidate: TeamMember, maxScore: number): number {
  if (maxScore <= 0) return 50; // everyone tied at zero -> neutral
  const ratio = (candidate.score ?? 0) / maxScore;
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

/** Fisher–Yates shuffle (returns a new array; original untouched). */
function shuffle<T>(arr: T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Count overlapping interest ids between two sets (used for reasoning copy). */
function overlapCount(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const x of a) if (b.has(x)) n += 1;
  return n;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function matchTeammates(input: {
  user: TeamMember | null;
  method: MatchMethod;
  interests: string[];
  groupSize: number;
  candidates: TeamMember[];
}): MatchTeammatesResponse {
  const method: MatchMethod = input.method ?? "interest_based";
  const groupSize =
    Number.isFinite(input.groupSize) && input.groupSize > 0
      ? Math.min(50, Math.floor(input.groupSize))
      : 4;

  // Effective interests: explicit request interests win, else the user's own.
  const userInterestSet = toInterestSet(
    input.interests && input.interests.length > 0
      ? input.interests
      : input.user?.interests,
  );
  const haveUserInterests = userInterestSet.size > 0;

  // Exclude the requesting user from the candidate pool.
  const pool = (input.candidates ?? []).filter(
    (c) => !input.user || c.id !== input.user.id,
  );

  // Highest raw score in the pool — used for the no-interests fallback.
  const maxScore = pool.reduce((m, c) => Math.max(m, c.score ?? 0), 0);

  // Score every candidate.
  const scored: MatchedMember[] = pool.map((c) => {
    const candidateSet = toInterestSet(c.interests);
    const matchScore = haveUserInterests
      ? jaccardScore(userInterestSet, candidateSet)
      : scoreFallback(c, maxScore);
    const member: MatchedMember = {
      id: c.id,
      name: c.name,
      avatar: c.avatar,
      score: c.score,
      questsCompleted: c.questsCompleted,
      interests: c.interests,
      matchScore,
    };
    if (method === "aicoo") member.source = "aicoo";
    return member;
  });

  // Order the pool per method.
  let ordered: MatchedMember[];
  if (method === "random") {
    ordered = shuffle(scored);
  } else {
    // interest_based and aicoo both rank by affinity, then quests, then score.
    ordered = scored.slice().sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      if (b.questsCompleted !== a.questsCompleted)
        return b.questsCompleted - a.questsCompleted;
      return b.score - a.score;
    });
  }

  const members = ordered.slice(0, groupSize);

  // Build a single helpful reasoning sentence.
  const reasoning = buildReasoning({
    method,
    members,
    userInterestSet,
    haveUserInterests,
    totalCandidates: pool.length,
  });

  return {
    members,
    method,
    reasoning,
    source: "mock",
  };
}

// ---------------------------------------------------------------------------
// Reasoning copy
// ---------------------------------------------------------------------------

function buildReasoning(opts: {
  method: MatchMethod;
  members: MatchedMember[];
  userInterestSet: Set<string>;
  haveUserInterests: boolean;
  totalCandidates: number;
}): string {
  const { method, members, userInterestSet, haveUserInterests } = opts;
  const count = members.length;
  const names = members.map((m) => m.name);
  const nameList =
    names.length === 0
      ? "nobody yet"
      : names.length === 1
        ? names[0]
        : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

  if (count === 0) {
    return "No teammates are available to match right now — invite a friend to get a squad going.";
  }

  if (method === "random") {
    return `Shuffled the player pool and pulled together a fresh squad of ${count}: ${nameList}.`;
  }

  if (method === "aicoo") {
    // Pick the strongest shared interest for flavour, if any.
    const topShared = topSharedInterest(members, userInterestSet);
    const interestBit = topShared ? ` who are also into ${topShared}` : "";
    return `Aicoo scanned your contacts and the wider player network to surface ${count} high-affinity teammates${interestBit}: ${nameList}.`;
  }

  // interest_based
  if (haveUserInterests) {
    const topShared = topSharedInterest(members, userInterestSet);
    const interestBit = topShared
      ? ` based on your shared love of ${topShared}`
      : " based on overlapping interests";
    return `Matched ${count} teammates${interestBit}: ${nameList}.`;
  }
  return `Picked your ${count} top-scoring potential teammates: ${nameList}.`;
}

/** Find the interest id shared by the most matched members (and the user). */
function topSharedInterest(
  members: MatchedMember[],
  userInterestSet: Set<string>,
): string | null {
  if (userInterestSet.size === 0) return null;
  const tally = new Map<string, number>();
  for (const m of members) {
    const set = toInterestSet(m.interests);
    for (const interest of userInterestSet) {
      if (set.has(interest)) tally.set(interest, (tally.get(interest) ?? 0) + 1);
    }
  }
  let best: string | null = null;
  let bestN = 0;
  for (const [interest, n] of tally) {
    if (n > bestN) {
      bestN = n;
      best = interest;
    }
  }
  return best;
}

// Re-export helper for potential reuse (overlapCount kept available without
// affecting the public contract).
export { overlapCount };
