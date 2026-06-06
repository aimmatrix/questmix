import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CURRENT_USER, CURRENT_TEAM, MOCK_QUESTS } from "@/lib/data";
import { Trophy, Target, Flame, Star, Share2, Settings, ChevronRight, Zap, UserPlus, BookOpen } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function Profile() {
  const completedQuests = MOCK_QUESTS.filter((q) => q.status === "completed");

  const stats = [
    { label: "Score", value: CURRENT_USER.score, icon: Trophy, color: "var(--qm-green)" },
    { label: "Quests", value: CURRENT_USER.questsCompleted, icon: Target, color: "var(--qm-gold)" },
    { label: "Streak", value: CURRENT_TEAM.streak, icon: Flame, color: "#EF4444" },
  ];

  const achievements = [
    { id: "a1", name: "First Quest", icon: "🎯", unlocked: true },
    { id: "a2", name: "Team Player", icon: "🤝", unlocked: true },
    { id: "a3", name: "Explorer", icon: "🗺️", unlocked: true },
    { id: "a4", name: "Speed Runner", icon: "⚡", unlocked: false },
    { id: "a5", name: "Legendary", icon: "👑", unlocked: false },
    { id: "a6", name: "Social Butterfly", icon: "🦋", unlocked: false },
  ];

  const interests = [
    { id: "football", label: "Football", icon: "⚽" },
    { id: "photography", label: "Photography", icon: "📸" },
    { id: "food", label: "Food & Drink", icon: "🍜" },
    { id: "fitness", label: "Fitness", icon: "💪" },
  ];

  return (
    <div className="pb-24 px-4 pt-6">
      {/* Profile Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-6"
      >
        <div className="w-20 h-20 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center text-3xl mx-auto mb-3 border-4 border-[var(--qm-green)]/20">
          {CURRENT_USER.avatar}
        </div>
        <h1 className="font-display font-bold text-xl">{CURRENT_USER.name}</h1>
        <p className="text-sm text-muted-foreground">@{CURRENT_USER.name.toLowerCase()}_questmix</p>
        <div className="flex items-center justify-center gap-4 mt-3">
          <span className="text-xs text-muted-foreground">0 followers</span>
          <span className="text-xs text-muted-foreground">•</span>
          <span className="text-xs text-muted-foreground">{CURRENT_TEAM.name}</span>
        </div>
      </motion.div>

      {/* Stats Row */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-3 gap-3 mb-6"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="p-3 text-center">
              <Icon size={18} className="mx-auto mb-1" style={{ color: stat.color }} />
              <p className="font-display font-bold text-lg">{stat.value}</p>
              <p className="text-[10px] text-muted-foreground uppercase">{stat.label}</p>
            </Card>
          );
        })}
      </motion.div>

      {/* Interests */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="mb-6"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide">My Interests</h2>
          <button className="text-xs text-[var(--qm-green)] font-medium">Edit</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {interests.map((interest) => (
            <Badge
              key={interest.id}
              variant="secondary"
              className="px-3 py-1.5 text-xs bg-[var(--qm-green-light)]/50 text-foreground border border-[var(--qm-green)]/10"
            >
              <span className="mr-1">{interest.icon}</span>
              {interest.label}
            </Badge>
          ))}
          <Badge
            variant="outline"
            className="px-3 py-1.5 text-xs border-dashed cursor-pointer hover:bg-muted/50 transition-spring"
            onClick={() => toast("Add more interests to get better quest recommendations!")}
          >
            + Add
          </Badge>
        </div>
      </motion.div>

      {/* Achievements */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mb-6"
      >
        <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-3">Achievements</h2>
        <div className="grid grid-cols-3 gap-2">
          {achievements.map((ach) => (
            <Card
              key={ach.id}
              className={`p-3 text-center ${!ach.unlocked ? "opacity-40" : ""}`}
            >
              <span className="text-2xl">{ach.icon}</span>
              <p className="text-[10px] font-medium mt-1">{ach.name}</p>
              {ach.unlocked && (
                <Badge variant="secondary" className="text-[8px] mt-1 bg-[var(--qm-green-light)] text-[var(--qm-green)]">
                  Unlocked
                </Badge>
              )}
            </Card>
          ))}
        </div>
      </motion.div>

      {/* Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="space-y-2"
      >
        <Card
          className="p-3 flex items-center gap-3 cursor-pointer hover:bg-[var(--qm-green-light)]/30 transition-spring active:scale-[0.98] border-[var(--qm-green)]/20"
          onClick={() => toast.success("Opening Aicoo to sync contacts... 📱")}
        >
          <div className="w-8 h-8 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center">
            <Zap size={16} className="text-[var(--qm-green)]" />
          </div>
          <div className="flex-1">
            <span className="text-sm font-medium">Connect Aicoo</span>
            <p className="text-[10px] text-muted-foreground">Find friends & get matched</p>
          </div>
          <Badge className="bg-[var(--qm-green-light)] text-[var(--qm-green)] border-0 text-[9px]">New</Badge>
        </Card>
        <Card
          className="p-3 flex items-center gap-3 cursor-pointer hover:bg-muted/30 transition-spring active:scale-[0.98]"
          onClick={() => toast("Share feature coming soon!")}
        >
          <Share2 size={18} className="text-muted-foreground" />
          <span className="flex-1 text-sm font-medium">Share Profile</span>
          <ChevronRight size={16} className="text-muted-foreground" />
        </Card>
        <Card
          className="p-3 flex items-center gap-3 cursor-pointer hover:bg-muted/30 transition-spring active:scale-[0.98]"
          onClick={() => toast("Invite friends to earn bonus points!")}
        >
          <UserPlus size={18} className="text-muted-foreground" />
          <span className="flex-1 text-sm font-medium">Invite Friends</span>
          <ChevronRight size={16} className="text-muted-foreground" />
        </Card>
        <Card
          className="p-3 flex items-center gap-3 cursor-pointer hover:bg-muted/30 transition-spring active:scale-[0.98]"
          onClick={() => toast("Settings coming soon!")}
        >
          <Settings size={18} className="text-muted-foreground" />
          <span className="flex-1 text-sm font-medium">Settings</span>
          <ChevronRight size={16} className="text-muted-foreground" />
        </Card>
      </motion.div>
    </div>
  );
}
