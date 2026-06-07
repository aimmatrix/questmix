// QuestMix — useCommunities hook.
// Loads the community list; exposes a join mutation. Use useCommunity(id) for a
// single community's detail (members, leaderboard, posts).
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getCommunities, getCommunityById, joinCommunity as apiJoin } from "@/lib/api";
import type { Community, CommunityDetail } from "@shared/schema";

export function useCommunities() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCommunities(await getCommunities());
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load communities");
      setCommunities([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const join = useCallback(async (id: string) => {
    try {
      return await apiJoin(id);
    } catch (err) {
      toast.error("Failed to join community");
      throw err;
    }
  }, []);

  return { communities, loading, error, refetch, join };
}

/** Load a single community's detail (members, leaderboard, posts). */
export function useCommunity(id?: string) {
  const [community, setCommunity] = useState<CommunityDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!id) {
      setCommunity(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setCommunity(await getCommunityById(id));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load community");
      setCommunity(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { community, loading, error, refetch };
}
