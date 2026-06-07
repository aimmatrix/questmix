import { describe, expect, it } from "vitest";
import {
  participantsFromChallenge,
  resolveLiveSessionSource,
} from "./liveQuestSession";
import type { Challenge } from "@shared/schema";

describe("live quest session source", () => {
  it("loads challenge ids from the challenge API instead of the team API", () => {
    expect(resolveLiveSessionSource("?challengeId=ch1", null, "t1")).toEqual({
      kind: "challenge",
      id: "ch1",
    });
  });

  it("keeps the no-challenge path on the default team session", () => {
    expect(resolveLiveSessionSource("", null, "t1")).toEqual({
      kind: "team",
      id: "t1",
    });
  });

  it("understands legacy VS-flow opponent group references", () => {
    expect(resolveLiveSessionSource("", "ch-o1", "t1")).toEqual({
      kind: "challengeGroup",
      id: "o1",
    });
  });
});

describe("challenge live participants", () => {
  it("builds participants from both challenge squads", () => {
    const challenge: Challenge = {
      id: "ch1",
      challenger: {
        id: "cg_me",
        name: "London Legends",
        avatar: "🏆",
        memberCount: 2,
        wins: 12,
        losses: 3,
        skillLevel: "Gold III",
        members: [
          { name: "ammad_k", avatar: "🧑‍💻" },
          { name: "priya.creates", avatar: "👩‍🎨" },
        ],
      },
      opponent: {
        id: "o1",
        name: "Shoreditch Squad",
        avatar: "🔥",
        memberCount: 1,
        wins: 9,
        losses: 5,
        skillLevel: "Gold II",
        members: [{ name: "marcusldn", avatar: "🧑‍🏫" }],
      },
      status: "active",
      challengerScore: 240,
      opponentScore: 180,
      questTitle: "Weekend Quest Sprint",
    };

    expect(participantsFromChallenge(challenge)).toEqual([
      { id: "cg_me-0", name: "ammad_k", avatar: "🧑‍💻", score: 0 },
      { id: "cg_me-1", name: "priya.creates", avatar: "👩‍🎨", score: 0 },
      { id: "o1-0", name: "marcusldn", avatar: "🧑‍🏫", score: 0 },
    ]);
  });
});
