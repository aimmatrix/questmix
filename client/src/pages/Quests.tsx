import { useState, useEffect, useCallback, useMemo } from "react";
import { TIER_CONFIG, MINI_APPS, MINI_GAMES } from "@/lib/data";
import { getQuests, generateQuest } from "@/lib/api";
import type { Quest } from "@shared/schema";
import { Search, ChevronRight, Sparkles } from "lucide-react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import QuestGenerator from "@/components/QuestGenerator";
import DiscoverRow from "@/components/DiscoverRow";

export default function Quests() {
  const [, setLocation] = useLocation();
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const loadQuests = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getQuests();
      setQuests(data);
    } catch {
      toast.error("Failed to load quests");
      setQuests([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuests();
  }, [loadQuests]);

  const availableQuests = useMemo(
    () => quests.filter((q) => q.status !== "completed"),
    [quests]
  );

  const featuredQuests = useMemo(() => availableQuests.slice(0, 4), [availableQuests]);
  const listQuests = availableQuests;

  const newQuestIds = useMemo(
    () => new Set(quests.filter((q) => q.aiGenerated).map((q) => q.id)),
    [quests]
  );

  const handleQuickGenerate = async () => {
    setGenerating(true);
    try {
      const quest = await generateQuest({ interests: ["explore", "social"] });
      setQuests((prev) => [quest, ...prev.filter((q) => q.id !== quest.id)]);
      toast.success(`Generated: ${quest.title}`);
      setLocation(`/quests/${quest.id}`);
    } catch {
      toast.error("Failed to generate quest");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="pb-6 px-4 bg-white min-h-full">
      <div className="app-page-top -mx-4 px-4 pt-6 pb-2">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-6"
      >
        <h1 className="text-[28px] font-bold text-black">Discover</h1>
        <button
          type="button"
          onClick={() => setSearchOpen((v) => !v)}
          className="border border-gray-200 rounded-full px-4 py-2 flex items-center gap-2 active:scale-[0.98] transition-all duration-200 ease-out"
        >
          <Search size={16} className="text-gray-500" />
          <span className="text-sm text-gray-500">Search</span>
        </button>
      </motion.div>

      {searchOpen && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="mb-6"
        >
          <input
            type="search"
            placeholder="Search quests..."
            className="w-full bg-[#F2F2F2] rounded-full px-4 py-3 text-[15px] placeholder:text-[#9CA3AF] focus:outline-none"
          />
        </motion.div>
      )}
      </div>

      {/* Featured row */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.05 }}
        className="flex gap-4 overflow-x-auto pb-2 mb-8 scrollbar-hide"
      >
        {featuredQuests.map((quest) => (
          <button
            key={quest.id}
            type="button"
            onClick={() => setLocation(`/quest-reveal?questId=${quest.id}`)}
            className="flex-shrink-0 flex flex-col items-center gap-2 active:scale-[0.97] transition-all duration-200 ease-out"
          >
            <div
              className="w-20 h-20 rounded-xl flex items-center justify-center text-3xl"
              style={{ backgroundColor: TIER_CONFIG[quest.tier].bg }}
            >
              {quest.icon}
            </div>
            <span className="text-xs text-center text-black w-20 truncate">
              {quest.title.split(" ")[0]}
            </span>
          </button>
        ))}
      </motion.div>

      {/* Quests section */}
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-8"
      >
        <h2 className="font-semibold text-lg text-black mb-3">Quests</h2>
        <div className="bg-[#F5F5F7] rounded-2xl overflow-hidden">
          {listQuests.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">No quests available</p>
          ) : (
            listQuests.map((quest, i) => (
              <div key={quest.id}>
                <button
                  type="button"
                  onClick={() => setLocation(`/quest-reveal?questId=${quest.id}`)}
                  className="w-full h-[72px] flex items-center gap-3 px-4 active:bg-black/5 transition-all duration-200 ease-out"
                >
                  <div className="relative flex-shrink-0">
                    <div
                      className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl"
                      style={{ backgroundColor: TIER_CONFIG[quest.tier].bg }}
                    >
                      {quest.icon}
                    </div>
                    {newQuestIds.has(quest.id) && (
                      <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-pink-500 border-2 border-[#F5F5F7]" />
                    )}
                  </div>
                  <span className="flex-1 text-left font-semibold text-[15px] text-black truncate">
                    {quest.title}
                  </span>
                  <ChevronRight size={20} className="text-gray-400 flex-shrink-0" />
                </button>
                {i < listQuests.length - 1 && (
                  <div className="h-px bg-gray-200/50 mx-4" />
                )}
              </div>
            ))
          )}
        </div>
      </motion.section>

      {/* AI Generated section */}
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
      >
        <h2 className="font-semibold text-lg text-black mb-3">AI Generated</h2>
        <button
          type="button"
          onClick={() => setGeneratorOpen(true)}
          className="w-full bg-gradient-to-r from-green-50 to-white rounded-2xl p-4 flex items-center gap-3 active:scale-[0.98] transition-all duration-200 ease-out"
        >
          <div className="w-12 h-12 rounded-xl bg-[#DCFCE7] flex items-center justify-center flex-shrink-0">
            <Sparkles size={22} className="text-[#22C55E]" />
          </div>
          <div className="flex-1 text-left">
            <p className="font-semibold text-[15px] text-black">Generate Custom Quest</p>
            <p className="text-sm text-[#6B7280]">Powered by AI</p>
          </div>
          <ChevronRight size={20} className="text-[#22C55E]" />
        </button>
      </motion.section>

      {/* Mini Apps section */}
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mt-8"
      >
        <h2 className="font-bold text-lg text-black mb-3">Mini Apps</h2>
        <div className="bg-[#F5F5F7] rounded-2xl overflow-hidden">
          {MINI_APPS.map((app, i) => (
            <div key={app.id}>
              <DiscoverRow
                emoji={app.emoji}
                name={app.name}
                tagline={app.tagline}
                onOpen={() => toast(`Opening ${app.name}…`)}
              />
              {i < MINI_APPS.length - 1 && <div className="h-px bg-gray-200/50 mx-4" />}
            </div>
          ))}
        </div>
      </motion.section>

      {/* Mini Games section */}
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="mt-8"
      >
        <h2 className="font-bold text-lg text-black mb-3">Mini Games</h2>
        <div className="bg-[#F5F5F7] rounded-2xl overflow-hidden">
          {MINI_GAMES.map((game, i) => (
            <div key={game.id}>
              <DiscoverRow
                emoji={game.emoji}
                name={game.name}
                tagline={game.tagline}
                onOpen={() => toast(`Opening ${game.name}…`)}
              />
              {i < MINI_GAMES.length - 1 && <div className="h-px bg-gray-200/50 mx-4" />}
            </div>
          ))}
        </div>
      </motion.section>

      {/* FAB */}
      <div className="sticky bottom-4 z-40 mt-6 flex justify-end">
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          onClick={() => void handleQuickGenerate()}
          disabled={generating}
          className="w-14 h-14 rounded-full bg-[#22C55E] text-white shadow-lg flex items-center justify-center active:scale-[0.9] transition-all duration-200 ease-out disabled:opacity-70"
        >
          <Sparkles size={22} />
        </motion.button>
      </div>

      <QuestGenerator
        open={generatorOpen}
        onGenerated={(quest) => {
          setQuests((prev) => [quest, ...prev.filter((q) => q.id !== quest.id)]);
        }}
        onClose={() => {
          setGeneratorOpen(false);
          void loadQuests();
        }}
      />
    </div>
  );
}
