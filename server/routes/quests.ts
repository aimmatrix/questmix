// QuestMix — /quests REST routes.
//
// Implements every /quests endpoint from the shared CONTRACT route table:
//   GET    /                     list quests (filter by category/status/tier)
//   GET    /:id                  fetch one quest (404 if missing)
//   POST   /                     create a quest from a partial body
//   PATCH  /:id                  update a quest's status / completed_by
//   POST   /generate             AI-generate + persist one quest
//   POST   /:questId/caption     AI caption for a quest
//   POST   /:questId/validate    validate proof image (multipart OR JSON)
//   POST   /:questId/complete    validate + award points (multipart OR JSON)
//
// Image handling: validate/complete accept EITHER a multipart upload (field
// "image", saved to disk -> public URL + data URL for vision) OR a JSON body
// with { image: data URL } / { imageUrl }. Every AI call degrades gracefully inside the AI modules,
// so these handlers never depend on a live provider. Handlers are wrapped in
// try/catch returning 500 { error } and 404 { error } for missing entities.

import express, { type Request, type Response, type Router } from "express";
import {
  listQuests,
  getQuest,
  insertQuest,
  setQuestStatus,
  addCompletedBy,
  addUserScore,
  incUserQuests,
  getUser,
  getUserTeams,
  addTeamScore,
  recomputeTeamRanks,
  insertCompletion,
} from "../db";
import { upload, publicUploadUrl, fileToDataUrl } from "../upload";
import { generateQuests } from "../ai/quests";
import { validateProof } from "../ai/validate";
import { generateCaption } from "../ai/caption";
import type {
  Quest,
  QuestStatus,
  QuestTier,
  ProofType,
  GenerateQuestRequest,
  GenerateCaptionRequest,
  ValidateProofResponse,
  CompleteQuestResponse,
  AcceptQuestResponse,
} from "@shared/schema";

export const questsRouter: Router = express.Router();

const DEFAULT_USER_ID = "u1";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolve the uploaded multer file (if any) on a request. */
function reqFile(req: Request): { path: string; filename: string } | undefined {
  return (req as any).file;
}

/**
 * Resolve proof image inputs for validate/complete from EITHER a multipart
 * upload (field "image") OR a JSON body { image: data URL } / { imageUrl }.
 * Returns the public URL to persist and a model-readable image input.
 */
function resolveProofImage(req: Request): {
  proofImageUrl?: string;
  imageDataUrl?: string;
  imageUrl?: string;
} {
  const file = reqFile(req);
  if (file) {
    return {
      proofImageUrl: publicUploadUrl(file.filename),
      imageDataUrl: fileToDataUrl(file.path),
    };
  }
  const bodyImage =
    typeof req.body?.image === "string" && req.body.image.trim()
      ? String(req.body.image).trim()
      : undefined;
  if (bodyImage?.startsWith("data:image/")) {
    return { imageDataUrl: bodyImage };
  }

  const bodyImageUrl =
    typeof req.body?.imageUrl === "string" && req.body.imageUrl.trim()
      ? String(req.body.imageUrl).trim()
      : bodyImage;
  return { proofImageUrl: bodyImageUrl, imageUrl: bodyImageUrl };
}

/** Map a caption tone string from the body into the allowed union (or undefined). */
function coerceTone(
  raw: unknown,
): "hype" | "chill" | "funny" | "proud" | undefined {
  const t = typeof raw === "string" ? raw.toLowerCase().trim() : "";
  return t === "hype" || t === "chill" || t === "funny" || t === "proud"
    ? (t as "hype" | "chill" | "funny" | "proud")
    : undefined;
}

