import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useLocation } from "wouter";
import {
  ArrowLeft,
  MoreHorizontal,
  Smile,
  Camera,
  Mic,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { getGroups, getMessages, getUsers, sendMessage } from "@/lib/api";
import { CURRENT_USER } from "@/lib/data";
import type { Group, Message, TeamMember } from "@shared/schema";

function formatDateSeparator(): string {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const ampm = hours >= 12 ? "pm" : "am";
  const h = hours % 12 || 12;
  const m = minutes.toString().padStart(2, "0");
  return `Today ${h}:${m} ${ampm}`;
}

function formatMessageTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function IconButton({
  onClick,
  children,
  label,
}: {
  onClick?: () => void;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center flex-shrink-0 transition-zymix active:scale-[0.96]"
    >
      {children}
    </button>
  );
}

/** DM chat view — used at /messages/:id */
export default function Messages() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [draft, setDraft] = useState("");
  const [chat, setChat] = useState<Group | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [users, setUsers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(true);

  const userMap = useMemo(
    () => new Map(users.map((u) => [u.id, u])),
    [users],
  );

  const loadMessages = useCallback(async (conversationId: string) => {
    setLoading(true);
    try {
      const data = await getMessages(conversationId);
      setMessages(data);
    } catch {
      toast.error("Failed to load messages");
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    setChatLoading(true);

    (async () => {
      try {
        const [groups, allUsers] = await Promise.all([
          getGroups("u1"),
          getUsers(),
        ]);
        if (!alive) return;

        setUsers(allUsers);
        const found = groups.find((g) => g.id === id);
        if (found?.type === "group") {
          setLocation(`/chat/${id}`);
          return;
        }
        setChat(found ?? null);
      } catch {
        if (alive) {
          toast.error("Failed to load conversation");
          setChat(null);
        }
      } finally {
        if (alive) setChatLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [id, setLocation]);

  useEffect(() => {
    if (!id || chatLoading) return;
    if (!chat) return;
    void loadMessages(id);
  }, [id, chat, chatLoading, loadMessages]);

  if (chatLoading) {
    return (
      <div className="chat-screen max-w-[430px] mx-auto px-4 pt-6 space-y-4">
        <Skeleton className="h-10 w-10 rounded-full" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
      </div>
    );
  }

  if (!chat) {
    return (
      <div className="chat-screen max-w-[430px] mx-auto px-4 pt-6">
        <button
          onClick={() => setLocation("/")}
          className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center mb-4"
        >
          <ArrowLeft size={18} className="text-[#1F2937]" />
        </button>
        <p className="text-sm text-[#6B7280]">Conversation not found</p>
      </div>
    );
  }

  const handleSend = async () => {
    if (!draft.trim() || !id) return;
    const content = draft.trim();
    setDraft("");
    try {
      const res = await sendMessage({
        senderId: CURRENT_USER.id,
        groupId: id,
        content,
      });
      setMessages((prev) => {
        const next = [...prev, res.message];
        if (res.aiReply) next.push(res.aiReply);
        return next;
      });
    } catch {
      toast.error("Failed to send message");
      setDraft(content);
    }
  };

  return (
    <div className="chat-screen max-w-[430px] mx-auto">
      {/* Header */}
      <header className="chat-screen__header flex items-center gap-3 px-4 py-3 safe-area-top border-b border-[#F0F0F0]">
        <IconButton onClick={() => setLocation("/")} label="Back">
          <ArrowLeft size={18} className="text-[#1F2937]" />
        </IconButton>

        <div className="w-10 h-10 rounded-full bg-[#F5F5F7] flex items-center justify-center text-lg flex-shrink-0">
          {chat.avatar ?? "💬"}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="font-semibold text-[15px] text-black truncate">
              {chat.name}
            </h1>
            <span className="w-2 h-2 bg-[#22C55E] rounded-full flex-shrink-0" />
          </div>
        </div>

        <IconButton
          onClick={() => toast.info("More options")}
          label="More options"
        >
          <MoreHorizontal size={18} className="text-[#1F2937]" />
        </IconButton>
      </header>

      {/* Messages */}
      <div className="chat-screen__messages px-4 py-4">
        <p className="text-center text-xs text-[#9CA3AF] mb-6">
          {formatDateSeparator()}
        </p>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-16 w-3/4 rounded-xl" />
            <Skeleton className="h-16 w-3/4 ml-auto rounded-xl" />
            <Skeleton className="h-16 w-3/4 rounded-xl" />
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg, i) => {
              const isOwn = msg.senderId === CURRENT_USER.id;
              const sender = userMap.get(msg.senderId);
              const senderName =
                sender?.name ??
                (msg.senderId === "assistant" ? "QuestBot" : "Unknown");

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03, duration: 0.2, ease: "easeOut" }}
                  className={`flex ${isOwn ? "justify-end" : "justify-start"}`}
                >
                  <div className="max-w-[75%]">
                    <div
                      className={`px-3.5 py-2.5 text-[15px] leading-relaxed ${
                        isOwn
                          ? "bg-[#22C55E] text-white rounded-2xl rounded-br-md"
                          : "bg-[#F2F2F2] text-black rounded-2xl rounded-bl-md"
                      }`}
                    >
                      {!isOwn && msg.senderId !== "assistant" && (
                        <p className="text-xs font-semibold mb-1 opacity-70">
                          {senderName}
                        </p>
                      )}
                      <p>{msg.content}</p>
                      <p
                        className={`text-[11px] mt-1 ${
                          isOwn ? "text-green-100" : "text-[#9CA3AF]"
                        }`}
                      >
                        {formatMessageTime(msg.createdAt)}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Input bar */}
      <div className="chat-screen__composer px-4 py-3 border-t border-[#F0F0F0] safe-area-bottom">
        <div className="flex items-center gap-2">
          <button
            onClick={() => toast.info("Emoji picker coming soon")}
            aria-label="Emoji"
            className="text-[#6B7280] flex-shrink-0"
          >
            <Smile size={20} />
          </button>

          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void handleSend()}
            placeholder="Message"
            className="flex-1 h-10 px-4 bg-[#F2F2F2] rounded-full text-[15px] text-black placeholder:text-[#9CA3AF] outline-none border-none"
          />

          <button
            onClick={() => toast.info("Camera coming soon")}
            aria-label="Camera"
            className="text-[#6B7280] flex-shrink-0"
          >
            <Camera size={20} />
          </button>

          <button
            onClick={() => toast.info("Voice message coming soon")}
            aria-label="Voice message"
            className="text-[#6B7280] flex-shrink-0"
          >
            <Mic size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
