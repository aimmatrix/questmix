import { useState } from "react";
import { useLocation } from "wouter";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CURRENT_USER, MOCK_USERS } from "@/lib/data";
import {
  Sparkles,
  Bell,
  Lock,
  Globe,
  Plus,
  Target,
  Users,
  Compass,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const MOCK_CHATS = [
  {
    id: "gc1",
    type: "group" as const,
    name: "London Legends",
    avatar: "🏆",
    members: ["Ammad", "Priya", "Marcus", "Zara"],
    lastMessage: "Priya: Just completed the Tower Bridge quest! 🎉",
    timestamp: "2m ago",
    unread: 3,
    hasActiveQuest: true,
  },
  {
    id: "gc2",
    type: "group" as const,
    name: "Karting Crew",
    avatar: "🏎️",
    members: ["Ammad", "Kai", "Jamal"],
    lastMessage: "Kai: Who's free Saturday for TeamSport?",
    timestamp: "1h ago",
    unread: 0,
    hasActiveQuest: true,
  },
  {
    id: "dm1",
    type: "dm" as const,
    name: "Priya",
    avatar: "👩‍🎨",
    lastMessage: "Did you see the new legendary quest? 👀",
    timestamp: "3h ago",
    unread: 1,
  },
  {
    id: "dm2",
    type: "dm" as const,
    name: "Marcus",
    avatar: "🧑‍🏫",
    lastMessage: "GG on the Wembley quest!",
    timestamp: "Yesterday",
    unread: 0,
  },
];

const MOCK_COMMUNITIES = [
  {
    id: "com1",
    name: "London Foodies",
    icon: "🍔",
    memberCount: 234,
    tags: ["food", "explore"],
    activeQuests: 5,
    description: "Discover the best food spots across London",
  },
  {
    id: "com2",
    name: "Karting League UK",
    icon: "🏎️",
    memberCount: 89,
    tags: ["karting"],
    activeQuests: 3,
    description: "Compete in weekly karting challenges",
  },
  {
    id: "com3",
    name: "Street Art Hunters",
    icon: "🎨",
    memberCount: 156,
    tags: ["creative", "explore"],
    activeQuests: 4,
    description: "Find and document London's best street art",
  },
  {
    id: "com4",
    name: "5-a-Side Finders",
    icon: "⚽",
    memberCount: 312,
    tags: ["football", "fitness"],
    activeQuests: 7,
    description: "Find pickup football games near you",
  },
];

const TAG_ICONS: Record<string, string> = {
  food: "🍔",
  explore: "🗺️",
  karting: "🏎️",
  creative: "🎨",
  football: "⚽",
  fitness: "💪",
};

type HomeTab = "chats" | "communities";

function memberAvatar(name: string) {
  return MOCK_USERS.find((u) => u.name === name)?.avatar ?? "👤";
}

function GroupAvatar({ members, emoji }: { members: string[]; emoji: string }) {
  const avatars = members.slice(0, 3).map(memberAvatar);
  return (
    <div className="relative w-12 h-12 flex-shrink-0">
      <div className="absolute inset-0 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center text-lg">
        {emoji}
      </div>
      <div className="absolute -bottom-0.5 -right-0.5 flex -space-x-1.5">
        {avatars.map((av, i) => (
          <div
            key={i}
            className="w-5 h-5 rounded-full bg-white border border-border flex items-center justify-center text-[9px] shadow-sm"
          >
            {av}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<HomeTab>("chats");

  const unreadTotal = MOCK_CHATS.reduce((sum, c) => sum + c.unread, 0);

  return (
    <div className="pb-24 px-4 pt-6 relative">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-5"
      >
        <div className="flex items-center gap-2">
          <Sparkles size={22} className="text-[var(--qm-green)]" />
          <h1 className="text-xl font-bold font-display">QuestMix</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => toast.info("No new notifications")}
            className="relative p-2 rounded-xl hover:bg-muted transition-spring active:scale-[0.98]"
          >
            <Bell size={18} className="text-muted-foreground" />
            {unreadTotal > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[var(--qm-green)] rounded-full" />
            )}
          </button>
          <div className="bg-[var(--qm-green-light)] text-[var(--qm-green)] px-3 py-1.5 rounded-full text-xs font-semibold font-display">
            🏆 {CURRENT_USER.score} pts
          </div>
        </div>
      </motion.div>

      {/* Inline tab switcher */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="flex p-1 bg-muted/60 rounded-xl mb-5"
      >
        {(["chats", "communities"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 rounded-lg text-sm font-display font-semibold capitalize transition-spring active:scale-[0.98] ${
              activeTab === tab
                ? "bg-white text-foreground shadow-sm"
                : "text-muted-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </motion.div>

      <AnimatePresence mode="wait">
        {activeTab === "chats" ? (
          <motion.div
            key="chats"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="space-y-1"
          >
            {/* Private groups hint */}
            <p className="text-[10px] text-muted-foreground flex items-center gap-1 mb-2 px-1">
              <Lock size={10} /> Private groups · invite-only
            </p>

            {MOCK_CHATS.map((chat, i) => (
              <motion.div
                key={chat.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <button
                  onClick={() => setLocation(`/messages/${chat.id}`)}
                  className="w-full text-left active:scale-[0.98] transition-spring"
                >
                  <Card className="p-3 hover:shadow-md transition-spring border-0 shadow-none bg-transparent hover:bg-muted/40">
                    <div className="flex items-center gap-3">
                      {chat.type === "group" ? (
                        <GroupAvatar members={chat.members} emoji={chat.avatar} />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-xl flex-shrink-0">
                          {chat.avatar}
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-display font-semibold text-sm truncate">{chat.name}</p>
                          {chat.type === "group" ? (
                            <Lock size={11} className="text-muted-foreground flex-shrink-0" />
                          ) : null}
                          {"hasActiveQuest" in chat && chat.hasActiveQuest && (
                            <Target size={11} className="text-[var(--qm-gold)] flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">{chat.lastMessage}</p>
                        {chat.type === "group" && (
                          <p className="text-[10px] text-muted-foreground/70 flex items-center gap-0.5 mt-0.5">
                            <Users size={9} /> {chat.members.length} members · max 20
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className="text-[10px] text-muted-foreground">{chat.timestamp}</span>
                        {chat.unread > 0 && (
                          <span className="min-w-5 h-5 px-1.5 bg-[var(--qm-green)] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                            {chat.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </Card>
                </button>
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="communities"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
          >
            <p className="text-[10px] text-muted-foreground flex items-center gap-1 mb-3 px-1">
              <Globe size={10} /> Public communities · anyone can join
            </p>

            <div className="space-y-3">
              {MOCK_COMMUNITIES.map((community, i) => (
                <motion.div
                  key={community.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card
                    className="p-4 cursor-pointer hover:shadow-md transition-spring active:scale-[0.98]"
                    onClick={() => setLocation(`/community-view/${community.id}`)}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[var(--qm-violet-light)] flex items-center justify-center text-2xl flex-shrink-0">
                        {community.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <p className="font-display font-semibold text-sm">{community.name}</p>
                          <Globe size={11} className="text-[var(--qm-violet)] flex-shrink-0" />
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-1 mb-2">
                          {community.description}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] text-muted-foreground">
                            {community.memberCount} members
                          </span>
                          <Badge className="bg-[var(--qm-gold-light)] text-[var(--qm-gold)] text-[10px] border-0">
                            <Target size={9} className="mr-0.5" />
                            {community.activeQuests} quests
                          </Badge>
                        </div>
                        <div className="flex gap-1.5 mt-2 flex-wrap">
                          {community.tags.map((tag) => (
                            <Badge key={tag} variant="outline" className="text-[10px] py-0">
                              {TAG_ICONS[tag] ?? "🏷️"} {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>

            <Button
              variant="outline"
              onClick={() => setLocation("/community")}
              className="w-full mt-5 active:scale-[0.98] transition-spring"
            >
              <Compass size={16} className="mr-2" />
              Explore Communities
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating New Chat FAB */}
      {activeTab === "chats" && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", damping: 20, stiffness: 300, delay: 0.2 }}
          onClick={() => toast.success("Start a new chat with friends!")}
          className="fixed bottom-[88px] right-[max(1rem,calc(50%-220px))] w-14 h-14 rounded-full bg-[var(--qm-green)] text-white shadow-lg shadow-[var(--qm-green)]/30 flex items-center justify-center z-40 active:scale-[0.95] transition-spring"
          aria-label="New chat"
        >
          <Plus size={24} strokeWidth={2.5} />
        </motion.button>
      )}
    </div>
  );
}
