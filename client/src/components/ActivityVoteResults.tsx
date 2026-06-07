import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Clock, Link2 } from "lucide-react";
import type { Activity, GroupMember } from "@/lib/data";

export default function ActivityVoteResults({
  activity,
  members,
}: {
  activity: Activity;
  members: GroupMember[];
}) {
  // Start with the first ~2 members confirmed, the rest pending.
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(
    () => new Set(members.slice(0, 2).map((m) => m.id)),
  );

  // After a beat, everyone confirms.
  useEffect(() => {
    const timer = setTimeout(() => {
      setConfirmedIds(new Set(members.map((m) => m.id)));
    }, 1200);
    return () => clearTimeout(timer);
  }, [members]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="bg-[#DCFCE7] rounded-2xl p-4 w-full"
    >
      {/* Header */}
      <h3 className="font-bold text-lg text-black">✅ Activity Locked In!</h3>

      {/* Activity name + details */}
      <p className="font-semibold text-[15px] text-black mt-2">
        {activity.title}
      </p>
      <div className="mt-1 space-y-0.5">
        <p className="text-sm text-gray-600">{activity.venue}</p>
        <p className="text-sm text-gray-600">{activity.date}</p>
        <p className="text-sm text-gray-600">£{activity.price}/person</p>
      </div>

      {/* Booking row */}
      <div className="mt-3">
        {activity.bookingUrl ? (
          <a
            href={activity.bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#22C55E] text-white rounded-full px-4 py-2 font-semibold transition active:scale-[0.97]"
          >
            <Link2 className="h-4 w-4" strokeWidth={2.5} />
            🔗 Book Now
          </a>
        ) : (
          <span className="inline-flex items-center gap-2 bg-[#22C55E]/60 text-white rounded-full px-4 py-2 font-semibold">
            <Link2 className="h-4 w-4" strokeWidth={2.5} />
            Booking link soon
          </span>
        )}
      </div>

      {/* Status row */}
      <div className="flex items-center gap-2 mt-3">
        <span className="flex items-center justify-center h-5 w-5 rounded-full bg-[#22C55E]">
          <Check className="h-3 w-3 text-white" strokeWidth={3} />
        </span>
        <p className="text-sm text-gray-600">
          📅 Added to everyone's calendar
        </p>
      </div>

      {/* Confirmation row */}
      <div className="flex items-center gap-3 mt-3">
        {members.map((member) => {
          const isConfirmed = confirmedIds.has(member.id);
          const isUrl = /^https?:\/\//.test(member.avatar);
          return (
            <div key={member.id} className="relative">
              {isUrl ? (
                <img
                  src={member.avatar}
                  alt={member.name}
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-base" aria-hidden="true">
                  {member.avatar}
                </span>
              )}
              <motion.span
                key={isConfirmed ? "confirmed" : "pending"}
                initial={{ scale: 1 }}
                animate={isConfirmed ? { scale: [1, 1.2, 1] } : { scale: 1 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className={`absolute -bottom-1 -right-1 flex items-center justify-center h-4 w-4 rounded-full ring-2 ring-[#DCFCE7] ${
                  isConfirmed ? "bg-[#22C55E]" : "bg-gray-400"
                }`}
              >
                {isConfirmed ? (
                  <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                ) : (
                  <Clock className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                )}
              </motion.span>
            </div>
          );
        })}
      </div>

      {/* Bottom teaser */}
      <p className="text-sm text-gray-500 italic mt-3">
        Quests will be revealed on the day! 🎯
      </p>
    </motion.div>
  );
}
