// QuestMix — Activities routes (mounted at /api/activities).
// AI-surfaced group plan suggestions used by the GroupChat "Find an activity"
// flow and the Calendar suggestion card.
//   GET  /api/activities/discover?groupId  -> Activity[] (match-score ranked; includes a wildcard)
//   POST /api/activities/:id/vote           -> VoteActivityResponse
//   POST /api/activities/:id/book           -> BookActivityResponse (creates a CalendarEvent)

import express, { type Request, type Response, type Router } from "express";
import {
  listActivities,
  getActivity,
  voteActivity,
  insertCalendarEvent,
  upsertActivity,
  getGroup,
} from "../db";
import type { Activity, VoteActivityResponse, BookActivityResponse } from "@shared/schema";
import { eventbriteConfigured } from "../eventbrite/client";
import { discoverEventbriteActivities } from "../eventbrite/discover";

export const activitiesRouter: Router = express.Router();

const DEFAULT_USER_ID = "u1";
/** Votes needed for an activity to "win" the group plan vote. */
const VOTES_TO_WIN = 3;

function toWildcard(activity: Activity): Activity {
  const revealed = {
    title: activity.title,
    venue: activity.venue,
    date: activity.date,
    price: activity.price,
    image: activity.image,
    bookingUrl: activity.bookingUrl,
  };
  return {
    ...activity,
    id: `wildcard-${activity.id}`,
    title: "???",
    venue: "Mystery Location",
    date: "Saturday · Time TBD",
    price: 0,
    matchScore: 100,
    image: "",
    bookingUrl: "",
    category: "wildcard",
    revealedActivity: revealed,
  };
}

// GET /api/activities/discover?groupId&wildcard=1 -> Activity[]
activitiesRouter.get("/discover", async (req: Request, res: Response) => {
  try {
    const groupId =
      typeof req.query.groupId === "string" && req.query.groupId.trim()
        ? req.query.groupId.trim()
        : undefined;
    const wildcard = req.query.wildcard === "1" || req.query.wildcard === "true";

    if (eventbriteConfigured()) {
      const group = groupId ? getGroup(groupId) : undefined;
      const interests = group?.interestTags ?? [];
      const live = await discoverEventbriteActivities({ interests, limit: wildcard ? 4 : 4 });

      if (live.length > 0) {
        let stored = live.map((a) =>
          upsertActivity({
            id: a.id,
            groupId,
            title: a.title,
            venue: a.venue,
            date: a.date,
            price: a.price,
            image: a.image,
            bookingUrl: a.bookingUrl,
            matchScore: a.matchScore,
            category: a.category,
          }),
        );

        // A group vote needs real choices: top up flaky live results with
        // seeded activities so there are always 3-4 options to vote between.
        if (!wildcard && stored.length < 4) {
          const pool = listActivities(groupId).filter(
            (a) =>
              a.category !== "wildcard" &&
              !stored.some((s) => s.id === a.id || s.title === a.title),
          );
          stored = [...stored, ...pool].slice(0, 4);
        }

        if (wildcard && stored.length > 0) {
          const [first, ...rest] = stored;
          res.json([toWildcard(first), ...rest.slice(0, 3)]);
          return;
        }

        res.json(stored);
        return;
      }
    }

    const seeded = listActivities(groupId);
    if (wildcard && seeded.length > 0) {
      const wildcardSeed = seeded.find((a) => a.category === "wildcard") ?? toWildcard(seeded[0]);
      const others = seeded.filter((a) => a.id !== wildcardSeed.id).slice(0, 3);
      res.json([wildcardSeed, ...others]);
      return;
    }

    res.json(seeded);
  } catch (err) {
    console.error("[activities] discover failed:", err);
    try {
      const groupId =
        typeof req.query.groupId === "string" && req.query.groupId.trim()
          ? req.query.groupId.trim()
          : undefined;
      res.json(listActivities(groupId));
    } catch (fallbackErr) {
      res.status(500).json({ error: String(fallbackErr) });
    }
  }
});

// POST /api/activities/:id/vote -> VoteActivityResponse
activitiesRouter.post("/:id/vote", (req: Request, res: Response) => {
  try {
    const activity = getActivity(req.params.id);
    if (!activity) {
      res.status(404).json({ error: `Activity not found: ${req.params.id}` });
      return;
    }
    const userId = (req.body?.userId as string | undefined) || DEFAULT_USER_ID;
    const { votes, userHasVoted } = voteActivity(req.params.id, userId);
    const payload: VoteActivityResponse = {
      success: true,
      activityId: req.params.id,
      votes,
      userHasVoted,
      winnerId: votes >= VOTES_TO_WIN ? req.params.id : undefined,
    };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/activities/:id/book -> BookActivityResponse
activitiesRouter.post("/:id/book", (req: Request, res: Response) => {
  try {
    const activity = getActivity(req.params.id);
    if (!activity) {
      res.status(404).json({ error: `Activity not found: ${req.params.id}` });
      return;
    }
    // Wildcards resolve to their revealed activity at booking time.
    const booked = activity.revealedActivity ?? activity;
    const teamId = (req.body?.teamId as string | undefined) || undefined;
    const calendarEvent = insertCalendarEvent({
      teamId,
      title: booked.title,
      date: booked.date,
      venue: booked.venue,
      activityId: activity.id,
      icon: "🎉",
    });
    const payload: BookActivityResponse = {
      success: true,
      activityId: activity.id,
      bookingUrl: booked.bookingUrl,
      calendarEvent,
    };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
