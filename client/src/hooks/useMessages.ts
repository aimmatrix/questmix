// QuestMix — useMessages hook.
// Loads a conversation's messages and exposes a sendMessage that appends the
// sent message (and the AI assistant reply, when aiAssist is requested).
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getMessages, sendMessage as apiSendMessage } from "@/lib/api";
import { CURRENT_USER_ID } from "@/contexts/AuthContext";
import type { ChatMessage } from "@shared/schema";

export function useMessages(conversationId?: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!conversationId) {
      setMessages([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setMessages(await getMessages(conversationId, CURRENT_USER_ID));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load messages");
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const sendMessage = useCallback(
    async (content: string, opts?: { aiAssist?: boolean }) => {
      if (!conversationId || !content.trim()) return;
      try {
        const res = await apiSendMessage({
          senderId: CURRENT_USER_ID,
          groupId: conversationId,
          content,
          aiAssist: opts?.aiAssist,
        });
        setMessages((prev) => {
          const next = [...prev, res.message as ChatMessage];
          if (res.aiReply) next.push(res.aiReply as ChatMessage);
          return next;
        });
        return res;
      } catch (err) {
        toast.error("Failed to send message");
        throw err;
      }
    },
    [conversationId],
  );

  return { messages, loading, error, refetch, sendMessage };
}
