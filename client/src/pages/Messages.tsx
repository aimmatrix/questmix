import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { MOCK_USERS, TIER_CONFIG } from "@/lib/data";
import { ArrowLeft, Send, Lock, Pin, ChevronRight, Users } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

interface ActiveQuest {
  id: string;
  title: string;
  icon: string;
  tier: keyof typeof TIER_CONFIG;
  points: number;
  location?: string;
}

export interface ChatMeta {
  id: string;
  type: "group" | "dm";
  name: string;
  avatar: string;
  members?: string[];
  activeQuest?: ActiveQuest;
}

interface ChatMessage {
  id: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  timestamp: string;
  isOwn?: boolean;
}

export const CHAT_META: Record<string, ChatMeta> = {
  gc1: {
    id: "gc1",
    type: "group",
    name: "London Legends",
    avatar: "🏆",
    members: ["Ammad", "Priya", "Marcus", "Zara"],
    activeQuest: {
      id: "q3",
      title: "Tower Bridge Crossing",
      icon: "🗺️",
      tier: "gold",
      points: 75,
      location: "Tower Bridge, London",
    },
  },
  gc2: {
    id: "gc2",
    type: "group",
    name: "Karting Crew",
    avatar: "🏎️",
    members: ["Ammad", "Kai", "Jamal"],
    activeQuest: {
      id: "q6",
      title: "Karting King",
      icon: "🏎️",
      tier: "legendary",
      points: 200,
      location: "TeamSport Karting, London",
    },
  },
  dm1: { id: "dm1", type: "dm", name: "Priya", avatar: "👩‍🎨" },
  dm2: { id: "dm2", type: "dm", name: "Marcus", avatar: "🧑‍🏫" },
};

const CHAT_MESSAGES: Record<string, ChatMessage[]> = {
  gc1: [
    { id: "m1", senderName: "Priya", senderAvatar: "👩‍🎨", text: "Just completed the Tower Bridge quest! 🎉", timestamp: "2:14 PM" },
    { id: "m2", senderName: "Marcus", senderAvatar: "🧑‍🏫", text: "No way, that's gold tier right?", timestamp: "2:15 PM" },
    { id: "m3", senderName: "Ammad", senderAvatar: "🧑‍💻", text: "We need that group photo bonus next!", timestamp: "2:16 PM", isOwn: true },
    { id: "m4", senderName: "Zara", senderAvatar: "👩‍🔬", text: "Tower Bridge at sunset tonight? 📸", timestamp: "2:18 PM" },
  ],
  gc2: [
    { id: "m1", senderName: "Kai", senderAvatar: "🧑‍🎤", text: "Who's free Saturday for TeamSport?", timestamp: "11:00 AM" },
    { id: "m2", senderName: "Jamal", senderAvatar: "🧑‍🚀", text: "I'm in — pole position challenge?", timestamp: "11:05 AM" },
    { id: "m3", senderName: "Ammad", senderAvatar: "🧑‍💻", text: "Book me in 🏎️", timestamp: "11:10 AM", isOwn: true },
  ],
  dm1: [
    { id: "m1", senderName: "Priya", senderAvatar: "👩‍🎨", text: "Did you see the new legendary quest? 👀", timestamp: "3:30 PM" },
    { id: "m2", senderName: "Ammad", senderAvatar: "🧑‍💻", text: "Karting King? Already planning it", timestamp: "3:32 PM", isOwn: true },
  ],
  dm2: [
    { id: "m1", senderName: "Marcus", senderAvatar: "🧑‍🏫", text: "GG on the Wembley quest!", timestamp: "Yesterday" },
    { id: "m2", senderName: "Ammad", senderAvatar: "🧑‍💻", text: "Thanks! Your tips helped 🙌", timestamp: "Yesterday", isOwn: true },
  ],
};

function memberAvatar(name: string) {
  return MOCK_USERS.find((u) => u.name === name)?.avatar ?? "👤";
}

function MemberAvatars({ members, size = "md" }: { members: string[]; size?: "md" | "lg" }) {
  const dim = size === "lg" ? "w-9 h-9 text-sm" : "w-7 h-7 text-xs";
  return (
    <div className="flex -space-x-2">
      {members.map((name) => (
        <div
          key={name}
          className={`${dim} rounded-full bg-white border-2 border-white shadow-sm flex items-center justify-center`}
          title={name}
        >
          {memberAvatar(name)}
        </div>
      ))}
    </div>
  );
}

interface ChatViewProps {
  variant?: "dm" | "group";
}

