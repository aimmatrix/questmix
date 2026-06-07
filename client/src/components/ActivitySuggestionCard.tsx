import { motion } from "framer-motion";
import { MapPin, Calendar, Check } from "lucide-react";
import { toast } from "sonner";
import type { Activity } from "@/lib/data";

export default function ActivitySuggestionCard({
  activity,
  onVote,
  onBook,
  votes,
  isWinner,
  isWildcard,
}: {
  activity: Activity;
  onVote: () => void | Promise<void>;
  onBook?: () => void;
  votes: number;
  isWinner: boolean;
  isWildcard: boolean;
}) {
  const openBooking = () => {
    if (activity.bookingUrl) {
      window.open(activity.bookingUrl, "_blank", "noopener,noreferrer");
    }
    onBook?.();
  };

  const handleVote = async () => {
    try {
      await onVote();
    } catch {
      toast.error("Failed to register vote");
    }
  };

  // ── WILDCARD VARIANT (pre-reveal) ────────────────────────────────────────
  if (isWildcard) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-2xl p-6 flex flex-col items-center text-center"
      >
        <span className="text-6xl font-bold text-orange-400 animate-pulse leading-none">
          ?
        </span>
        <h3 className="font-bold text-lg mt-3">Mystery Activity</h3>
        <p className="text-sm text-orange-500 mt-1">Pick me if you dare 🎲</p>

        <button
          type="button"
          onClick={() => void handleVote()}
          className="flex items-center gap-1 bg-[#F5F5F7] rounded-full px-3 py-1.5 mt-4 text-sm font-medium active:scale-[0.97] transition-transform"
        >
          <span aria-hidden="true">👍</span>
          <span className="tabular-nums">{votes}</span>
        </button>
      </motion.div>
    );
  }

  // ── NORMAL / WINNER CARD ─────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`relative bg-white rounded-2xl p-4 shadow-sm ${
        isWinner ? "border-2 border-[#22C55E]" : "border border-gray-100"
      }`}
    >
      {/* Winner check badge (top-right, scale bounce in) */}
      {isWinner && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: [0, 1.2, 1] }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="absolute top-2 right-2 z-10 h-7 w-7 rounded-full bg-[#22C55E] flex items-center justify-center shadow-sm"
        >
          <Check className="h-4 w-4 text-white" strokeWidth={3} />
        </motion.div>
      )}

      {/* Image */}
      <img
        src={activity.image}
        alt={activity.title}
        className="w-full h-32 rounded-xl object-cover"
      />

      {/* Title + match-score pill */}
      <div className="flex items-start justify-between gap-2 mt-3">
        <h3 className="font-semibold text-[15px] min-w-0">{activity.title}</h3>
        <span className="shrink-0 bg-green-50 text-green-700 text-xs px-2 py-0.5 rounded-full">
          {activity.matchScore}% match
        </span>
      </div>

      {/* Venue */}
      <div className="flex items-center gap-1 mt-1.5 text-sm text-gray-500">
        <MapPin size={14} className="shrink-0" />
        <span className="truncate">{activity.venue}</span>
      </div>

      {/* Date */}
      <div className="flex items-center gap-1 mt-1 text-sm text-gray-500">
        <Calendar size={14} className="shrink-0" />
        <span className="truncate">{activity.date}</span>
      </div>

      {/* Price */}
      <p className="font-semibold text-[#22C55E] mt-2">
        £{activity.price}/person
      </p>

      {/* Selected label (winner only) */}
      {isWinner && (
        <motion.p
          initial={{ opacity: 0, y: 2 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut", delay: 0.1 }}
          className="text-xs font-semibold text-[#22C55E] mt-1"
        >
          Selected! ✓
        </motion.p>
      )}

      {/* Bottom row: vote + book */}
      <div className="flex items-center justify-between mt-3">
        <button
          type="button"
          onClick={() => void handleVote()}
          className="flex items-center gap-1 bg-[#F5F5F7] rounded-full px-3 py-1.5 text-sm font-medium active:scale-[0.97] transition-transform"
        >
          <span aria-hidden="true">👍</span>
          <span className="tabular-nums">{votes}</span>
        </button>

        <button
          type="button"
          onClick={openBooking}
          className="text-[#22C55E] font-semibold text-sm active:scale-[0.97] transition-transform"
        >
          Book Now →
        </button>
      </div>
    </motion.div>
  );
}
