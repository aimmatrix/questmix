import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import type { CalendarDay, SlotStatus } from "@shared/schema";

// ---------------------------------------------------------------------------
// AvailabilityHeatmap — the coordination pain point, solved visually.
// A compact green/amber/red grid showing when the whole squad is free, with a
// one-tap "lock it in" on the best slot. Used inline in the group chat and the
// challenge flow (before finding a team).
// ---------------------------------------------------------------------------

const SLOT_COLS = ["Morning", "Afternoon", "Evening"];

const CELL: Record<SlotStatus, string> = {
  free: "bg-[#22C55E] text-white",
  tentative: "bg-amber-300 text-amber-900",
  busy: "bg-red-200 text-red-500",
};

const LEGEND: { status: SlotStatus; label: string }[] = [
  { status: "free", label: "All free" },
  { status: "tentative", label: "Most" },
  { status: "busy", label: "Clash" },
];

type Picked = { dayIndex: number; slot: string } | null;

export default function AvailabilityHeatmap({
  days,
  memberCount = 4,
  onPick,
  title = "Squad Availability",
  compact = true,
}: {
  days: CalendarDay[];
  memberCount?: number;
  onPick?: (day: CalendarDay, slot: string) => void;
  title?: string;
  compact?: boolean;
}) {
  const week = useMemo(() => (compact ? days.slice(0, 7) : days), [days, compact]);
  const [picked, setPicked] = useState<Picked>(null);

  // The best slot = a "free" slot on the day where the most members are free.
  const best = useMemo(() => {
    let bestDayIdx = -1;
    let bestSlot = "";
    let bestFree = -1;
    week.forEach((d, di) => {
      d.slots.forEach((s) => {
        if (s.status === "free" && d.freeCount > bestFree) {
          bestFree = d.freeCount;
          bestDayIdx = di;
          bestSlot = s.time;
        }
      });
    });
    return bestDayIdx >= 0 ? { dayIndex: bestDayIdx, slot: bestSlot, free: bestFree } : null;
  }, [week]);

  const slotFor = (day: CalendarDay, col: string) =>
    day.slots.find((s) => s.time.toLowerCase() === col.toLowerCase());

  const handlePick = (dayIndex: number, slot: string) => {
    setPicked({ dayIndex, slot });
    onPick?.(week[dayIndex], slot);
  };

  if (week.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-4 text-sm text-gray-400">
        Loading availability…
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="rounded-2xl border border-gray-100 bg-white p-3.5 shadow-sm"
    >
      {/* Header + legend */}
      <div className="flex items-center justify-between">
        <p className="font-bold text-[15px] text-black">🗓️ {title}</p>
        <div className="flex items-center gap-2">
          {LEGEND.map((l) => (
            <span key={l.status} className="flex items-center gap-1 text-[10px] text-gray-500">
              <span className={`h-2.5 w-2.5 rounded-sm ${CELL[l.status].split(" ")[0]}`} />
              {l.label}
            </span>
          ))}
        </div>
      </div>

      {/* Best-time banner */}
      {best && (
        <motion.button
          type="button"
          onClick={() => handlePick(best.dayIndex, best.slot)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-2.5 flex w-full items-center justify-between rounded-xl bg-[#DCFCE7] px-3 py-2 text-left active:scale-[0.99] transition-transform"
        >
          <span className="flex items-center gap-2 text-sm">
            <Sparkles size={14} className="text-[#16A34A]" />
            <span className="font-semibold text-black">
              Best: {week[best.dayIndex].day} {best.slot.toLowerCase()}
            </span>
            <span className="text-[#16A34A]">· {best.free}/{memberCount} free</span>
          </span>
          <span className="rounded-full bg-[#22C55E] px-2.5 py-1 text-xs font-semibold text-white">
            Lock it in
          </span>
        </motion.button>
      )}

      {/* Grid */}
      <div className="mt-3">
        {/* Column headers */}
        <div className="grid grid-cols-[3.2rem_repeat(3,1fr)] gap-1.5 mb-1.5">
          <span />
          {SLOT_COLS.map((c) => (
            <span key={c} className="text-center text-[10px] font-medium uppercase tracking-wide text-gray-400">
              {c.slice(0, 3)}
            </span>
          ))}
        </div>

        <div className="space-y-1.5">
          {week.map((day, di) => (
            <div key={`${day.day}-${day.date}`} className="grid grid-cols-[3.2rem_repeat(3,1fr)] gap-1.5 items-center">
              <div className="leading-tight">
                <p className="text-[11px] font-semibold text-black">{day.day}</p>
                <p className="text-[9px] text-gray-400">{day.date}</p>
              </div>
              {SLOT_COLS.map((col) => {
                const slot = slotFor(day, col);
                const status: SlotStatus = slot?.status ?? "busy";
                const isPicked = picked?.dayIndex === di && picked?.slot === slot?.time;
                const isBest = best?.dayIndex === di && best?.slot === slot?.time;
                return (
                  <motion.button
                    key={col}
                    type="button"
                    onClick={() => slot && handlePick(di, slot.time)}
                    whileTap={{ scale: 0.92 }}
                    className={`relative flex h-9 items-center justify-center rounded-lg text-[11px] font-bold ${CELL[status]} ${
                      isPicked ? "ring-2 ring-offset-1 ring-[#16A34A]" : isBest ? "ring-2 ring-white/70" : ""
                    }`}
                    aria-label={`${day.day} ${col}: ${status}`}
                  >
                    {status === "free" ? (
                      isPicked ? <Check size={14} strokeWidth={3} /> : "✓"
                    ) : status === "tentative" ? (
                      "~"
                    ) : (
                      ""
                    )}
                  </motion.button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {picked && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-3 text-center text-xs font-medium text-[#16A34A]"
        >
          ✓ {week[picked.dayIndex].day} {picked.slot.toLowerCase()} locked in for the squad
        </motion.p>
      )}
    </motion.div>
  );
}