export function ChatView({ variant = "dm" }: ChatViewProps) {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState(CHAT_MESSAGES[id ?? ""] ?? []);

  const chat = CHAT_META[id ?? ""];
  const isGroup = variant === "group";

  if (!chat) {
    return (
      <div className="pb-24 px-4 pt-6">
        <button
          onClick={() => setLocation("/")}
          className="flex items-center gap-1 text-sm text-muted-foreground mb-4 active:scale-[0.98] transition-spring"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <p className="text-sm text-muted-foreground">Conversation not found</p>
      </div>
    );
  }

  const handleSend = () => {
    if (!draft.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        senderName: "Ammad",
        senderAvatar: "🧑‍💻",
        text: draft.trim(),
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        isOwn: true,
      },
    ]);
    setDraft("");
    toast.success("Message sent");
  };

  const tierConfig = chat.activeQuest ? TIER_CONFIG[chat.activeQuest.tier] : null;

  return (
    <div className="flex flex-col h-[100dvh] max-w-[480px] mx-auto bg-background">
      {/* Header */}
      <div
        className={`border-b border-border backdrop-blur-md ${
          isGroup
            ? "bg-gradient-to-r from-[var(--qm-green-light)]/80 to-white px-4 pt-3 pb-3"
            : "bg-white/95 px-4 py-3"
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocation("/")}
            className="p-1.5 rounded-lg hover:bg-white/60 transition-spring active:scale-[0.98] flex-shrink-0"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-display font-semibold text-sm truncate">{chat.name}</h1>
              {isGroup && <Lock size={12} className="text-[var(--qm-green)] flex-shrink-0" />}
            </div>
            {isGroup ? (
              <Badge variant="outline" className="text-[9px] mt-1 py-0 border-[var(--qm-green)]/30 text-[var(--qm-green)]">
                <Users size={9} className="mr-0.5" /> Private group · invite only
              </Badge>
            ) : (
              <p className="text-[10px] text-[var(--qm-green)] mt-0.5">Online</p>
            )}
          </div>

          <div
            className={`flex items-center justify-center text-lg flex-shrink-0 ${
              isGroup ? "w-11 h-11 rounded-xl bg-white shadow-sm" : "w-10 h-10 rounded-full bg-muted"
            }`}
          >
            {chat.avatar}
          </div>
        </div>

        {isGroup && chat.members && (
          <div className="flex items-center gap-2 mt-3 pl-10">
            <MemberAvatars members={chat.members} size="lg" />
            <span className="text-[10px] text-muted-foreground">{chat.members.length} members</span>
          </div>
        )}
      </div>

      {/* Pinned quest — groups only */}
      {isGroup && chat.activeQuest && tierConfig && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 pt-3 pb-1"
        >
          <Card
            className="p-3 cursor-pointer hover:shadow-md transition-spring active:scale-[0.98] border-[var(--qm-gold)]/25 bg-gradient-to-r from-[var(--qm-gold-light)]/40 to-white"
            onClick={() => setLocation(`/quests/${chat.activeQuest!.id}`)}
          >
            <div className="flex items-center gap-1 mb-1.5">
              <Pin size={11} className="text-[var(--qm-gold)]" />
              <span className="text-[10px] font-display font-semibold text-[var(--qm-gold)] uppercase tracking-wide">
                Active Quest
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl">{chat.activeQuest.icon}</span>
              <div className="flex-1 min-w-0">
                <p className="font-display font-semibold text-sm truncate">{chat.activeQuest.title}</p>
                {chat.activeQuest.location && (
                  <p className="text-[10px] text-muted-foreground truncate">{chat.activeQuest.location}</p>
                )}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Badge
                  className="text-[10px] border-0"
                  style={{ backgroundColor: tierConfig.bg, color: tierConfig.color }}
                >
                  +{chat.activeQuest.points}
                </Badge>
                <ChevronRight size={14} className="text-muted-foreground" />
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Messages */}
      <div className={`flex-1 overflow-y-auto px-4 py-4 space-y-3 ${isGroup ? "bg-muted/20" : ""}`}>
        {messages.map((msg, i) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03 }}
            className={`flex gap-2 ${msg.isOwn ? "flex-row-reverse" : ""}`}
          >
            {!msg.isOwn && (
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm flex-shrink-0">
                {msg.senderAvatar}
              </div>
            )}
            <div className={`max-w-[75%] ${msg.isOwn ? "items-end" : ""}`}>
              {!msg.isOwn && isGroup && (
                <p className="text-[10px] font-medium text-[var(--qm-green)] mb-0.5 ml-1">{msg.senderName}</p>
              )}
              <div
                className={`px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                  msg.isOwn
                    ? "bg-[var(--qm-green)] text-white rounded-br-md"
                    : "bg-muted text-foreground rounded-bl-md"
                }`}
              >
                {msg.text}
              </div>
              <p
                className={`text-[9px] text-muted-foreground mt-0.5 ${
                  msg.isOwn ? "text-right mr-1" : "ml-1"
                }`}
              >
                {msg.timestamp}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Composer */}
      <div className="px-4 py-3 border-t border-border bg-white safe-area-bottom mb-[72px]">
        <div className="flex items-center gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={isGroup ? "Message the group..." : "Type a message..."}
            className="flex-1 bg-muted/50 border-0 rounded-full px-4"
          />
          <Button
            size="icon"
            onClick={handleSend}
            disabled={!draft.trim()}
            className="bg-[var(--qm-green)] hover:bg-[var(--qm-green)]/90 text-white rounded-full h-9 w-9 flex-shrink-0 active:scale-[0.95] transition-spring"
          >
            <Send size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Chat view — used at /messages/:id (groups and DMs) */
export default function Messages() {
  const { id } = useParams<{ id: string }>();
  const chat = CHAT_META[id ?? ""];
  const variant = chat?.type === "group" ? "group" : "dm";
  return <ChatView variant={variant} />;
}
