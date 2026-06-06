import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MOCK_POSTS, TIER_CONFIG, type QuestTier, type CommunityPost } from "@/lib/data";
import LeaderboardModal from "@/components/LeaderboardModal";
import {
  Heart,
  MessageCircle,
  Share2,
  Camera,
  Send,
  Image as ImageIcon,
  CheckCircle2,
  Flame,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

type EnhancedPost = (typeof MOCK_POSTS)[number] & { aiVerified?: boolean };

const ENHANCED_POSTS: EnhancedPost[] = [
  ...MOCK_POSTS.map((p) => ({ ...p, aiVerified: true })),
  {
    id: "p4",
    author: { id: "u4", name: "Zara", avatar: "👩‍🔬", score: 420, questsCompleted: 11 },
    questTitle: "Karting King",
    image: "https://images.unsplash.com/photo-1504945005722-33670dcaf685?w=400&h=300&fit=crop",
    caption: "Set the fastest lap at TeamSport! 1:23.4 — try to beat that 🏎️💨",
    likes: 31,
    comments: 8,
    timestamp: "1h ago",
    tier: "legendary" as QuestTier,
    aiVerified: true,
  },
  {
    id: "p5",
    author: { id: "u5", name: "Kai", avatar: "🧑‍🎤", score: 155, questsCompleted: 4 },
    questTitle: "Busker Appreciation",
    image: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&h=300&fit=crop",
    caption: "This guy at Covent Garden was incredible! Jazz saxophone 🎷",
    likes: 15,
    comments: 4,
    timestamp: "5h ago",
    tier: "bronze" as QuestTier,
    aiVerified: true,
  },
];

const WEEKLY_TOP = {
  name: "Zara",
  avatar: "👩‍🔬",
  score: 420,
  questsCompleted: 11,
  team: "London Legends",
};

const FEED_STORAGE_KEY = "questmix_new_posts";

function getUserPublishedPosts(): EnhancedPost[] {
  try {
    const raw = sessionStorage.getItem(FEED_STORAGE_KEY);
    if (!raw) return [];
    return (JSON.parse(raw) as CommunityPost[]).map((p) => ({ ...p, aiVerified: true }));
  } catch {
    return [];
  }
}

export default function Community() {
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [newPost, setNewPost] = useState("");
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const feedPosts = [...getUserPublishedPosts(), ...ENHANCED_POSTS];

  const toggleLike = (postId: string) => {
    setLiked((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  const handlePost = () => {
    if (!newPost.trim()) return;
    toast.success("Posted to The Mix! 🎉");
    setNewPost("");
  };

  const handleShare = (questTitle: string) => {
    toast.success(`Shared "${questTitle}" link copied! 🔗`);
  };

  return (
    <div className="pb-24 px-4 pt-6">
      <LeaderboardModal open={showLeaderboard} onOpenChange={setShowLeaderboard} />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-5"
      >
        <div>
          <h1 className="text-xl font-bold font-display">The Mix</h1>
          <p className="text-xs text-muted-foreground">Quest completions & achievements</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowLeaderboard(true)}
          className="text-xs h-8 px-2.5 active:scale-[0.98] transition-spring border-[var(--qm-gold)]/30 bg-[var(--qm-gold-light)]/50 hover:bg-[var(--qm-gold-light)]"
        >
          🏆 Leaderboard
        </Button>
      </motion.div>

      {/* Weekly Top Scorer Banner */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="mb-5"
      >
        <button
          type="button"
          onClick={() => setShowLeaderboard(true)}
          className="w-full text-left active:scale-[0.98] transition-spring"
        >
          <Card className="p-4 bg-gradient-to-r from-[var(--qm-gold-light)] to-white border-[var(--qm-gold)]/40">
            <p className="text-[10px] font-display font-semibold text-[var(--qm-gold)] uppercase tracking-wider mb-2 flex items-center gap-1">
              <Flame size={12} /> Weekly Top Scorer
            </p>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[var(--qm-gold)] flex items-center justify-center text-lg shadow-sm">
                {WEEKLY_TOP.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-sm">
                  {WEEKLY_TOP.name} — {WEEKLY_TOP.score} pts this week
                </p>
                <p className="text-xs text-muted-foreground">
                  {WEEKLY_TOP.questsCompleted} quests completed
                </p>
                <p className="text-[10px] text-[var(--qm-gold)] font-medium mt-0.5">
                  {WEEKLY_TOP.team} team
                </p>
              </div>
            </div>
          </Card>
        </button>
      </motion.div>

      {/* Post Composer */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="p-3 mb-5">
          <p className="text-[10px] text-muted-foreground mb-2 flex items-center gap-1">
            <CheckCircle2 size={10} className="text-[var(--qm-green)]" />
            Complete a quest to post here!
          </p>
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center text-sm flex-shrink-0">
              🧑‍💻
            </div>
            <div className="flex-1">
              <textarea
                value={newPost}
                onChange={(e) => setNewPost(e.target.value)}
                placeholder="Share a quest achievement or update..."
                className="w-full text-sm resize-none border-0 bg-transparent focus:outline-none placeholder:text-muted-foreground/60 min-h-[60px]"
              />
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/50">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="p-1.5 rounded-md hover:bg-muted transition-spring"
                  >
                    <Camera size={16} className="text-muted-foreground" />
                  </button>
                  <button
                    type="button"
                    className="p-1.5 rounded-md hover:bg-muted transition-spring"
                  >
                    <ImageIcon size={16} className="text-muted-foreground" />
                  </button>
                </div>
                <Button
                  size="sm"
                  onClick={handlePost}
                  disabled={!newPost.trim()}
                  className="bg-[var(--qm-green)] hover:bg-[var(--qm-green)]/90 text-white text-xs px-3 h-7"
                >
                  <Send size={12} className="mr-1" /> Post
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Feed */}
      <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-3">
        Recent Completions
      </h2>
      <div className="space-y-4">
        {feedPosts.map((post, i) => {
          const isLiked = liked.has(post.id);
          const tierConfig = TIER_CONFIG[post.tier];
          return (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.05 }}
            >
              <Card className="p-4">
                {/* Author */}
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm">
                    {post.author.avatar}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{post.author.name}</p>
                    <p className="text-[10px] text-muted-foreground">{post.timestamp}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge
                      className="text-[10px] border-0"
                      style={{ backgroundColor: tierConfig.bg, color: tierConfig.color }}
                    >
                      {post.questTitle} ✓
                    </Badge>
                    {post.aiVerified && (
                      <Badge
                        variant="outline"
                        className="text-[10px] border-[var(--qm-green)]/30 text-[var(--qm-green)] bg-[var(--qm-green-light)]/50 gap-0.5"
                      >
                        <CheckCircle2 size={10} />
                        AI Verified ✓
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Proof Image */}
                {post.image && (
                  <div className="rounded-xl overflow-hidden mb-3">
                    <img
                      src={post.image}
                      alt={`${post.author.name}'s proof for ${post.questTitle}`}
                      className="w-full h-52 object-cover"
                    />
                  </div>
                )}

                {/* Caption */}
                <p className="text-sm mb-3">{post.caption}</p>

                {/* Actions */}
                <div className="flex items-center gap-4 pt-2 border-t border-border/50">
                  <button
                    type="button"
                    onClick={() => toggleLike(post.id)}
                    className={`flex items-center gap-1 text-xs transition-spring active:scale-[0.97] ${
                      isLiked ? "text-red-500" : "text-muted-foreground"
                    }`}
                  >
                    <Heart size={14} fill={isLiked ? "currentColor" : "none"} />
                    {post.likes + (isLiked ? 1 : 0)}
                  </button>
                  <button
                    type="button"
                    className="flex items-center gap-1 text-xs text-muted-foreground active:scale-[0.97] transition-spring"
                  >
                    <MessageCircle size={14} /> {post.comments}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShare(post.questTitle)}
                    className="flex items-center gap-1 text-xs text-muted-foreground active:scale-[0.97] transition-spring"
                  >
                    <Share2 size={14} /> Share
                  </button>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
