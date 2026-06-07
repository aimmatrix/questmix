import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { MOCK_QUESTS } from "@/lib/data";
import type { Quest, QuestTier } from "@/lib/data";

type RevealPhase =
  | "idle"
  | "lifting"
  | "shaking"
  | "flash"
  | "splitting"
  | "revealed";

const TIER_GLOW: Record<QuestTier, string> = {
  legendary:
    "ring-2 ring-[#F59E0B] shadow-[0_0_24px_rgba(245,158,11,0.45)]",
  gold: "ring-2 ring-[#8B5CF6] shadow-[0_0_24px_rgba(139,92,246,0.4)]",
  silver: "ring-2 ring-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.35)]",
  bronze: "ring-2 ring-[#22C55E]/60",
};

const DEFAULT_QUEST: Quest =
  MOCK_QUESTS.find((q) => q.tier === "legendary") ?? MOCK_QUESTS[0];

interface QuestRevealProps {
  quest?: Quest;
}

function ParticleBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const particles = Array.from({ length: 12 }, (_, i) => i);
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {particles.map((i) => (
        <motion.span
          key={i}
          initial={{ opacity: 1, scale: 0, x: 0, y: 0 }}
          animate={{
            opacity: [1, 1, 0],
            scale: [0, 1.2, 0.4],
            x: Math.cos((i / 12) * Math.PI * 2) * 90,
            y: Math.sin((i / 12) * Math.PI * 2) * 90,
          }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="absolute text-lg"
        >
          ✨
        </motion.span>
      ))}
    </div>
  );
}

