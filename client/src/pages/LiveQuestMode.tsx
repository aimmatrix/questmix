import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Check, Loader2, Share2 } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import SpotifyQuestPlayer from "@/components/SpotifyQuestPlayer";
import {
  acceptChallenge,
  getChallengeStatus,
  getTeam,
  getQuests,
  createPost,
} from "@/lib/api";
import { CURRENT_TEAM } from "@/lib/data";
import type { LiveParticipant, LiveQuestItem } from "@/lib/data";
import {
  participantsFromChallenge,
  resolveLiveSessionSource,
} from "@/lib/liveQuestSession";

const SESSION_DURATION = 45;
const DEFAULT_USER_ID = "u1";

interface FeedItem {
  id: string;
  type: "started" | "completed" | "system";
  participant: string;
  avatar: string;
  questTitle: string;
  points?: number;
  timestamp: string;
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatFeedTime(elapsed: number): string {
  if (elapsed < 60) return `${elapsed}s ago`;
  return `${Math.floor(elapsed / 60)}m ago`;
}

function rankedParticipants(participants: LiveParticipant[]): LiveParticipant[] {
  return [...participants].sort((a, b) => b.score - a.score);
}

export default function LiveQuestMode() {
  const [, setLocation] = useLocation();
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [quests, setQuests] = useState<LiveQuestItem[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sessionName, setSessionName] = useState("Live Quest Session");
  const [initialRanks, setInitialRanks] = useState<Record<string, number>>({});

  const feedEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const storedChallenge = sessionStorage.getItem("questmix_challenge_id");
    const source = resolveLiveSessionSource(
      window.location.search,
      storedChallenge,
      CURRENT_TEAM.id,
    );

    const load = async () => {
      setLoading(true);
      try {
        const [session, apiQuests] = await Promise.all([
          source.kind === "team"
            ? getTeam(source.id).then((team) => ({
                name: `${team.name} · Saturday Sprint`,
                participants: team.members.map((m) => ({
                  id: m.id,
                  name: m.name,
                  avatar: m.avatar,
                  score: 0,
                })),
              }))
            : source.kind === "challenge"
              ? getChallengeStatus(source.id).then((challenge) => ({
                  name: `${challenge.challenger.name} vs ${challenge.opponent.name} · ${challenge.questTitle}`,
                  participants: participantsFromChallenge(challenge),
                }))
              : acceptChallenge(source.id).then(({ challenge }) => {
                  sessionStorage.setItem("questmix_challenge_id", challenge.id);
                  return {
                    name: `${challenge.challenger.name} vs ${challenge.opponent.name} · ${challenge.questTitle}`,
                    participants: participantsFromChallenge(challenge),
                  };
                }),
          getQuests({ status: "available" }),
        ]);
        setSessionName(session.name);
        const mappedParticipants: LiveParticipant[] = session.participants;
        setParticipants(mappedParticipants);
        setInitialRanks(
          Object.fromEntries(mappedParticipants.map((p, i) => [p.id, i + 1]))
        );
        setQuests(
          apiQuests.slice(0, 4).map((q) => ({
            id: q.id,
            title: q.title,
            points: q.points,
            status: "available" as const,
            icon: q.icon,
          }))
        );
      } catch {
        toast.error("Failed to load live session");
        setParticipants([]);
        setQuests([]);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  useEffect(() => {
    if (complete) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= SESSION_DURATION) {
          setComplete(true);
          return SESSION_DURATION;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [complete]);

  const addFeed = (item: Omit<FeedItem, "timestamp">, atElapsed: number) => {
    setFeed((prev) => [
      ...prev,
      { ...item, timestamp: formatFeedTime(atElapsed) },
    ]);
  };

  useEffect(() => {
    if (complete || loading || quests.length === 0 || participants.length === 0) return;

    const timers: number[] = [];
    const questIds = quests.map((q) => q.id);
    const participantIds = participants.map((p) => p.id);

    timers.push(
      window.setTimeout(() => {
        setQuests((prev) =>
          prev.map((q, idx) =>
            idx === 2 ? { ...q, status: "in_progress" } : q
          )
        );
        addFeed(
          {
            id: "e1",
            type: "started",
            participant: "Marcus",
            avatar: "🧑‍🏫",
            questTitle: "Karting Lap Quest",
          },
          5
        );
      }, 5000)
    );

    const p0 = participants[0];
    const p1 = participants[1] ?? participants[0];
    const p2 = participants[2] ?? participants[0];
    const p3 = participants[3] ?? participants[0];
    const q0 = quests[0];
    const q1 = quests[1] ?? quests[0];
    const q2 = quests[2] ?? quests[0];
    const q3 = quests[3] ?? quests[0];

    timers.push(
      window.setTimeout(() => {
        setQuests((prev) =>
          prev.map((q) =>
            q.id === questIds[0]
              ? { ...q, status: "completed", completedBy: p0.name }
              : q
          )
        );
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === p0.id ? { ...p, score: p.score + (q0?.points ?? 50) } : p
          )
        );
        addFeed(
          {
            id: "e2",
            type: "completed",
            participant: p0.name,
            avatar: p0.avatar,
            questTitle: q0?.title ?? "Quest",
            points: q0?.points ?? 50,
          },
          12
        );
      }, 12000)
    );

    timers.push(
      window.setTimeout(() => {
        setQuests((prev) =>
          prev.map((q) =>
            q.id === questIds[1]
              ? { ...q, status: "completed", completedBy: p1.name }
              : q
          )
        );
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === p1.id ? { ...p, score: p.score + (q1?.points ?? 75) } : p
          )
        );
        addFeed(
          {
            id: "e3",
            type: "completed",
            participant: p1.name,
            avatar: p1.avatar,
            questTitle: q1?.title ?? "Quest",
            points: q1?.points ?? 75,
          },
          20
        );
      }, 20000)
    );

    timers.push(
      window.setTimeout(() => {
        setQuests((prev) =>
          prev.map((q) =>
            q.id === questIds[2]
              ? { ...q, status: "completed", completedBy: p2.name }
              : q
          )
        );
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === p2.id ? { ...p, score: p.score + (q2?.points ?? 60) } : p
          )
        );
        addFeed(
          {
            id: "e4",
            type: "completed",
            participant: p2.name,
            avatar: p2.avatar,
            questTitle: q2?.title ?? "Quest",
            points: q2?.points ?? 60,
          },
          30
        );
      }, 30000)
    );

