import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import {
  Camera,
  MapPin,
  PoundSterling,
  Target,
  Search,
  CalendarDays,
  Swords,
  Dices,
} from "lucide-react";
import { toast } from "sonner";

interface MenuItem {
  key: string;
  label: string;
  icon: typeof Camera;
  color: string;
  onTap: () => void;
}

export default function ChatPlusMenu({
  open,
  onClose,
  onFindActivity,
  onSplitBill,
  onQuest,
  onWildcard,
  onCalendar,
  onChallenge,
}: {
  open: boolean;
  onClose: () => void;
  onFindActivity: () => void;
  onSplitBill: () => void;
  onQuest: () => void;
  onWildcard: () => void;
  onCalendar?: () => void;
  onChallenge?: () => void;
}) {
  const [, setLocation] = useLocation();

  const items: MenuItem[] = [
    // Row 1
    {
      key: "photo",
      label: "Photo",
      icon: Camera,
      color: "text-blue-500",
      onTap: () => toast("Coming soon"),
    },
    {
      key: "location",
      label: "Location",
      icon: MapPin,
      color: "text-red-500",
      onTap: () => toast("Coming soon"),
    },
    {
      key: "split-bill",
      label: "Split Bill",
      icon: PoundSterling,
      color: "text-green-500",
      onTap: () => {
        onSplitBill();
        onClose();
      },
    },
    {
      key: "quest",
      label: "Quest",
      icon: Target,
      color: "text-purple-500",
      onTap: () => {
        onQuest();
        onClose();
      },
    },
    // Row 2
    {
      key: "find-activity",
      label: "Find Activity",
      icon: Search,
      color: "text-orange-500",
      onTap: () => {
        onFindActivity();
        onClose();
      },
    },
    {
      key: "calendar",
      label: "Free Times",
      icon: CalendarDays,
      color: "text-cyan-500",
      onTap: () => {
        if (onCalendar) onCalendar();
        else setLocation("/calendar");
        onClose();
      },
    },
    {
      key: "challenge",
      label: "Challenge",
      icon: Swords,
      color: "text-red-500",
      onTap: () => {
        if (onChallenge) onChallenge();
        else setLocation("/challenge");
        onClose();
      },
    },
    {
      key: "wildcard",
      label: "Wildcard",
      icon: Dices,
      color: "text-yellow-500",
      onTap: () => {
        onWildcard();
        onClose();
      },
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            className="fixed inset-0 z-40 bg-black/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            onClick={onClose}
          />
          <motion.div
            key="sheet"
            className="fixed bottom-0 left-1/2 z-50 w-full max-w-[430px] -translate-x-1/2 rounded-t-3xl bg-white p-6"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <div className="grid grid-cols-4 gap-4">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onTap}
                    className="flex w-16 flex-col items-center gap-2 transition-transform active:scale-[0.97]"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F5F5F7]">
                      <Icon className={item.color} size={24} />
                    </span>
                    <span className="text-center text-xs text-gray-600">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
