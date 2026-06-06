import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { MOCK_TEAMS, MOCK_USERS, CURRENT_TEAM } from "@/lib/data";
import { Users, Shuffle, Trophy, Flame, Crown, Plus, UserPlus, Share2, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const SHUFFLE_NAMES = ["Alex", "Jordan", "Taylor", "Sam", "Riley", "Morgan", "Casey", "Quinn"];
const SHUFFLE_AVATARS = ["🧑‍🎓", "👩‍🏭", "🧑‍🎨", "👨‍🔧", "👩‍🚒", "🧑‍⚕️", "👨‍🍳", "👩‍🔬"];

export default function Teams() {
  const [showShuffle, setShowShuffle] = useState(false);
  const [shuffleIndex, setShuffleIndex] = useState(0);
  const [showInvite, setShowInvite] = useState(false);

  const handleRandomAssign = () => {
    setShowShuffle(true);
    setShuffleIndex(0);
    const interval = setInterval(() => {
      setShuffleIndex((prev) => {
        if (prev >= 7) {
          clearInterval(interval);
          setTimeout(() => {
            setShowShuffle(false);
            toast.success("New teammates assigned! Your squad is ready 🎲🔥");
          }, 400);
          return prev;
        }
        return prev + 1;
      });
    }, 180);
  };

  const handleAicooInvite = () => {
    toast.success("Opening Aicoo to find teammates with matching interests... 📱");
  };

  return (
    <div className="pb-24 px-4 pt-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-5"
      >
        <div>
          <h1 className="text-xl font-bold font-display">Teams</h1>
          <p className="text-xs text-muted-foreground">Compete together, win together</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowInvite(true)}
            className="text-xs font-medium"
          >
            <UserPlus size={14} className="mr-1" />
            Invite
          </Button>
          <Button
            size="sm"
            onClick={handleRandomAssign}
            className="text-xs font-medium bg-[var(--qm-green)] hover:bg-[var(--qm-green)]/90 text-white"
          >
            <Shuffle size={14} className="mr-1" />
            Shuffle
          </Button>
        </div>
      </motion.div>

      {/* Shuffle Animation */}
      <AnimatePresence>
        {showShuffle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
            >
              <Card className="p-8 text-center w-72">
                <motion.div
                  animate={{ rotate: [0, 10, -10, 10, -10, 0] }}
                  transition={{ duration: 0.5, repeat: Infinity }}
                  className="w-16 h-16 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center mx-auto mb-4"
                >
                  <Shuffle size={32} className="text-[var(--qm-green)]" />
                </motion.div>
                <p className="font-display font-bold text-lg mb-2">Finding your squad...</p>
                <div className="flex items-center justify-center gap-2 mb-3">
                  {[0, 1, 2, 3].map((i) => (
                    <motion.div
                      key={i}
                      animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 0.4, delay: i * 0.1, repeat: Infinity }}
                      className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-lg"
                    >
                      {SHUFFLE_AVATARS[(shuffleIndex + i) % SHUFFLE_AVATARS.length]}
                    </motion.div>
                  ))}
                </div>
                <p className="text-sm text-muted-foreground">Matching by interests & skill level</p>
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Invite Modal */}
      <AnimatePresence>
        {showInvite && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm"
            onClick={() => setShowInvite(false)}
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
              <h2 className="font-display font-bold text-lg mb-1">Invite Teammates</h2>
              <p className="text-sm text-muted-foreground mb-5">Add friends to your team or let AI find matches</p>

              <div className="space-y-3">
                <button
                  onClick={handleAicooInvite}
                  className="w-full p-4 rounded-xl border-2 border-[var(--qm-green)]/30 bg-[var(--qm-green-light)]/30 flex items-center gap-3 hover:bg-[var(--qm-green-light)]/60 transition-spring active:scale-[0.98]"
                >
                  <div className="w-10 h-10 rounded-full bg-[var(--qm-green)] flex items-center justify-center">
                    <Zap size={18} className="text-white" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-display font-semibold text-sm">Invite via Aicoo</p>
                    <p className="text-xs text-muted-foreground">AI-powered contact matching</p>
                  </div>
                  <Badge className="bg-[var(--qm-green-light)] text-[var(--qm-green)] border-0 text-[10px]">
                    Recommended
                  </Badge>
                </button>

                <button
                  onClick={() => {
                    toast.success("Share link copied! 📋");
                    setShowInvite(false);
                  }}
                  className="w-full p-4 rounded-xl border border-border flex items-center gap-3 hover:bg-muted/30 transition-spring active:scale-[0.98]"
                >
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                    <Share2 size={18} className="text-muted-foreground" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-display font-semibold text-sm">Share Invite Link</p>
                    <p className="text-xs text-muted-foreground">Send to friends directly</p>
                  </div>
                </button>

                <button
                  onClick={() => {
                    handleRandomAssign();
                    setShowInvite(false);
                  }}
                  className="w-full p-4 rounded-xl border border-border flex items-center gap-3 hover:bg-muted/30 transition-spring active:scale-[0.98]"
                >
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                    <Shuffle size={18} className="text-muted-foreground" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-display font-semibold text-sm">Random Match</p>
                    <p className="text-xs text-muted-foreground">Get matched with random players</p>
                  </div>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Your Team */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-6"
      >
        <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-3">Your Team</h2>
        <Card className="p-4 border-[var(--qm-green)]/30 bg-gradient-to-br from-[var(--qm-green-light)]/50 to-white">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-[var(--qm-green)] flex items-center justify-center">
                <Crown size={18} className="text-white" />
              </div>
              <div>
                <h3 className="font-display font-bold">{CURRENT_TEAM.name}</h3>
                <p className="text-xs text-muted-foreground">Rank #{CURRENT_TEAM.rank} • 🔥 {CURRENT_TEAM.streak} day streak</p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-display font-bold text-lg text-[var(--qm-green)]">{CURRENT_TEAM.totalScore}</p>
              <p className="text-[10px] text-muted-foreground uppercase">Total pts</p>
            </div>
          </div>

          <div className="mb-3">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Daily progress</span>
              <span>{CURRENT_TEAM.totalScore}/2000</span>
            </div>
            <Progress value={(CURRENT_TEAM.totalScore / 2000) * 100} className="h-2" />
          </div>

          <div className="space-y-2">
            {CURRENT_TEAM.members.map((member, i) => (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.05 }}
                className="flex items-center gap-3 p-2 rounded-lg bg-white/60"
              >
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm">
                  {member.avatar}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{member.name}</p>
                  <p className="text-[11px] text-muted-foreground">{member.questsCompleted} quests</p>
                </div>
                <span className="font-display font-semibold text-sm text-[var(--qm-green)]">{member.score} pts</span>
              </motion.div>
            ))}
          </div>
        </Card>
      </motion.div>

      {/* Other Teams */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-3">Other Teams</h2>
        {MOCK_TEAMS.filter((t) => t.id !== CURRENT_TEAM.id).map((team) => (
          <Card key={team.id} className="p-4 mb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                  <Users size={18} className="text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-sm">{team.name}</h3>
                  <p className="text-xs text-muted-foreground">{team.members.length} members • 🔥 {team.streak} streak</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-display font-bold">{team.totalScore}</p>
                <p className="text-[10px] text-muted-foreground">pts</p>
              </div>
            </div>
            <div className="flex items-center gap-1 mt-3">
              {team.members.map((m) => (
                <div key={m.id} className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs">
                  {m.avatar}
                </div>
              ))}
            </div>
          </Card>
        ))}

        {/* Create Team CTA */}
        <Card
          className="p-4 border-dashed border-2 text-center cursor-pointer hover:bg-muted/30 transition-spring active:scale-[0.98]"
          onClick={() => toast("Team creation coming soon!")}
        >
          <Plus size={24} className="mx-auto text-muted-foreground mb-1" />
          <p className="text-sm font-medium text-muted-foreground">Create New Team</p>
          <p className="text-xs text-muted-foreground mt-0.5">Invite friends or get randomly matched</p>
        </Card>
      </motion.div>
    </div>
  );
}
