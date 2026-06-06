import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import ProofUpload from "@/components/ProofUpload";
import {
  MOCK_QUESTS,
  TIER_CONFIG,
  CURRENT_USER,
  type CommunityPost,
} from "@/lib/data";
import {
  ArrowLeft,
  MapPin,
  Clock,
  Camera,
  Users,
  Trophy,
  CheckCircle2,
  Share2,
  MessageCircle,
  Sparkles,
  Lock,
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import { motion } from "framer-motion";
import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";

const FEED_STORAGE_KEY = "questmix_new_posts";

type QuestFlowState =
  | "available"
  | "active"
  | "validating"
  | "publish"
  | "published"
  | "private";

type ValidationResult = "pending" | "verified" | "failed";

function getAiReason(title: string, location?: string): string {
  if (title.includes("Wembley") || location?.includes("Wembley")) {
    return "Image shows a group in front of Wembley Stadium's arch";
  }
  if (title.includes("Karting") || title.includes("karting")) {
    return "Timing sheet visible with a recorded lap time at the karting venue";
  }
  if (title.includes("Tower Bridge")) {
    return "Photo captures Tower Bridge with both towers clearly visible";
  }
  if (title.includes("Street Art") || title.includes("Shoreditch")) {
    return "Multiple street art murals identified in Shoreditch area";
  }
  if (title.includes("Busker") || title.includes("music")) {
    return "Street musician performing with instrument clearly visible";
  }
  if (title.includes("Hyde Park") || title.includes("Sprint")) {
    return "Fitness tracker screenshot shows 2km+ distance completed";
  }
  if (title.includes("Camden") || title.includes("Culinary") || title.includes("Market")) {
    return "Food photo with market stall context clearly visible";
  }
  return `Image matches the requirements for "${title}"`;
}

const CONFETTI_COLORS = [
  "var(--qm-green)",
  "var(--qm-gold)",
  "var(--qm-violet)",
  "#F472B6",
  "#3B82F6",
];

function PointsCelebration({ points }: { points: number }) {
  const particles = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        x: (Math.random() - 0.5) * 160,
        y: -(Math.random() * 80 + 40),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 4 + Math.random() * 4,
        delay: Math.random() * 0.3,
      })),
    []
  );

  return (
    <div className="relative h-24 flex items-center justify-center mb-2 overflow-visible">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full"
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
          }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 0 }}
          transition={{ duration: 1.2, delay: p.delay, ease: "easeOut" }}
        />
      ))}
      <motion.div
        initial={{ y: 20, opacity: 0, scale: 0.5 }}
        animate={{ y: -30, opacity: [0, 1, 1, 0], scale: [0.5, 1.2, 1, 0.8] }}
        transition={{ duration: 1.5, ease: "easeOut" }}
        className="absolute font-display font-bold text-2xl text-[var(--qm-green)]"
      >
        +{points} pts
      </motion.div>
    </div>
  );
}

function savePostToFeed(post: CommunityPost) {
  try {
    const raw = sessionStorage.getItem(FEED_STORAGE_KEY);
    const existing: CommunityPost[] = raw ? JSON.parse(raw) : [];
    sessionStorage.setItem(FEED_STORAGE_KEY, JSON.stringify([post, ...existing]));
  } catch {
    sessionStorage.setItem(FEED_STORAGE_KEY, JSON.stringify([post]));
  }
}

