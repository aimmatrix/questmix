// QuestMix — useConversations hook (chat inbox).
// Loads the current user's group chats with last message + unread + active quest.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getConversations } from "@/lib/api";
import type { Conversation } from "@shared/schema";

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setConversations(await getConversations());
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load conversations");
      setConversations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { conversations, loading, error, refetch };
}
