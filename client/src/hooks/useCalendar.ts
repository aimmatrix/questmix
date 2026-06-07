// QuestMix — useCalendar hook.
// Loads both the scheduled events and the weekly availability grid for a team,
// and exposes an addEvent mutation.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getCalendarEvents, getCalendarAvailability, addCalendarEvent } from "@/lib/api";
import type { CalendarEvent, CalendarDay, AddCalendarEventRequest } from "@shared/schema";

const DEFAULT_TEAM_ID = "t1";

export function useCalendar(teamId: string = DEFAULT_TEAM_ID) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [availability, setAvailability] = useState<CalendarDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ev, av] = await Promise.all([getCalendarEvents(teamId), getCalendarAvailability(teamId)]);
      setEvents(ev);
      setAvailability(av);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load calendar");
      setEvents([]);
      setAvailability([]);
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const addEvent = useCallback(async (data: AddCalendarEventRequest) => {
    try {
      const event = await addCalendarEvent({ teamId, ...data });
      setEvents((prev) => [...prev, event]);
      return event;
    } catch (err) {
      toast.error("Failed to add event");
      throw err;
    }
  }, [teamId]);

  return { events, availability, loading, error, refetch, addEvent };
}
