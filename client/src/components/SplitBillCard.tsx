import { useEffect, useState } from "react";
import { Check, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import type { GroupMember } from "@/lib/data";
import { CURRENT_USER } from "@/lib/data";

export default function SplitBillCard({
  total,
  perPerson,
  members,
  paidMembers,
}: {
  total: number;
  perPerson: number;
  members: GroupMember[];
  paidMembers: string[];
}) {
  // Local paid set seeded from props so "you" can pay during the demo.
  const [paid, setPaid] = useState<Set<string>>(() => new Set(paidMembers));
  const [paying, setPaying] = useState(false);
  const [showNudge, setShowNudge] = useState(false);

  // Treat the current user as "you".
  const isYou = (m: GroupMember) =>
    m.id === CURRENT_USER.id || m.name === CURRENT_USER.name;

  // Reveal nudge buttons for still-pending members after a short delay.
  useEffect(() => {
    const t = setTimeout(() => setShowNudge(true), 3000);
    return () => clearTimeout(t);
  }, []);

  const handlePay = () => {
    if (paying) return;
    setPaying(true);
    toast("Opening payment...");
    setTimeout(() => {
      setPaid((prev) => {
        const next = new Set(prev);
        const me = members.find(isYou);
        if (me) next.add(me.id);
        return next;
      });
      setPaying(false);
    }, 1000);
  };

  const handleNudge = (name: string) => {
    toast("Nudge sent!");
  };

  return (
    <div className="bg-white rounded-2xl p-4 border border-gray-100">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="font-semibold text-black">💷 Split Bill</span>
        <span className="font-bold text-lg text-black">£{total.toFixed(2)}</span>
      </div>
      <p className="text-[#22C55E] font-semibold text-sm mt-0.5">
        £{perPerson.toFixed(2)} each
      </p>

      {/* Member list */}
      <div className="mt-4 flex flex-col gap-2.5">
        {members.map((member) => {
          const hasPaid = paid.has(member.id);
          const you = isYou(member);
          const canPay = you && !hasPaid;
          const canNudge = showNudge && !hasPaid && !you;

          return (
            <div key={member.id} className="flex items-center gap-3">
              <img
                src={member.avatar}
                alt={member.name}
                className="w-8 h-8 rounded-full object-cover flex-shrink-0"
              />
              <span className="text-sm text-black flex-1 min-w-0 truncate">
                {member.name}
                {you && <span className="text-gray-400"> (you)</span>}
              </span>

              {/* Pay button for the current user when still pending */}
              {canPay && (
                <button
                  type="button"
                  onClick={handlePay}
                  disabled={paying}
                  className="bg-[#22C55E] text-white rounded-full px-4 py-2 text-xs font-semibold active:scale-[0.97] transition-transform duration-150 ease-out disabled:opacity-60"
                >
                  {paying ? "Paying..." : `Pay £${perPerson.toFixed(2)}`}
                </button>
              )}

              {/* Nudge button for other still-pending members */}
              {canNudge && (
                <button
                  type="button"
                  onClick={() => handleNudge(member.name)}
                  className="bg-[#F5F5F7] text-black rounded-full px-3 py-1.5 text-xs font-medium active:scale-[0.97] transition-transform duration-150 ease-out"
                >
                  Nudge {member.name} 👈
                </button>
              )}

              {/* Status badge */}
              <AnimatePresence mode="wait" initial={false}>
                {hasPaid ? (
                  <motion.span
                    key="paid"
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: [1, 1.2, 1], opacity: 1 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="inline-flex items-center gap-1 bg-green-50 text-green-700 text-xs px-2 py-0.5 rounded-full flex-shrink-0"
                  >
                    Paid <Check size={12} strokeWidth={3} />
                  </motion.span>
                ) : (
                  !canPay && (
                    <motion.span
                      key="pending"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="inline-flex items-center gap-1 bg-gray-100 text-gray-500 text-xs px-2 py-0.5 rounded-full flex-shrink-0"
                    >
                      <Clock size={12} /> Pending
                    </motion.span>
                  )
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