    timers.push(
      window.setTimeout(() => {
        setQuests((prev) =>
          prev.map((q) =>
            q.id === questIds[3]
              ? { ...q, status: "completed", completedBy: p3.name }
              : q
          )
        );
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === p3.id ? { ...p, score: p.score + (q3?.points ?? 50) } : p
          )
        );
        addFeed(
          {
            id: "e5",
            type: "completed",
            participant: p3.name,
            avatar: p3.avatar,
            questTitle: q3?.title ?? "Quest",
            points: q3?.points ?? 50,
          },
          38
        );
      }, 38000)
    );

    timers.push(
      window.setTimeout(() => {
        setComplete(true);
        addFeed(
          {
            id: "e6",
            type: "system",
            participant: "",
            avatar: "🏆",
            questTitle: "SESSION COMPLETE",
          },
          45
        );
      }, 45000)
    );

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [complete, loading, quests, participants]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [feed]);

  // When every quest is completed, hold 3s then show the end screen.
  useEffect(() => {
    if (complete) return;
    if (quests.length > 0 && quests.every((q) => q.status === "completed")) {
      const t = window.setTimeout(() => setComplete(true), 3000);
      return () => window.clearTimeout(t);
    }
  }, [quests, complete]);

  const ranked = useMemo(() => rankedParticipants(participants), [participants]);
  const maxScore = Math.max(...participants.map((p) => p.score), 1);
  const completedCount = quests.filter((q) => q.status === "completed").length;
  const totalPoints = participants.reduce((sum, p) => sum + p.score, 0);
  const isSessionActive = !loading && !complete;

  // Current user's scoreboard rank — drives the Spotify "pick up the pace" moment.
  const userRank = useMemo(() => {
    const youId = ranked.find((p) => p.id === DEFAULT_USER_ID)?.id ?? ranked[0]?.id;
    const idx = ranked.findIndex((p) => p.id === youId);
    return idx === -1 ? null : idx + 1;
  }, [ranked]);

  const handleShareResults = async () => {
    const winner = ranked[0];
    try {
      await createPost({
        authorId: DEFAULT_USER_ID,
        questTitle: sessionName,
        caption: `🏆 ${sessionName} complete! Winner: ${winner?.name ?? "—"} with ${winner?.score ?? 0} pts. ${completedCount} quests · ${totalPoints} total points.`,
        tier: "gold",
      });
      toast.success("Results shared to The Mix!");
    } catch {
      toast.error("Failed to share results");
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="relative mx-auto min-h-screen max-w-[430px] bg-white px-5 pb-28 pt-6">
      {/* Header */}
      <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setLocation("/challenge")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-gray-600 active:scale-95"
          aria-label="Go back"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="flex items-center justify-center gap-1.5">
            <motion.span
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
              className="text-base"
            >
              🔴
            </motion.span>
            <span className="text-xs font-bold uppercase tracking-wide text-[#EF4444]">
              LIVE
            </span>
          </div>
          <p className="truncate text-sm font-semibold text-black">{sessionName}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-bold text-xl tabular-nums text-black">
            {formatClock(elapsed)}
          </p>
        </div>
      </div>

      {/* Scoreboard */}
      <section className="mb-6">
        <div className="rounded-2xl bg-[#F5F5F7] p-4">
          <AnimatePresence mode="popLayout">
            {ranked.map((p, i) => (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  layout: { duration: 0.3, ease: "easeOut" },
                  opacity: { duration: 0.2 },
                }}
                className={`flex items-center gap-3 ${i > 0 ? "mt-3" : ""}`}
              >
                <span className="w-5 shrink-0 text-center text-sm font-bold text-gray-500">
                  {i + 1}
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-lg">
                  {p.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-black">
                      {p.name}
                    </span>
                    <motion.span
                      key={p.score}
                      initial={{ scale: 1.15 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.3, ease: "easeOut" }}
                      className="shrink-0 text-sm font-bold text-[#22C55E]"
                    >
                      {p.score}
                    </motion.span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                    <motion.div
                      className="h-full rounded-full bg-[#22C55E]"
                      animate={{ width: `${(p.score / maxScore) * 100}%` }}
                      transition={{ duration: 0.3, ease: "easeOut" }}
                    />
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </section>

      {/* Active Quests */}
      <section className="mb-6">
        <h2 className="mb-3 font-semibold text-black">Active Quests</h2>
        <div className="space-y-2">
          {quests.map((q, i) => (
            <motion.div
              key={q.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.06, duration: 0.2, ease: "easeOut" }}
              className="flex items-center gap-3 rounded-xl bg-white p-3"
            >
              <QuestStatusIndicator quest={q} />
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-sm font-semibold ${
                    q.status === "completed" ? "text-gray-500" : "text-black"
                  }`}
                >
                  {q.title}
                </p>
                <p className="text-xs text-gray-500">
                  {q.status === "completed" && q.completedBy
                    ? `${q.completedBy} completed! +${q.points}pts`
                    : q.status === "in_progress"
                      ? `Marcus is attempting...`
                      : `${q.points} pts`}
                </p>
              </div>
              <div className="shrink-0 text-right">
                {q.status === "completed" ? (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#22C55E]">
                    <Check size={14} className="text-white" strokeWidth={3} />
                  </span>
                ) : q.status === "in_progress" ? (
                  <Loader2 size={18} className="animate-spin text-orange-500" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-gray-300" />
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Live feed */}
      <section>
        <h2 className="mb-3 font-semibold text-black">Live Feed</h2>
        <div className="max-h-48 space-y-2 overflow-y-auto">
          <AnimatePresence initial={false}>
            {feed.map((n) => (
              <motion.div
                key={n.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="flex items-start gap-2 rounded-2xl bg-[#F5F5F7] p-3"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center text-sm">
                  {n.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  {n.type === "started" ? (
                    <p className="text-sm text-black">
                      <span className="font-semibold">{n.participant}</span>{" "}
                      <span className="text-gray-500">started</span>{" "}
                      {n.questTitle}
                    </p>
                  ) : n.type === "completed" ? (
                    <p className="text-sm text-black">
                      <span className="font-semibold">{n.participant}</span>{" "}
                      completed {n.questTitle}!{" "}
                      <span className="font-bold text-[#22C55E]">
                        +{n.points}pts
                      </span>
                    </p>
                  ) : (
                    <p className="text-sm font-bold text-[#22C55E]">
                      {n.questTitle}
                    </p>
                  )}
                  <p className="text-xs text-gray-400">{n.timestamp}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={feedEndRef} />
        </div>
      </section>

      {/* Quest Soundtrack — Spotify mini player, popup & smart music moments */}
      <SpotifyQuestPlayer
        active={isSessionActive}
        sessionComplete={complete}
        completedCount={completedCount}
        userRank={userRank}
      />

      {/* End screen overlay */}
      <AnimatePresence>
        {complete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="mx-auto w-full max-w-[430px] rounded-t-3xl bg-white px-5 pb-20 pt-8"
            >
              <h2 className="text-center text-2xl font-bold text-black">
                🏆 Session Complete!
              </h2>
              <p className="mt-1 text-center text-sm text-gray-500">
                {completedCount} quests completed · {totalPoints} total points ·
                45 minutes
              </p>

              <div className="mt-6 space-y-2">
                {ranked.map((p, i) => {
                  const prevRank = initialRanks[p.id];
                  const delta = prevRank - (i + 1);
                  const isWinner = i === 0;
                  return (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.08, duration: 0.2 }}
                      className={`flex items-center gap-3 rounded-2xl p-4 ${
                        isWinner
                          ? "border-2 border-[#F59E0B] bg-[#FEF3C7]/30"
                          : "bg-[#F5F5F7]"
                      }`}
                    >
                      <span className="w-8 text-center text-lg">
                        {isWinner ? "👑" : i + 1}
                      </span>
                      <span className="text-2xl">{p.avatar}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-black">{p.name}</p>
                        {isWinner && (
                          <p className="text-xs font-bold text-[#F59E0B]">Winner!</p>
                        )}
                        {delta !== 0 && (
                          <p
                            className={`text-xs font-medium ${
                              delta > 0 ? "text-[#22C55E]" : "text-red-500"
                            }`}
                          >
                            {delta > 0 ? `↑${delta}` : `↓${Math.abs(delta)}`}
                          </p>
                        )}
                      </div>
                      <span className="font-bold text-[#22C55E]">{p.score}</span>
                    </motion.div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void handleShareResults()}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#22C55E] py-3 font-semibold text-white active:scale-[0.98]"
              >
                <Share2 size={18} />
                Share Results
              </button>
              <button
                type="button"
                onClick={() => setLocation("/")}
                className="mt-3 w-full rounded-full bg-[#F5F5F7] py-3 font-semibold text-black active:scale-[0.98]"
              >
                Back to Home
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function QuestStatusIndicator({ quest }: { quest: LiveQuestItem }) {
  if (quest.status === "completed") {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#22C55E]">
        <Check size={14} className="text-white" strokeWidth={3} />
      </span>
    );
  }
  if (quest.status === "in_progress") {
    return (
      <motion.span
        animate={{ opacity: [1, 0.35, 1], scale: [1, 0.85, 1] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        className="h-3 w-3 shrink-0 rounded-full bg-orange-500"
      />
    );
  }
  return <span className="h-2 w-2 shrink-0 rounded-full bg-gray-400" />;
}
