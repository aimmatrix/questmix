import { useEffect } from "react";
import { motion } from "framer-motion";

interface PointsBurstProps {
  /** Number of points to celebrate (e.g. completeRes.pointsAwarded). */
  points: number;
  /** Called once the burst auto-dismisses (~1600ms). */
  onDone: () => void;
}

// A few drifting emoji particles for the confetti vibe.
const PARTICLES = ["🏆", "✨", "🎉", "⭐️", "💚", "🔥", "✨", "🎯"];

/**
 * PointsBurst — celebratory full-screen overlay shown right after a quest
 * completes. Big animated "+points", spring pop, floating emoji confetti, and
 * an auto-dismiss after ~1600ms. On-brand Zymix green.
 */
export default function PointsBurst({ points, onDone }: PointsBurstProps) {
  useEffect(() => {
    const t = setTimeout(onDone, 1600);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 backdrop-blur-sm"
      onClick={onDone}
    >
      {/* Floating confetti particles drifting up */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {PARTICLES.map((emoji, i) => {
          const left = 8 + i * 11; // spread across the width
          return (
            <motion.span
              key={i}
              className="absolute text-2xl"
              style={{ left: `${left}%`, bottom: "38%" }}
              initial={{ y: 20, opacity: 0, scale: 0.6 }}
              animate={{
                y: [-20, -160 - i * 18],
                x: [0, i % 2 === 0 ? 24 : -24],
                opacity: [0, 1, 0],
                scale: [0.6, 1.1, 0.9],
                rotate: i % 2 === 0 ? 24 : -24,
              }}
              transition={{
                duration: 1.4,
                delay: 0.05 * i,
                ease: "easeOut",
              }}
            >
              {emoji}
            </motion.span>
          );
        })}
      </div>

      {/* Centered card */}
      <motion.div
        initial={{ scale: 0.5, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 18 }}
        onClick={(e) => e.stopPropagation()}
        className="relative mx-6 flex flex-col items-center rounded-3xl bg-white px-10 py-8 shadow-2xl"
      >
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 14, delay: 0.08 }}
          className="text-5xl"
        >
          🏆
        </motion.div>
        <motion.p
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.12 }}
          className="mt-2 text-6xl font-bold text-[#22C55E]"
        >
          +{points}
        </motion.p>
        <p className="mt-1 text-[15px] font-semibold text-black">
          points earned! ✨
        </p>
      </motion.div>
    </motion.div>
  );
}
