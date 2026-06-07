// QuestMix — Posts router (The Mix community feed).
// Mounted at /api/posts by server/routes/index.ts.
// Endpoints:
//   GET  /            -> PostsPage (paginated feed; page/limit/total/hasMore)
//   POST /            -> CommunityPost (create a post; publishes the linked completion)
//   POST /:id/like    -> LikeResponse (toggle the requesting user's like)
// Pure DB access via ../db; no AI here. Every handler is wrapped in try/catch.

import express, { type Request, type Response, type Router } from "express";
import {
  listPosts,
  getPost,
  insertPost,
  togglePostLike,
  markCompletionPublished,
  insertComment,
  listCommentsByPost,
} from "../db";
import type {
  CreatePostRequest,
  CreateCommentRequest,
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
    const userId = typeof req.query.userId === "string" && req.query.userId.trim() ? req.query.userId.trim() : "u1";
    const { posts, total } = listPosts(page, limit, userId);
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
      questId: body.questId,
      questTitle: body.questTitle ?? "",
      imageUrl: body.imageUrl,
      caption: body.caption ?? "",
      tier: (body.tier ?? "bronze") as QuestTier,
      postType: body.postType,
      completionMinutes: body.completionMinutes,
      confidenceScore: body.confidenceScore,
      pointsEarned: body.pointsEarned,
      aiVerified: body.aiVerified,
      showAiBadge: body.showAiBadge,
      showPoints: body.showPoints,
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
    const payload: LikeResponse = { id, likes, liked, success: true };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/posts/:id/comments -> Comment[]
postsRouter.get("/:id/comments", (req: Request, res: Response) => {
  try {
    res.json(listCommentsByPost(req.params.id));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/posts/:id/comment (body { userId?, text }) -> Comment
postsRouter.post("/:id/comment", (req: Request, res: Response) => {
  try {
    const post = getPost(req.params.id);
    if (!post) {
      res.status(404).json({ error: `Post not found: ${req.params.id}` });
      return;
    }
    const body = (req.body ?? {}) as CreateCommentRequest;
    const text = (body.text ?? "").toString().trim();
    if (!text) {
      res.status(400).json({ error: "text is required" });
      return;
    }
    const userId = (body.userId as string | undefined) || "u1";
    const comment = insertComment({ postId: req.params.id, userId, text });
    res.json(comment);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
