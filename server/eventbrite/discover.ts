// QuestMix — Map Eventbrite events to Activity suggestions for group chat.

import type { Activity } from "@shared/schema";
import {
  getEventbriteEvent,
  scrapeEventIdsFromBrowse,
  type EventbriteEvent,
} from "./client";

const INTEREST_TO_BROWSE: Record<string, string> = {
  food: "/food-and-drink--events/",
  explore: "/travel-and-outdoor--events/",
  adventure: "/sports-and-fitness--events/",
  games: "/hobbies--events/",
  creative: "/performing-and-visual-arts--events/",
  social: "/community--events/",
  football: "/sports-and-fitness--events/",
  fitness: "/health--events/",
};

const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  food: "https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=600&h=400&fit=crop",
  adventure: "https://images.unsplash.com/photo-1504945005722-33670dcaf685?w=600&h=400&fit=crop",
  games: "https://images.unsplash.com/photo-1590073242678-70ee3fc28e8e?w=600&h=400&fit=crop",
  creative: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=600&h=400&fit=crop",
  social: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=600&h=400&fit=crop",
  explore: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
};

function mapEventbriteCategory(name?: string): string {
  const n = (name ?? "").toLowerCase();
  if (n.includes("food") || n.includes("drink")) return "food";
  if (n.includes("sport") || n.includes("fitness") || n.includes("health")) return "adventure";
  if (n.includes("music") || n.includes("performing") || n.includes("visual")) return "creative";
  if (n.includes("game") || n.includes("hobby")) return "games";
  if (n.includes("community") || n.includes("social")) return "social";
  if (n.includes("travel") || n.includes("outdoor")) return "explore";
  return "social";
}

function formatEventDate(start: EventbriteEvent["start"]): string {
  const dt = new Date(start.local);
  if (Number.isNaN(dt.getTime())) return start.local;
  const day = dt.toLocaleDateString("en-GB", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: start.timezone || "Europe/London",
  });
  const time = dt.toLocaleTimeString("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: start.timezone || "Europe/London",
  });
  return `${day} · ${time}`;
}

function eventPrice(event: EventbriteEvent): number {
  if (event.is_free || event.ticket_availability?.is_free) return 0;
  const raw =
    event.ticket_availability?.minimum_ticket_price?.major_value ??
    event.ticket_classes?.find((t) => t.cost?.major_value)?.cost?.major_value;
  const n = raw ? Number.parseFloat(raw) : 0;
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function eventVenue(event: EventbriteEvent): string {
  const v = event.venue;
  if (!v) return "London";
  return v.address?.localized_address_display || v.name || v.address?.city || "London";
}

function eventImage(event: EventbriteEvent, category: string): string {
  return (
    event.logo?.url ||
    event.logo?.original?.url ||
    CATEGORY_FALLBACK_IMAGES[category] ||
    CATEGORY_FALLBACK_IMAGES.explore
  );
}

export function eventbriteEventToActivity(event: EventbriteEvent, index: number): Activity {
  const category = mapEventbriteCategory(event.category?.name);
  const matchScore = Math.max(72, 94 - index * 6);
  return {
    id: `eb-${event.id}`,
    title: event.name.text,
    venue: eventVenue(event),
    date: formatEventDate(event.start),
    price: eventPrice(event),
    image: eventImage(event, category),
    bookingUrl: event.url,
    matchScore,
    category,
    votes: 0,
  };
}

function browsePathsForInterests(interests: string[]): string[] {
  const paths = new Set<string>();
  for (const tag of interests) {
    const path = INTEREST_TO_BROWSE[tag];
    if (path) paths.add(path);
  }
  if (paths.size === 0) paths.add("/events/");
  return [...paths];
}

/** Discover live London events and map them to QuestMix activities. */
export async function discoverEventbriteActivities(options?: {
  interests?: string[];
  limit?: number;
}): Promise<Activity[]> {
  const limit = options?.limit ?? 4;
  const interests = options?.interests ?? [];
  const browsePaths = browsePathsForInterests(interests);

  const idSet = new Set<string>();
  for (const path of browsePaths) {
    const ids = await scrapeEventIdsFromBrowse(path, limit + 2);
    for (const id of ids) {
      idSet.add(id);
      if (idSet.size >= limit + 2) break;
    }
    if (idSet.size >= limit + 2) break;
  }

  const eventIds = [...idSet].slice(0, limit + 2);
  if (eventIds.length === 0) return [];

  const events = await Promise.all(
    eventIds.map(async (id) => {
      try {
        return await getEventbriteEvent(id);
      } catch {
        return null;
      }
    }),
  );

  return events
    .filter((e): e is EventbriteEvent => e !== null && Boolean(e.name?.text))
    .slice(0, limit)
    .map((e, i) => eventbriteEventToActivity(e, i));
}
