// QuestMix — useLeaderboard hook.
// Loads the individual leaderboard for a timeframe (weekly | daily | all-time).
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getLeaderboard } from "@/lib/api";
import type { LeaderboardEntry } from "@shared/schema";

export function useLeaderboard(timeframe: string = "weekly") {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEntries(await getLeaderboard(timeframe));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load leaderboard");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [timeframe]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { entries, loading, error, refetch };
}
