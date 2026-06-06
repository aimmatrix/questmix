import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MOCK_USERS, MOCK_TEAMS, CURRENT_USER } from "@/lib/data";
import { Trophy, Medal, Crown, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";

type Tab = "individual" | "teams";

export default function Leaderboard() {
  const [tab, setTab] = useState<Tab>("individual");

  const sortedUsers = [...MOCK_USERS].sort((a, b) => b.score - a.score);
  const sortedTeams = [...MOCK_TEAMS].sort((a, b) => a.rank - b.rank);
  const topUser = sortedUsers[0];

  return (
    <div className="pb-24 px-4 pt-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-5"
      >
        <h1 className="text-xl font-bold font-display">Leaderboard</h1>
        <p className="text-sm text-muted-foreground">Today's standings</p>
      </motion.div>

      {/* Daily Winner Banner */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="p-4 mb-5 bg-gradient-to-r from-[var(--qm-gold-light)] to-white border-[var(--qm-gold)]/30">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[var(--qm-gold)] flex items-center justify-center">
              <Crown size={22} className="text-white" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-[var(--qm-gold)] font-semibold uppercase">Today's Leader</p>
              <p className="font-display font-bold">{topUser.name} {topUser.avatar}</p>
              <p className="text-xs text-muted-foreground">{topUser.questsCompleted} quests • {topUser.score} pts</p>
            </div>
            <TrendingUp size={20} className="text-[var(--qm-gold)]" />
          </div>
        </Card>
      </motion.div>

      {/* Tab Switcher */}
      <div className="flex bg-muted rounded-lg p-1 mb-5">
        <button
          onClick={() => setTab("individual")}
          className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-spring ${
            tab === "individual"
              ? "bg-white text-foreground shadow-sm"
              : "text-muted-foreground"
          }`}
        >
          Individual
        </button>
        <button
          onClick={() => setTab("teams")}
          className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-spring ${
            tab === "teams"
              ? "bg-white text-foreground shadow-sm"
              : "text-muted-foreground"
          }`}
        >
          Teams
        </button>
      </div>

      {/* Individual Rankings */}
      {tab === "individual" && (
        <div className="space-y-2">
          {sortedUsers.map((user, i) => {
            const isCurrentUser = user.id === CURRENT_USER.id;
            const rankIcon = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null;
            return (
              <motion.div
                key={user.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className={`p-3 flex items-center gap-3 ${isCurrentUser ? "border-[var(--qm-green)]/30 bg-[var(--qm-green-light)]/30" : ""}`}>
                  <div className="w-8 text-center font-display font-bold text-sm text-muted-foreground">
                    {rankIcon || `#${i + 1}`}
                  </div>
                  <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-sm">
                    {user.avatar}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {user.name}
                      {isCurrentUser && <span className="text-xs text-[var(--qm-green)] ml-1">(You)</span>}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{user.questsCompleted} quests completed</p>
                  </div>
                  <span className="font-display font-bold text-sm">{user.score}</span>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Team Rankings */}
      {tab === "teams" && (
        <div className="space-y-3">
          {sortedTeams.map((team, i) => (
            <motion.div
              key={team.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <Card className={`p-4 ${i === 0 ? "border-[var(--qm-gold)]/30 bg-[var(--qm-gold-light)]/20" : ""}`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-display font-bold"
                    style={{ backgroundColor: i === 0 ? "var(--qm-gold-light)" : "var(--muted)" }}
                  >
                    {i === 0 ? "🏆" : `#${i + 1}`}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-display font-semibold text-sm">{team.name}</h3>
                    <p className="text-xs text-muted-foreground">{team.members.length} members • 🔥 {team.streak} streak</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display font-bold text-lg">{team.totalScore}</p>
                    <p className="text-[10px] text-muted-foreground">pts</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-3">
                  {team.members.map((m) => (
                    <div key={m.id} className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs border-2 border-white">
                      {m.avatar}
                    </div>
                  ))}
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
