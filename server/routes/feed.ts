// QuestMix — Feed route (mounted at /api/feed).
// A convenience view over the community posts: returns a flat, enriched
// FeedPost[] (newest first) instead of the paginated envelope at /api/posts.
//   GET /api/feed?page&limit -> FeedPost[]
// Posts already carry the enrichment fields (postType, confidenceScore,
// pointsEarned, aiVerified, author.handle, …) so they drop straight into the
// "The Mix" feed cards.

import express, { type Request, type Response, type Router } from "express";
import { listPosts } from "../db";
import type { FeedPost } from "@shared/schema";

export const feedRouter: Router = express.Router();

// GET /api/feed -> FeedPost[]
feedRouter.get("/", (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.max(1, Number.parseInt(String(req.query.limit ?? "50"), 10) || 50);
    const userId = typeof req.query.userId === "string" && req.query.userId.trim() ? req.query.userId.trim() : "u1";
    const { posts } = listPosts(page, limit, userId);
    res.json(posts as FeedPost[]);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
