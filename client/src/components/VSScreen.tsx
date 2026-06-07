import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useLocation } from "wouter";
import type { ChallengeGroup, ChallengeMember } from "@shared/schema";

interface VSScreenProps {
  challenger: ChallengeGroup;
  opponent: ChallengeGroup;
  onDismiss: () => void | Promise<void>;
}

/**
 * Real member avatars for a squad. Uses the group's actual members (emoji)
 * from the API. If members are missing, falls back to neutral 👤 chips so the
 * whole squad is still represented by memberCount.
 */
function membersForGroup(group: ChallengeGroup): ChallengeMember[] {
  if (group.members && group.members.length > 0) return group.members;
  const count = Math.max(1, group.memberCount || 1);
  return Array.from({ length: count }, () => ({ name: "Squad member", avatar: "👤" }));
}

function SquadAvatars({
  members,
  side,
}: {
  members: ChallengeMember[];
  side: "left" | "right";
}) {
  // Both squads face the VS: left squad nudges right, right squad nudges left.
  return (
    <div className={`mt-2 flex -space-x-1.5 ${side === "right" ? "flex-row-reverse space-x-reverse" : ""}`}>
      {members.map((m, i) => (
        <motion.span
          key={`${m.name}-${i}`}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.5 + i * 0.08, ease: "easeOut" }}
          title={m.name}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-white/20 text-sm backdrop-blur-sm"
        >
          {m.avatar}
        </motion.span>
      ))}
    </div>
  );
}

export default function VSScreen({
  challenger,
  opponent,
  onDismiss,
}: VSScreenProps) {
  const [, setLocation] = useLocation();
  const [showButton, setShowButton] = useState(false);

  const challengerMembers = membersForGroup(challenger);
  const opponentMembers = membersForGroup(opponent);

  // Hold on the VS reveal for 2.5s, then surface the "Let's Go!" button.
  useEffect(() => {
    const t = window.setTimeout(() => setShowButton(true), 2500);
    return () => window.clearTimeout(t);
  }, []);

  const handleStart = async () => {
    await onDismiss();
    setLocation("/live-quest");
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Split diagonal background */}
      <div className="absolute inset-0">
        <div
          className="absolute inset-0 bg-[#1a1a2e]"
          style={{ clipPath: "polygon(0 0, 55% 0, 45% 100%, 0 100%)" }}
        />
        <div
          className="absolute inset-0 bg-[#16213e]"
          style={{ clipPath: "polygon(55% 0, 100% 0, 100% 100%, 45% 100%)" }}
        />
        <motion.div
          initial={{ opacity: 0, scaleY: 0 }}
          animate={{ opacity: 1, scaleY: 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="absolute left-1/2 top-0 h-full w-1 -translate-x-1/2 bg-gradient-to-b from-[#22C55E] via-[#F59E0B] to-[#22C55E] shadow-[0_0_12px_rgba(245,158,11,0.6)]"
          style={{ transform: "translateX(-50%) rotate(8deg)", width: 4 }}
        />
      </div>

      <div className="relative flex h-full flex-col items-center justify-center px-5 pb-24">
        <div className="flex w-full max-w-sm items-center justify-between gap-2">
          {/* Challenger — slides from left */}
          <motion.div
            initial={{ x: "-100%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="flex flex-1 flex-col items-center text-center"
          >
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#22C55E] bg-white/10 text-4xl backdrop-blur-sm">
              {challenger.avatar}
            </div>
            <p className="mt-3 text-xl font-bold text-white">{challenger.name}</p>
            <SquadAvatars members={challengerMembers} side="left" />
            <p className="mt-1.5 text-[11px] font-medium text-white/60">
              {challengerMembers.length} in
            </p>
            <p className="mt-1 text-sm font-bold text-[#22C55E]">
              {challenger.wins}W - {challenger.losses}L
            </p>
          </motion.div>

          {/* VS center */}
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.2, 1], opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.4, ease: "easeOut" }}
            className="shrink-0 px-2"
          >
            <motion.span
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
              className="bg-gradient-to-br from-[#22C55E] to-[#F59E0B] bg-clip-text text-6xl font-black text-transparent drop-shadow-[0_0_20px_rgba(34,197,94,0.4)]"
            >
              VS
            </motion.span>
          </motion.div>

          {/* Opponent — slides from right */}
          <motion.div
            initial={{ x: "100%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="flex flex-1 flex-col items-center text-center"
          >
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-red-500 bg-white/10 text-4xl backdrop-blur-sm">
              {opponent.avatar}
            </div>
            <p className="mt-3 text-xl font-bold text-white">{opponent.name}</p>
            <SquadAvatars members={opponentMembers} side="right" />
            <p className="mt-1.5 text-[11px] font-medium text-white/60">
              {opponentMembers.length} in
            </p>
            <p className="mt-1 text-sm font-bold text-red-400">
              {opponent.wins}W - {opponent.losses}L
            </p>
          </motion.div>
        </div>

        {/* Let's Go! button (after a 2.5s hold) */}
        {showButton && (
          <motion.button
            type="button"
            initial={{ scale: 0.9, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            onClick={() => void handleStart()}
            className="absolute bottom-24 rounded-full bg-[#22C55E] px-10 py-3.5 text-base font-bold text-white shadow-[0_0_24px_rgba(34,197,94,0.5)] active:scale-[0.97]"
          >
            Let&apos;s Go!
          </motion.button>
        )}
      </div>
    </div>
  );
}
