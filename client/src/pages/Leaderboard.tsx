import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Award } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  getIndividualLeaderboard,
  getTeamLeaderboard,
  getCommunityLeaderboard,
} from "@/lib/api";
import type {
  LeaderboardEntry,
  Team,
  CommunityLeaderboardEntry,
} from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";

type Tab = "people" | "teams" | "communities";

const TABS: { id: Tab; label: string }[] = [
  { id: "people", label: "People" },
  { id: "teams", label: "Teams" },
  { id: "communities", label: "Communities" },
];

const CURRENT_USER_ID = "u1";

const SPARKLES = [
  { top: "20%", left: "10%", size: 4, delay: "0s" },
  { top: "40%", left: "85%", size: 8, delay: "1s" },
  { top: "70%", left: "20%", size: 6, delay: "2s" },
  { top: "15%", left: "60%", size: 4, delay: "0.5s" },
  { top: "55%", left: "45%", size: 4, delay: "1.5s" },
];

interface Row {
  id: string;
  rank: number;
  avatar: string;
  name: string;
  subtitle?: string;
  score: number;
  streak?: number;
  isCurrentUser?: boolean;
  isDailyWinner?: boolean;
}

const isUrl = (avatar: string) => /^https?:\/\//.test(avatar);

function formatScore(score: number) {
  return score.toLocaleString();
}