export default function QuestDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [questState, setQuestState] = useState<QuestFlowState>("available");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResult>("pending");
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [aiReason, setAiReason] = useState("");
  const [failReason, setFailReason] = useState("");
  const [publishCaption, setPublishCaption] = useState("");
  const [showPointsAnim, setShowPointsAnim] = useState(false);
  const [uploadKey, setUploadKey] = useState(0);

  const quest = MOCK_QUESTS.find((q) => q.id === id);

  useEffect(() => {
    if (!quest || questState !== "validating" || !proofUrl) return;

    const timer = setTimeout(() => {
      const confidence = 88 + Math.floor(Math.random() * 10);
      setAiConfidence(confidence);
      setAiReason(getAiReason(quest.title, quest.location));
      setValidationResult("verified");
      setPublishCaption(`Just completed "${quest.title}"! +${quest.points} pts 🎉`);
      setShowPointsAnim(true);
      setQuestState("publish");
      toast.success("Quest verified by AI! ✓");
    }, 2500);

    return () => clearTimeout(timer);
  }, [quest, questState, proofUrl]);

  if (!quest) return <div className="p-4">Quest not found</div>;

  const tierConfig = TIER_CONFIG[quest.tier];

  const handleAccept = () => {
    setQuestState("active");
    toast.success("Quest accepted! Go complete it 🚀");
  };

  const handleImageSelected = (_file: File, url: string) => {
    setProofUrl(url);
    setValidationResult("pending");
  };

  const handleImageRemoved = () => {
    setProofUrl(null);
    setValidationResult("pending");
  };

  const handleSubmitForReview = () => {
    if (!proofUrl) {
      toast.error("Please upload a proof image first");
      return;
    }
    setQuestState("validating");
  };

  const handleTryAgain = () => {
    setValidationResult("pending");
    setFailReason("");
    setQuestState("active");
    setUploadKey((k) => k + 1);
  };

  const handlePublish = () => {
    const post: CommunityPost = {
      id: `user-${Date.now()}`,
      author: CURRENT_USER,
      questTitle: quest.title,
      image: proofUrl || "",
      caption: publishCaption || `Completed ${quest.title}!`,
      likes: 0,
      comments: 0,
      timestamp: "Just now",
      tier: quest.tier,
    };
    savePostToFeed(post);
    setQuestState("published");
    toast.success("Published! Your accomplishment is now on The Mix 🎉");
    setTimeout(() => setLocation("/community"), 1200);
  };

  const handleKeepPrivate = () => {
    setQuestState("private");
    toast.success(`+${quest.points} pts saved privately 🔒`);
  };

  return (
    <div className="pb-24 px-4 pt-4">
      <motion.button
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        onClick={() => setLocation("/quests")}
        className="flex items-center gap-1 text-sm text-muted-foreground mb-4 hover:text-foreground transition-spring"
      >
        <ArrowLeft size={16} /> Back to Quests
      </motion.button>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="p-5 mb-4 overflow-hidden relative">
          <div
            className="absolute top-0 right-0 w-24 h-24 rounded-bl-full opacity-20"
            style={{ backgroundColor: tierConfig.color }}
          />
          <div className="flex items-center gap-3 mb-3">
            <div
              className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl"
              style={{ backgroundColor: tierConfig.bg }}
            >
              {quest.icon}
            </div>
            <div>
              <h1 className="font-display font-bold text-lg">{quest.title}</h1>
              <Badge
                variant="outline"
                className="capitalize text-xs mt-0.5"
                style={{ borderColor: tierConfig.color, color: tierConfig.color }}
              >
                {quest.tier} — {quest.points} pts
              </Badge>
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">{quest.description}</p>
        </Card>
      </motion.div>

      {questState !== "publish" && questState !== "published" && questState !== "private" && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-3 mb-6"
        >
          {quest.location && (
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <MapPin size={18} className="text-[var(--qm-green)]" />
              <div>
                <p className="text-xs text-muted-foreground">Location</p>
                <p className="text-sm font-medium">{quest.location}</p>
              </div>
            </div>
          )}
          {quest.timeLimit && (
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <Clock size={18} className="text-[var(--qm-gold)]" />
              <div>
                <p className="text-xs text-muted-foreground">Time Limit</p>
                <p className="text-sm font-medium">{quest.timeLimit}</p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Camera size={18} className="text-blue-500" />
            <div>
              <p className="text-xs text-muted-foreground">Proof Required</p>
              <p className="text-sm font-medium capitalize">{quest.proof.replace("_", " ")}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Trophy size={18} style={{ color: tierConfig.color }} />
            <div>
              <p className="text-xs text-muted-foreground">Reward</p>
              <p className="text-sm font-medium font-display" style={{ color: tierConfig.color }}>
                +{quest.points} points
              </p>
            </div>
          </div>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        {questState === "available" && (
          <Button
            onClick={handleAccept}
            className="w-full bg-[var(--qm-green)] hover:bg-[var(--qm-green)]/90 text-white font-display font-semibold py-6 rounded-xl shadow-lg shadow-[var(--qm-green)]/20 active:scale-[0.97] transition-spring"
          >
            <Users size={18} className="mr-2" />
            Accept Quest
          </Button>
        )}

        {questState === "active" && (
          <div className="space-y-3">
            <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide">
              Upload Proof
            </h2>
            <ProofUpload
              key={uploadKey}
              questProofType={quest.proof}
              onImageSelected={handleImageSelected}
              onImageRemoved={handleImageRemoved}
            />
            {proofUrl && (
              <Button
                onClick={handleSubmitForReview}
                className="w-full bg-[var(--qm-violet)] hover:bg-[var(--qm-violet)]/90 text-white font-display font-semibold py-6 rounded-xl active:scale-[0.97] transition-spring"
              >
                <Sparkles size={18} className="mr-2" />
                Submit for AI Review
              </Button>
            )}
          </div>
        )}

        {questState === "validating" && proofUrl && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <Card className="p-3 overflow-hidden">
              <div className="relative rounded-xl overflow-hidden mb-3">
                <img src={proofUrl} alt="Analyzing proof" className="w-full h-48 object-cover" />
                <div className="absolute inset-0 bg-[var(--qm-green)]/5" />
                <motion.div
                  className="absolute left-0 right-0 h-1 bg-[var(--qm-green)] shadow-[0_0_12px_rgba(34,197,94,0.8)]"
                  animate={{ top: ["0%", "100%"] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="bg-black/50 backdrop-blur-sm rounded-full px-3 py-1.5 flex items-center gap-2">
                    <Sparkles size={14} className="text-[var(--qm-green)] animate-pulse" />
                    <span className="text-xs text-white font-medium">Scanning...</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 justify-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4 border-2 border-[var(--qm-green)] border-t-transparent rounded-full"
                />
                <p className="text-sm text-muted-foreground">AI is analyzing your proof...</p>
              </div>
            </Card>
          </motion.div>
        )}

        {validationResult === "failed" && questState === "active" && proofUrl && (
          <Card className="p-3 border-red-200 bg-red-50/50 mt-3">
            <div className="flex items-start gap-2 mb-3">
              <AlertCircle size={20} className="text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-display font-bold text-red-600">Couldn&apos;t verify</p>
                <p className="text-xs mt-1 leading-relaxed">{failReason}</p>
              </div>
            </div>
            <Button variant="outline" onClick={handleTryAgain} className="w-full">
              <RotateCcw size={14} className="mr-2" />
              Try Again
            </Button>
          </Card>
        )}

        {questState === "publish" && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {showPointsAnim && <PointsCelebration points={quest.points} />}

            <div className="flex items-center gap-2 p-3 rounded-lg bg-[var(--qm-green-light)]/50">
              <CheckCircle2 size={18} className="text-[var(--qm-green)]" />
              <div>
                <p className="text-sm font-display font-bold text-[var(--qm-green)]">
                  Quest Verified!
                </p>
                {aiConfidence && (
                  <p className="text-[10px] text-muted-foreground">{aiConfidence}% match</p>
                )}
              </div>
            </div>

            <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide">
              Preview on The Mix
            </h2>

            <Card className="overflow-hidden">
              <div className="p-3 flex items-center gap-2 border-b border-border/50">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm">
                  {CURRENT_USER.avatar}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{CURRENT_USER.name}</p>
                  <p className="text-[10px] text-muted-foreground">Just now</p>
                </div>
                <Badge
                  className="text-[10px] border-0"
                  style={{ backgroundColor: tierConfig.bg, color: tierConfig.color }}
                >
                  {quest.title} ✓
                </Badge>
              </div>

              {proofUrl && (
                <img src={proofUrl} alt="Feed preview" className="w-full h-44 object-cover" />
              )}

              <div className="p-3">
                <Badge className="bg-[var(--qm-green)] text-white border-0 text-[10px] mb-2">
                  <Sparkles size={10} className="mr-1" />
                  AI Verified ✓
                </Badge>
                <p className="text-xs text-muted-foreground mb-3 leading-relaxed">{aiReason}</p>
                <textarea
                  value={publishCaption}
                  onChange={(e) => setPublishCaption(e.target.value)}
                  placeholder="Write a caption for The Mix..."
                  className="w-full text-sm resize-none border rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-[var(--qm-green)] min-h-[72px]"
                />
              </div>
            </Card>

            <Button
              onClick={handlePublish}
              className="w-full bg-[var(--qm-green)] hover:bg-[var(--qm-green)]/90 text-white font-display font-semibold py-6 rounded-xl shadow-lg shadow-[var(--qm-green)]/20 active:scale-[0.97] transition-spring"
            >
              <Share2 size={18} className="mr-2" />
              Publish to The Mix
            </Button>

            <Button
              variant="outline"
              onClick={handleKeepPrivate}
              className="w-full active:scale-[0.98] transition-spring"
            >
              <Lock size={16} className="mr-2" />
              Keep Private
            </Button>
          </motion.div>
        )}

        {questState === "published" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="p-6 text-center bg-[var(--qm-green-light)]/50 border-[var(--qm-green)]/20">
              <CheckCircle2 size={36} className="mx-auto text-[var(--qm-green)] mb-2" />
              <h3 className="font-display font-bold text-[var(--qm-green)]">Published!</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Redirecting to The Mix...
              </p>
            </Card>
          </motion.div>
        )}

        {questState === "private" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="p-6 text-center">
              <Lock size={32} className="mx-auto text-muted-foreground mb-2" />
              <h3 className="font-display font-bold">Kept Private</h3>
              <p className="text-xs text-muted-foreground mt-1">
                +{quest.points} pts added to your score — not shared on The Mix
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLocation("/quests")}
                className="mt-3"
              >
                Back to Quests
              </Button>
            </Card>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
