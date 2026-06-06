import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CATEGORIES, TIER_CONFIG, type Quest } from "@/lib/data";
import { Sparkles, X, MapPin, Zap, RefreshCw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";

const AI_GENERATED_QUESTS: Quest[] = [
  {
    id: "ai1",
    title: "Emirates Stadium Pilgrimage",
    description: "Visit the Emirates Stadium and take a photo with the iconic Thierry Henry statue. Bonus: wear your team colors!",
    category: "football",
    tier: "gold",
    points: 70,
    location: "Emirates Stadium, London",
    timeLimit: "Today",
    proof: "photo",
    status: "available",
    icon: "⚽",
  },
  {
    id: "ai2",
    title: "Borough Market Taste Test",
    description: "Sample 3 different street food stalls at Borough Market and rate each one. Post your top pick with a review!",
    category: "food",
    tier: "silver",
    points: 45,
    location: "Borough Market, London",
    timeLimit: "Today",
    proof: "photo",
    status: "available",
    icon: "🍔",
  },
  {
    id: "ai3",
    title: "Pole Position Sprint",
    description: "At your next karting session, qualify on pole position. Screenshot the qualifying results as proof!",
    category: "karting",
    tier: "legendary",
    points: 180,
    location: "TeamSport Karting, London",
    timeLimit: "This week",
    proof: "photo",
    status: "available",
    icon: "🏎️",
  },
];

const THINKING_STEPS = [
  "Analyzing your interests...",
  "Checking London events nearby...",
  "Matching difficulty to your level...",
  "Generating personalized quest...",
];

interface QuestGeneratorProps {
  open: boolean;
  onClose: () => void;
}

export default function QuestGenerator({ open, onClose }: QuestGeneratorProps) {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<"interests" | "generating" | "result">("interests");
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [thinkingStep, setThinkingStep] = useState(0);
  const [generatedQuest, setGeneratedQuest] = useState<Quest | null>(null);

  const toggleInterest = (id: string) => {
    setSelectedInterests((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleGenerate = () => {
    setStep("generating");
    setThinkingStep(0);
  };

  useEffect(() => {
    if (step !== "generating") return;
    if (thinkingStep < THINKING_STEPS.length) {
      const timer = setTimeout(() => setThinkingStep((s) => s + 1), 800);
      return () => clearTimeout(timer);
    } else {
      // Pick a random quest based on selected interests
      const matching = AI_GENERATED_QUESTS.filter((q) =>
        selectedInterests.length === 0 || selectedInterests.includes(q.category)
      );
      const picked = matching[Math.floor(Math.random() * matching.length)] || AI_GENERATED_QUESTS[0];
      setGeneratedQuest(picked);
      setStep("result");
    }
  }, [step, thinkingStep, selectedInterests]);

  const handleReset = () => {
    setStep("interests");
    setThinkingStep(0);
    setGeneratedQuest(null);
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="w-full max-w-[480px] bg-white rounded-t-3xl p-5 pb-8 max-h-[85vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center">
                <Sparkles size={18} className="text-[var(--qm-green)]" />
              </div>
              <div>
                <h2 className="font-display font-bold text-base">AI Quest Generator</h2>
                <p className="text-[11px] text-muted-foreground">Powered by your interests</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 rounded-full hover:bg-muted transition-spring">
              <X size={18} />
            </button>
          </div>

          {/* Step: Interests */}
          {step === "interests" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="text-sm text-muted-foreground mb-3">Select your interests and we'll generate a personalized quest:</p>
              <div className="flex flex-wrap gap-2 mb-5">
                {CATEGORIES.map((cat) => {
                  const isSelected = selectedInterests.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      onClick={() => toggleInterest(cat.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium transition-spring flex items-center gap-1.5 border ${
                        isSelected
                          ? "bg-[var(--qm-green)] text-white border-[var(--qm-green)]"
                          : "bg-white text-foreground border-border hover:border-[var(--qm-green)]/50"
                      }`}
                    >
                      <span>{cat.icon}</span>
                      {cat.name}
                    </button>
                  );
                })}
              </div>
              <Button
                onClick={handleGenerate}
                className="w-full bg-[var(--qm-green)] hover:bg-[var(--qm-green)]/90 text-white font-display font-semibold py-5 rounded-xl active:scale-[0.97] transition-spring"
              >
                <Sparkles size={16} className="mr-2" />
                Generate Quest
              </Button>
            </motion.div>
          )}

          {/* Step: Generating */}
          {step === "generating" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-8 text-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="w-16 h-16 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center mx-auto mb-5"
              >
                <Sparkles size={28} className="text-[var(--qm-green)]" />
              </motion.div>
              <div className="space-y-2">
                {THINKING_STEPS.map((text, i) => (
                  <motion.p
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: i <= thinkingStep ? 1 : 0.3, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className={`text-sm ${i <= thinkingStep ? "text-foreground" : "text-muted-foreground/50"}`}
                  >
                    {i < thinkingStep ? "✓" : i === thinkingStep ? "⏳" : "○"} {text}
                  </motion.p>
                ))}
              </div>
            </motion.div>
          )}

          {/* Step: Result */}
          {step === "result" && generatedQuest && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
              <div className="text-center mb-4">
                <Badge className="bg-[var(--qm-green-light)] text-[var(--qm-green)] border-0 text-xs mb-2">
                  AI Generated
                </Badge>
                <p className="text-sm text-muted-foreground">Here's your personalized quest!</p>
              </div>
              <Card className="p-4 border-2 border-[var(--qm-green)]/30 bg-[var(--qm-green-light)]/20 mb-4">
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-xl"
                    style={{ backgroundColor: TIER_CONFIG[generatedQuest.tier].bg }}
                  >
                    {generatedQuest.icon}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm">{generatedQuest.title}</h3>
                    <Badge
                      variant="outline"
                      className="text-[10px] capitalize mt-0.5"
                      style={{ borderColor: TIER_CONFIG[generatedQuest.tier].color, color: TIER_CONFIG[generatedQuest.tier].color }}
                    >
                      {generatedQuest.tier}
                    </Badge>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mb-3">{generatedQuest.description}</p>
                <div className="flex items-center gap-3">
                  {generatedQuest.location && (
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <MapPin size={11} /> {generatedQuest.location.split(",")[0]}
                    </span>
                  )}
                  <span className="flex items-center gap-1 text-[11px] font-semibold" style={{ color: TIER_CONFIG[generatedQuest.tier].color }}>
                    <Zap size={11} /> +{generatedQuest.points} pts
                  </span>
                </div>
              </Card>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={handleReset}
                  className="flex-1 py-5 rounded-xl"
                >
                  <RefreshCw size={14} className="mr-1" /> Regenerate
                </Button>
                <Button
                  onClick={() => {
                    onClose();
                    setLocation(`/quests/${generatedQuest.id}`);
                  }}
                  className="flex-1 bg-[var(--qm-green)] hover:bg-[var(--qm-green)]/90 text-white py-5 rounded-xl active:scale-[0.97] transition-spring"
                >
                  Accept Quest
                </Button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
