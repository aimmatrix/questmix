import { useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { ChatView, CHAT_META } from "./Messages";

/** Group chat view — used at /chat/:id. DMs redirect to /messages/:id */
export default function GroupChat() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();

  const chat = CHAT_META[id ?? ""];

  useEffect(() => {
    if (chat?.type === "dm") {
      setLocation(`/messages/${id}`);
    }
  }, [chat, id, setLocation]);

  if (!chat) {
    return <ChatView variant="group" />;
  }

  if (chat.type === "dm") {
    return null;
  }

  return <ChatView variant="group" />;
}
