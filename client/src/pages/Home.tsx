import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  Bell,
  ChevronRight,
  Megaphone,
  Plus,
  Search,
  Frown,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { getGroups, getMessages, getQuests, getUsers } from "@/lib/api";
import type { Group, Message, Quest } from "@shared/schema";

type HomeTab = "chats" | "communities";

interface ChatListItem {
  id: string;
  type: "group" | "dm";
  name: string;
  avatar: string;
  members?: number;
  lastMessage: string;
  timestamp: string;
  unread: number;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return "Yesterday";
}

function lastMessagePreview(msg: Message, users: Map<string, string>): string {
  const name =
    msg.senderId === "assistant"
      ? "QuestBot"
      : users.get(msg.senderId) ?? "Someone";
  return `${name}: ${msg.content}`;
}

export default function Home() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<HomeTab>("chats");
  const [chats, setChats] = useState<ChatListItem[]>([]);
  const [communities, setCommunities] = useState<Group[]>([]);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);
  const [communitiesLoading, setCommunitiesLoading] = useState(false);

  useEffect(() => {
    let alive = true;

    (async () => {
      setLoading(true);
      try {
        const [groups, allQuests, allUsers] = await Promise.all([
          getGroups("u1"),
          getQuests().catch(() => [] as Quest[]),
          getUsers().catch(() => []),
        ]);
        const userNames = new Map(allUsers.map((u) => [u.id, u.name]));
        if (!alive) return;

        setQuests(allQuests);
        const groupChats = groups.filter((g) => g.type === "group");
        setCommunities(groups.filter((g) => g.type === "community"));

        const chatItems: ChatListItem[] = await Promise.all(
          groupChats.map(async (g) => {
            let lastMessage = g.description ?? "No messages yet";
            let timestamp = timeAgo(g.createdAt);
            let unread = 0;

            try {
              const msgs = await getMessages(g.id);
              const last = msgs[msgs.length - 1];
              if (last) {
                lastMessage = lastMessagePreview(last, userNames);
                timestamp = timeAgo(last.createdAt);
              }
            } catch {
              /* keep defaults */
            }

            return {
              id: g.id,
              type: "group" as const,
              name: g.name,
              avatar: g.avatar ?? "💬",
              members: g.memberCount,
              lastMessage,
              timestamp,
              unread,
            };
          }),
        );

        if (alive) setChats(chatItems);
      } catch {
        if (alive) {
          toast.error("Failed to load chats");
          setChats([]);
          setCommunities([]);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== "communities" || communities.length > 0) return;
    setCommunitiesLoading(true);
    getGroups("u1")
      .then((groups) => setCommunities(groups.filter((g) => g.type === "community")))
      .catch(() => {
        toast.error("Failed to load communities");
        setCommunities([]);
      })
      .finally(() => setCommunitiesLoading(false));
  }, [activeTab, communities.length]);

  const handleChatClick = (chat: ChatListItem) => {
    if (chat.type === "group") {
      setLocation(`/chat/${chat.id}`);
    } else {
      setLocation(`/messages/${chat.id}`);
    }
  };

  const activeQuestsForCommunity = (community: Group) =>
    quests.filter((q) => community.interestTags.includes(q.category)).length;

  return (
    <div className="pb-6 px-4 bg-white min-h-full">
      <div className="app-page-top -mx-4 px-4 pt-5 pb-2 safe-area-top">
      {/* Header */}
      <header className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-black tracking-tight uppercase text-black">
          ZYMIX
        </h1>
        <button
          onClick={() => toast.success("Start a new chat!")}
          className="relative w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center transition-zymix active:scale-[0.96]"
          aria-label="New chat"
        >
          <Plus size={20} className="text-[#1F2937]" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#22C55E] rounded-full" />
        </button>
      </header>

      {/* Activity row */}
      <button
        onClick={() => toast.info("Activity feed coming soon")}
        className="flex items-center gap-2 w-full mb-4 transition-zymix active:opacity-70"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#FEF3C7] to-[#DCFCE7] flex items-center justify-center">
          <Bell size={16} className="text-[#22C55E]" />
        </div>
        <span className="flex-1 text-left text-[15px] font-medium text-black">
          Activity
        </span>
        <ChevronRight size={18} className="text-[#9CA3AF]" />
      </button>

      {/* Score strip — gamified stats for the current user */}
      {user && (() => {
        const questScore = user.questScore ?? user.score;
        const isUrl = /^https?:\/\//.test(user.avatar);
        const next = user.nextLevelScore || 0;
        const progress = next > 0 ? Math.min(100, Math.round((questScore / next) * 100)) : 0;
        return (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => setLocation("/profile")}
            className="w-full mb-4 p-3 bg-[#DCFCE7] rounded-2xl text-left transition-zymix active:scale-[0.97]"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-xl flex-shrink-0 overflow-hidden">
                {isUrl ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <span>{user.avatar}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[15px] text-black truncate">
                  {user.name}
                </p>
                <p className="text-xs text-[#16A34A] font-medium">
                  {questScore.toLocaleString()} pts · Lvl {user.level}
                </p>
              </div>
              {user.streak > 0 && (
                <span className="flex items-center gap-1 text-sm font-semibold text-black flex-shrink-0">
                  🔥 {user.streak}
                </span>
              )}
            </div>
            {next > 0 && (
              <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/70 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-[#22C55E]"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              </div>
            )}
          </motion.button>
        );
      })()}

      {/* Search bar */}
      <div className="flex items-center gap-2 w-full h-10 px-4 bg-[#F2F2F2] rounded-full mb-6">
        <Search size={18} className="text-[#9CA3AF] flex-shrink-0" />
        <span className="text-[15px] text-[#9CA3AF]">Search</span>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-6 mb-4 border-b border-[#F0F0F0]">
        {(["chats", "communities"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`pb-2.5 text-[15px] capitalize transition-zymix ${
              activeTab === tab
                ? "font-semibold text-black border-b-2 border-[#22C55E] -mb-px"
                : "font-normal text-[#6B7280]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "chats" ? (
          <motion.div
            key="chats"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {/* Service Notifications */}
            <button
              onClick={() => toast.info("Service notifications")}
              className="flex items-center gap-3 w-full h-[72px] transition-zymix active:opacity-70"
            >
              <div className="w-12 h-12 rounded-full bg-[#DCFCE7] flex items-center justify-center flex-shrink-0">
                <Megaphone size={20} className="text-[#22C55E]" />
              </div>
              <span className="flex-1 text-left text-[15px] font-semibold text-black">
                Service Notifications
              </span>
              <ChevronRight size={18} className="text-[#9CA3AF]" />
            </button>

            {loading ? (
              <div className="space-y-4 p-4">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
            ) : chats.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Frown size={40} className="text-[#9CA3AF] mb-3" />
                <p className="text-[15px] text-[#6B7280]">
                  You don&apos;t have any friends yet
                </p>
              </div>
            ) : (
              chats.map((chat) => (
                <button
                  key={chat.id}
                  onClick={() => handleChatClick(chat)}
                  className="flex items-center gap-3 w-full h-[72px] transition-zymix active:opacity-70"
                >
                  <div
                    className={`w-12 h-12 flex items-center justify-center text-xl flex-shrink-0 bg-[#F5F5F7] ${
                      chat.type === "group" ? "rounded-xl" : "rounded-full"
                    }`}
                  >
                    {chat.avatar}
                  </div>

                  <div className="flex-1 min-w-0 text-left">
                    <p className="font-semibold text-[15px] text-black truncate">
                      {chat.name}
                    </p>
                    {chat.type === "group" && chat.members != null && (
                      <p className="text-xs text-[#9CA3AF]">
                        {chat.members} members
                      </p>
                    )}
                    <p className="text-sm text-[#6B7280] truncate">
                      {chat.lastMessage}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                    <span className="text-xs text-[#9CA3AF]">
                      {chat.timestamp}
                    </span>
                    {chat.unread > 0 && (
                      <span className="w-5 h-5 bg-[#EF4444] text-white text-xs font-medium rounded-full flex items-center justify-center">
                        {chat.unread}
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </motion.div>
        ) : (
          <motion.div
            key="communities"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-3"
          >
            {communitiesLoading ? (
              <div className="space-y-4 p-4">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : communities.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Frown size={40} className="text-[#9CA3AF] mb-3" />
                <p className="text-[15px] text-[#6B7280]">
                  No communities yet
                </p>
              </div>
            ) : (
              communities.map((community) => (
                <button
                  key={community.id}
                  onClick={() => setLocation(`/community-view/${community.id}`)}
                  className="flex items-start gap-3 w-full p-4 bg-[#F5F5F7] rounded-2xl text-left transition-zymix active:opacity-80"
                >
                  <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center text-2xl flex-shrink-0">
                    {community.avatar ?? "🌐"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[16px] text-black">
                      {community.name}
                    </p>
                    <p className="text-[13px] text-[#6B7280] line-clamp-1 mt-0.5">
                      {community.description}
                    </p>
                    <p className="text-xs text-[#9CA3AF] mt-1">
                      {community.memberCount} members ·{" "}
                      {activeQuestsForCommunity(community)} quests
                    </p>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-[#9CA3AF] flex-shrink-0 mt-1"
                  />
                </button>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
