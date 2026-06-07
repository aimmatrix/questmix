import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { Radar } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import VSScreen from "@/components/VSScreen";
import AvailabilityHeatmap from "@/components/AvailabilityHeatmap";
import {
  acceptChallenge,
  getChallenges,
  getChallengeHistory,
  findOpponents,
  getCalendarAvailability,
} from "@/lib/api";
import type {
  Challenge,
  ChallengeGroup,
  ChallengeMember,
  CalendarDay,
} from "@shared/schema";
import { MY_CHALLENGE_GROUP } from "@/lib/data";

type MatchPhase = "idle" | "searching" | "vs";

/** The squad I'm challenging on behalf of. */
const MY_GROUP: ChallengeGroup = {
  ...MY_CHALLENGE_GROUP,
  id: "cg_me",
  members: [
    { name: "ammad_k", avatar: "🧑‍💻" },
    { name: "priya.creates", avatar: "👩‍🎨" },
    { name: "zara_vibes", avatar: "👩‍🔬" },
    { name: "jess.explores", avatar: "👩‍💼" },
  ],
};

/** Real squad members for a group, falling back to neutral chips by count. */
function membersForGroup(group: ChallengeGroup): ChallengeMember[] {
  if (group.members && group.members.length > 0) return group.members;
  const count = Math.max(1, group.memberCount || 1);
  return Array.from({ length: count }, () => ({ name: "Squad member", avatar: "👤" }));
}

/** A small stacked emoji-avatar row showing everyone in a squad + a count. */
function SquadStack({
  group,
  align = "left",
}: {
  group: ChallengeGroup;
  align?: "left" | "right";
}) {
  const members = membersForGroup(group);
  return (
    <div className={`flex items-center gap-1.5 ${align === "right" ? "flex-row-reverse" : ""}`}>
      <div className={`flex -space-x-1.5 ${align === "right" ? "flex-row-reverse space-x-reverse" : ""}`}>
        {members.map((m, i) => (
          <span
            key={`${m.name}-${i}`}
            title={m.name}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#F5F5F7] text-xs"
          >
            {m.avatar}
          </span>
        ))}
      </div>
      <span className="text-[11px] font-medium text-gray-400">{members.length} in</span>
    </div>
  );
}

function ActiveChallengeCard({
  challenge,
  index,
  onViewLive,
}: {
  challenge: Challenge;
  index: number;
  onViewLive: (challengeId: string) => void;
}) {
  const { challenger, opponent, challengerScore, opponentScore, status } = challenge;
  const isPending = status === "pending";
  const total = challengerScore + opponentScore || 1;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.06, duration: 0.2, ease: "easeOut" }}
      className="mb-3 rounded-2xl bg-[#F5F5F7] p-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-black">
          ⚔️ Challenge
        </span>
        {!isPending && challenge.timeRemaining && (
          <span className="text-xs text-gray-500">
            {challenge.timeRemaining} left
          </span>
        )}
        {isPending && (
          <span className="text-xs font-medium text-orange-500">Pending</span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="flex flex-1 items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-xl">
            {challenger.avatar}
          </div>
          <p className="truncate text-sm font-medium text-black">{challenger.name}</p>
        </div>

        <div className="flex shrink-0 flex-col items-center">
          <span className="text-2xl font-bold text-[#22C55E]">{challengerScore}</span>
          <span className="text-xs text-gray-400">vs</span>
          <span className="text-2xl font-bold text-red-500">{opponentScore}</span>
        </div>

        <div className="flex flex-1 flex-row-reverse items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-xl">
            {opponent.avatar}
          </div>
          <p className="truncate text-right text-sm font-medium text-black">
            {opponent.name}
          </p>
        </div>
      </div>

      {/* Everyone participating — both squads' members */}
      <div className="mt-3 flex items-center justify-between">
        <SquadStack group={challenger} align="left" />
        <SquadStack group={opponent} align="right" />
      </div>

      {!isPending && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
          <motion.div
            className="h-full rounded-full bg-[#22C55E]"
            initial={{ width: 0 }}
            animate={{ width: `${(challengerScore / total) * 100}%` }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          />
        </div>
      )}

      {!isPending && (
        <button
          type="button"
          onClick={() => onViewLive(challenge.id)}
          className="mt-3 w-full text-center text-sm font-semibold text-[#22C55E] active:opacity-70"
        >
          View Live
        </button>
      )}
    </motion.div>
  );
}