export default function QuestReveal({ quest: questProp = DEFAULT_QUEST }: QuestRevealProps) {
  const [, setLocation] = useLocation();
  // The quest list navigates here as /quest-reveal?questId=<id>; resolve it.
  const questId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("questId")
      : null;
  const quest =
    (questId ? MOCK_QUESTS.find((q) => q.id === questId) : undefined) ?? questProp;
  const [phase, setPhase] = useState<RevealPhase>("idle");
  const [showParticles, setShowParticles] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const startReveal = useCallback(() => {
    if (phase !== "idle") return;
    setPhase("lifting");
    window.setTimeout(() => setPhase("shaking"), 200);
    window.setTimeout(() => setPhase("flash"), 1000);
    window.setTimeout(() => setPhase("splitting"), 1150);
    window.setTimeout(() => {
      setPhase("revealed");
      setShowParticles(true);
    }, 1550);
    window.setTimeout(() => setShowDetails(true), 2050);
    window.setTimeout(() => setShowParticles(false), 2550);
  }, [phase]);

  useEffect(() => {
    const styleId = "quest-reveal-keyframes";
    if (document.getElementById(styleId)) return;
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = `
      @keyframes quest-shake {
        0%, 100% { transform: translateX(0) rotate(0deg); }
        10% { transform: translateX(-8px) rotate(-2deg); }
        20% { transform: translateX(8px) rotate(2deg); }
        30% { transform: translateX(-10px) rotate(-3deg); }
        40% { transform: translateX(10px) rotate(3deg); }
        50% { transform: translateX(-6px) rotate(-1deg); }
        60% { transform: translateX(6px) rotate(1deg); }
        70% { transform: translateX(-12px) rotate(-4deg); }
        80% { transform: translateX(12px) rotate(4deg); }
        90% { transform: translateX(-4px) rotate(-1deg); }
      }
      @keyframes quest-border-spin {
        0% { --quest-angle: 0deg; }
        100% { --quest-angle: 360deg; }
      }
      .quest-mystery-border {
        background: conic-gradient(from var(--quest-angle, 0deg), #22C55E, #F59E0B, #22C55E);
        animation: quest-border-spin 2.5s linear infinite;
      }
      .quest-card-split-top {
        clip-path: inset(0 0 50% 0);
      }
      .quest-card-split-bottom {
        clip-path: inset(50% 0 0 0);
      }
    `;
    document.head.appendChild(style);
  }, []);

  const handleDismiss = () => setLocation(`/quests/${quest.id}`);

  const isShaking = phase === "shaking";
  const isLifting = phase === "lifting" || isShaking;
  const showMystery = phase !== "revealed";
  const showFlash = phase === "flash";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90">
      <AnimatePresence>
        {showFlash && (
          <motion.div
            key="flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute inset-0 bg-white"
          />
        )}
      </AnimatePresence>

      <div className="relative flex flex-col items-center px-6">
        {/* Mystery card */}
        {showMystery && (
          <div className="relative">
            <div className="quest-mystery-border rounded-3xl p-[3px]">
              <motion.div
                animate={{
                  y: isLifting ? -20 : 0,
                  animation: isShaking
                    ? "quest-shake 0.8s ease-in-out"
                    : undefined,
                }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`flex h-80 w-64 flex-col items-center justify-center rounded-[21px] bg-[#1a1a2e] ${
                  phase === "splitting" ? "opacity-0" : ""
                }`}
                style={
                  isShaking
                    ? { animation: "quest-shake 0.8s ease-in-out" }
                    : undefined
                }
              >
                {phase === "splitting" ? (
                  <>
                    <motion.div
                      initial={{ y: 0 }}
                      animate={{ y: -60, opacity: 0 }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                      className="quest-card-split-top absolute inset-0 flex flex-col items-center justify-center rounded-[21px] bg-[#1a1a2e]"
                    >
                      <span className="text-7xl font-black text-white">?</span>
                    </motion.div>
                    <motion.div
                      initial={{ y: 0 }}
                      animate={{ y: 60, opacity: 0 }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                      className="quest-card-split-bottom absolute inset-0 flex flex-col items-center justify-center rounded-[21px] bg-[#1a1a2e]"
                    >
                      <span className="text-7xl font-black text-white opacity-0">?</span>
                    </motion.div>
                  </>
                ) : (
                  <>
                    <span className="animate-pulse text-7xl font-black text-white">?</span>
                    <p className="mt-3 text-sm text-white/60">Your quest awaits...</p>
                  </>
                )}
              </motion.div>
            </div>
          </div>
        )}

        {/* Revealed quest card */}
        <AnimatePresence>
          {phase === "revealed" && (
            <motion.div
              key="revealed"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="relative"
            >
              <ParticleBurst active={showParticles} />
              <div
                className={`w-72 rounded-2xl bg-white p-6 ${TIER_GLOW[quest.tier]}`}
              >
                <p className="text-center text-5xl">{quest.icon}</p>
                <motion.h2
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: showDetails ? 1 : 0, y: showDetails ? 0 : 8 }}
                  transition={{ duration: 0.25, delay: 0 }}
                  className="mt-4 text-center text-xl font-bold text-black"
                >
                  {quest.title}
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: showDetails ? 1 : 0, y: showDetails ? 0 : 8 }}
                  transition={{ duration: 0.25, delay: 0.1 }}
                  className="mt-2 text-center text-sm text-gray-500"
                >
                  {quest.description}
                </motion.p>
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: showDetails ? 1 : 0, y: showDetails ? 0 : 8 }}
                  transition={{ duration: 0.25, delay: 0.2 }}
                  className="mt-3 text-center text-2xl font-bold text-[#22C55E]"
                >
                  🏆 {quest.points} pts
                </motion.p>
                <motion.button
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: showDetails ? 1 : 0, scale: showDetails ? 1 : 0.95 }}
                  transition={{ duration: 0.25, delay: 0.3 }}
                  onClick={handleDismiss}
                  className="mt-4 w-full rounded-full bg-[#22C55E] py-3 font-semibold text-white active:scale-[0.98]"
                >
                  Let&apos;s Go!
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tap to reveal */}
        {phase === "idle" && (
          <motion.button
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={startReveal}
            className="mt-8 rounded-full bg-[#22C55E] px-6 py-3 font-semibold text-white shadow-[0_0_20px_rgba(34,197,94,0.5)] animate-pulse"
          >
            Tap to reveal
          </motion.button>
        )}
      </div>
    </div>
  );
}
