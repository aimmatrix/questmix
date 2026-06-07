import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { CURRENT_USER, type QuestTier } from "@/lib/data";
import {
  getPosts,
  getWeeklyTop,
  likePost,
  createPost,
} from "@/lib/api";
import type { CommunityPost, LeaderboardEntry } from "@shared/schema";
import LeaderboardModal from "@/components/LeaderboardModal";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  PenLine,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const DEFAULT_USER_ID = "u1";

type EnhancedPost = CommunityPost & {
  aiVerified?: boolean;
  reposts?: number;
  postType?: "regular" | "quest_completion";
  completionMinutes?: number;
  confidenceScore?: number;
  pointsEarned?: number;
  questId?: string;
  showAiBadge?: boolean;
  showPoints?: boolean;
};

const TIER_BADGE: Record<QuestTier, string> = {
  gold: "🥇 Gold Quest",
  silver: "🥈 Silver Quest",
  bronze: "🥉 Bronze Quest",
  legendary: "👑 Legendary Quest",
};

function getAuthorHandle(author: { name: string; handle?: string }) {
  return author.handle ?? `@${author.name.toLowerCase().replace(/\s/g, "_")}`;
}

function isQuestCompletionPost(post: CommunityPost) {
  return post.postType === "quest_completion" || (!post.postType && Boolean(post.questId));
}

function getPostShareLabel(post: EnhancedPost) {
  if (post.postType === "quest_completion" && post.questTitle) return post.questTitle;
  const trimmedCaption = post.caption.trim();
  return trimmedCaption ? trimmedCaption.slice(0, 40) : "post";
}

function toEnhancedPost(post: CommunityPost): EnhancedPost {
  const isQuestCompletion = isQuestCompletionPost(post);
  return {
    ...post,
    postType: isQuestCompletion ? "quest_completion" : "regular",
    aiVerified: post.aiVerified ?? isQuestCompletion,
    reposts: post.reposts ?? 0,
    showAiBadge: post.showAiBadge ?? isQuestCompletion,
    showPoints: post.showPoints ?? false,
  };
}

function FeedSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}

