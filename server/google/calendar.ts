// QuestMix — Google Calendar API helpers.
// Creates events on the user's primary calendar when they have an active connection.

import {
  getGoogleConnection,
  upsertGoogleConnection,
  type GoogleConnection,
} from "../db";
import { refreshAccessToken } from "./oauth";

const CALENDAR_EVENTS_URL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const TOKEN_REFRESH_BUFFER_MS = 60_000;

export interface GoogleEventInput {
  title: string;
  date: string;
  time?: string;
  venue?: string;
  description?: string;
}

export interface GoogleEventResult {
  eventId: string;
  eventUrl: string;
}

/** Return a valid access token, refreshing and persisting if expired. */
export async function getValidAccessToken(userId: string): Promise<string | null> {
  const conn = getGoogleConnection(userId);
  if (!conn) return null;

  const now = Date.now();
  if (conn.expiresAt > now + TOKEN_REFRESH_BUFFER_MS) {
    return conn.accessToken;
  }

  if (!conn.refreshToken) return null;

  const tokens = await refreshAccessToken(conn.refreshToken);
  const expiresAt = now + tokens.expires_in * 1000;
  upsertGoogleConnection({
    userId,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? conn.refreshToken,
    expiresAt,
    email: conn.email,
  });
  return tokens.access_token;
}

/** Parse a display date/time into ISO start/end for Google Calendar. */
function parseEventWindow(date: string, time?: string): { start: string; end: string } {
  // ISO date (yyyy-mm-dd)
  const isoMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    let hour = 15;
    let minute = 0;
    if (time) {
      const t = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      if (t) {
        hour = parseInt(t[1], 10);
        minute = parseInt(t[2], 10);
        const ampm = t[3]?.toUpperCase();
        if (ampm === "PM" && hour < 12) hour += 12;
        if (ampm === "AM" && hour === 12) hour = 0;
      }
    }
    const pad = (n: number) => String(n).padStart(2, "0");
    const start = `${y}-${m}-${d}T${pad(hour)}:${pad(minute)}:00`;
    const endHour = hour + 2;
    const end = `${y}-${m}-${d}T${pad(endHour)}:${pad(minute)}:00`;
    return { start, end };
  }

  // Try to extract month/day from strings like "Saturday, June 14 · 3:00 PM"
  const monthDay = date.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})/i);
  const timeInDate = date.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  const timeStr = time ?? (timeInDate ? timeInDate[0] : undefined);

  if (monthDay) {
    const months: Record<string, number> = {
      january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
      july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
    };
    const monthIdx = months[monthDay[1].toLowerCase()];
    const day = parseInt(monthDay[2], 10);
    const year = new Date().getFullYear();
    let startDate = new Date(year, monthIdx, day, 15, 0, 0);
    if (startDate < new Date()) {
      startDate = new Date(year + 1, monthIdx, day, 15, 0, 0);
    }
    if (timeStr) {
      const t = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
      if (t) {
        let h = parseInt(t[1], 10);
        const min = parseInt(t[2], 10);
        if (t[3]?.toUpperCase() === "PM" && h < 12) h += 12;
        if (t[3]?.toUpperCase() === "AM" && h === 12) h = 0;
        startDate.setHours(h, min, 0, 0);
      }
    }
    const endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:00`;
    return { start: fmt(startDate), end: fmt(endDate) };
  }

  // Fallback: tomorrow 3pm for 2 hours
  const startDate = new Date();
  startDate.setDate(startDate.getDate() + 1);
  startDate.setHours(15, 0, 0, 0);
  const endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().slice(0, 19);
  return { start: fmt(startDate), end: fmt(endDate) };
}

/** Insert an event on the user's primary Google Calendar. Returns null if not connected. */
export async function insertGoogleEvent(
  userId: string,
  input: GoogleEventInput,
): Promise<GoogleEventResult | null> {
  const accessToken = await getValidAccessToken(userId);
  if (!accessToken) return null;

  const { start, end } = parseEventWindow(input.date, input.time);

  const body = {
    summary: input.title,
    location: input.venue,
    description: input.description ?? "Added via QuestMix",
    start: { dateTime: start, timeZone: "Europe/London" },
    end: { dateTime: end, timeZone: "Europe/London" },
  };

  const res = await fetch(CALENDAR_EVENTS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google Calendar insert failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { id?: string; htmlLink?: string };
  if (!data.id || !data.htmlLink) {
    throw new Error("Google Calendar response missing id or htmlLink");
  }

  return { eventId: data.id, eventUrl: data.htmlLink };
}
