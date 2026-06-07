// QuestMix — Eventbrite API client.
// Auth: private OAuth token (Bearer). Public search was deprecated; we discover
// event IDs from browse pages then hydrate via /v3/events/:id/.

const EVENTBRITE_API = "https://www.eventbriteapi.com/v3";

export interface EventbriteUser {
  id: string;
  name: string;
  emails?: { email: string; primary?: boolean }[];
}

export interface EventbriteVenue {
  name?: string;
  address?: {
    localized_address_display?: string;
    city?: string;
  };
}

export interface EventbriteTicketClass {
  cost?: { major_value?: string; currency?: string };
  free?: boolean;
}

export interface EventbriteEvent {
  id: string;
  name: { text: string };
  url: string;
  start: { local: string; timezone: string };
  logo?: { url?: string; original?: { url?: string } };
  venue?: EventbriteVenue;
  category?: { name?: string; short_name?: string };
  is_free?: boolean;
  ticket_availability?: {
    minimum_ticket_price?: { major_value?: string };
    is_free?: boolean;
  };
  ticket_classes?: EventbriteTicketClass[];
}

function privateToken(): string {
  return (
    process.env.EVENTBRITE_PRIVATE_TOKEN?.trim() ||
    process.env.EVENTBRITE_API_TOKEN?.trim() ||
    ""
  );
}

export function eventbriteConfigured(): boolean {
  return Boolean(privateToken());
}

function authHeaders(): HeadersInit {
  const token = privateToken();
  if (!token) throw new Error("Eventbrite is not configured");
  return { Authorization: `Bearer ${token}` };
}

async function eventbriteFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${EVENTBRITE_API}${path}`, {
    ...init,
    headers: { ...authHeaders(), ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Eventbrite API ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json() as Promise<T>;
}

/** Verify credentials and return the authenticated user profile. */
export async function getEventbriteUser(): Promise<EventbriteUser> {
  return eventbriteFetch<EventbriteUser>("/users/me/");
}

/** Fetch a single public event with venue + pricing expansions. */
export async function getEventbriteEvent(eventId: string): Promise<EventbriteEvent> {
  const params = new URLSearchParams({
    expand: "venue,ticket_availability,category,logo",
  });
  return eventbriteFetch<EventbriteEvent>(`/events/${eventId}/?${params}`);
}

/** Batch-fetch events via the destination cache endpoint. */
export async function getEventbriteEvents(eventIds: string[]): Promise<EventbriteEvent[]> {
  if (eventIds.length === 0) return [];
  const params = new URLSearchParams({
    event_ids: eventIds.join(","),
  });
  const data = await eventbriteFetch<{ events?: EventbriteEvent[] }>(
    `/destination/events/?${params}`,
  );
  return data.events ?? [];
}

const EVENT_ID_RE = /eventbrite\.com\/e\/[^/]+-tickets-(\d+)/gi;

/** Scrape live event IDs from a public Eventbrite browse page. */
export async function scrapeEventIdsFromBrowse(browsePath: string, limit = 12): Promise<string[]> {
  const location = process.env.EVENTBRITE_LOCATION?.trim() || "united-kingdom--london";
  const path = browsePath.startsWith("/") ? browsePath : `/${browsePath}`;
  const url = `https://www.eventbrite.com/d/${location}${path}`;

  const res = await fetch(url, {
    headers: {
      "User-Agent": "QuestMix/1.0 (activity discovery)",
      Accept: "text/html",
    },
  });
  if (!res.ok) {
    throw new Error(`Eventbrite browse scrape failed (${res.status})`);
  }

  const html = await res.text();
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(EVENT_ID_RE)) {
    const id = match[1];
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
      if (ids.length >= limit) break;
    }
  }
  return ids;
}
