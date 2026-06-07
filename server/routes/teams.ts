// QuestMix — Teams router.
// Mounted at /api/teams by server/routes/index.ts.
// Implements:
//   GET  /            -> Team[]                 (listTeams)
//   GET  /:id         -> Team                   (getTeam, 404 if missing)
//   POST /match       -> MatchTeammatesResponse (algorithmic matcher, ai/match)
//
// Matching is fully deterministic/offline (ai/match.matchTeammates is sync and
// source:'mock'), so this endpoint always works with no API key and no network.

import express, { type Request, type Response, type Router } from "express";
import { listTeams, getTeam, listUsers, getUser, insertTeam, addTeamMember, recomputeTeamRanks } from "../db";
import { matchTeammates } from "../ai/match";
import type {
  MatchTeammatesRequest,
  CreateTeamRequest,
  TeamMember,
} from "@shared/schema";

export const teamsRouter: Router = express.Router();

// ---------------------------------------------------------------------------
// GET /api/teams -> Team[]
// ---------------------------------------------------------------------------
teamsRouter.get("/", (_req: Request, res: Response) => {
  try {
    res.json(listTeams());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// POST /api/teams (CreateTeamRequest) -> Team
// Creates a team and adds the requesting user (u1) + any memberIds.
// ---------------------------------------------------------------------------
teamsRouter.post("/", (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as CreateTeamRequest;
    if (!body.name || !body.name.trim()) {
      res.status(400).json({ error: "Team name is required" });
      return;
    }
    const team = insertTeam({ name: body.name.trim() });
    const memberIds = new Set<string>(["u1", ...(Array.isArray(body.memberIds) ? body.memberIds.map(String) : [])]);
    for (const uid of memberIds) {
      if (getUser(uid)) addTeamMember(team.id, uid);
    }
    recomputeTeamRanks();
    res.json(getTeam(team.id));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// GET /api/teams/:id -> Team (404 ApiError if missing)
// ---------------------------------------------------------------------------
teamsRouter.get("/:id", (req: Request, res: Response) => {
  try {
    const team = getTeam(req.params.id);
    if (!team) {
      res.status(404).json({ error: `Team not found: ${req.params.id}` });
      return;
    }
    res.json(team);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ---------------------------------------------------------------------------
// POST /api/teams/match (MatchTeammatesRequest) -> MatchTeammatesResponse
// Resolve the requesting user (default 'u1'); candidates = listUsers() minus
// that user; call ai/match.matchTeammates with sensible defaults.
// ---------------------------------------------------------------------------
teamsRouter.post("/match", (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as MatchTeammatesRequest;
    const userId = body.userId || "u1";
    const user = getUser(userId);

    // Candidate pool = everyone except the requesting user.
    const candidates: TeamMember[] = listUsers().filter((u) => u.id !== userId);

    const result = matchTeammates({
      user,
      method: body.method || "interest_based",
      interests: body.interests || user?.interests || [],
      groupSize: body.groupSize || 4,
      candidates,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
