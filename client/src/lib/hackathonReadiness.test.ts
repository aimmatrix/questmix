import { describe, expect, it } from "vitest";
import {
  buildQuestGenerationRequest,
  buildVerifiedPostPayload,
  getAiSourceLabel,
} from "./hackathonReadiness";

describe("buildQuestGenerationRequest", () => {
  it("uses selected interests and pins generation to London", () => {
    expect(buildQuestGenerationRequest(["food", "football"])).toEqual({
      interests: ["food", "football"],
      location: "London",
    });
  });

  it("uses a social exploration default when no interests are selected", () => {
    expect(buildQuestGenerationRequest([])).toEqual({
      interests: ["explore", "social"],
      location: "London",
    });
  });
});

describe("getAiSourceLabel", () => {
  it("labels live model responses differently from deterministic fallback responses", () => {
    expect(getAiSourceLabel("ai")).toBe("Live AI");
    expect(getAiSourceLabel("mock")).toBe("Demo AI fallback");
    expect(getAiSourceLabel(undefined)).toBe("AI checked");
  });
});

describe("buildVerifiedPostPayload", () => {
  it("carries validation metadata and user sharing choices into the post payload", () => {
    expect(
      buildVerifiedPostPayload({
        authorId: "u1",
        completionId: "completion-1",
        questTitle: "Borough Market Taste Test",
        imageUrl: "/uploads/proof.jpg",
        caption: "Just completed Borough Market Taste Test!",
        tier: "silver",
        confidenceScore: 92,
        pointsEarned: 45,
        includeAiBadge: true,
        includePoints: false,
      }),
    ).toEqual({
      authorId: "u1",
      completionId: "completion-1",
      questTitle: "Borough Market Taste Test",
      imageUrl: "/uploads/proof.jpg",
      caption: "Just completed Borough Market Taste Test!",
      tier: "silver",
      postType: "quest_completion",
      confidenceScore: 92,
      pointsEarned: 45,
      aiVerified: true,
      showAiBadge: true,
      showPoints: false,
    });
  });
});
