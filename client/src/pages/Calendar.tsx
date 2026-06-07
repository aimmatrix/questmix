import { useMemo, useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Sun,
  Sunset,
  Moon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getTeam, getQuests, getCalendarEvents, getGroups } from "@/lib/api";
import type { Team, Quest, CalendarEvent } from "@shared/schema";
import {
  CALENDAR_AI_SUGGESTION,
  CURRENT_TEAM,
  CURRENT_USER,
} from "@/lib/data";
import type { CalendarDay, CalendarSlot, SlotStatus } from "@/lib/data";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const STATUS_DOT: Record<SlotStatus, string> = {
  free: "bg-[#22C55E]",
  busy: "bg-gray-400",
  tentative: "bg-orange-400",
};

const STATUS_LABEL: Record<SlotStatus, string> = {
  free: "✅ Free",
  busy: "❌ Busy",
  tentative: "⚠️ Maybe",
};

function buildWeekTemplate(): CalendarDay[] {
  return [
    { day: "Mon", date: "9 Jun", freeCount: 1, slots: [{ time: "Morning", status: "busy", label: "Work / Uni" }, { time: "Afternoon", status: "busy", label: "Lectures" }, { time: "Evening", status: "tentative", label: "Maybe gym" }] },
    { day: "Tue", date: "10 Jun", freeCount: 2, slots: [{ time: "Morning", status: "busy" }, { time: "Afternoon", status: "free" }, { time: "Evening", status: "free" }] },
    { day: "Wed", date: "11 Jun", freeCount: 1, slots: [{ time: "Morning", status: "busy" }, { time: "Afternoon", status: "busy", label: "Deadlines" }, { time: "Evening", status: "tentative" }] },
    { day: "Thu", date: "12 Jun", freeCount: 2, slots: [{ time: "Morning", status: "free" }, { time: "Afternoon", status: "busy" }, { time: "Evening", status: "free" }] },
    { day: "Fri", date: "13 Jun", freeCount: 3, slots: [{ time: "Morning", status: "busy" }, { time: "Afternoon", status: "free" }, { time: "Evening", status: "free", label: "Night out?" }] },
    { day: "Sat", date: "14 Jun", freeCount: 4, slots: [{ time: "Morning", status: "free" }, { time: "Afternoon", status: "free", label: "Everyone free!" }, { time: "Evening", status: "free" }] },
    { day: "Sun", date: "15 Jun", freeCount: 3, slots: [{ time: "Morning", status: "tentative" }, { time: "Afternoon", status: "free" }, { time: "Evening", status: "busy", label: "Family" }] },
  ];
}

function slotPeriodIcon(time: string) {
  const t = time.toLowerCase();
  if (t.includes("morning")) return <Sun size={16} className="text-gray-600" />;
  if (t.includes("evening")) return <Moon size={16} className="text-gray-600" />;
  return <Sunset size={16} className="text-gray-600" />;
}

function slotTimeRange(time: string): string {
  if (time === "Morning") return "9:00 AM - 12:00 PM";
  if (time === "Afternoon") return "12:00 PM - 5:00 PM";
  return "5:00 PM - 9:00 PM";
}

const FIND_ACTIVITY_KEY = "questmix_find_activity";

