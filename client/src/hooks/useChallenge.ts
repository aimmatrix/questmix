// QuestMix — useChallenge hook (group-vs-group challenges).
// Loads active/pending challenges + history, and exposes matchmaking mutations:
// findOpponents, acceptChallenge, and a status lookup.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  getChallenges,
  getChallengeHistory,
  findOpponents as apiFindOpponents,
  acceptChallenge as apiAcceptChallenge,
  getChallengeStatus,
} from "@/lib/api";
import type { Challenge, ChallengeGroup } from "@shared/schema";

export function useChallenge(groupId?: string) {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [history, setHistory] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [active, past] = await Promise.all([getChallenges(), getChallengeHistory()]);
      setChallenges(active);
      setHistory(past);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load challenges");
      setChallenges([]);
      setHistory([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const findOpponents = useCallback(
    async (gid?: string): Promise<ChallengeGroup | null> => {
      try {
        const res = await apiFindOpponents(gid ?? groupId);
        return res.opponent;
      } catch (err) {
        toast.error("Failed to find opponents");
        throw err;
      }
    },
    [groupId],
  );

  const acceptChallenge = useCallback(
    async (challengeIdOrGroupId: string): Promise<Challenge> => {
      try {
        const res = await apiAcceptChallenge(challengeIdOrGroupId);
        await refetch();
        return res.challenge;
      } catch (err) {
        toast.error("Failed to accept challenge");
        throw err;
      }
    },
    [refetch],
  );

  const status = useCallback(async (challengeId: string) => {
    return getChallengeStatus(challengeId);
  }, []);

  return { challenges, history, loading, error, refetch, findOpponents, acceptChallenge, status };
}