// ---------------------------------------------------------------------------
// GET /quests — list (optional ?category & ?status & ?tier)
// ---------------------------------------------------------------------------
questsRouter.get("/", (req: Request, res: Response) => {
  try {
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const tier = typeof req.query.tier === "string" ? req.query.tier : undefined;
    const quests = listQuests({ category, status, tier });
    res.json(quests);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// POST /quests/generate — AI generate + PERSIST one quest, return bare Quest
// (defined BEFORE GET /:id so "generate" is never matched as an :id)
// ---------------------------------------------------------------------------
questsRouter.post("/generate", async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as GenerateQuestRequest;
    const genReq: GenerateQuestRequest = {
      interests: Array.isArray(body.interests) ? body.interests.map(String) : [],
      location: typeof body.location === "string" ? body.location : undefined,
      difficulty: body.difficulty,
      groupSize: typeof body.groupSize === "number" ? body.groupSize : undefined,
      userId: typeof body.userId === "string" ? body.userId : undefined,
    };

    const result = await generateQuests(genReq);
    const first = result.quests[0];
    if (!first) {
      res.status(500).json({ error: "Quest generation produced no quests" });
      return;
    }

    // Persist the generated quest (aiGenerated true, status available) and
    // return the bare persisted Quest per the contract.
    const persisted = insertQuest({
      id: first.id,
      title: first.title,
      description: first.description,
      category: first.category,
      tier: first.tier,
      points: first.points,
      location: first.location,
      timeLimit: first.timeLimit,
      proof: first.proof,
      status: "available",
      icon: first.icon,
      aiGenerated: true,
    });
    res.json(persisted);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// POST /quests — create from a partial body
// ---------------------------------------------------------------------------
questsRouter.post("/", (req: Request, res: Response) => {
  try {
    const b = (req.body ?? {}) as Partial<Quest>;
    if (!b.title || !b.description || !b.category || !b.tier || typeof b.points !== "number" || !b.proof) {
      res.status(400).json({
        error: "Missing required quest fields (title, description, category, tier, points, proof)",
      });
      return;
    }
    const quest = insertQuest({
      id: b.id,
      title: b.title,
      description: b.description,
      category: b.category,
      tier: b.tier as QuestTier,
      points: b.points,
      location: b.location,
      timeLimit: b.timeLimit,
      proof: b.proof as ProofType,
      status: (b.status as QuestStatus) ?? "available",
      icon: b.icon,
      completedBy: b.completedBy,
      aiGenerated: b.aiGenerated,
    });
    res.json(quest);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// POST /quests/:questId/caption — AI caption (body optional)
// ---------------------------------------------------------------------------
questsRouter.post("/:questId/caption", async (req: Request, res: Response) => {
  try {
    const quest = getQuest(req.params.questId);
    if (!quest) {
      res.status(404).json({ error: "Quest not found" });
      return;
    }
    const b = (req.body ?? {}) as GenerateCaptionRequest;
    const questTitle =
      typeof b.questTitle === "string" && b.questTitle.trim() ? b.questTitle.trim() : quest.title;
    const userName = typeof b.userId === "string" ? getUser(b.userId)?.name : undefined;

    const caption = await generateCaption({
      questTitle,
      tone: coerceTone(b.tone),
      userName,
    });
    res.json(caption);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// POST /quests/:questId/validate — validate proof (multipart OR JSON)
// ---------------------------------------------------------------------------
questsRouter.post(
  "/:questId/validate",
  upload.single("image"),
  async (req: Request, res: Response) => {
    try {
      const quest = getQuest(req.params.questId);
      if (!quest) {
        res.status(404).json({ error: "Quest not found" });
        return;
      }

      const { proofImageUrl, imageDataUrl, imageUrl } = resolveProofImage(req);

      const validation = await validateProof({ quest, imageDataUrl, imageUrl });

      const userId =
        typeof req.body?.userId === "string" && req.body.userId.trim()
          ? String(req.body.userId).trim()
          : DEFAULT_USER_ID;
      const userName = getUser(userId)?.name;
      const suggested = await generateCaption({ questTitle: quest.title, userName });

      const response: ValidateProofResponse = {
        valid: validation.valid,
        confidence: validation.confidence,
        reason: validation.reason,
        source: validation.source,
        proofImageUrl,
        suggestedCaption: suggested.caption,
      };
      res.json(response);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  },
);

// ---------------------------------------------------------------------------
// POST /quests/:questId/complete — validate + award (multipart OR JSON)
// ---------------------------------------------------------------------------
questsRouter.post(
  "/:questId/complete",
  upload.single("image"),
  async (req: Request, res: Response) => {
    try {
      const quest = getQuest(req.params.questId);
      if (!quest) {
        res.status(404).json({ error: "Quest not found" });
        return;
      }

      const userId =
        typeof req.body?.userId === "string" && req.body.userId.trim()
          ? String(req.body.userId).trim()
          : DEFAULT_USER_ID;

      const { proofImageUrl, imageDataUrl, imageUrl } = resolveProofImage(req);

      // 1) Validate the proof.
      const validation = await validateProof({ quest, imageDataUrl, imageUrl });

      // 2) Suggested caption for the response (mirrors validate).
      const userName = getUser(userId)?.name;
      const suggested = await generateCaption({ questTitle: quest.title, userName });

      // 3) Optional user-supplied caption to store on the completion.
      const bodyCaption =
        typeof req.body?.caption === "string" && req.body.caption.trim()
          ? String(req.body.caption).trim()
          : undefined;

      // 4) Persist the completion (store the AI validation verdict).
      const completion = insertCompletion({
        questId: quest.id,
        userId,
        proofImageUrl,
        aiValidation: {
          valid: validation.valid,
          confidence: validation.confidence,
          reason: validation.reason,
        },
        caption: bodyCaption ?? suggested.caption,
      });

      // 5) Award points only when the proof is valid.
      let pointsAwarded = 0;
      if (validation.valid) {
        pointsAwarded = quest.points;
        addUserScore(userId, quest.points);
        incUserQuests(userId);
        addCompletedBy(quest.id, userId);
        setQuestStatus(quest.id, "completed");
        for (const team of getUserTeams(userId)) {
          addTeamScore(team.id, quest.points);
        }
        recomputeTeamRanks();
      }

      const validationResponse: ValidateProofResponse = {
        valid: validation.valid,
        confidence: validation.confidence,
        reason: validation.reason,
        source: validation.source,
        proofImageUrl,
        suggestedCaption: suggested.caption,
      };

      const response: CompleteQuestResponse = {
        completion,
        validation: validationResponse,
        pointsAwarded,
        user: getUser(userId),
        quest: getQuest(quest.id),
      };
      res.json(response);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  },
);

// ---------------------------------------------------------------------------
// POST /quests/:questId/accept — mark a quest active for the user
// ---------------------------------------------------------------------------
questsRouter.post("/:questId/accept", (req: Request, res: Response) => {
  try {
    const quest = getQuest(req.params.questId);
    if (!quest) {
      res.status(404).json({ error: "Quest not found" });
      return;
    }
    if (quest.status === "available") {
      setQuestStatus(quest.id, "active");
    }
    const payload: AcceptQuestResponse = { success: true, quest: getQuest(quest.id) };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// GET /quests/:id — fetch one (404 if missing)
// ---------------------------------------------------------------------------
questsRouter.get("/:id", (req: Request, res: Response) => {
  try {
    const quest = getQuest(req.params.id);
    if (!quest) {
      res.status(404).json({ error: "Quest not found" });
      return;
    }
    res.json(quest);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// PATCH /quests/:id — partial update (status / completed_by today)
// ---------------------------------------------------------------------------
questsRouter.patch("/:id", (req: Request, res: Response) => {
  try {
    const existing = getQuest(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Quest not found" });
      return;
    }
    const b = (req.body ?? {}) as Partial<Quest>;

    if (typeof b.status === "string") {
      setQuestStatus(existing.id, b.status as QuestStatus);
    }
    if (Array.isArray(b.completedBy)) {
      for (const uid of b.completedBy) addCompletedBy(existing.id, String(uid));
    }

    res.json(getQuest(existing.id));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
