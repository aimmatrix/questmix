import type { Challenge, ChallengeGroup } from "@shared/schema";
import type { LiveParticipant } from "@/lib/data";

export type LiveSessionSource =
  | { kind: "team"; id: string }
  | { kind: "challenge"; id: string }
  | { kind: "challengeGroup"; id: string };

export function resolveLiveSessionSource(
  search: string,
  storedChallenge: string | null,
  fallbackTeamId: string,
): LiveSessionSource {
  const params = new URLSearchParams(search);
  const raw = params.get("challengeId") ?? storedChallenge;

  if (!raw) {
    return { kind: "team", id: fallbackTeamId };
  }

  if (raw.startsWith("ch-")) {
    return { kind: "challengeGroup", id: raw.replace(/^ch-/, "") };
  }

  return { kind: "challenge", id: raw };
}

function groupParticipants(group: ChallengeGroup): LiveParticipant[] {
  const members =
    group.members && group.members.length > 0
      ? group.members
      : Array.from({ length: Math.max(1, group.memberCount || 1) }, () => ({
          name: "Squad member",
          avatar: "👤",
        }));

  return members.map((member, index) => ({
    id: `${group.id}-${index}`,
    name: member.name,
    avatar: member.avatar,
    score: 0,
  }));
}

export function participantsFromChallenge(challenge: Challenge): LiveParticipant[] {
  return [
    ...groupParticipants(challenge.challenger),
    ...groupParticipants(challenge.opponent),
  ];
}
