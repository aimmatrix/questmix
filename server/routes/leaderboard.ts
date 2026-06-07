// QuestMix — Leaderboard routes (mounted at /api/leaderboard).
// Exposes the individual, team, and community rankings plus a weekly-top
// shortcut. All data comes synchronously from the SQLite repo (../db); ranks
// are assigned here and the daily winner is flagged from today's points.

import express, { type Request, type Response, type Router } from "express";
import {
  listUsers,
  listTeams,
  recomputeTeamRanks,
  userPointsToday,
  listCommunitiesWithScores,
} from "../db";
import type {
  LeaderboardEntry,
  CommunityLeaderboardEntry,
  GroupLeaderboardEntry,
  Team,
} from "@shared/schema";

export const leaderboardRouter: Router = express.Router();

/** Build the ranked individual leaderboard, flagging today's top scorer. */
function buildIndividualEntries(): LeaderboardEntry[] {
  const users = listUsers(); // already score-desc
  const today = userPointsToday();
  let topTodayId: string | null = null;
  let topTodayPts = 0;
  for (const [uid, pts] of Object.entries(today)) {
    if (pts > topTodayPts) {
      topTodayPts = pts;
      topTodayId = uid;
    }
  }
  return users.map((u, i) => ({
    ...u,
    rank: i + 1,
    isDailyWinner: topTodayId !== null ? u.id === topTodayId : i === 0,
  }));
}

// GET /  ->  LeaderboardEntry[]  (root; accepts ?timeframe=weekly|daily|all-time)
// For the demo all timeframes resolve to the same lifetime ranking; the param is
// accepted so the client can pass it without error.
leaderboardRouter.get("/", (_req: Request, res: Response) => {
  try {
    res.json(buildIndividualEntries());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /individual -> LeaderboardEntry[]
leaderboardRouter.get("/individual", (_req: Request, res: Response) => {
  try {
    res.json(buildIndividualEntries());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /groups -> GroupLeaderboardEntry[]  (teams in a leaderboard-friendly shape)
leaderboardRouter.get("/groups", (_req: Request, res: Response) => {
  try {
    recomputeTeamRanks();
    const teams = listTeams(); // score-desc
    const entries: GroupLeaderboardEntry[] = teams.map((t, i) => ({
      id: t.id,
      name: t.name,
      memberCount: t.members.length,
      totalScore: t.totalScore,
      rank: t.rank || i + 1,
      streak: t.streak,
    }));
    res.json(entries);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /teams -> Team[]  (recompute ranks first so they're fresh).
leaderboardRouter.get("/teams", (_req: Request, res: Response) => {
  try {
    recomputeTeamRanks();
    const teams: Team[] = listTeams();
    res.json(teams);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /communities -> CommunityLeaderboardEntry[]  (rank = index + 1).
leaderboardRouter.get("/communities", (_req: Request, res: Response) => {
  try {
    const scored = listCommunitiesWithScores();
    const entries: CommunityLeaderboardEntry[] = scored.map((c, i) => ({
      id: c.id,
      name: c.name,
      avatar: c.avatar,
      memberCount: c.memberCount,
      totalScore: c.totalScore,
      rank: i + 1,
    }));
    res.json(entries);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /weekly-top -> LeaderboardEntry | null  (rank-1 user; null if no users).
leaderboardRouter.get("/weekly-top", (_req: Request, res: Response) => {
  try {
    const users = listUsers();
    if (users.length === 0) {
      res.json(null);
      return;
    }
    const top = users[0];
    const entry: LeaderboardEntry = {
      ...top,
      rank: 1,
      isDailyWinner: true,
    };
    res.json(entry);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
