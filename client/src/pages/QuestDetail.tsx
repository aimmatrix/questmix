import { useParams, useLocation } from "wouter";
import ProofUpload from "@/components/ProofUpload";
import PointsBurst from "@/components/PointsBurst";
import { useAuth } from "@/contexts/AuthContext";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { TIER_CONFIG } from "@/lib/data";
import {
  getQuest,
  updateQuest,
  validateProof,
  completeQuest,
  createPost,
} from "@/lib/api";
import {
  buildVerifiedPostPayload,
  getAiSourceLabel,
} from "@/lib/hackathonReadiness";
import type { AiSource, Quest, QuestTier } from "@shared/schema";
import {
  ArrowLeft,
  MapPin,
  Clock,
  Trophy,
  CheckCircle2,
  Share2,
  Sparkles,
  Lock,
  AlertCircle,
  RotateCcw,
  Loader2,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { toast } from "sonner";

const DEFAULT_USER_ID = "u1";

type QuestFlowState =
  | "available"
  | "active"
  | "validating"
  | "publish"
  | "published"
  | "private";

type ValidationResult = "pending" | "verified" | "failed";

const TIER_PILL: Record<QuestTier, string> = {
  bronze: "bg-green-50 text-green-700",
  silver: "bg-blue-50 text-blue-700",
  gold: "bg-amber-50 text-amber-700",
  legendary: "bg-purple-50 text-purple-700",
};

function getSuggestedCaption(title: string): string {
  const emoji = title.includes("Wembley") ? "🏟️⚡" : title.includes("Karting") ? "🏎️💨" : "🎯✨";
  return `Just completed ${title}! ${emoji}`;
}

export default function QuestDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { refresh } = useAuth();
  const [quest, setQuest] = useState<Quest | null>(null);
  const [questLoading, setQuestLoading] = useState(true);
  const [questState, setQuestState] = useState<QuestFlowState>("available");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofDataUrl, setProofDataUrl] = useState<string | null>(null);
  const [storedProofImageUrl, setStoredProofImageUrl] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResult>("pending");
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [aiReason, setAiReason] = useState("");
  const [aiSource, setAiSource] = useState<AiSource | undefined>();
  const [failReason, setFailReason] = useState("");
  const [publishCaption, setPublishCaption] = useState("");
  const [uploadKey, setUploadKey] = useState(0);
  const [showComposer, setShowComposer] = useState(false);
  const [includeAiBadge, setIncludeAiBadge] = useState(true);
  const [includePoints, setIncludePoints] = useState(true);
  const [isPosting, setIsPosting] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [burst, setBurst] = useState<number | null>(null);

  useEffect(() => {
    if (!id) return;
    setQuestLoading(true);
    getQuest(id)
      .then((q) => {
        setQuest(q);
        if (q.status === "active") setQuestState("active");
        else if (q.status === "completed") setQuestState("private");
        else setQuestState("available");
      })
      .catch(() => {
        toast.error("Failed to load quest");
        setQuest(null);
      })
      .finally(() => setQuestLoading(false));
  }, [id]);

  if (questLoading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (!quest) return <div className="p-4 text-black">Quest not found</div>;

  const tierConfig = TIER_CONFIG[quest.tier];
  const tierPill = TIER_PILL[quest.tier];
  const suggestedCaption = getSuggestedCaption(quest.title);

  const handleAccept = async () => {
    setAccepting(true);
    try {
      const updated = await updateQuest(quest.id, { status: "active" });
      setQuest(updated);
      setQuestState("active");
      toast.success("Quest accepted! Go complete it 🚀");
    } catch {
      toast.error("Failed to accept quest");
    } finally {
      setAccepting(false);
    }
  };

  const handleImageSelected = (file: File, url: string, imageDataUrl: string) => {
    setProofFile(file);
    setProofUrl(url);
    setProofDataUrl(imageDataUrl);
    setValidationResult("pending");
  };

  const handleImageRemoved = () => {
    setProofFile(null);
    setProofUrl(null);
    setProofDataUrl(null);
    setStoredProofImageUrl(null);
    setValidationResult("pending");
  };

  const handleSubmitForReview = async () => {
    if (!proofFile && !proofUrl) {
      toast.error("Please upload a proof image first");
      return;
    }
    setQuestState("validating");
    try {
      const result = await validateProof(quest.id, {
        image: proofDataUrl ?? undefined,
        userId: DEFAULT_USER_ID,
      });
      setAiConfidence(result.confidence);
      setAiReason(result.reason);
      setAiSource(result.source);
      if (result.proofImageUrl) setStoredProofImageUrl(result.proofImageUrl);

      if (result.valid) {
        setValidationResult("verified");
        setPublishCaption(result.suggestedCaption ?? suggestedCaption);
        setQuestState("publish");
        toast.success("Quest verified by AI! ✓");
      } else {
        setFailReason(result.reason);
        setValidationResult("failed");
        setQuestState("active");
        toast.error("Could not verify proof");
      }
    } catch {
      toast.error("Validation failed");
      setQuestState("active");
    }
  };

  const handleTryAgain = () => {
    setValidationResult("pending");
    setFailReason("");
    setAiSource(undefined);
    setQuestState("active");
    setUploadKey((k) => k + 1);
  };

  const handleOpenComposer = () => {
    setPublishCaption((prev) => prev || suggestedCaption);
    setShowComposer(true);
  };

  const handlePublish = async () => {
    setIsPosting(true);
    try {
      const completeRes = await completeQuest(quest.id, {
        file: proofFile ?? undefined,
        imageUrl: storedProofImageUrl ?? proofUrl ?? undefined,
        userId: DEFAULT_USER_ID,
        caption: publishCaption || suggestedCaption,
      });

      await createPost(
        buildVerifiedPostPayload({
          authorId: DEFAULT_USER_ID,
          completionId: completeRes.completion.id,
          questTitle: quest.title,
          imageUrl:
            completeRes.validation.proofImageUrl ??
            completeRes.completion.proofImageUrl ??
            storedProofImageUrl ??
            proofUrl ??
            undefined,
          caption: publishCaption || suggestedCaption,
          tier: quest.tier,
          confidenceScore: completeRes.validation.confidence ?? aiConfidence,
          pointsEarned: completeRes.pointsAwarded,
          includeAiBadge,
          includePoints,
        }),
      );

      setQuest(completeRes.quest ?? quest);
      setShowComposer(false);
      setQuestState("published");
      // Sync the user's score/level/streak app-wide.
      await refresh();
      // Let the feed highlight the freshly-posted entry.
      sessionStorage.setItem("questmix_just_posted", "1");
      toast.success("Posted to The Mix! 🎉");
      // Celebrate, then navigate when the burst dismisses.
      setBurst(completeRes.pointsAwarded);
    } catch {
      toast.error("Failed to publish quest");
    } finally {
      setIsPosting(false);
    }
  };

  const handleKeepPrivate = async () => {
    try {
      const completeRes = await completeQuest(quest.id, {
        file: proofFile ?? undefined,
        imageUrl: storedProofImageUrl ?? proofUrl ?? undefined,
        userId: DEFAULT_USER_ID,
      });
      setQuest(completeRes.quest ?? quest);
      setQuestState("private");
      // Sync the user's score/level/streak app-wide.
      await refresh();
      setBurst(completeRes.pointsAwarded);
      toast.success(`+${completeRes.pointsAwarded} pts saved privately 🔒`);
    } catch {
      toast.error("Failed to complete quest");
    }
  };

  const actionLabel =
    questState === "available"
      ? "Accept Quest"
      : questState === "active" && proofUrl
        ? "Upload Proof"
        : questState === "validating"
          ? "Validating..."
          : questState === "publish"
            ? "Publish to The Mix"
            : "";

  return (
    <div className="pb-24 px-4 pt-4 bg-white min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={() => setLocation("/quests")}
          className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <ArrowLeft size={18} className="text-gray-600" />
        </button>
        <h1 className="font-semibold text-[15px] text-black">Quest</h1>
        <button
          type="button"
          onClick={() => toast.success("Link copied!")}
          className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <Share2 size={18} className="text-gray-600" />
        </button>
      </div>

      {/* Quest card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <div
          className="w-full h-48 rounded-2xl flex items-center justify-center text-6xl mb-4"
          style={{ backgroundColor: tierConfig.bg }}
        >
          {quest.icon}
        </div>
        <h2 className="font-bold text-xl text-black">{quest.title}</h2>
        <p className="text-gray-500 text-[15px] leading-relaxed mt-2">{quest.description}</p>

        <div className="flex flex-wrap items-center gap-3 mt-4 text-sm text-gray-500">
          {quest.location && (
            <span className="flex items-center gap-1">
              <MapPin size={14} className="text-[#22C55E]" />
              {quest.location.split(",")[0]}
            </span>
          )}
          {quest.location && quest.timeLimit && <span>|</span>}
          {quest.timeLimit && (
            <span className="flex items-center gap-1">
              <Clock size={14} />
              {quest.timeLimit}
            </span>
          )}
          <span>|</span>
          <span className="flex items-center gap-1">
            <Trophy size={14} className="text-[#22C55E]" />
            +{quest.points} pts
          </span>
        </div>

        <span className={`inline-block mt-3 text-xs font-medium px-3 py-1 rounded-full capitalize ${tierPill}`}>
          {quest.tier}
        </span>
      </motion.div>

      {questState === "available" && (
        <button
          type="button"
          onClick={() => void handleAccept()}
          disabled={accepting}
          className="w-full h-12 rounded-full bg-[#22C55E] text-white font-semibold active:scale-[0.98] transition-all duration-200 ease-out disabled:opacity-70"
        >
          {accepting ? "Accepting..." : "Accept Quest"}
        </button>
      )}

      {questState === "active" && (
        <div className="space-y-4">
          <ProofUpload
            key={uploadKey}
            questProofType={quest.proof}
            onImageSelected={handleImageSelected}
            onImageRemoved={handleImageRemoved}
          />
          {proofUrl && (
            <button
              type="button"
              onClick={() => void handleSubmitForReview()}
              className="w-full h-12 rounded-full bg-[#22C55E] text-white font-semibold active:scale-[0.98] transition-all duration-200 ease-out"
            >
              Upload Proof
            </button>
          )}
        </div>
      )}

      {questState === "validating" && proofUrl && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="relative rounded-2xl overflow-hidden">
            <img src={proofUrl} alt="Analyzing proof" className="w-full h-48 object-cover" />
            <motion.div
              className="absolute left-0 right-0 h-0.5 bg-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.8)]"
              animate={{ top: ["0%", "100%"] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
            />
            <div className="absolute inset-0 flex items-center justify-center bg-[#22C55E]/10">
              <div className="bg-black/50 backdrop-blur-sm rounded-full px-4 py-2 flex items-center gap-2">
                <Sparkles size={14} className="text-[#22C55E] animate-pulse" />
                <span className="text-xs text-white font-medium">Scanning...</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled
            className="w-full h-12 rounded-full bg-[#22C55E]/70 text-white font-semibold"
          >
            Validating...
          </button>
        </motion.div>
      )}

      {validationResult === "failed" && questState === "active" && proofUrl && (
        <div className="p-4 rounded-2xl bg-red-50 mt-4">
          <div className="flex items-start gap-2 mb-3">
            <AlertCircle size={20} className="text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-red-600">Couldn&apos;t verify</p>
              <p className="text-xs mt-1 leading-relaxed">{failReason}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTryAgain}
            className="w-full h-11 rounded-full border border-gray-200 text-sm font-medium flex items-center justify-center gap-2"
          >
            <RotateCcw size={14} />
            Try Again
          </button>
        </div>
      )}

      {questState === "publish" && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {aiConfidence != null && (
            <div className="text-center py-4">
              <motion.p
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-5xl font-bold text-[#22C55E]"
              >
                {aiConfidence}%
              </motion.p>
              <p className="text-sm text-gray-500 mt-1">AI confidence score</p>
              {includeAiBadge && (
                <span className="inline-flex items-center gap-1 text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full mt-2">
                  {getAiSourceLabel(aiSource)} Verified ✓
                </span>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-[#F5F5F7] p-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#22C55E]">
                {getAiSourceLabel(aiSource)}
              </span>
              {aiSource === "mock" && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                  fallback mode
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 leading-relaxed">{aiReason}</p>
          </div>

          {proofUrl && (
            <img src={proofUrl} alt="Proof preview" className="w-full h-44 rounded-2xl object-cover" />
          )}

          <button
            type="button"
            onClick={handleOpenComposer}
            className="w-full h-12 rounded-full bg-[#22C55E] text-white font-semibold active:scale-[0.98] transition-all duration-200 ease-out"
          >
            Share to The Mix
          </button>

          <button
            type="button"
            onClick={() => void handleKeepPrivate()}
            className="w-full text-center text-sm text-gray-500 font-medium py-2 active:opacity-70 transition-all duration-200 ease-out"
          >
            Keep Private
          </button>
        </motion.div>
      )}

      {questState === "published" && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-8 bg-[#DCFCE7] rounded-2xl"
        >
          <motion.div
            initial={{ scale: 1 }}
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 0.3 }}
          >
            <CheckCircle2 size={36} className="mx-auto text-[#22C55E] mb-2" />
          </motion.div>
          <h3 className="font-bold text-[#22C55E]">Posted!</h3>
          <p className="text-xs text-gray-500 mt-1">Redirecting to The Mix...</p>
        </motion.div>
      )}

      {questState === "private" && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-8 bg-[#F5F5F7] rounded-2xl"
        >
          <Lock size={32} className="mx-auto text-gray-500 mb-2" />
          <h3 className="font-bold text-black">Kept Private</h3>
          <p className="text-xs text-gray-500 mt-1">
            +{quest.points} pts added — not shared on The Mix
          </p>
          <button
            type="button"
            onClick={() => setLocation("/quests")}
            className="mt-4 px-6 h-10 rounded-full bg-[#F5F5F7] text-black text-sm font-medium"
          >
            Back to Quests
          </button>
        </motion.div>
      )}

      {/* Publish composer bottom sheet */}
      <AnimatePresence>
        {showComposer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-end justify-center"
            onClick={() => !isPosting && setShowComposer(false)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="w-full max-w-[430px] bg-white rounded-t-3xl p-6 pb-24"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-semibold text-lg text-black">Post to The Mix</h2>
                <button
                  type="button"
                  onClick={() => !isPosting && setShowComposer(false)}
                  className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center"
                >
                  <X size={18} className="text-gray-600" />
                </button>
              </div>

              <div className="flex items-center gap-3 mb-4">
                {proofUrl && (
                  <img
                    src={proofUrl}
                    alt="Proof thumbnail"
                    className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                  />
                )}
                <div>
                  <p className="font-semibold text-[15px] text-black">{quest.title}</p>
                  <p className="text-xs text-[#22C55E] font-medium">
                    +{quest.points} pts · {getAiSourceLabel(aiSource)}
                  </p>
                </div>
              </div>

              <textarea
                value={publishCaption}
                onChange={(e) => setPublishCaption(e.target.value)}
                placeholder="Add a caption..."
                className="w-full text-[15px] resize-none bg-[#F5F5F7] rounded-xl p-3 focus:outline-none min-h-[80px] mb-2"
              />
              <p className="text-sm text-gray-400 italic mb-4">
                Suggestion: {suggestedCaption}
              </p>

              <div className="space-y-3 mb-6">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-black">Include AI Verified badge</span>
                  <Switch
                    checked={includeAiBadge}
                    onCheckedChange={setIncludeAiBadge}
                    className="data-[state=checked]:bg-[#22C55E]"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-black">Include points earned</span>
                  <Switch
                    checked={includePoints}
                    onCheckedChange={setIncludePoints}
                    className="data-[state=checked]:bg-[#22C55E]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handlePublish()}
                disabled={isPosting}
                className="w-full h-12 rounded-full bg-[#22C55E] text-white font-semibold active:scale-[0.98] transition-all duration-200 ease-out flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {isPosting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Posting...
                  </>
                ) : (
                  "Post to The Mix"
                )}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {actionLabel && questState !== "publish" && questState !== "published" && questState !== "private" && (
        <span className="sr-only">{actionLabel}</span>
      )}

      {/* Points celebration */}
      <AnimatePresence>
        {burst != null && (
          <PointsBurst
            points={burst}
            onDone={() => {
              setBurst(null);
              // Keep the existing post-publish navigation to The Mix.
              if (questState === "published") setLocation("/community");
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
