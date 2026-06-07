import { useState } from "react";
import { Lock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export type BadgeRarity = "common" | "rare" | "epic" | "legendary";

interface AchievementBadgeProps {
  name: string;
  icon: string;
  description: string;
  earned: boolean;
  earnedDate?: string;
  rarity: BadgeRarity;
}

const RARITY_STYLES: Record<BadgeRarity, string> = {
  common: "bg-gray-100 border-gray-300",
  rare: "bg-green-50 border-[#22C55E]",
  epic: "bg-purple-50 border-purple-500",
  legendary: "bg-yellow-50 border-yellow-500",
};

export default function AchievementBadge({
  name,
  icon,
  description,
  earned,
  earnedDate,
  rarity,
}: AchievementBadgeProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div className="relative w-20 h-24 flex flex-col items-center gap-1 flex-shrink-0">
      <button
        type="button"
        onClick={() => setShowTooltip((v) => !v)}
        className="flex flex-col items-center gap-1 active:scale-95 transition-transform duration-200 ease-out"
      >
        <div className="relative">
          <div
            className={`w-16 h-16 rounded-full border-2 flex items-center justify-center text-2xl ${RARITY_STYLES[rarity]} ${
              !earned ? "grayscale opacity-40" : ""
            } ${rarity === "legendary" && earned ? "animate-pulse" : ""}`}
            style={
              rarity === "legendary" && earned
                ? {
                    background:
                      "linear-gradient(135deg, #FEF9C3 0%, #FDE68A 50%, #FEF9C3 100%)",
                    backgroundSize: "200% 200%",
                    animation: "shimmer 2s ease-in-out infinite",
                  }
                : undefined
            }
          >
            {icon}
          </div>
          {!earned && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-6 h-6 rounded-full bg-black/50 flex items-center justify-center">
                <Lock size={12} className="text-white" />
              </div>
            </div>
          )}
        </div>
        <p className="text-[10px] text-center font-medium leading-tight line-clamp-2 max-w-[72px]">
          {name}
        </p>
      </button>

      <AnimatePresence>
        {showTooltip && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40"
              onClick={() => setShowTooltip(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-44 bg-white rounded-xl p-3 shadow-lg border border-gray-100"
            >
              <p className="font-semibold text-xs text-black">{name}</p>
              <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">{description}</p>
              {earned && earnedDate && (
                <p className="text-[10px] text-[#22C55E] mt-1.5 font-medium">Earned {earnedDate}</p>
              )}
              {!earned && (
                <p className="text-[10px] text-gray-400 mt-1.5 italic">Not yet unlocked</p>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