function Avatar({
  avatar,
  size,
  borderClass,
}: {
  avatar: string;
  size: number;
  borderClass?: string;
}) {
  const cls = [
    "rounded-full bg-[#dce5d9] flex items-center justify-center overflow-hidden shrink-0",
    borderClass,
  ]
    .filter(Boolean)
    .join(" ");
  const style = { width: size, height: size, fontSize: size * 0.45 };

  if (isUrl(avatar)) {
    return (
      <div className={cls} style={style}>
        <img src={avatar} alt="" className="h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <div className={cls} style={style}>
      <span>{avatar}</span>
    </div>
  );
}

function PodiumSparkles() {
  return (
    <div className="pointer-events-none absolute inset-0 z-0">
      {SPARKLES.map((s, i) => (
        <div
          key={i}
          className="absolute animate-[leaderboard-float_4s_ease-in-out_infinite] rounded-full bg-[#22C55E]"
          style={{
            top: s.top,
            left: s.left,
            width: s.size,
            height: s.size,
            opacity: 0.3,
            animationDelay: s.delay,
          }}
        />
      ))}
    </div>
  );
}

export default function Leaderboard() {
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<Tab>("people");

  const [people, setPeople] = useState<LeaderboardEntry[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [communities, setCommunities] = useState<CommunityLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [p, t, c] = await Promise.all([
          getIndividualLeaderboard(),
          getTeamLeaderboard(),
          getCommunityLeaderboard(),
        ]);
        if (!alive) return;
        setPeople(p);
        setTeams(t);
        setCommunities(c);
      } catch {
        if (alive) toast.error("Couldn't load the leaderboard rn 😬");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const rows: Row[] = useMemo(() => {
    if (tab === "people") {
      return people.map((u) => ({
        id: u.id,
        rank: u.rank,
        avatar: u.avatar,
        name: u.name,
        subtitle: u.handle,
        score: u.score,
        isCurrentUser: u.id === CURRENT_USER_ID,
        isDailyWinner: u.isDailyWinner,
      }));
    }
    if (tab === "teams") {
      return teams.map((t) => ({
        id: t.id,
        rank: t.rank,
        avatar: "👥",
        name: t.name,
        subtitle: `${t.members.length} members`,
        score: t.totalScore,
        streak: t.streak,
      }));
    }
    return communities.map((c) => ({
      id: c.id,
      rank: c.rank,
      avatar: c.avatar || "🌐",
      name: c.name,
      subtitle: `${c.memberCount.toLocaleString()} members`,
      score: c.totalScore,
    }));
  }, [tab, people, teams, communities]);

  const sorted = [...rows].sort((a, b) => a.rank - b.rank);
  const podium = sorted.slice(0, 3);
  const rest = sorted.slice(3);

  return (
    <div className="flex min-h-full flex-col bg-[#f3fcef] text-[#161d16]">
      <header className="app-page-top sticky top-0 z-50 flex h-16 items-center bg-[#f3fcef] px-4">
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="text-[#006e2f] transition-opacity active:scale-95 hover:opacity-80"
            aria-label="Go back"
          >
            <ArrowLeft size={24} strokeWidth={2} />
          </button>
          <h1 className="text-lg font-semibold tracking-[-0.01em] text-[#161d16]">
            Leaderboard
          </h1>
          <div className="w-6" />
        </div>
      </header>

      <div className="px-4 pb-2">
        <div className="flex gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition-all active:scale-[0.98] ${
                tab === t.id
                  ? "bg-[#22C55E] text-white shadow-[0px_4px_12px_rgba(34,197,94,0.2)]"
                  : "border border-[#bccbb9]/30 bg-[#edf6ea] text-[#3d4a3d]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="flex flex-1 flex-col"
          >
            {sorted.length === 0 ? (
              <div className="px-4 py-16 text-center text-sm text-[#3d4a3d]">
                Nothing here yet — go bag some quests 🏅
              </div>
            ) : (
              <>
                {podium.length > 0 && <Podium podium={podium} />}

                <main className="flex-1 overflow-y-auto px-4 pb-8 pt-4">
                  <div className="flex flex-col gap-2">
                    {rest.map((row, i) => (
                      <RankRow key={row.id} row={row} index={i} />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setLocation("/quests")}
                    className="mt-8 w-full rounded-xl bg-[#22C55E] py-4 text-base font-bold text-white shadow-[0px_4px_12px_rgba(34,197,94,0.2)] transition-all hover:brightness-105 active:scale-[0.98]"
                  >
                    Join Active Quest
                  </button>
                </main>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}

function Podium({ podium }: { podium: Row[] }) {
  const order = [podium[1], podium[0], podium[2]].filter(Boolean) as Row[];

  return (
    <section className="relative flex flex-col items-center overflow-hidden bg-gradient-to-b from-white to-[#F0FDF4] px-4 pb-4 pt-8">
      <PodiumSparkles />

      <div className="z-10 flex w-full items-end justify-center gap-1">
        {order.map((row) => {
          const first = row.rank === 1;
          const second = row.rank === 2;

          return (
            <motion.div
              key={row.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: (first ? 1 : second ? 0 : 2) * 0.08,
                type: "spring",
                stiffness: 260,
                damping: 22,
              }}
              className={`flex flex-1 flex-col items-center ${first ? "-mt-8" : ""}`}
            >
              {first && (
                <Award
                  size={22}
                  className="mb-1 fill-yellow-500 text-yellow-500"
                  aria-hidden
                />
              )}

              <div className="relative mb-3">
                <Avatar
                  avatar={row.avatar}
                  size={first ? 64 : 52}
                  borderClass={
                    first
                      ? "border-[3px] border-[#22C55E] shadow-md"
                      : second
                        ? "border-2 border-[#E5E5E5]"
                        : "border-2 border-[#D4A373]"
                  }
                />
                <span
                  className={`absolute -bottom-1 -right-1 flex items-center justify-center rounded-full font-bold text-white shadow-sm ${
                    first
                      ? "h-6 w-6 bg-[#22C55E] text-xs"
                      : second
                        ? "h-5 w-5 bg-[#E5E5E5] text-[10px]"
                        : "h-5 w-5 bg-[#D4A373] text-[10px]"
                  }`}
                >
                  {row.rank}
                </span>
                {row.isCurrentUser && (
                  <span className="absolute -left-1 -top-1 rounded bg-[#22C55E] px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-tight text-white">
                    YOU
                  </span>
                )}
              </div>

              <div
                className={`flex w-full flex-col items-center rounded-t-xl shadow-sm ${
                  first
                    ? "h-32 justify-start bg-[#22C55E] pt-4 shadow-[0px_4px_12px_rgba(0,0,0,0.08)]"
                    : second
                      ? "h-24 justify-start bg-[#caead6] pt-3"
                      : "h-20 justify-start bg-[#e2ebde] pt-3"
                }`}
              >
                <p
                  className={`max-w-full truncate px-2 text-base font-medium ${
                    first ? "font-bold text-white" : second ? "text-[#4e6b5a]" : "text-[#161d16]"
                  }`}
                >
                  {row.name}
                </p>
                <p
                  className={`text-xs font-bold uppercase tracking-[0.05em] ${
                    first ? "text-white" : second ? "text-[#486554]" : "text-[#3d4a3d]"
                  }`}
                >
                  {formatScore(row.score)} pts
                </p>
                {row.streak ? (
                  <p
                    className={`mt-0.5 text-[11px] ${
                      first ? "text-white/90" : "text-[#3d4a3d]"
                    }`}
                  >
                    🔥 {row.streak}
                  </p>
                ) : null}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function RankRow({ row, index }: { row: Row; index: number }) {
  const isYou = row.isCurrentUser;

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      className={`flex items-center rounded-xl p-3 transition-opacity active:scale-[0.98] ${
        isYou
          ? "border border-[#22C55E] bg-[#22C55E]/10 shadow-[0px_2px_8px_rgba(34,197,94,0.1)]"
          : "border border-[#bccbb9]/30 bg-[#edf6ea] hover:opacity-90"
      }`}
    >
      <span
        className={`w-8 text-sm font-semibold tabular-nums ${
          isYou ? "text-[#006e2f]" : "text-[#3d4a3d]"
        }`}
      >
        {row.rank}
      </span>

      <div className={isYou ? "mr-3 border-2 border-[#22C55E] rounded-full" : "mr-3"}>
        <Avatar avatar={row.avatar} size={40} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p
            className={`truncate text-base font-medium text-[#161d16] ${
              isYou ? "font-bold" : ""
            }`}
          >
            {row.name}
          </p>
          {isYou && (
            <span className="shrink-0 rounded bg-[#22C55E] px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-tight text-white">
              YOU
            </span>
          )}
        </div>
        {row.subtitle && !isYou && (
          <p className="truncate text-xs text-[#3d4a3d]">{row.subtitle}</p>
        )}
        {row.streak ? (
          <p className="text-xs text-[#3d4a3d]">🔥 {row.streak}</p>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        <span className="text-xs font-bold uppercase tracking-[0.05em] text-[#006e2f]">
          {formatScore(row.score)}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#3d4a3d]">
          pts
        </span>
      </div>
    </motion.div>
  );
}

function LoadingState() {
  return (
    <div className="flex-1 px-4 pb-8">
      <div className="relative flex items-end justify-center gap-1 overflow-hidden bg-gradient-to-b from-white to-[#F0FDF4] px-2 pb-4 pt-10">
        {[1, 0, 2].map((i) => (
          <div
            key={i}
            className={`flex flex-1 flex-col items-center ${i === 0 ? "-mt-8" : ""}`}
          >
            <Skeleton
              className="mb-3 rounded-full"
              style={{ width: i === 0 ? 64 : 52, height: i === 0 ? 64 : 52 }}
            />
            <Skeleton
              className="w-full rounded-t-xl"
              style={{ height: i === 0 ? 128 : i === 1 ? 96 : 80 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex h-[52px] items-center gap-3 rounded-xl border border-[#bccbb9]/30 bg-[#edf6ea] p-3"
          >
            <Skeleton className="h-4 w-6 rounded" />
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-4 flex-1 rounded-full" />
            <Skeleton className="h-4 w-14 rounded-full" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-8 h-14 w-full rounded-xl" />
    </div>
  );
}
