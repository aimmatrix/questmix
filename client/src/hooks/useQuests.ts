// QuestMix — useQuests hook.
// Fetches the quest list on mount (optionally filtered) and exposes a refetch.
// On error: toasts and falls back to an empty list (never mock data).
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getQuests } from "@/lib/api";
import type { Quest, QuestStatus, QuestTier } from "@shared/schema";

export interface UseQuestsFilter {
  category?: string;
  status?: QuestStatus;
  tier?: QuestTier;
}

export function useQuests(filter?: UseQuestsFilter) {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(filter ?? {});

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setQuests(await getQuests(filter));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load quests");
      setQuests([]);
    } finally {
      setLoading(false);
    }
    // filter is captured via its serialized `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { quests, loading, error, refetch };
}
