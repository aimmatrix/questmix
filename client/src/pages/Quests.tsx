import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MOCK_QUESTS, CATEGORIES, TIER_CONFIG } from "@/lib/data";
import { MapPin, Clock, Filter, Sparkles } from "lucide-react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import QuestGenerator from "@/components/QuestGenerator";

export default function Quests() {
  const [, setLocation] = useLocation();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [generatorOpen, setGeneratorOpen] = useState(false);

  const filteredQuests = activeCategory
    ? MOCK_QUESTS.filter((q) => q.category === activeCategory && q.status !== "completed")
    : MOCK_QUESTS.filter((q) => q.status !== "completed");

  return (
    <div className="pb-24 px-4 pt-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-4"
      >
        <div>
          <h1 className="text-xl font-bold font-display">Discover Quests</h1>
          <p className="text-xs text-muted-foreground">{filteredQuests.length} quests available</p>
        </div>
        <button className="p-2 rounded-lg bg-muted text-muted-foreground hover:bg-[var(--qm-green-light)] transition-spring">
          <Filter size={18} />
        </button>
      </motion.div>

      {/* Category Chips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="flex gap-2 overflow-x-auto pb-3 mb-4 scrollbar-hide"
      >
        <button
          onClick={() => setActiveCategory(null)}
          className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-spring ${
            !activeCategory
              ? "bg-[var(--qm-green)] text-white"
              : "bg-muted text-muted-foreground"
          }`}
        >
          All
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id === activeCategory ? null : cat.id)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-spring flex items-center gap-1 ${
              activeCategory === cat.id
                ? "bg-[var(--qm-green)] text-white"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <span>{cat.icon}</span>
            {cat.name}
          </button>
        ))}
      </motion.div>

      {/* Quest List */}
      <div className="space-y-3">
        {filteredQuests.map((quest, i) => (
          <motion.div
            key={quest.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.05 }}
          >
            <Card
              className="p-4 cursor-pointer hover:shadow-md transition-spring border-l-4 active:scale-[0.98]"
              style={{ borderLeftColor: TIER_CONFIG[quest.tier].color }}
              onClick={() => setLocation(`/quests/${quest.id}`)}
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                  style={{ backgroundColor: TIER_CONFIG[quest.tier].bg }}
                >
                  {quest.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-display font-semibold text-sm">{quest.title}</h3>
                    <Badge
                      variant="outline"
                      className="text-[10px] px-1.5 py-0 capitalize"
                      style={{ borderColor: TIER_CONFIG[quest.tier].color, color: TIER_CONFIG[quest.tier].color }}
                    >
                      {quest.tier}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{quest.description}</p>
                  <div className="flex items-center gap-3">
                    {quest.location && (
                      <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <MapPin size={11} /> {quest.location.split(",")[0]}
                      </span>
                    )}
                    {quest.timeLimit && (
                      <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock size={11} /> {quest.timeLimit}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="font-display font-bold text-base" style={{ color: TIER_CONFIG[quest.tier].color }}>
                    +{quest.points}
                  </span>
                  <p className="text-[10px] text-muted-foreground">pts</p>
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Floating AI Generate Button */}
      <motion.button
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.5 }}
        onClick={() => setGeneratorOpen(true)}
        className="fixed bottom-24 right-4 w-14 h-14 rounded-full bg-[var(--qm-green)] text-white shadow-lg shadow-[var(--qm-green)]/30 flex items-center justify-center active:scale-[0.9] transition-spring z-40 hover:shadow-xl"
      >
        <Sparkles size={22} />
      </motion.button>

      {/* AI Quest Generator Modal */}
      <QuestGenerator open={generatorOpen} onClose={() => setGeneratorOpen(false)} />
    </div>
  );
}
