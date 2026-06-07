// QuestMix — Conversations route (mounted at /api/conversations).
// One row per chat/community the user belongs to, each with its last message,
// unread count, member avatars, and pinned active quest — exactly what the
// Home "chats" list and Messages inbox render.
//   GET /api/conversations?userId -> Conversation[]
//   POST /api/conversations/:id/read?userId -> { success } (clears unread)

import express, { type Request, type Response, type Router } from "express";
import { listConversations, setGroupLastRead } from "../db";

export const conversationsRouter: Router = express.Router();

const DEFAULT_USER_ID = "u1";

// GET /api/conversations -> Conversation[]
conversationsRouter.get("/", (req: Request, res: Response) => {
  try {
    const userId = typeof req.query.userId === "string" && req.query.userId.trim() ? req.query.userId.trim() : DEFAULT_USER_ID;
    res.json(listConversations(userId));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/conversations/:id/read -> mark all messages read for the user
conversationsRouter.post("/:id/read", (req: Request, res: Response) => {
  try {
    const userId = (req.body?.userId as string | undefined) || DEFAULT_USER_ID;
    setGroupLastRead(req.params.id, userId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
