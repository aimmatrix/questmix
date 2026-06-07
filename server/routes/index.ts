// QuestMix — API router aggregator.
// Builds the single Express Router mounted at /api by the server entrypoint.
// Mounts every feature sub-router (built by sibling route modules) and defines
// the small inline meta/user endpoints (health, users, user completions).
//
// Style mirrors the spine: synchronous DB calls wrapped in try/catch, ApiError
// shape ({ error }) on failure, 404 for missing entities. No AI calls here.

import express, { type Request, type Response, type Router } from "express";
import type { HealthResponse } from "@shared/schema";

import { providerInfo } from "../ai/provider";
import {
  dbCounts,
  listUsers,
  getUser,
  listCompletionsByUser,
  addFollow,
  removeFollow,
  isFollowing,
  listFollowing,
  listFollowers,
  listFriendsWithState,
} from "../db";
import type { FollowResponse } from "@shared/schema";

import { questsRouter } from "./quests";
import { teamsRouter } from "./teams";
import { leaderboardRouter } from "./leaderboard";
import { postsRouter } from "./posts";
import { messagesRouter, groupsRouter, chatRouter } from "./messages";
import { profileRouter } from "./profile";
import { feedRouter } from "./feed";
import { conversationsRouter } from "./conversations";
import { communitiesRouter } from "./communities";
import { activitiesRouter } from "./activities";
import { challengesRouter } from "./challenges";
import { calendarRouter } from "./calendar";
import { integrationsRouter } from "./integrations";
import { eventbriteRouter } from "./eventbrite";

/** Create the aggregate /api router: feature sub-routers + inline meta routes. */
export function createApiRouter(): Router {
  const router = express.Router();

  // ---- Feature sub-routers -------------------------------------------------
  router.use("/quests", questsRouter);
  router.use("/teams", teamsRouter);
  router.use("/leaderboard", leaderboardRouter);
  router.use("/posts", postsRouter);
  router.use("/feed", feedRouter);
  router.use("/messages", messagesRouter);
  router.use("/groups", groupsRouter);
  router.use("/chat", chatRouter);
  router.use("/profile", profileRouter);
  router.use("/conversations", conversationsRouter);
  router.use("/communities", communitiesRouter);
  router.use("/activities", activitiesRouter);
  router.use("/challenges", challengesRouter);
  router.use("/calendar", calendarRouter);
  router.use("/integrations/google", integrationsRouter);
  router.use("/integrations/eventbrite", eventbriteRouter);

  // ---- Health --------------------------------------------------------------
  // GET /api/health -> HealthResponse
  router.get("/health", (_req: Request, res: Response) => {
    try {
      const info = providerInfo();
      const body: HealthResponse = {
        ok: true,
        ai: {
          configured: info.configured,
          provider: info.provider,
          model: info.model,
          visionModel: info.visionModel,
        },
        db: dbCounts(),
        uptimeSec: Math.round(process.uptime()),
      };
      res.json(body);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // ---- Users ---------------------------------------------------------------
  // GET /api/users -> TeamMember[]
  router.get("/users", (_req: Request, res: Response) => {
    try {
      res.json(listUsers());
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // GET /api/users/:id -> TeamMember (404 if missing)
  router.get("/users/:id", (req: Request, res: Response) => {
    try {
      const user = getUser(req.params.id);
      if (!user) {
        res.status(404).json({ error: `User ${req.params.id} not found` });
        return;
      }
      res.json(user);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // GET /api/users/:id/completions -> Completion[]
  router.get("/users/:id/completions", (req: Request, res: Response) => {
    try {
      res.json(listCompletionsByUser(req.params.id));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // ---- Friends / follows ---------------------------------------------------
  // The viewer is the current demo user (?viewerId, default u1). :id is the target.
  const resolveViewer = (req: Request): string => {
    const q = typeof req.query.viewerId === "string" && req.query.viewerId.trim() ? req.query.viewerId.trim() : undefined;
    const b = typeof req.body?.viewerId === "string" && req.body.viewerId.trim() ? req.body.viewerId.trim() : undefined;
    return q || b || "u1";
  };

  // GET /api/users/:id/friends -> FriendUser[] (everyone, with follow state + mutual interests)
  router.get("/users/:id/friends", (req: Request, res: Response) => {
    try {
      res.json(listFriendsWithState(req.params.id));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // GET /api/users/:id/following -> TeamMember[]
  router.get("/users/:id/following", (req: Request, res: Response) => {
    try {
      res.json(listFollowing(req.params.id));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // GET /api/users/:id/followers -> TeamMember[]
  router.get("/users/:id/followers", (req: Request, res: Response) => {
    try {
      res.json(listFollowers(req.params.id));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  const followResponse = (viewerId: string, targetId: string): FollowResponse => {
    const target = getUser(targetId);
    const viewer = getUser(viewerId);
    return {
      success: true,
      following: isFollowing(viewerId, targetId),
      followers: (target as unknown as { followers?: number })?.followers ?? listFollowers(targetId).length,
      viewerFollowing: (viewer as unknown as { following?: number })?.following ?? listFollowing(viewerId).length,
    };
  };

  // POST /api/users/:id/follow  (viewer follows :id)
  router.post("/users/:id/follow", (req: Request, res: Response) => {
    try {
      const viewerId = resolveViewer(req);
      const targetId = req.params.id;
      if (!getUser(targetId)) {
        res.status(404).json({ error: `User ${targetId} not found` });
        return;
      }
      addFollow(viewerId, targetId);
      res.json(followResponse(viewerId, targetId));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // DELETE /api/users/:id/follow  (viewer unfollows :id)
  router.delete("/users/:id/follow", (req: Request, res: Response) => {
    try {
      const viewerId = resolveViewer(req);
      const targetId = req.params.id;
      removeFollow(viewerId, targetId);
      res.json(followResponse(viewerId, targetId));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  return router;
}
