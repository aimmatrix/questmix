// QuestMix — Calendar routes (mounted at /api/calendar).
// Two views: the week availability grid the Calendar page renders, and the list
// of concrete scheduled events (booked activities / plans).
//   GET  /api/calendar/events?teamId        -> CalendarEvent[]
//   POST /api/calendar/events                -> CalendarEvent (syncs to Google when userId + connection)
//   GET  /api/calendar/availability?teamId   -> CalendarDay[] (free/busy/tentative grid)

import express, { type Request, type Response, type Router } from "express";
import {
  listCalendarEvents,
  insertCalendarEvent,
  listAvailability,
  updateCalendarEventGoogle,
} from "../db";
import { insertGoogleEvent } from "../google/calendar";
import { googleConfigured } from "../google/oauth";
import type { AddCalendarEventRequest } from "@shared/schema";

export const calendarRouter: Router = express.Router();

/** The demo squad's team id (London Legends). */
const DEFAULT_TEAM_ID = "t1";

// GET /api/calendar/events -> CalendarEvent[]
calendarRouter.get("/events", (req: Request, res: Response) => {
  try {
    const teamId = typeof req.query.teamId === "string" && req.query.teamId.trim() ? req.query.teamId.trim() : undefined;
    res.json(listCalendarEvents(teamId));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/calendar/events -> CalendarEvent
calendarRouter.post("/events", async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as AddCalendarEventRequest;
    if (!body.title || !body.date) {
      res.status(400).json({ error: "title and date are required" });
      return;
    }
    let event = insertCalendarEvent({
      teamId: body.teamId,
      title: body.title,
      date: body.date,
      time: body.time,
      venue: body.venue,
      activityId: body.activityId,
      icon: body.icon,
    });

    if (body.userId && googleConfigured()) {
      try {
        const google = await insertGoogleEvent(body.userId, {
          title: body.title,
          date: body.date,
          time: body.time,
          venue: body.venue,
        });
        if (google) {
          const updated = updateCalendarEventGoogle(event.id, google.eventId, google.eventUrl);
          if (updated) event = updated;
        }
      } catch (err) {
        console.error("[calendar] Google sync failed (event still saved locally):", err);
      }
    }

    res.json(event);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/calendar/availability -> CalendarDay[]
calendarRouter.get("/availability", (req: Request, res: Response) => {
  try {
    const teamId = typeof req.query.teamId === "string" && req.query.teamId.trim() ? req.query.teamId.trim() : DEFAULT_TEAM_ID;
    res.json(listAvailability(teamId));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
