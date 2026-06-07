import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import {
  ArrowLeft,
  CalendarDays,
  MoreHorizontal,
  Smile,
  Camera,
  Mic,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import ChatPlusMenu from "@/components/ChatPlusMenu";
import SplitBillCard from "@/components/SplitBillCard";
import ActivityVoteResults from "@/components/ActivityVoteResults";
import WildcardReveal from "@/components/WildcardReveal";
import QuestGenerator from "@/components/QuestGenerator";
import GroupVotePoll from "@/components/GroupVotePoll";
import AvailabilityHeatmap from "@/components/AvailabilityHeatmap";
import {
  getGroups,
  getGroupMembers,
  getMessages,
  getQuests,
  getUsers,
  sendMessage,
  addCalendarEvent,
  discoverActivities,
  getCalendarAvailability,
} from "@/lib/api";
import { CURRENT_USER, CURRENT_TEAM } from "@/lib/data";
import { shouldAutoFindWeekendEvents } from "@/lib/weekendIntent";
import type { Activity, GroupMember } from "@/lib/data";
import type { CalendarDay, Group, Message, Quest, TeamMember } from "@shared/schema";

// ---------------------------------------------------------------------------
// Message model — a discriminated union so cards can live inline in the chat.
// ---------------------------------------------------------------------------
type TextMsg = {
  id: string;
  kind: "text";
  senderName: string;
  senderAvatar: string;
  text: string;
  timestamp: string;
  isOwn: boolean;
};
type SystemMsg = { id: string; kind: "system"; text: string };
type LoadingMsg = { id: string; kind: "loading"; text: string; brand?: boolean };
type PollMsg = { id: string; kind: "poll"; activities: Activity[] };
type SplitMsg = {
  id: string;
  kind: "splitbill";
  total: number;
  perPerson: number;
  paidMembers: string[];
};
type ResultsMsg = { id: string; kind: "results"; activity: Activity };
type HeatmapMsg = { id: string; kind: "heatmap" };
type ChatMsg = TextMsg | SystemMsg | LoadingMsg | PollMsg | SplitMsg | ResultsMsg | HeatmapMsg;

const FIND_ACTIVITY_KEY = "questmix_find_activity";

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

function resolveActivity(a: Activity): Activity {
  return a.revealedActivity ? { ...a, ...a.revealedActivity } : a;
}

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

function questToActivity(q: Quest, index: number): Activity {
  return {
    id: q.id,
    title: q.title,
    venue: q.location ?? "London",
    date: q.timeLimit ?? "This weekend",
    price: Math.max(10, Math.round(q.points / 3)),
    matchScore: Math.max(70, 95 - index * 7),
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600",
    bookingUrl: "https://www.eventbrite.co.uk",
    category: q.category,
  };
}

function questToWildcard(q: Quest): Activity {
  const base = questToActivity(q, 0);
  return {
    ...base,
    id: `wildcard-${q.id}`,
    title: "???",
    venue: "Mystery Location",
    date: "Saturday · Time TBD",
    price: 0,
    matchScore: 100,
    image: "",
    bookingUrl: "",
    category: "wildcard",
    revealedActivity: {
      title: q.title,
      venue: q.location ?? "London",
      date: q.timeLimit ?? "This weekend",
      price: Math.max(10, Math.round(q.points / 3)),
      image:
        "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600",
      bookingUrl: "https://www.eventbrite.co.uk",
    },
  };
}

function teamMemberToGroupMember(u: TeamMember): GroupMember {
  return {
    id: u.id,
    name: u.name,
    avatar: u.avatar,
    handle: `@${u.name.toLowerCase().replace(/\s+/g, "_")}`,
  };
}

function messageToTextMsg(msg: Message, userMap: Map<string, TeamMember>): TextMsg {
  const isOwn = msg.senderId === CURRENT_USER.id;
  const sender = userMap.get(msg.senderId);
  return {
    id: msg.id,
    kind: "text",
    senderName:
      sender?.name ??
      (msg.senderId === "assistant" ? "QuestBot" : "Unknown"),
    senderAvatar:
      sender?.avatar ?? (msg.senderId === "assistant" ? "✨" : "👤"),
    text: msg.content,
    timestamp: formatMessageTime(msg.createdAt),
    isOwn,
  };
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

/** Group chat view — used at /chat/:id */
export default function GroupChat() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [chat, setChat] = useState<Group | null>(null);
  const [apiMessages, setApiMessages] = useState<Message[]>([]);
  const [inlineMessages, setInlineMessages] = useState<ChatMsg[]>([]);
  const [users, setUsers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(true);

  const [draft, setDraft] = useState("");
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [wildcardActivity, setWildcardActivity] = useState<Activity | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitAmount, setSplitAmount] = useState("");
  const [questGenOpen, setQuestGenOpen] = useState(false);
  const [activeQuest, setActiveQuest] = useState<Quest | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [availability, setAvailability] = useState<CalendarDay[]>([]);

  const timersRef = useRef<number[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const bookedRef = useRef<Set<string>>(new Set());
  const findingActivityRef = useRef(false);

  const userMap = useMemo(
    () => new Map(users.map((u) => [u.id, u])),
    [users],
  );

  const groupMembers = useMemo(
    () =>
      (members.length ? members : users.slice(0, chat?.memberCount ?? 4)).map(
        teamMemberToGroupMember,
      ),
    [members, users, chat?.memberCount],
  );

  const currentMember = useMemo<GroupMember>(
    () => ({
      id: CURRENT_USER.id,
      name: CURRENT_USER.name,
      avatar: CURRENT_USER.avatar,
      handle: CURRENT_USER.handle ?? `@${CURRENT_USER.name}`,
    }),
    [],
  );

  const messages: ChatMsg[] = useMemo(() => {
    const fromApi = apiMessages.map((m) => messageToTextMsg(m, userMap));
    return [...fromApi, ...inlineMessages];
  }, [apiMessages, inlineMessages, userMap]);

  const loadMessages = useCallback(async (groupId: string) => {
    setLoading(true);
    try {
      const data = await getMessages(groupId);
      setApiMessages(data);
    } catch {
      toast.error("Failed to load messages");
      setApiMessages([]);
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
        if (found?.type !== "group" && found) {
          setLocation(`/messages/${id}`);
          return;
        }
        setChat(found ?? null);
      } catch {
        if (alive) {
          toast.error("Failed to load group");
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
    if (!id || chatLoading || !chat) return;
    void loadMessages(id);
  }, [id, chat, chatLoading, loadMessages]);

  useEffect(() => {
    if (!chat) return;
    getQuests({ status: "active" })
      .then((quests) => {
        const match =
          quests.find((q) => chat.interestTags.includes(q.category)) ??
          quests[0] ??
          null;
        setActiveQuest(match);
      })
      .catch(() => setActiveQuest(null));
  }, [chat]);

  // Real group members (so the poll shows EVERYONE in the squad) + availability.
  useEffect(() => {
    if (!id || !chat) return;
    getGroupMembers(id)
      .then((m) => setMembers(m))
      .catch(() => setMembers([]));
    getCalendarAvailability()
      .then((days) => setAvailability(days))
      .catch(() => setAvailability([]));
  }, [id, chat]);

  useEffect(() => {
    return () => timersRef.current.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const handleFindActivity = async (wildcard = false) => {
    if (!chat || findingActivityRef.current) return;
    findingActivityRef.current = true;
    setShowPlusMenu(false);

    const loadingId = uid("loading");
    setInlineMessages((prev) => [
      ...prev,
      {
        id: loadingId,
        kind: "loading",
        brand: true,
        text: wildcard
          ? "Z.ai is rolling the dice on a mystery plan…"
          : "Searching with Z.ai for plans your squad will love…",
      },
    ]);

    // Give the branded "Searching with Z.ai" bubble a beat to be seen.
    const started = Date.now();
    try {
      const activities = await discoverActivities(chat.id, { wildcard });
      const elapsed = Date.now() - started;
      if (elapsed < 1400) await new Promise((r) => setTimeout(r, 1400 - elapsed));

      setInlineMessages((prev) => prev.filter((m) => m.id !== loadingId));

      if (activities.length === 0) {
        toast.error("No activities found for this group");
        return;
      }

      if (wildcard) {
        const wc = activities.find((a) => a.revealedActivity) ?? activities[0];
        setWildcardActivity(wc);
        return;
      }

      setInlineMessages((prev) => [
        ...prev,
        { id: uid("poll"), kind: "poll", activities },
      ]);
    } catch {
      toast.error("Failed to find activities");
      setInlineMessages((prev) => prev.filter((m) => m.id !== loadingId));
    } finally {
      findingActivityRef.current = false;
    }
  };

  // A group vote resolved → lock the plan in + add it to everyone's calendar.
  const handlePollWinner = (activity: Activity) => {
    const resolved = resolveActivity(activity);
    setInlineMessages((prev) =>
      prev.some((m) => m.kind === "results" && m.activity.id === resolved.id)
        ? prev
        : [...prev, { id: `results-${resolved.id}`, kind: "results", activity: resolved }],
    );
    toast.success("Plan locked in! 🎉");
    void handleWinnerBook(activity, { silent: true, openBooking: false });
  };

  const handleShowAvailability = () => {
    setShowPlusMenu(false);
    setInlineMessages((prev) => [...prev, { id: uid("heatmap"), kind: "heatmap" }]);
  };

  useEffect(() => {
    if (chatLoading || loading || !chat) return;
    if (sessionStorage.getItem(FIND_ACTIVITY_KEY) !== "1") return;
    sessionStorage.removeItem(FIND_ACTIVITY_KEY);
    void handleFindActivity(false);
  }, [chat, chatLoading, loading]);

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
        <p className="text-sm text-[#6B7280]">Group not found</p>
      </div>
    );
  }

  const handleSend = async () => {
    if (!draft.trim() || !id) return;
    const content = draft.trim();
    const autoFindWeekendEvents = shouldAutoFindWeekendEvents(content);
    setDraft("");
    try {
      const res = await sendMessage({
        senderId: CURRENT_USER.id,
        groupId: id,
        content,
      });
      setApiMessages((prev) => {
        const next = [...prev, res.message];
        if (res.aiReply) next.push(res.aiReply);
        return next;
      });
      if (autoFindWeekendEvents) {
        void handleFindActivity(false);
      }
    } catch {
      toast.error("Failed to send message");
      setDraft(content);
    }
  };

  const handleWinnerBook = async (
    activity: Activity,
    opts: { silent?: boolean; openBooking?: boolean } = {},
  ) => {
    const { silent = false, openBooking = true } = opts;
    if (bookedRef.current.has(activity.id)) return;
    bookedRef.current.add(activity.id);
    const resolved = resolveActivity(activity);

    try {
      const event = await addCalendarEvent({
        teamId: CURRENT_TEAM.id,
        title: resolved.title,
        date: resolved.date,
        time: undefined,
        venue: resolved.venue,
        activityId: activity.id,
        icon: "🎉",
        userId: CURRENT_USER.id,
      });

      if (event.googleEventUrl) {
        toast.success("Synced to Google Calendar ✓", {
          action: {
            label: "View",
            onClick: () => window.open(event.googleEventUrl, "_blank", "noopener,noreferrer"),
          },
        });
      } else if (!silent) {
        toast.success("Added to everyone's calendar ✓");
      }
    } catch {
      if (!silent) toast.error("Failed to add to calendar");
      bookedRef.current.delete(activity.id);
      return;
    }

    if (openBooking && activity.bookingUrl) {
      window.open(activity.bookingUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleWildcardDone = () => {
    const act = wildcardActivity;
    setWildcardActivity(null);
    if (act) {
      setInlineMessages((prev) => [
        ...prev,
        { id: `results-${act.id}`, kind: "results", activity: resolveActivity(act) },
      ]);
      toast.success("Activity locked in! 🎉");
      toast.success("Added to everyone's calendar ✓");
    }
  };

  const handleSplitBill = () => {
    setShowPlusMenu(false);
    setSplitOpen(true);
  };

  const submitSplit = () => {
    const total = parseFloat(splitAmount);
    if (!total || total <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    const memberCount = Math.max(groupMembers.length, 1);
    const perPerson = total / memberCount;
    setInlineMessages((prev) => [
      ...prev,
      {
        id: uid("split"),
        kind: "splitbill",
        total,
        perPerson,
        paidMembers: groupMembers[1] ? [groupMembers[1].id] : [],
      },
    ]);
    setSplitOpen(false);
    setSplitAmount("");
    toast.success(`Split ${memberCount} ways`);
  };

  const handleQuest = () => {
    setShowPlusMenu(false);
    setQuestGenOpen(true);
  };

  const showSenderName = (index: number) => {
    const msg = messages[index];
    if (msg.kind !== "text" || msg.isOwn) return false;
    const prev = messages[index - 1];
    if (!prev || prev.kind !== "text") return true;
    return prev.isOwn || prev.senderName !== msg.senderName;
  };

  const activeQuestCount = activeQuest ? 1 : 0;

  return (
    <div className="chat-screen max-w-[430px] mx-auto">
      {/* Header */}
      <header className="chat-screen__header flex items-center gap-3 px-4 py-3 safe-area-top border-b border-[#F0F0F0]">
        <IconButton onClick={() => setLocation("/")} label="Back">
          <ArrowLeft size={18} className="text-[#1F2937]" />
        </IconButton>

        <div className="w-10 h-10 rounded-xl bg-[#F5F5F7] flex items-center justify-center text-lg flex-shrink-0">
          {chat.avatar ?? "💬"}
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="font-semibold text-[15px] text-black truncate">
            {chat.name}
          </h1>
          <p className="text-sm text-[#6B7280]">
            {chat.memberCount} members
          </p>
        </div>

        <IconButton
          onClick={() => setLocation("/calendar")}
          label="Group calendar"
        >
          <CalendarDays size={18} className="text-[#1F2937]" />
        </IconButton>

        <IconButton
          onClick={() => toast.info("More options")}
          label="More options"
        >
          <MoreHorizontal size={18} className="text-[#1F2937]" />
        </IconButton>
      </header>

      {/* Pinned quest card */}
      {activeQuest && (
        <motion.button
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          onClick={() => setLocation(`/quests/${activeQuest.id}`)}
          className="mx-4 mt-3 p-3 bg-[#DCFCE7] rounded-xl text-left transition-zymix active:opacity-80 flex-shrink-0"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">{activeQuest.icon}</span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[15px] text-black truncate">
                {activeQuest.title}
              </p>
              <span className="inline-block mt-1 text-xs font-medium text-[#22C55E] bg-white/60 px-2 py-0.5 rounded-full">
                {activeQuestCount} active quest
                {activeQuestCount !== 1 ? "s" : ""}
              </span>
            </div>
            <ChevronRight size={18} className="text-[#6B7280] flex-shrink-0" />
          </div>
        </motion.button>
      )}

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
              if (msg.kind === "system") {
                return (
                  <motion.p
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="text-center text-xs text-[#6B7280] py-1"
                  >
                    {msg.text}
                  </motion.p>
                );
              }

              if (msg.kind === "loading") {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="flex gap-2 justify-start"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#DCFCE7] flex items-center justify-center text-sm flex-shrink-0 self-end">
                      ✨
                    </div>
                    <div className="max-w-[80%] bg-[#F2F2F2] rounded-2xl rounded-bl-md px-3.5 py-3">
                      {msg.brand && (
                        <span className="inline-flex items-center gap-1 mb-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#16A34A] shadow-sm">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                          POWERED BY Z.AI
                        </span>
                      )}
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] text-black">{msg.text}</span>
                      </div>
                      <div className="flex items-center gap-1 mt-2">
                        {[0, 1, 2].map((d) => (
                          <motion.span
                            key={d}
                            className="w-1.5 h-1.5 rounded-full bg-[#22C55E]"
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{
                              duration: 0.9,
                              repeat: Infinity,
                              delay: d * 0.15,
                              ease: "easeInOut",
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </motion.div>
                );
              }

              if (msg.kind === "poll") {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                  >
                    <GroupVotePoll
                      activities={msg.activities}
                      members={groupMembers}
                      currentUser={currentMember}
                      onWinner={handlePollWinner}
                    />
                  </motion.div>
                );
              }

              if (msg.kind === "heatmap") {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                  >
                    <AvailabilityHeatmap
                      days={availability}
                      memberCount={groupMembers.length || 4}
                      onPick={(day, slot) => {
                        toast.success(`Locked in ${day.day} ${slot} for the squad ✓`);
                      }}
                    />
                  </motion.div>
                );
              }

              if (msg.kind === "splitbill") {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                  >
                    <SplitBillCard
                      total={msg.total}
                      perPerson={msg.perPerson}
                      members={groupMembers}
                      paidMembers={msg.paidMembers}
                    />
                  </motion.div>
                );
              }

              if (msg.kind === "results") {
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                  >
                    <ActivityVoteResults
                      activity={msg.activity}
                      members={groupMembers}
                    />
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03, duration: 0.2, ease: "easeOut" }}
                  className={`flex gap-2 ${msg.isOwn ? "justify-end" : "justify-start"}`}
                >
                  {!msg.isOwn && (
                    <div className="w-8 h-8 rounded-full bg-[#F5F5F7] flex items-center justify-center text-sm flex-shrink-0 self-end">
                      {msg.senderAvatar}
                    </div>
                  )}

                  <div className="max-w-[75%]">
                    {showSenderName(i) && (
                      <p className="text-sm font-semibold text-black mb-1 ml-1">
                        {msg.senderName}
                      </p>
                    )}
                    <div
                      className={`px-3.5 py-2.5 text-[15px] leading-relaxed ${
                        msg.isOwn
                          ? "bg-[#22C55E] text-white rounded-2xl rounded-br-md"
                          : "bg-[#F2F2F2] text-black rounded-2xl rounded-bl-md"
                      }`}
                    >
                      <p>{msg.text}</p>
                      <p
                        className={`text-[11px] mt-1 ${
                          msg.isOwn ? "text-green-100" : "text-[#9CA3AF]"
                        }`}
                      >
                        {msg.timestamp}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Input bar */}
      <div className="chat-screen__composer px-4 py-3 border-t border-[#F0F0F0] safe-area-bottom">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPlusMenu(true)}
            aria-label="Add"
            className="w-8 h-8 flex items-center justify-center text-2xl text-[#1F2937] flex-shrink-0 leading-none transition-zymix active:scale-[0.92]"
          >
            +
          </button>

          <div className="relative flex-1">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleSend()}
              placeholder="Message"
              className="w-full h-10 pl-4 pr-10 bg-[#F2F2F2] rounded-full text-[15px] text-black placeholder:text-[#9CA3AF] outline-none border-none"
            />
            <button
              onClick={() => toast.info("Emoji picker coming soon")}
              aria-label="Emoji"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280]"
            >
              <Smile size={20} />
            </button>
          </div>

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

      {/* "+" menu */}
      <ChatPlusMenu
        open={showPlusMenu}
        onClose={() => setShowPlusMenu(false)}
        onFindActivity={() => void handleFindActivity(false)}
        onSplitBill={handleSplitBill}
        onQuest={handleQuest}
        onWildcard={() => void handleFindActivity(true)}
        onCalendar={handleShowAvailability}
      />

      {/* AI quest generator */}
      <QuestGenerator open={questGenOpen} onClose={() => setQuestGenOpen(false)} />

      {/* Wildcard reveal overlay */}
      <AnimatePresence>
        {wildcardActivity && (
          <WildcardReveal
            activity={wildcardActivity}
            onDone={handleWildcardDone}
          />
        )}
      </AnimatePresence>

      {/* Split bill quick input */}
      <AnimatePresence>
        {splitOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center px-6"
            onClick={() => setSplitOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="w-full max-w-[340px] bg-white rounded-2xl p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="font-semibold text-[15px] text-black mb-3">
                What's the total?
              </p>
              <div className="relative mb-4">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6B7280]">
                  £
                </span>
                <input
                  autoFocus
                  type="number"
                  inputMode="decimal"
                  value={splitAmount}
                  onChange={(e) => setSplitAmount(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submitSplit()}
                  placeholder="0.00"
                  className="w-full h-11 pl-8 pr-4 bg-[#F2F2F2] rounded-xl text-[15px] text-black placeholder:text-[#9CA3AF] outline-none border-none"
                />
              </div>
              <button
                onClick={submitSplit}
                className="w-full h-11 rounded-full bg-[#22C55E] text-white font-semibold transition-zymix active:scale-[0.98]"
              >
                Split equally
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
