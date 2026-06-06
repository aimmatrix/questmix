// QuestMix — Posts router (The Mix community feed).
// Mounted at /api/posts by server/routes/index.ts.
// Endpoints:
//   GET  /            -> PostsPage (paginated feed; page/limit/total/hasMore)
//   POST /            -> CommunityPost (create a post; publishes the linked completion)
//   POST /:id/like    -> LikeResponse (toggle the requesting user's like)
// Pure DB access via ../db; no AI here. Every handler is wrapped in try/catch.

import express, { type Request, type Response, type Router } from "express";
import { listPosts, insertPost, togglePostLike, markCompletionPublished } from "../db";
import type {
  CreatePostRequest,
  LikeResponse,
  PostsPage,
  QuestTier,
} from "@shared/schema";

export const postsRouter: Router = express.Router();

// GET /api/posts?page&limit -> PostsPage
postsRouter.get("/", (req: Request, res: Response) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20);
    const { posts, total } = listPosts(page, limit);
    const payload: PostsPage = {
      posts,
      page,
      limit,
      total,
      hasMore: page * limit < total,
    };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/posts (CreatePostRequest) -> CommunityPost
postsRouter.post("/", (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Partial<CreatePostRequest>;
    if (!body.authorId) {
      res.status(400).json({ error: "authorId is required" });
      return;
    }
    const post = insertPost({
      authorId: body.authorId,
      completionId: body.completionId,
      questTitle: body.questTitle ?? "",
      imageUrl: body.imageUrl,
      caption: body.caption ?? "",
      tier: (body.tier ?? "bronze") as QuestTier,
    });
    // When this post is backed by a completion, flag that completion as published.
    if (body.completionId) markCompletionPublished(body.completionId);
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/posts/:id/like (body { userId? }) -> LikeResponse
postsRouter.post("/:id/like", (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    const userId = (req.body?.userId as string | undefined) || "u1";
    const { likes, liked } = togglePostLike(id, userId);
    const payload: LikeResponse = { id, likes, liked };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
