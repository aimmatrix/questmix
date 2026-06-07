// QuestMix — Eventbrite integration routes.
// Mounted at /api/integrations/eventbrite
//   GET /status              -> EventbriteStatus
//   GET /events?interests=   -> Activity[] (live London browse)

import express, { type Request, type Response, type Router } from "express";
import type { Activity, EventbriteStatus } from "@shared/schema";
import { eventbriteConfigured, getEventbriteUser } from "../eventbrite/client";
import { discoverEventbriteActivities } from "../eventbrite/discover";

export const eventbriteRouter: Router = express.Router();

// GET /api/integrations/eventbrite/status
eventbriteRouter.get("/status", async (_req: Request, res: Response) => {
  try {
    const configured = eventbriteConfigured();
    if (!configured) {
      const body: EventbriteStatus = { configured: false, connected: false };
      res.json(body);
      return;
    }

    const user = await getEventbriteUser();
    const body: EventbriteStatus = {
      configured: true,
      connected: true,
      userId: user.id,
      name: user.name,
      email: user.emails?.find((e) => e.primary)?.email ?? user.emails?.[0]?.email,
    };
    res.json(body);
  } catch (err) {
    const body: EventbriteStatus = {
      configured: eventbriteConfigured(),
      connected: false,
      error: String(err),
    };
    res.json(body);
  }
});

// GET /api/integrations/eventbrite/events?interests=food,explore&limit=4
eventbriteRouter.get("/events", async (req: Request, res: Response) => {
  try {
    if (!eventbriteConfigured()) {
      res.status(503).json({ error: "Eventbrite integration is not configured" });
      return;
    }

    const interests =
      typeof req.query.interests === "string"
        ? req.query.interests.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

    const limit =
      typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 4;

    const activities: Activity[] = await discoverEventbriteActivities({
      interests,
      limit: Number.isFinite(limit) ? limit : 4,
    });

    res.json(activities);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
