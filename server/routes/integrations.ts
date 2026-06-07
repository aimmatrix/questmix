// QuestMix — Third-party integrations (Google Calendar OAuth).
// Mounted at /api/integrations/google
//   GET  /status?userId     -> GoogleCalendarStatus
//   GET  /connect?userId    -> redirect to Google OAuth
//   GET  /callback          -> OAuth callback (redirect to app)
//   POST /disconnect        -> { userId } -> GoogleDisconnectResponse

import express, { type Request, type Response, type Router } from "express";
import type { GoogleCalendarStatus, GoogleDisconnectResponse } from "@shared/schema";
import {
  deleteGoogleConnection,
  getGoogleConnection,
  upsertGoogleConnection,
} from "../db";
import {
  buildGoogleAuthUrl,
  exchangeCodeForTokens,
  fetchGoogleEmail,
  googleConfigured,
  revokeToken,
} from "../google/oauth";

export const integrationsRouter: Router = express.Router();

const DEFAULT_USER_ID = "u1";

function appBaseUrl(): string {
  return process.env.APP_BASE_URL?.trim() || "http://localhost:3000";
}

function resolveUserId(req: Request): string {
  const fromQuery = typeof req.query.userId === "string" ? req.query.userId.trim() : "";
  const fromBody = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
  return fromQuery || fromBody || DEFAULT_USER_ID;
}

function encodeState(userId: string): string {
  return Buffer.from(JSON.stringify({ userId, nonce: Date.now() })).toString("base64url");
}

function decodeState(state: string): { userId: string } | null {
  try {
    const parsed = JSON.parse(Buffer.from(state, "base64url").toString("utf8")) as {
      userId?: string;
    };
    return parsed.userId ? { userId: parsed.userId } : null;
  } catch {
    return null;
  }
}

// GET /api/integrations/google/status
integrationsRouter.get("/status", (req: Request, res: Response) => {
  try {
    const configured = googleConfigured();
    const userId = resolveUserId(req);
    const conn = getGoogleConnection(userId);
    const body: GoogleCalendarStatus = {
      configured,
      connected: Boolean(conn),
      email: conn?.email,
    };
    res.json(body);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/integrations/google/connect
integrationsRouter.get("/connect", (req: Request, res: Response) => {
  try {
    if (!googleConfigured()) {
      res.status(503).json({ error: "Google Calendar integration is not configured" });
      return;
    }
    const userId = resolveUserId(req);
    const state = encodeState(userId);
    const url = buildGoogleAuthUrl(state);
    res.redirect(url);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/integrations/google/callback
integrationsRouter.get("/callback", async (req: Request, res: Response) => {
  try {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const oauthError = typeof req.query.error === "string" ? req.query.error : "";

    if (oauthError) {
      res.redirect(`${appBaseUrl()}/profile?google=error`);
      return;
    }

    if (!code || !state) {
      res.status(400).json({ error: "Missing code or state" });
      return;
    }

    const decoded = decodeState(state);
    if (!decoded) {
      res.status(400).json({ error: "Invalid OAuth state" });
      return;
    }

    const tokens = await exchangeCodeForTokens(code);
    const expiresAt = Date.now() + tokens.expires_in * 1000;
    const email = await fetchGoogleEmail(tokens.access_token);

    upsertGoogleConnection({
      userId: decoded.userId,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt,
      email,
    });

    res.redirect(`${appBaseUrl()}/profile?google=connected`);
  } catch (err) {
    console.error("[google] OAuth callback failed:", err);
    res.redirect(`${appBaseUrl()}/profile?google=error`);
  }
});

// POST /api/integrations/google/disconnect
integrationsRouter.post("/disconnect", async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const conn = getGoogleConnection(userId);
    if (conn) {
      await revokeToken(conn.accessToken);
      if (conn.refreshToken) await revokeToken(conn.refreshToken);
      deleteGoogleConnection(userId);
    }
    const body: GoogleDisconnectResponse = { success: true };
    res.json(body);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
