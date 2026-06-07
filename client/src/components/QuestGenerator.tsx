import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { CATEGORIES, TIER_CONFIG } from "@/lib/data";
import { AI_GENERATOR_SUBTITLE, generateQuest, THINKING_STEPS } from "@/lib/ai";
import { buildQuestGenerationRequest } from "@/lib/hackathonReadiness";
import type { Quest } from "@shared/schema";
import { Sparkles, X, ChevronRight, Check, RefreshCw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { toast } from "sonner";

type Step = "interests" | "generating" | "result";

interface QuestGeneratorProps {
  open: boolean;
  onClose: () => void;
  onGenerated?: (quest: Quest) => void;
}

export default function QuestGenerator({ open, onClose, onGenerated }: QuestGeneratorProps) {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<Step>("interests");
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [thinkingStep, setThinkingStep] = useState(0);
  const [results, setResults] = useState<Quest[]>([]);
  const [errorMessage, setErrorMessage] = useState("");

  const toggleInterest = (id: string): void => {
    setSelectedInterests((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleGenerate = async (): Promise<void> => {
    setStep("generating");
    setThinkingStep(0);
    setErrorMessage("");
    try {
      const quest = await generateQuest(buildQuestGenerationRequest(selectedInterests));
      setResults([quest]);
      onGenerated?.(quest);
      setStep("result");
    } catch {
      setStep("interests");
      setErrorMessage("The AI generator could not reach the quest engine. Try again in a moment.");
      toast.error("Could not generate quest");
    }
  };

  // Keep the thinking checklist moving while the real generation request is in flight.
  useEffect(() => {
    if (step !== "generating") return;

    const timer = window.setTimeout(
      () => setThinkingStep((s) => Math.min(s + 1, THINKING_STEPS.length)),
      750,
    );
    return () => window.clearTimeout(timer);
  }, [step, thinkingStep]);

  const handleReset = (): void => {
    setStep("interests");
    setThinkingStep(0);
    setResults([]);
    setErrorMessage("");
  };

  const handleOpenQuest = (quest: Quest): void => {
    onClose();
    toast.success(`Quest added — ${quest.title}`);
    setLocation(`/quests/${quest.id}`);
  };

  const portalTarget =
    typeof document !== "undefined"
      ? document.querySelector(".iphone-screen") ?? document.body
      : null;

  useEffect(() => {
    if (!open) return;
    document.documentElement.dataset.questGeneratorOpen = "true";
    return () => {
      delete document.documentElement.dataset.questGeneratorOpen;
    };
  }, [open]);

  if (!open || !portalTarget) return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="w-full max-w-[430px] bg-white rounded-t-3xl px-5 pt-3 pb-10 max-h-[85vh] overflow-y-auto safe-area-bottom"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Grabber */}
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#E5E5EA]" />

          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--qm-green-light)] flex items-center justify-center">
                <Sparkles size={18} className="text-[var(--qm-green)]" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-black leading-tight">
                  AI Quest Generator
                </h2>
                <p className="text-[13px] text-[#6B7280] leading-tight">
                  {AI_GENERATOR_SUBTITLE}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center text-black active:scale-[0.97] transition-zymix"
            >
              <X size={18} />
            </button>
          </div>

          {/* Step: Interests */}
          {step === "interests" && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <p className="text-[15px] text-[#6B7280] mb-4">
                Pick what you're feeling and I'll spin up a quest near you.
              </p>
              {errorMessage && (
                <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                  {errorMessage}
                </p>
              )}

              <div className="flex flex-wrap gap-2 mb-7">
                {CATEGORIES.map((cat) => {
                  const isSelected = selectedInterests.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      onClick={() => toggleInterest(cat.id)}
                      className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium active:scale-[0.97] transition-zymix ${
                        isSelected
                          ? "bg-[var(--qm-green)] text-white"
                          : "bg-[#F5F5F7] text-black"
                      }`}
                    >
                      <span className="text-base leading-none">{cat.icon}</span>
                      {cat.name}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => void handleGenerate()}
                className="w-full flex items-center justify-center gap-2 bg-[var(--qm-green)] text-white font-display font-semibold text-base py-4 rounded-full active:scale-[0.98] transition-zymix"
              >
                <Sparkles size={18} />
                Generate Quest
              </button>
            </motion.div>
          )}

          {/* Step: Generating */}
          {step === "generating" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="py-6"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
                className="w-16 h-16 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center mx-auto mb-7"
              >
                <Sparkles size={26} className="text-[var(--qm-green)]" />
              </motion.div>

              <div className="space-y-2.5">
                {THINKING_STEPS.map((text, i) => {
                  const done = i < thinkingStep;
                  const current = i === thinkingStep;
                  return (
                    <motion.div
                      key={text}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: done || current ? 1 : 0.4, y: 0 }}
                      transition={{ delay: i * 0.06, duration: 0.2, ease: "easeOut" }}
                      className="flex items-center gap-3 rounded-2xl bg-[#F5F5F7] px-4 py-3"
                    >
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full ${
                          done
                            ? "bg-[var(--qm-green)] text-white"
                            : "bg-white text-[#9CA3AF]"
                        }`}
                      >
                        {done ? (
                          <Check size={14} strokeWidth={3} />
                        ) : current ? (
                          <motion.span
                            animate={{ rotate: 360 }}
                            transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                            className="block h-3 w-3 rounded-full border-2 border-[var(--qm-green)] border-t-transparent"
                          />
                        ) : (
                          <span className="block h-2 w-2 rounded-full bg-[#D1D5DB]" />
                        )}
                      </div>
                      <span
                        className={`text-[15px] ${
                          done || current ? "text-black" : "text-[#9CA3AF]"
                        }`}
                      >
                        {text}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Step: Result */}
          {step === "result" && results.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <div className="flex items-center gap-2 mb-4">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--qm-green-light)] px-2.5 py-1 text-xs font-semibold text-[var(--qm-green)]">
                  <Sparkles size={12} />
                  Live AI request
                </span>
                <p className="text-[13px] text-[#6B7280]">
                  {results.length > 1 ? "Fresh quests for you" : "A fresh quest for you"}
                </p>
              </div>

              <div className="space-y-2 mb-6">
                {results.map((quest) => {
                  const cat = CATEGORIES.find((c) => c.id === quest.category);
                  const tier = TIER_CONFIG[quest.tier];
                  return (
                    <button
                      key={quest.id}
                      onClick={() => handleOpenQuest(quest)}
                      className="w-full flex items-center gap-3 rounded-2xl bg-[#F5F5F7] p-4 text-left active:scale-[0.98] transition-zymix"
                    >
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl"
                        style={{ backgroundColor: tier.bg }}
                      >
                        {quest.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-base text-black truncate">
                          {quest.title}
                        </h3>
                        <div className="mt-0.5 flex items-center gap-2 text-[13px] text-[#6B7280]">
                          <span className="capitalize" style={{ color: tier.color }}>
                            {tier.label}
                          </span>
                          <span className="text-[#D1D5DB]">·</span>
                          <span className="font-semibold text-[var(--qm-green)]">
                            +{quest.points} pts
                          </span>
                          {cat && (
                            <>
                              <span className="text-[#D1D5DB]">·</span>
                              <span className="truncate">{cat.name}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <ChevronRight size={20} className="shrink-0 text-[#9CA3AF]" />
                    </button>
                  );
                })}
              </div>

              <button
                onClick={handleReset}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-[#F5F5F7] py-4 text-base font-semibold text-black active:scale-[0.98] transition-zymix"
              >
                <RefreshCw size={16} />
                Regenerate
              </button>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    portalTarget
  );
}