function HistoryRow({ challenge, index }: { challenge: Challenge; index: number }) {
  const won = challenge.result === "win";
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.06, duration: 0.2, ease: "easeOut" }}
      className="mb-2 flex items-center gap-3 rounded-2xl bg-[#F5F5F7] p-4"
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          won ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
        }`}
      >
        {won ? "W" : "L"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-black">
          vs {challenge.opponent.name}
        </p>
        <p className="text-xs text-gray-500">{challenge.questTitle}</p>
        <div className="mt-1.5">
          <SquadStack group={challenge.opponent} align="left" />
        </div>
      </div>
      <span className="shrink-0 text-sm text-gray-500">
        {challenge.challengerScore} - {challenge.opponentScore}
      </span>
    </motion.div>
  );
}

export default function ChallengePage() {
  const [, setLocation] = useLocation();
  const [phase, setPhase] = useState<MatchPhase>("idle");
  const [opponent, setOpponent] = useState<ChallengeGroup | null>(null);
  const [myGroup, setMyGroup] = useState<ChallengeGroup>(MY_GROUP);
  const [activeChallenges, setActiveChallenges] = useState<Challenge[]>([]);
  const [history, setHistory] = useState<Challenge[]>([]);
  const [availability, setAvailability] = useState<CalendarDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [challengeId, setChallengeId] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [challenges, hist, days] = await Promise.all([
          getChallenges(),
          getChallengeHistory(),
          getCalendarAvailability(),
        ]);
        setActiveChallenges(challenges);
        setHistory(hist);
        setAvailability(days);
        // Adopt my real squad from the live data if present.
        const mine = challenges.find((c) => c.challenger.id === MY_GROUP.id)?.challenger;
        if (mine) setMyGroup(mine);
      } catch {
        toast.error("Failed to load challenges");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const handleFindOpponents = async (): Promise<void> => {
    setPhase("searching");
    setOpponent(null);
    // Kick off the search and hold the radar for a beat so the reveal lands.
    const started = Date.now();
    try {
      const { opponent: rival } = await findOpponents(myGroup.id);
      // Keep the scanning animation up for ~2s minimum for drama.
      const elapsed = Date.now() - started;
      const wait = Math.max(0, 2000 - elapsed);
      window.setTimeout(() => {
        setOpponent(rival);
        setChallengeId(rival.id);
        setPhase("vs");
      }, wait);
    } catch {
      toast.error("Failed to find opponents");
      setPhase("idle");
    }
  };

  const handleDismissVS = async (): Promise<void> => {
    if (!challengeId) {
      toast.error("Failed to accept challenge");
      throw new Error("No challenge selected");
    }

    try {
      const { challenge } = await acceptChallenge(challengeId);
      sessionStorage.setItem("questmix_challenge_id", challenge.id);
    } catch (err) {
      toast.error("Failed to accept challenge");
      throw err;
    }

    setPhase("idle");
    toast.success("Challenge accepted! Good luck!");
  };

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-full" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  const myMembers = membersForGroup(myGroup);

  return (
    <div className="mx-auto min-h-screen max-w-[430px] bg-white px-4 pb-28 pt-6">
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="mb-5"
      >
        <h1 className="text-[30px] font-bold text-black">Challenges</h1>
        <p className="mt-0.5 text-sm text-gray-500">
          Take on rival squads, climb the ranks
        </p>
      </motion.div>

      {/* #10 — pick a time first: squad availability before finding a team */}
      {availability.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut", delay: 0.04 }}
          className="mb-4"
        >
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Lock a time first
          </p>
          <AvailabilityHeatmap
            days={availability}
            memberCount={myMembers.length}
            title="Squad Availability"
            onPick={(d, s) => toast.success(`Locked ${d.day} ${s}`)}
          />
        </motion.div>
      )}

      <motion.button
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: "easeOut", delay: 0.05 }}
        onClick={() => void handleFindOpponents()}
        disabled={phase === "searching"}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#22C55E] font-semibold text-white active:scale-[0.98] disabled:opacity-70"
      >
        {phase === "searching" ? (
          <>
            <Radar size={18} className="animate-spin" />
            Scanning...
          </>
        ) : (
          "Find Opponents"
        )}
      </motion.button>

      {/* #2 — Matchmaking radar / scanning animation */}
      <AnimatePresence>
        {phase === "searching" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="mt-4 overflow-hidden rounded-2xl bg-[#0f172a] p-6 text-center"
          >
            {/* Radar sweep */}
            <div className="relative mx-auto h-32 w-32">
              {/* Concentric rings */}
              {[1, 0.66, 0.33].map((scale) => (
                <div
                  key={scale}
                  className="absolute left-1/2 top-1/2 rounded-full border border-[#22C55E]/30"
                  style={{
                    width: `${scale * 100}%`,
                    height: `${scale * 100}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              ))}
              {/* Pulsing outer ping */}
              {[0, 1].map((i) => (
                <motion.div
                  key={`ping-${i}`}
                  className="absolute left-1/2 top-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#22C55E]/40"
                  initial={{ scale: 0.3, opacity: 0.7 }}
                  animate={{ scale: 1.1, opacity: 0 }}
                  transition={{ duration: 2, repeat: Infinity, delay: i * 1, ease: "easeOut" }}
                />
              ))}
              {/* Sweeping cone */}
              <motion.div
                className="absolute left-1/2 top-1/2 h-1/2 w-1/2 origin-bottom-left"
                style={{
                  background:
                    "conic-gradient(from 0deg, rgba(34,197,94,0.45), rgba(34,197,94,0) 70deg)",
                  borderTopLeftRadius: "100%",
                }}
                animate={{ rotate: 360 }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
              />
              {/* My squad at the center */}
              <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 -space-x-2">
                {myMembers.slice(0, 4).map((m, i) => (
                  <motion.span
                    key={`${m.name}-${i}`}
                    animate={{ scale: [1, 1.12, 1] }}
                    transition={{
                      duration: 1.2,
                      repeat: Infinity,
                      delay: i * 0.12,
                      ease: "easeInOut",
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#22C55E] bg-[#0f172a] text-base shadow-[0_0_10px_rgba(34,197,94,0.5)]"
                  >
                    {m.avatar}
                  </motion.span>
                ))}
              </div>
            </div>

            <p className="mt-5 font-semibold text-white">
              Scanning London for a worthy opponent…
            </p>
            <p className="mt-1 text-sm font-medium text-[#22C55E]">
              {myGroup.name} · {myMembers.length} in
            </p>
            <p className="mt-3 text-xs text-gray-400">
              Matching on ✓ skill level ✓ same city ✓ shared interests
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* VS screen overlay — everyone in both squads */}
      {phase === "vs" && opponent && (
        <VSScreen
          challenger={myGroup}
          opponent={opponent}
          onDismiss={handleDismissVS}
        />
      )}

      {/* Active challenges */}
      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-black">Active Challenges</h2>
        {activeChallenges.length > 0 ? (
          activeChallenges.map((c, i) => (
            <ActiveChallengeCard
              key={c.id}
              challenge={c}
              index={i}
              onViewLive={(id) => setLocation(`/live-quest?challengeId=${id}`)}
            />
          ))
        ) : (
          <p className="rounded-2xl bg-[#F5F5F7] p-4 text-center text-sm text-gray-500">
            No active challenges yet. Find an opponent to get started.
          </p>
        )}
      </section>

      {/* History */}
      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-black">History</h2>
        {history.length > 0 ? (
          history.map((c, i) => <HistoryRow key={c.id} challenge={c} index={i} />)
        ) : (
          <p className="rounded-2xl bg-[#F5F5F7] p-4 text-center text-sm text-gray-500">
            No past battles yet.
          </p>
        )}
      </section>
    </div>
  );
}
