// QuestMix — useActivities hook (group plan suggestions).
// Discovers ranked activities for a group and exposes vote + book mutations.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { discoverActivities, voteActivity as apiVote, bookActivity as apiBook } from "@/lib/api";
import type { Activity } from "@shared/schema";

export function useActivities(groupId?: string, auto = true) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(auto);
  const [error, setError] = useState<string | null>(null);

  const discover = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await discoverActivities(groupId);
      setActivities(list);
      return list;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to find activities");
      setActivities([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    if (auto) void discover();
  }, [auto, discover]);

  const vote = useCallback(async (activityId: string) => {
    try {
      const res = await apiVote(activityId);
      setActivities((prev) => prev.map((a) => (a.id === activityId ? { ...a, votes: res.votes, userHasVoted: res.userHasVoted } : a)));
      return res;
    } catch (err) {
      toast.error("Failed to vote");
      throw err;
    }
  }, []);

  const book = useCallback(async (activityId: string, teamId?: string) => {
    try {
      return await apiBook(activityId, teamId);
    } catch (err) {
      toast.error("Failed to book activity");
      throw err;
    }
  }, []);

  return { activities, loading, error, discover, vote, book };
}
