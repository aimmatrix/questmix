import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft } from "lucide-react";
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

const MEDALS = ["🥇", "🥈", "🥉"];
const CURRENT_USER_ID = "u1";

// A flattened row shape every tab maps into, so the podium + list render once.
interface Row {
  id: string;
  rank: number;
  avatar: string; // emoji
  name: string;
  subtitle?: string;
  score: number;
  streak?: number;
  isCurrentUser?: boolean;
  isDailyWinner?: boolean;
}

const isUrl = (avatar: string) => /^https?:\/\//.test(avatar);

function Avatar({ avatar, size }: { avatar: string; size: number }) {
  const cls =
    "rounded-full bg-[#F5F5F7] flex items-center justify-center overflow-hidden";
  const style = { width: size, height: size, fontSize: size * 0.5 };
  if (isUrl(avatar)) {
    return (
      <div className={cls} style={style}>
        <img src={avatar} alt="" className="w-full h-full object-cover" />
      </div>
    );
  }
  return (
    <div className={cls} style={style}>
      <span>{avatar}</span>
    </div>
  );
}

export default function Leaderboard() {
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

  // Map each tab's data into the shared Row shape (already ranked by the API).
  const rows: Row[] =
    tab === "people"
      ? people.map((u) => ({
          id: u.id,
          rank: u.rank,
          avatar: u.avatar,
          name: u.name,
          subtitle: u.handle,
          score: u.score,
          isCurrentUser: u.id === CURRENT_USER_ID,
          isDailyWinner: u.isDailyWinner,
        }))
      : tab === "teams"
        ? teams.map((t) => ({
            id: t.id,
            rank: t.rank,
            avatar: "👥",
            name: t.name,
            subtitle: `${t.members.length} members`,
            score: t.totalScore,
            streak: t.streak,
          }))
        : communities.map((c) => ({
            id: c.id,
            rank: c.rank,
            avatar: c.avatar || "🌐",
            name: c.name,
            subtitle: `${c.memberCount.toLocaleString()} members`,
            score: c.totalScore,
          }));

  const sorted = [...rows].sort((a, b) => a.rank - b.rank);
  const podium = sorted.slice(0, 3);
  const rest = sorted.slice(3);

  return (
    <div className="pb-6 px-4 bg-white min-h-full">
      <div className="app-page-top -mx-4 px-4 pt-6 pb-2">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
          >
            <ArrowLeft size={18} className="text-gray-600" />
          </button>
          <div className="w-9" />
        </div>

        <h1 className="text-[28px] font-bold text-black leading-tight">
          Leaderboard
        </h1>
        <p className="text-sm text-[#6B7280] mb-4">This week · live rankings</p>

        {/* Tab pills */}
        <div className="flex gap-2 mb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 ease-out active:scale-[0.97] ${
                tab === t.id
                  ? "bg-[#22C55E] text-white shadow-sm"
                  : "bg-[#F5F5F7] text-[#6B7280]"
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
          >
            {sorted.length === 0 ? (
              <div className="text-center text-sm text-[#9CA3AF] py-16">
                Nothing here yet — go bag some quests 🏅
              </div>
            ) : (
              <>
                {podium.length > 0 && <Podium podium={podium} />}

                <div className="space-y-1.5 mt-4">
                  {rest.map((row, i) => (
                    <RankRow key={row.id} row={row} index={i} />
                  ))}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Podium — top 3, #1 raised/centered with a soft glow.
// ---------------------------------------------------------------------------
function Podium({ podium }: { podium: Row[] }) {
  // Render order: 2nd, 1st, 3rd so #1 sits in the middle.
  const order = [podium[1], podium[0], podium[2]].filter(Boolean) as Row[];

  return (
    <div className="flex items-end justify-center gap-3 px-2 pt-6">
      {order.map((row) => {
        const first = row.rank === 1;
        return (
          <motion.div
            key={row.id}
            initial={{ opacity: 0, scale: 0.7, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
              delay: (first ? 1 : row.rank === 2 ? 0 : 2) * 0.1,
              type: "spring",
              stiffness: 260,
              damping: 20,
            }}
            className={`flex flex-col items-center flex-1 ${first ? "-mt-6" : ""}`}
          >
            <div className="relative mb-2">
              {first && (
                <div className="absolute -inset-2 rounded-full bg-gradient-to-b from-[#DCFCE7] to-[#22C55E]/30 blur-sm" />
              )}
              <div
                className={`relative ${
                  first
                    ? "ring-4 ring-[#22C55E]/40 rounded-full bg-gradient-to-b from-white to-[#DCFCE7] p-0.5"
                    : ""
                }`}
              >
                <Avatar avatar={row.avatar} size={first ? 76 : 58} />
              </div>
              <span
                className={`absolute -bottom-1 -right-1 flex items-center justify-center rounded-full bg-white shadow-sm ${
                  first ? "w-8 h-8 text-xl" : "w-6 h-6 text-base"
                }`}
              >
                {MEDALS[row.rank - 1]}
              </span>
              {row.isCurrentUser && (
                <span className="absolute -top-1 -left-1 bg-[#22C55E] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-sm">
                  You
                </span>
              )}
            </div>
            <p
              className={`font-semibold text-black truncate text-center ${
                first ? "text-sm max-w-[92px]" : "text-[13px] max-w-[78px]"
              }`}
            >
              {row.name}
            </p>
            <p
              className={`font-bold text-[#22C55E] tabular-nums ${
                first ? "text-base" : "text-sm"
              }`}
            >
              {row.score.toLocaleString()}
            </p>
            {row.streak ? (
              <p className="text-[11px] text-[#6B7280]">🔥 {row.streak}</p>
            ) : null}
          </motion.div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ranked row for ranks 4+.
// ---------------------------------------------------------------------------
function RankRow({ row, index }: { row: Row; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      className={`h-16 flex items-center gap-3 px-3 rounded-2xl ${
        row.isCurrentUser ? "bg-[#DCFCE7] ring-2 ring-[#22C55E]" : "bg-[#F5F5F7]"
      }`}
    >
      <span className="w-6 font-bold text-sm text-[#6B7280] text-center tabular-nums">
        {row.rank}
      </span>
      <Avatar avatar={row.avatar} size={40} />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-[15px] text-black truncate flex items-center gap-1.5">
          <span className="truncate">{row.name}</span>
          {row.isCurrentUser && (
            <span className="flex-shrink-0 bg-[#22C55E] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              You
            </span>
          )}
        </p>
        {row.subtitle && (
          <p className="text-xs text-[#9CA3AF] truncate">{row.subtitle}</p>
        )}
      </div>
      {row.streak ? (
        <span className="text-xs text-[#6B7280] mr-1">🔥 {row.streak}</span>
      ) : null}
      <span className="font-bold text-[#22C55E] tabular-nums">
        {row.score.toLocaleString()}
      </span>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Skeleton loading state — mirrors podium + list layout.
// ---------------------------------------------------------------------------
function LoadingState() {
  return (
    <div>
      <div className="flex items-end justify-center gap-3 px-2 pt-8">
        {[58, 76, 58].map((size, i) => (
          <div
            key={i}
            className={`flex flex-col items-center flex-1 ${i === 1 ? "-mt-6" : ""}`}
          >
            <Skeleton
              className="rounded-full mb-2"
              style={{ width: size, height: size }}
            />
            <Skeleton className="h-3 w-14 mb-1 rounded-full" />
            <Skeleton className="h-3 w-8 rounded-full" />
          </div>
        ))}
      </div>
      <div className="space-y-1.5 mt-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-16 flex items-center gap-3 px-3 rounded-2xl bg-[#F5F5F7]"
          >
            <Skeleton className="w-5 h-5 rounded-full" />
            <Skeleton className="w-10 h-10 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-32 rounded-full" />
              <Skeleton className="h-2.5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-10 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
