import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, CalendarDays } from "lucide-react";
import type { Activity, ActivityDetails } from "@/lib/data";

type RevealPhase = "shaking" | "flash" | "flipping" | "revealed";

const CONFETTI = ["🎉", "🎊", "✨", "🎉", "🎊", "✨", "🥳", "⭐️"];

function ConfettiBurst() {
  // Emoji rain: a spread of particles that fall + fade. Pure JS/CSS, no library.
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        emoji: CONFETTI[i % CONFETTI.length],
        left: Math.random() * 100,
        delay: Math.random() * 0.5,
        duration: 1.6 + Math.random() * 1.2,
        size: 16 + Math.random() * 18,
        drift: (Math.random() - 0.5) * 120,
      })),
    [],
  );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ y: "-10%", x: 0, opacity: 0, rotate: 0 }}
          animate={{
            y: "110%",
            x: p.drift,
            opacity: [0, 1, 1, 0],
            rotate: 360,
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            ease: "easeIn",
          }}
          className="absolute top-0"
          style={{ left: `${p.left}%`, fontSize: p.size }}
        >
          {p.emoji}
        </motion.span>
      ))}
    </div>
  );
}

export default function WildcardReveal({
  activity,
  onDone,
}: {
  activity: Activity;
  onDone: () => void;
}) {
  const reveal: ActivityDetails = activity.revealedActivity ?? activity;

  const [phase, setPhase] = useState<RevealPhase>("shaking");
  const [canDismiss, setCanDismiss] = useState(false);
  const [showHeading, setShowHeading] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    const timers: number[] = [];
    // (1) shake ~1s -> (2) flash ~200ms -> (3) flip ~500ms -> (4) reveal + confetti + heading
    timers.push(window.setTimeout(() => setPhase("flash"), 1000));
    timers.push(window.setTimeout(() => setPhase("flipping"), 1200));
    timers.push(
      window.setTimeout(() => {
        setPhase("revealed");
        setCanDismiss(true); // auto-enable dismiss after the flip
        setShowConfetti(true);
      }, 1700),
    );
    timers.push(window.setTimeout(() => setShowHeading(true), 2000));
    timers.push(window.setTimeout(() => setShowConfetti(false), 3400));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    const styleId = "wildcard-reveal-keyframes";
    if (document.getElementById(styleId)) return;
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = `
      @keyframes wildcard-shake {
        0%, 100% { transform: translateX(0) rotate(0deg); }
        12% { transform: translateX(-7px) rotate(-2deg); }
        24% { transform: translateX(7px) rotate(2deg); }
        36% { transform: translateX(-9px) rotate(-3deg); }
        48% { transform: translateX(9px) rotate(3deg); }
        60% { transform: translateX(-6px) rotate(-2deg); }
        72% { transform: translateX(6px) rotate(2deg); }
        84% { transform: translateX(-4px) rotate(-1deg); }
        92% { transform: translateX(4px) rotate(1deg); }
      }
      @keyframes wildcard-flip {
        0% { transform: rotateY(0deg); }
        100% { transform: rotateY(180deg); }
      }
      .wildcard-perspective { perspective: 1200px; }
      .wildcard-shaking { animation: wildcard-shake 1s ease-in-out; }
      .wildcard-flipping { animation: wildcard-flip 0.5s ease-in-out forwards; }
    `;
    document.head.appendChild(style);
  }, []);

  const handleDismiss = () => {
    if (canDismiss) onDone();
  };

  const isMystery = phase === "shaking" || phase === "flash" || phase === "flipping";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-6"
      onClick={handleDismiss}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleDismiss();
      }}
      role="button"
      tabIndex={0}
      aria-label="Dismiss wildcard reveal"
    >
      {/* White flash overlay */}
      <AnimatePresence>
        {phase === "flash" && (
          <motion.div
            key="flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.4] }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none absolute inset-0 bg-white"
          />
        )}
      </AnimatePresence>

      {showConfetti && <ConfettiBurst />}

      <div className="relative flex w-full max-w-sm flex-col items-center">
        {/* 'Your mystery activity is...' — fades in ABOVE the card */}
        <div className="mb-5 h-7">
          <AnimatePresence>
            {showHeading && (
              <motion.p
                key="heading"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="text-center text-lg font-semibold text-white"
              >
                Your mystery activity is...
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Card stage */}
        <div className="wildcard-perspective relative w-full">
          {/* Mystery side: pulsing '?' that shakes, then flips away */}
          {isMystery && (
            <div
              className={
                phase === "flipping"
                  ? "wildcard-flipping"
                  : phase === "shaking"
                    ? "wildcard-shaking"
                    : ""
              }
              style={{ transformStyle: "preserve-3d" }}
            >
              <div className="flex aspect-[4/5] w-full flex-col items-center justify-center rounded-2xl bg-[#F5F5F7] ring-2 ring-[#22C55E]/40 shadow-[0_0_40px_rgba(34,197,94,0.35)]">
                <span className="animate-pulse text-8xl font-bold text-[#22C55E]">
                  ?
                </span>
                <p className="mt-4 text-sm text-gray-500">Revealing your wildcard…</p>
              </div>
            </div>
          )}

          {/* Revealed side: real activity card, scales 0.8 -> 1.0 */}
          <AnimatePresence>
            {phase === "revealed" && (
              <motion.div
                key="revealed"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="w-full overflow-hidden rounded-2xl bg-white shadow-2xl"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F5F5F7]">
                  {reveal.image ? (
                    <img
                      src={reveal.image}
                      alt={reveal.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-5xl">
                      🎁
                    </div>
                  )}
                  <div className="absolute left-3 top-3 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#22C55E]">
                    Wildcard
                  </div>
                </div>

                <div className="p-5">
                  <h3 className="text-xl font-bold text-black">{reveal.title}</h3>

                  <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
                    <MapPin size={16} className="shrink-0 text-[#22C55E]" />
                    <span className="truncate">{reveal.venue}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-sm text-gray-500">
                    <CalendarDays size={16} className="shrink-0 text-[#22C55E]" />
                    <span className="truncate">{reveal.date}</span>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-[#22C55E]">
                      £{reveal.price.toFixed(0)}
                      <span className="text-sm font-medium text-gray-500">
                        /person
                      </span>
                    </span>
                    <span className="text-xs text-gray-400">Tap anywhere to continue</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
