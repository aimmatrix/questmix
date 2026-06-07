// QuestMix — Profile routes (mounted at /api/profile).
// The demo auto-authenticates as the "logged-in" user (default "u1"). There is
// no auth handshake — the client AuthContext simply fetches /api/profile.
//   GET /api/profile           -> Profile (the current user, richly shaped)
//   PUT /api/profile           -> Profile (after patching displayName/bio/avatar/handle)
// An optional ?userId selects a different user (used only for demos/tests).

import express, { type Request, type Response, type Router } from "express";
import { getProfile, updateProfile } from "../db";
import type { UpdateProfileRequest } from "@shared/schema";

export const profileRouter: Router = express.Router();

const DEFAULT_USER_ID = "u1";

function resolveUserId(req: Request): string {
  const q = typeof req.query.userId === "string" && req.query.userId.trim() ? req.query.userId.trim() : undefined;
  const b = typeof req.body?.userId === "string" && req.body.userId.trim() ? req.body.userId.trim() : undefined;
  return q || b || DEFAULT_USER_ID;
}

// GET /api/profile -> Profile
profileRouter.get("/", (req: Request, res: Response) => {
  try {
    const profile = getProfile(resolveUserId(req));
    if (!profile) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// PUT /api/profile -> Profile (after patch)
profileRouter.put("/", (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as UpdateProfileRequest;
    const updated = updateProfile(resolveUserId(req), {
      displayName: typeof body.displayName === "string" ? body.displayName : undefined,
      bio: typeof body.bio === "string" ? body.bio : undefined,
      avatar: typeof body.avatar === "string" ? body.avatar : undefined,
      handle: typeof body.handle === "string" ? body.handle : undefined,
      interests: Array.isArray(body.interests) ? body.interests : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
