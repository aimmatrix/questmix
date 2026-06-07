// QuestMix — Communities routes (mounted at /api/communities).
// Communities are groups of type "community" reshaped into the Community DTO the
// Home grid + CommunityView page consume.
//   GET /api/communities       -> Community[]
//   GET /api/communities/:id    -> CommunityDetail (members, leaderboard, posts)
//   POST /api/communities/:id/join  -> { success, joined } (demo: idempotent join)

import express, { type Request, type Response, type Router } from "express";
import { listCommunities, getCommunityDetail, addGroupMember, getGroup } from "../db";

export const communitiesRouter: Router = express.Router();

const DEFAULT_USER_ID = "u1";

// GET /api/communities -> Community[]
communitiesRouter.get("/", (_req: Request, res: Response) => {
  try {
    res.json(listCommunities());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/communities/:id -> CommunityDetail (404 if missing / not a community)
communitiesRouter.get("/:id", (req: Request, res: Response) => {
  try {
    const userId = typeof req.query.userId === "string" && req.query.userId.trim() ? req.query.userId.trim() : "u1";
    const detail = getCommunityDetail(req.params.id, userId);
    if (!detail) {
      res.status(404).json({ error: `Community not found: ${req.params.id}` });
      return;
    }
    res.json(detail);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/communities/:id/join -> { success, joined }
communitiesRouter.post("/:id/join", (req: Request, res: Response) => {
  try {
    const group = getGroup(req.params.id);
    if (!group || group.type !== "community") {
      res.status(404).json({ error: `Community not found: ${req.params.id}` });
      return;
    }
    const userId = (req.body?.userId as string | undefined) || DEFAULT_USER_ID;
    addGroupMember(req.params.id, userId);
    res.json({ success: true, joined: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