export default function Calendar() {
  const [, setLocation] = useLocation();
  const [calendarEvents, setCalendarEvents] = useState<CalendarDay[]>([]);
  const [scheduledEvents, setScheduledEvents] = useState<CalendarEvent[]>([]);
  const [team, setTeam] = useState<Team | null>(null);
  const [bookedQuest, setBookedQuest] = useState<Quest | null>(null);
  const [groupChatId, setGroupChatId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [teamData, quests, events, groups] = await Promise.all([
          getTeam(CURRENT_TEAM.id),
          getQuests(),
          getCalendarEvents(CURRENT_TEAM.id),
          getGroups(CURRENT_USER.id),
        ]);
        setTeam(teamData);
        setScheduledEvents(events);
        const groupChat =
          groups.find((g) => g.type === "group" && g.name === teamData.name) ??
          groups.find((g) => g.type === "group") ??
          null;
        setGroupChatId(groupChat?.id ?? null);
        const karting =
          quests.find((q) => q.category === "karting") ??
          quests.find((q) => q.title.toLowerCase().includes("kart")) ??
          null;
        setBookedQuest(karting);
        setCalendarEvents(buildWeekTemplate());
      } catch {
        toast.error("Failed to load calendar");
        setCalendarEvents([]);
        setScheduledEvents([]);
        setTeam(null);
        setBookedQuest(null);
        setGroupChatId(null);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const saturdayActivity = useMemo(
    () => ({
      title: bookedQuest?.title ?? "Group Activity",
      time: "3:00 PM - 5:00 PM",
      location: bookedQuest?.location?.split(",")[0] ?? "London",
      avatars: team?.members.map((m) => m.avatar) ?? [],
    }),
    [bookedQuest, team]
  );

  const suggestedIndex = useMemo(
    () =>
      Math.max(
        0,
        calendarEvents.findIndex((d) => d.day === CALENDAR_AI_SUGGESTION.day)
      ),
    [calendarEvents]
  );

  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [expandedDay, setExpandedDay] = useState<number | null>(null);

  useEffect(() => {
    if (calendarEvents.length > 0 && suggestedIndex >= 0) {
      setSelectedIndex(suggestedIndex);
      setExpandedDay(suggestedIndex);
    }
  }, [calendarEvents.length, suggestedIndex]);

  const displayMonth = useMemo(() => {
    const base = new Date(2026, 5, 1); // June 2026
    base.setMonth(base.getMonth() + monthOffset);
    return base.toLocaleString("en-GB", { month: "long", year: "numeric" });
  }, [monthOffset]);

  const selectedDay = calendarEvents[selectedIndex];
  const isSaturday = selectedDay?.day === "Sat";
  const isExpanded = expandedDay === selectedIndex;

  const saturdaySyncedEvent = useMemo(
    () =>
      scheduledEvents.find(
        (e) =>
          e.googleEventUrl &&
          (e.title.toLowerCase().includes("kart") || e.activityId === "act1"),
      ),
    [scheduledEvents],
  );

  const handleDayTap = (index: number) => {
    setSelectedIndex(index);
    setExpandedDay((prev) => (prev === index ? null : index));
  };

  const handleFindActivity = () => {
    if (!groupChatId) {
      toast.error("No group chat found for this squad");
      return;
    }
    sessionStorage.setItem(FIND_ACTIVITY_KEY, "1");
    setLocation(`/chat/${groupChatId}`);
  };

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (!selectedDay || calendarEvents.length === 0) {
    return (
      <div className="px-4 pb-6 pt-6 text-center text-sm text-gray-400">
        No calendar events yet
      </div>
    );
  }

  return (
    <div className="px-4 pb-6 bg-white min-h-full">
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="app-page-top -mx-4 px-4 pt-6 pb-2 mb-6"
      >
        <div className="flex items-center justify-between">
          <h1 className="font-bold text-[28px] text-black">Calendar</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m - 1)}
              className="w-8 h-8 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-95 transition-transform"
            >
              <ChevronLeft size={18} className="text-gray-600" />
            </button>
            <span className="text-sm font-semibold text-black min-w-[100px] text-center">
              {displayMonth}
            </span>
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m + 1)}
              className="w-8 h-8 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-95 transition-transform"
            >
              <ChevronRight size={18} className="text-gray-600" />
            </button>
          </div>
        </div>
      </motion.header>

      {/* AI Suggestion Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut", delay: 0.05 }}
        className="bg-[#DCFCE7] rounded-2xl p-4 mb-6"
      >
        <p className="text-sm font-medium text-black mb-1">
          🤖 AI found the best time for your group!
        </p>
        <p className="font-semibold text-[15px] text-black">
          Saturday, June 14 · 2:00 - 6:00 PM
        </p>
        <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
          <span className="text-[#22C55E]">✓</span> 4/4 members free
        </p>
        <button
          type="button"
          onClick={handleFindActivity}
          className="mt-3 bg-[#22C55E] text-white rounded-full px-4 py-2 text-sm font-semibold active:scale-[0.97] transition-transform"
        >
          Find Activity →
        </button>
      </motion.div>

      {/* Weekly grid */}
      <section className="mb-6">
        <div className="grid grid-cols-7 gap-1 mb-2">
          {DAY_LABELS.map((label) => (
            <div key={label} className="text-center text-[11px] font-medium text-gray-400 uppercase">
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarEvents.map((day, i) => {
            const isSelected = i === selectedIndex;
            const isToday = day.day === "Sat" && day.date === "14 Jun";
            const dateNum = day.date.split(" ")[0];

            return (
              <motion.button
                key={day.day}
                type="button"
                onClick={() => handleDayTap(i)}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.04, duration: 0.2 }}
                className={`flex flex-col items-center py-2 rounded-xl transition-colors duration-200 ${
                  isSelected ? "bg-[#F5F5F7]" : "bg-transparent"
                }`}
              >
                <span
                  className={`w-8 h-8 flex items-center justify-center rounded-full text-sm font-semibold mb-1 ${
                    isToday
                      ? "bg-[#22C55E] text-white"
                      : isSelected
                        ? "text-black"
                        : "text-gray-600"
                  }`}
                >
                  {dateNum}
                </span>
                <div className="flex gap-0.5 justify-center">
                  {day.slots.map((s: CalendarSlot) => (
                    <span
                      key={s.time}
                      className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[s.status]}`}
                    />
                  ))}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Day detail (expanded) */}
      <AnimatePresence mode="wait">
        {isExpanded && (
          <motion.section
            key={selectedIndex}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="mb-6"
          >
            <h2 className="font-semibold text-lg text-black mb-3">
              {selectedDay.day}, {selectedDay.date}
            </h2>

            <div className="space-y-2 mb-4">
              {selectedDay.slots.map((slot: CalendarSlot) => {
                const isKartingSlot =
                  isSaturday && slot.time === "Afternoon" && slot.status === "free";

                if (isKartingSlot) {
                  return (
                    <div
                      key={slot.time}
                      className="bg-[#F5F5F7] rounded-xl p-3 border-l-4 border-[#22C55E]"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {slotPeriodIcon(slot.time)}
                        <span className="font-semibold text-sm">{saturdayActivity.time}</span>
                      </div>
                      <p className="text-[15px] font-medium text-black">{saturdayActivity.title}</p>
                      <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                        <MapPin size={14} />
                        {saturdayActivity.location}
                      </p>
                      <div className="flex items-center gap-1 mt-2">
                        <span className="text-xs text-gray-500">{saturdayActivity.avatars.length} going:</span>
                        <div className="flex -space-x-1">
                          {saturdayActivity.avatars.map((av, idx) => (
                            <span
                              key={idx}
                              className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-xs border border-white"
                            >
                              {av}
                            </span>
                          ))}
                        </div>
                      </div>
                      {saturdaySyncedEvent?.googleEventUrl && (
                        <a
                          href={saturdaySyncedEvent.googleEventUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-[#4285F4]"
                        >
                          Synced to Google Calendar ✓
                        </a>
                      )}
                      <p className="italic text-xs text-gray-400 mt-2">
                        Quests will be revealed on the day! 🎯
                      </p>
                    </div>
                  );
                }

                return (
                  <div
                    key={slot.time}
                    className={`bg-[#F5F5F7] rounded-xl p-3 ${
                      slot.status === "free" ? "border-l-4 border-[#22C55E]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {slotPeriodIcon(slot.time)}
                      <span className="font-semibold text-sm">{slotTimeRange(slot.time)}</span>
                    </div>
                    <p className="text-[15px] font-medium text-black mt-1">
                      {slot.label ??
                        (slot.status === "free"
                          ? "Free"
                          : slot.status === "busy"
                            ? "Busy"
                            : "Tentative")}
                    </p>
                    {slot.status === "busy" && slot.label && (
                      <p className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                        <MapPin size={14} />
                        {slot.label}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {scheduledEvents.length > 0 && (
              <div className="space-y-2 mb-4">
                <h3 className="font-semibold text-[15px] text-black">Scheduled</h3>
                {scheduledEvents.map((event) => (
                  <div
                    key={event.id}
                    className="bg-[#F5F5F7] rounded-xl p-3 border-l-4 border-[#22C55E]"
                  >
                    <p className="text-[15px] font-medium text-black">
                      {event.icon ? `${event.icon} ` : ""}
                      {event.title}
                    </p>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {event.date}
                      {event.time ? ` · ${event.time}` : ""}
                      {event.venue ? ` · ${event.venue}` : ""}
                    </p>
                    {event.googleEventUrl && (
                      <a
                        href={event.googleEventUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-[#4285F4]"
                      >
                        Synced to Google Calendar ✓
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Group availability */}
            <div className="bg-[#F5F5F7] rounded-2xl p-4">
              <h3 className="font-semibold text-[15px] text-black mb-3">
                Who&apos;s free {selectedDay.day === "Sat" ? "Saturday" : selectedDay.day}?
              </h3>
              <div className="space-y-2">
                {(team?.members ?? CURRENT_TEAM.members).map((member) => {
                  const memberCount = team?.members.length ?? CURRENT_TEAM.members.length;
                  const isFreeSaturday = isSaturday;
                  const status = isFreeSaturday
                    ? "free"
                    : selectedDay.freeCount >= memberCount
                      ? "free"
                      : selectedDay.freeCount > 0
                        ? "tentative"
                        : "busy";

                  return (
                    <div key={member.id} className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-sm">
                        {member.avatar}
                      </span>
                      <span className="font-medium text-[15px] text-black flex-1">{member.name}</span>
                      <span className="text-sm text-gray-500">{STATUS_LABEL[status]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
