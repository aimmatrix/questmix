import type { AiSource, CreatePostRequest, QuestTier } from "@shared/schema";

export function buildQuestGenerationRequest(selectedInterests: string[]) {
  return {
    interests: selectedInterests.length > 0 ? selectedInterests : ["explore", "social"],
    location: "London",
  };
}

export function getAiSourceLabel(source?: AiSource): string {
  if (source === "ai") return "Live AI";
  if (source === "mock") return "Demo AI fallback";
  return "AI checked";
}

export function buildVerifiedPostPayload({
  authorId,
  completionId,
  questTitle,
  imageUrl,
  caption,
  tier,
  confidenceScore,
  pointsEarned,
  includeAiBadge,
  includePoints,
}: {
  authorId: string;
  completionId: string;
  questTitle: string;
  imageUrl?: string;
  caption: string;
  tier: QuestTier;
  confidenceScore: number | null;
  pointsEarned: number;
  includeAiBadge: boolean;
  includePoints: boolean;
}): CreatePostRequest {
  return {
    authorId,
    completionId,
    questTitle,
    imageUrl,
    caption,
    tier,
    postType: "quest_completion",
    confidenceScore: confidenceScore ?? undefined,
    pointsEarned,
    aiVerified: includeAiBadge,
    showAiBadge: includeAiBadge,
    showPoints: includePoints,
  };
}
