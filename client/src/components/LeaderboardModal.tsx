import { useLocation } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MOCK_USERS, MOCK_TEAMS } from "@/lib/data";
import { Crown, Users, Trophy, ChevronRight, Flame } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const WEEKLY_TOP_SCORER = MOCK_USERS.find((u) => u.id === "u4")!;
const TOP_COMMUNITY = MOCK_TEAMS[0];

interface LeaderboardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function LeaderboardModal({ open, onOpenChange }: LeaderboardModalProps) {
  const [, setLocation] = useLocation();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => onOpenChange(false)}
        >
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="w-full max-w-[480px] bg-white rounded-t-3xl p-5 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-muted rounded-full mx-auto mb-4" />

            <div className="mb-5">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Trophy size={18} className="text-[var(--qm-gold)]" />
                Weekly Leaderboard
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Top performers this week across QuestMix
              </p>
            </div>

            <div className="space-y-3">
              {/* Weekly Top Scorer */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
              >
                <h3 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Weekly Top Scorer
                </h3>
                <Card className="p-4 bg-gradient-to-r from-[var(--qm-gold-light)] to-white border-[var(--qm-gold)]/30">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[var(--qm-gold)] flex items-center justify-center text-xl shadow-sm">
                      {WEEKLY_TOP_SCORER.avatar}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Crown size={14} className="text-[var(--qm-gold)]" />
                        <p className="font-display font-bold truncate">
                          {WEEKLY_TOP_SCORER.name}
                        </p>
                      </div>
                      <p className="text-sm text-[var(--qm-gold)] font-semibold">
                        {WEEKLY_TOP_SCORER.score} pts this week
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {WEEKLY_TOP_SCORER.questsCompleted} quests completed
                      </p>
                    </div>
                    <Flame size={20} className="text-[var(--qm-gold)] flex-shrink-0" />
                  </div>
                </Card>
              </motion.div>

              {/* Top Community */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <h3 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Top Community
                </h3>
                <Card className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[var(--qm-green-light)] flex items-center justify-center">
                      <Users size={22} className="text-[var(--qm-green)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-bold truncate">{TOP_COMMUNITY.name}</p>
                      <p className="text-sm font-semibold text-[var(--qm-green)]">
                        {TOP_COMMUNITY.totalScore.toLocaleString()} combined pts
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {TOP_COMMUNITY.members.length} members
                      </p>
                    </div>
                    <div className="flex -space-x-1">
                      {TOP_COMMUNITY.members.slice(0, 3).map((m) => (
                        <div
                          key={m.id}
                          className="w-7 h-7 rounded-full bg-muted border-2 border-white flex items-center justify-center text-xs"
                        >
                          {m.avatar}
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              </motion.div>

              <Button
                variant="outline"
                className="w-full mt-2 active:scale-[0.98] transition-spring"
                onClick={() => {
                  onOpenChange(false);
                  setLocation("/leaderboard");
                }}
              >
                View Full Leaderboard
                <ChevronRight size={16} className="ml-1" />
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