function QuestCompletionCard({
  post,
  isLiked,
  onToggleLike,
}: {
  post: EnhancedPost;
  isLiked: boolean;
  onToggleLike: () => void;
}) {
  const [, setLocation] = useLocation();
  const handle = getAuthorHandle(post.author);

  return (
    <>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#F5F5F7] flex items-center justify-center text-base flex-shrink-0">
          {post.author.avatar}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center flex-wrap gap-x-1">
            <span className="font-semibold text-[15px] text-black">{post.author.name}</span>
            <span className="text-sm text-gray-500">{handle}</span>
            <span className="text-sm text-gray-400">· {post.timestamp}</span>
          </div>
        </div>
        <span className="text-xs font-semibold bg-[#F5F5F7] text-black px-3 py-1.5 rounded-full flex-shrink-0">
          {TIER_BADGE[post.tier]}
        </span>
      </div>

      <div className="flex gap-3 mt-3">
        <div className="w-1 bg-[#22C55E] rounded-full flex-shrink-0 self-stretch min-h-[80px]" />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[15px] text-black">{post.questTitle}</p>
          {post.completionMinutes != null && (
            <p className="text-sm text-gray-500 mt-0.5">
              Completed in {post.completionMinutes} minutes ⚡
            </p>
          )}

          {post.caption && (
            <p className="text-[15px] leading-relaxed text-black mt-2">{post.caption}</p>
          )}

          {post.image && (
            <div className="relative mt-3">
              <img
                src={post.image}
                alt={`Proof for ${post.questTitle}`}
                className="w-full rounded-xl object-cover max-h-72"
              />
              {post.aiVerified && post.showAiBadge !== false && (
                <span className="absolute top-2 right-2 text-xs bg-green-50 text-green-700 px-2 py-1 rounded-full font-medium">
                  AI Verified ✓
                </span>
              )}
            </div>
          )}

          {post.confidenceScore != null && (
            <p className="text-xs text-gray-400 mt-2">{post.confidenceScore}% confidence</p>
          )}

          {post.showPoints !== false && post.pointsEarned != null && (
            <p className="text-[#22C55E] font-bold text-sm mt-1">+{post.pointsEarned} pts 🏆</p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 px-1">
        <button
          type="button"
          onClick={onToggleLike}
          className="flex items-center gap-1.5 active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <Heart
            size={20}
            className={isLiked ? "text-red-500" : "text-gray-600"}
            fill={isLiked ? "currentColor" : "none"}
          />
          <span className="text-sm text-gray-500">{post.likes}</span>
        </button>
        <button type="button" className="flex items-center gap-1.5 active:scale-[0.97] transition-all duration-200 ease-out">
          <MessageCircle size={20} className="text-gray-600" />
          <span className="text-sm text-gray-500">{post.comments}</span>
        </button>
        <button type="button" className="flex items-center gap-1.5 active:scale-[0.97] transition-all duration-200 ease-out">
          <Repeat2 size={20} className="text-gray-600" />
          <span className="text-sm text-gray-500">{post.reposts ?? 0}</span>
        </button>
        <button
          type="button"
          onClick={() => toast.success(`Shared "${post.questTitle}" link copied!`)}
          className="flex items-center gap-1.5 active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <Send size={20} className="text-gray-600" />
        </button>
      </div>

      {post.questId && (
        <button
          type="button"
          onClick={() => setLocation(`/quests/${post.questId}`)}
          className="mt-3 text-sm text-[#22C55E] font-medium active:opacity-70 transition-opacity"
        >
          🎯 Quest: {post.questTitle}
        </button>
      )}
    </>
  );
}

function RegularPostCard({
  post,
  isLiked,
  isSelf,
  isFollowing,
  onToggleLike,
  onToggleFollow,
}: {
  post: EnhancedPost;
  isLiked: boolean;
  isSelf: boolean;
  isFollowing: boolean;
  onToggleLike: () => void;
  onToggleFollow: () => void;
}) {
  const handle = getAuthorHandle(post.author);

  return (
    <>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#F5F5F7] flex items-center justify-center text-base flex-shrink-0">
          {post.author.avatar}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center flex-wrap gap-x-1">
            <span className="font-semibold text-[15px] text-black">{post.author.name}</span>
            <span className="text-sm text-gray-500">{handle}</span>
            <span className="text-sm text-gray-400">· {post.timestamp}</span>
          </div>
        </div>
        {!isSelf && (
          <button
            type="button"
            onClick={onToggleFollow}
            className={`text-sm px-4 py-1.5 rounded-full font-medium flex-shrink-0 transition-all duration-200 ease-out active:scale-[0.97] ${
              isFollowing ? "bg-[#F5F5F7] text-gray-500" : "bg-black text-white"
            }`}
          >
            {isFollowing ? "Following" : "Follow"}
          </button>
        )}
      </div>

      <p className="text-[15px] leading-relaxed text-black mt-2">{post.caption}</p>

      {post.aiVerified && (
        <span className="inline-flex items-center gap-1 text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full mt-2">
          AI Verified ✓
        </span>
      )}

      {post.image && (
        <img
          src={post.image}
          alt={`${post.author.name}'s post`}
          className="w-full rounded-xl mt-3 object-cover max-h-72"
        />
      )}

      <div className="flex items-center justify-between mt-3 px-1">
        <button
          type="button"
          onClick={onToggleLike}
          className="flex items-center gap-1.5 active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <Heart
            size={20}
            className={isLiked ? "text-red-500" : "text-gray-600"}
            fill={isLiked ? "currentColor" : "none"}
          />
          <span className="text-sm text-gray-500">{post.likes}</span>
        </button>
        <button type="button" className="flex items-center gap-1.5 active:scale-[0.97] transition-all duration-200 ease-out">
          <MessageCircle size={20} className="text-gray-600" />
          <span className="text-sm text-gray-500">{post.comments}</span>
        </button>
        <button type="button" className="flex items-center gap-1.5 active:scale-[0.97] transition-all duration-200 ease-out">
          <Repeat2 size={20} className="text-gray-600" />
          <span className="text-sm text-gray-500">{post.reposts ?? 0}</span>
        </button>
        <button
          type="button"
          onClick={() => toast.success(`Shared "${getPostShareLabel(post)}" link copied!`)}
          className="flex items-center gap-1.5 active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <Send size={20} className="text-gray-600" />
        </button>
      </div>
    </>
  );
}

export default function Community() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [posts, setPosts] = useState<EnhancedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [weeklyTop, setWeeklyTop] = useState<LeaderboardEntry | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [newPost, setNewPost] = useState("");
  const [posting, setPosting] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [activeTab, setActiveTab] = useState<"mix" | "moments">("mix");
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [justPosted, setJustPosted] = useState(
    () => typeof window !== "undefined" && sessionStorage.getItem("questmix_just_posted") === "1",
  );

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const [feedPosts, top] = await Promise.all([
        getPosts({ limit: 30 }),
        getWeeklyTop(),
      ]);
      setPosts(feedPosts.map(toEnhancedPost));
      setWeeklyTop(top);
    } catch {
      toast.error("Failed to load feed");
      setPosts([]);
      setWeeklyTop(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    const onFocus = () => void loadFeed();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadFeed]);

  // When the quest publish flow sends us here, scroll to top and pop the
  // freshly-shared post (it's already first since the API is newest-first).
  // 'questmix_just_posted' is the contract key set by the quest page.
  useEffect(() => {
    if (!justPosted || loading || posts.length === 0) return;
    sessionStorage.removeItem("questmix_just_posted");
    setJustPosted(false);
    setActiveTab("mix");
    window.scrollTo({ top: 0, behavior: "smooth" });
    const topId = posts[0].id;
    setHighlightId(topId);
    const t = setTimeout(() => {
      setHighlightId((cur) => (cur === topId ? null : cur));
    }, 3000);
    return () => clearTimeout(t);
  }, [justPosted, loading, posts]);

  const feedPosts =
    activeTab === "moments"
      ? posts.filter((p) => p.postType === "quest_completion")
      : posts;

  const toggleLike = async (postId: string) => {
    const wasLiked = liked.has(postId);
    const post = posts.find((p) => p.id === postId);
    if (!post) return;

    setLiked((prev) => {
      const next = new Set(prev);
      if (wasLiked) next.delete(postId);
      else next.add(postId);
      return next;
    });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, likes: p.likes + (wasLiked ? -1 : 1) } : p
      )
    );

    try {
      const res = await likePost(postId, DEFAULT_USER_ID);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likes: res.likes } : p))
      );
      if (res.liked) {
        setLiked((prev) => new Set(prev).add(postId));
      } else {
        setLiked((prev) => {
          const next = new Set(prev);
          next.delete(postId);
          return next;
        });
      }
    } catch {
      toast.error("Failed to like post");
      setLiked((prev) => {
        const next = new Set(prev);
        if (wasLiked) next.add(postId);
        else next.delete(postId);
        return next;
      });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, likes: post.likes } : p
        )
      );
    }
  };

  const toggleFollow = (authorId: string) => {
    setFollowing((prev) => {
      const next = new Set(prev);
      if (next.has(authorId)) next.delete(authorId);
      else next.add(authorId);
      return next;
    });
  };

  const handlePost = async () => {
    if (!newPost.trim() || posting) return;
    setPosting(true);
    try {
      const created = await createPost({
        authorId: DEFAULT_USER_ID,
        questTitle: "Daily update",
        caption: newPost.trim(),
        tier: "bronze",
        postType: "regular",
      });
      setPosts((prev) => [toEnhancedPost(created), ...prev]);
      toast.success("Posted to The Mix! 🎉");
      setNewPost("");
      setShowComposer(false);
      setActiveTab("mix");
      window.scrollTo({ top: 0, behavior: "smooth" });
      setHighlightId(created.id);
      setTimeout(() => {
        setHighlightId((cur) => (cur === created.id ? null : cur));
      }, 3000);
    } catch {
      toast.error("Failed to post");
    } finally {
      setPosting(false);
    }
  };

  if (loading) {
    return (
      <div className="pb-6 px-4 bg-white min-h-full">
        <div className="app-page-top -mx-4 px-4 pt-6 pb-2">
          <Skeleton className="h-8 w-40 mb-5" />
        </div>
        <Skeleton className="h-24 w-full rounded-xl mb-6" />
        <FeedSkeleton />
      </div>
    );
  }

  return (
    <div className="pb-6 px-4 bg-white min-h-full">
      <LeaderboardModal open={showLeaderboard} onOpenChange={setShowLeaderboard} />

      <div className="app-page-top -mx-4 px-4 pt-6 pb-2">
      {/* Header + tab switcher */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-5"
      >
        <div className="flex items-center gap-6">
          {(["mix", "moments"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className="flex flex-col items-start gap-1"
            >
              <span
                className={`text-lg transition-colors duration-200 ${
                  activeTab === tab ? "font-bold text-black" : "text-gray-400 font-medium"
                }`}
              >
                {tab === "mix" ? "The Mix" : "Moments"}
              </span>
              {activeTab === tab && (
                <motion.div
                  layoutId="tab-underline"
                  className="h-0.5 w-full bg-[#22C55E] rounded-full"
                  transition={{ duration: 0.2, ease: "easeOut" }}
                />
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowComposer(true)}
          className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
          aria-label="Compose post"
        >
          <PenLine size={18} className="text-gray-600" />
        </button>
      </motion.div>
      </div>

      {/* Weekly Top Scorer Banner — only on The Mix tab */}
      {activeTab === "mix" && weeklyTop && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          onClick={() => setShowLeaderboard(true)}
          className="w-full text-left mb-6 bg-[#DCFCE7] rounded-xl p-4 active:scale-[0.98] transition-all duration-200 ease-out"
        >
          <p className="text-sm font-semibold text-black mb-2">🏆 This week&apos;s top scorer</p>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-lg">
              {weeklyTop.avatar}
            </div>
            <div>
              <p className="font-semibold text-[15px] text-black">{weeklyTop.name}</p>
              <p className="text-sm text-[#22C55E] font-semibold">{weeklyTop.score} pts</p>
            </div>
          </div>
        </motion.button>
      )}

      {/* Post Composer Modal */}
      <AnimatePresence>
        {showComposer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end justify-center"
            onClick={() => setShowComposer(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0.95 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0.95 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="w-full max-w-[430px] bg-white rounded-t-3xl p-4 pb-8"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-lg text-black">New Post</h2>
                <button
                  type="button"
                  onClick={() => setShowComposer(false)}
                  className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center"
                >
                  <X size={18} className="text-gray-600" />
                </button>
              </div>
              <textarea
                value={newPost}
                onChange={(e) => setNewPost(e.target.value)}
                placeholder="Share a quest, a win, or what you're up to today..."
                className="w-full text-[15px] resize-none border-0 bg-[#F5F5F7] rounded-xl p-4 focus:outline-none placeholder:text-gray-400 min-h-[120px]"
              />
              <button
                type="button"
                onClick={() => void handlePost()}
                disabled={!newPost.trim() || posting}
                className="w-full mt-4 h-12 rounded-full bg-[#22C55E] text-white font-semibold disabled:opacity-40 active:scale-[0.98] transition-all duration-200 ease-out"
              >
                Post to The Mix
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Feed */}
      <div>
        {feedPosts.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-12">
            {activeTab === "moments" ? "No quest moments yet" : "No posts in The Mix yet - be the first!"}
          </p>
        )}
        {feedPosts.map((post, i) => {
          const isLiked = liked.has(post.id);
          const isSelf = post.author.id === CURRENT_USER.id;
          const isFollowing = following.has(post.author.id);
          const isQuestCompletion = post.postType === "quest_completion";
          const isHighlighted = highlightId === post.id;

          return (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={
                isHighlighted
                  ? { opacity: 1, scale: [1, 1.025, 1] }
                  : { opacity: 1, scale: 1 }
              }
              transition={
                isHighlighted
                  ? { duration: 0.5, ease: "easeOut" }
                  : { delay: i * 0.06, duration: 0.2, ease: "easeOut" }
              }
              className={
                isHighlighted
                  ? "rounded-2xl ring-2 ring-[#22C55E] bg-[#DCFCE7]/40 shadow-[0_0_0_4px_rgba(34,197,94,0.12)] p-3 -mx-3 transition-shadow duration-300"
                  : undefined
              }
            >
              {isHighlighted && (
                <motion.span
                  initial={{ opacity: 0, y: -4, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="inline-flex items-center gap-1 text-xs font-semibold bg-[#22C55E] text-white px-3 py-1 rounded-full mb-2"
                >
                  ✨ Just shared
                </motion.span>
              )}
              {isQuestCompletion ? (
                <QuestCompletionCard
                  post={post}
                  isLiked={isLiked}
                  onToggleLike={() => void toggleLike(post.id)}
                />
              ) : (
                <RegularPostCard
                  post={post}
                  isLiked={isLiked}
                  isSelf={isSelf}
                  isFollowing={isFollowing}
                  onToggleLike={() => void toggleLike(post.id)}
                  onToggleFollow={() => toggleFollow(post.author.id)}
                />
              )}

              {!isHighlighted && i < feedPosts.length - 1 && (
                <div className="h-px bg-gray-100 my-4" />
              )}
              {isHighlighted && i < feedPosts.length - 1 && <div className="h-4" />}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
