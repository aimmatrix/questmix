// QuestMix — Challenges routes (mounted at /api/challenges).
// Group-vs-group challenge system powering the Challenge page (Teams.tsx) + VS
// screen. "My" group is the seeded challenge group "cg_me" (London Legends).
//   GET  /api/challenges                 -> Challenge[]  (active + pending)
//   GET  /api/challenges/history         -> Challenge[]  (completed)
//   GET  /api/challenges/find-opponents  -> FindOpponentsResponse { opponent }
//   POST /api/challenges                  -> Challenge  (create a new challenge)
//   GET  /api/challenges/:id              -> Challenge  (status, 404 if missing)
//   POST /api/challenges/:id/accept       -> AcceptChallengeResponse
//
// /accept is dual-purpose: if :id is an existing challenge it is activated;
// if :id is a challenge GROUP id, a fresh challenge (cg_me vs that group) is
// created — matching the "Find opponents -> VS -> accept" flow in the UI.

import express, { type Request, type Response, type Router } from "express";
import {
  listChallenges,
  listChallengeHistory,
  listOpponents,
  getChallenge,
  insertChallenge,
  setChallengeStatus,
  getChallengeGroup,
} from "../db";
import type { FindOpponentsResponse, AcceptChallengeResponse } from "@shared/schema";

export const challengesRouter: Router = express.Router();

/** The current user's challenge group. */
const MY_GROUP_ID = "cg_me";
const DEFAULT_QUEST_TITLE = "Weekend Quest Sprint";

// GET /api/challenges -> active + pending
challengesRouter.get("/", (_req: Request, res: Response) => {
  try {
    res.json(listChallenges());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/challenges/history -> completed
challengesRouter.get("/history", (_req: Request, res: Response) => {
  try {
    res.json(listChallengeHistory());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/challenges/find-opponents?groupId -> { opponent }
challengesRouter.get("/find-opponents", (req: Request, res: Response) => {
  try {
    const myGroupId = typeof req.query.groupId === "string" && req.query.groupId.trim() ? req.query.groupId.trim() : MY_GROUP_ID;
    const pool = listOpponents(myGroupId);
    if (pool.length === 0) {
      res.status(404).json({ error: "No opponents available right now" });
      return;
    }
    const opponent = pool[Math.floor(Math.random() * pool.length)];
    const payload: FindOpponentsResponse = { opponent };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/challenges -> create a new challenge { opponentId, questTitle?, challengerId? }
challengesRouter.post("/", (req: Request, res: Response) => {
  try {
    const opponentId = req.body?.opponentId as string | undefined;
    if (!opponentId || !getChallengeGroup(opponentId)) {
      res.status(400).json({ error: "Valid opponentId is required" });
      return;
    }
    const challengerId = (req.body?.challengerId as string | undefined) || MY_GROUP_ID;
    const questTitle = (req.body?.questTitle as string | undefined) || DEFAULT_QUEST_TITLE;
    const challenge = insertChallenge({ challengerId, opponentId, questTitle, status: "pending" });
    res.json(challenge);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/challenges/:id -> Challenge (status)
challengesRouter.get("/:id", (req: Request, res: Response) => {
  try {
    const challenge = getChallenge(req.params.id);
    if (!challenge) {
      res.status(404).json({ error: `Challenge not found: ${req.params.id}` });
      return;
    }
    res.json(challenge);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/challenges/:id/accept -> AcceptChallengeResponse
challengesRouter.post("/:id/accept", (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    // Case 1: an existing challenge -> activate it.
    const existing = getChallenge(id);
    if (existing) {
      const challenge = setChallengeStatus(id, "active");
      if (!challenge) {
        res.status(500).json({ error: "Failed to activate challenge" });
        return;
      }
      const payload: AcceptChallengeResponse = { success: true, challenge };
      res.json(payload);
      return;
    }
    // Case 2: a challenge GROUP id -> create + activate a fresh challenge.
    const opponent = getChallengeGroup(id);
    if (opponent) {
      const challengerId = (req.body?.challengerId as string | undefined) || MY_GROUP_ID;
      const questTitle = (req.body?.questTitle as string | undefined) || DEFAULT_QUEST_TITLE;
      const challenge = insertChallenge({ challengerId, opponentId: id, questTitle, status: "active" });
      const payload: AcceptChallengeResponse = { success: true, challenge };
      res.json(payload);
      return;
    }
    res.status(404).json({ error: `No challenge or group found for: ${id}` });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
