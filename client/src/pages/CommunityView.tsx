import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  MOCK_USERS,
  MOCK_QUESTS,
  TIER_CONFIG,
  type CommunityPost,
  type QuestTier,
} from "@/lib/data";
import {
  ArrowLeft,
  Users,
  Globe,
  UserPlus,
  UserMinus,
  Heart,
  MessageCircle,
  Trophy,
  Medal,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const TAG_ICONS: Record<string, string> = {
  food: "🍔",
  explore: "🗺️",
  karting: "🏎️",
  creative: "🎨",
  football: "⚽",
  fitness: "💪",
};

const MOCK_COMMUNITIES = [
  {
    id: "com1",
    name: "London Foodies",
    icon: "🍔",
    memberCount: 234,
    tags: ["food", "explore"],
    description:
      "Discover the best food spots across London — from Borough Market to hidden gems in Camden. Share reviews, join tasting quests, and eat your way through the city.",
    memberIds: ["u2", "u5", "u8", "u6", "u1", "u3", "u4", "u7"],
    questIds: ["q2", "ai2", "q3"],
    joinedByDefault: true,
  },
  {
    id: "com2",
    name: "Karting League UK",
    icon: "🏎️",
    memberCount: 89,
    tags: ["karting"],
    description:
      "Compete in weekly karting challenges across London tracks. Pole positions, lap times, and bragging rights — all on the leaderboard.",
    memberIds: ["u4", "u7", "u1", "u5", "u6"],
    questIds: ["q6", "q7", "q8", "ai3"],
    joinedByDefault: false,
  },
  {
    id: "com3",
    name: "Street Art Hunters",
    icon: "🎨",
    memberCount: 156,
    tags: ["creative", "explore"],
    description:
      "Find and document London's best street art. From Shoreditch murals to hidden alleyway gems — capture it all and climb the community ranks.",
    memberIds: ["u2", "u4", "u3", "u1", "u6", "u8"],
    questIds: ["q5", "q3"],
    joinedByDefault: false,
  },
  {
    id: "com4",
    name: "5-a-Side Finders",
    icon: "⚽",
    memberCount: 312,
    tags: ["football", "fitness"],
    description:
      "Find pickup football games near you. Match-day meetups, stadium quests, and weekly 5-a-side challenges across London.",
    memberIds: ["u3", "u5", "u7", "u6", "u2", "u4", "u1", "u8"],
    questIds: ["q1", "q4", "ai1"],
    joinedByDefault: false,
  },
];

const COMMUNITY_FEED: Record<string, CommunityPost[]> = {
  com1: [
    {
      id: "cf1",
      author: MOCK_USERS[6],
      questTitle: "Camden Culinary Quest",
      image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=300&fit=crop",
      caption: "First time trying Ethiopian food — absolutely incredible! 🔥",
      likes: 8,
      comments: 2,
      timestamp: "6h ago",
      tier: "bronze",
    },
    {
      id: "cf2",
      author: MOCK_USERS[4],
      questTitle: "Borough Market Taste Test",
      image: "https://images.unsplash.com/photo-1555939593-7a0c0c0c0c0c?w=400&h=300&fit=crop",
      caption: "3 stalls, 3 cuisines, 1 very full stomach 🍜",
      likes: 19,
      comments: 5,
      timestamp: "1d ago",
      tier: "silver",
    },
  ],
  com2: [
    {
      id: "cf3",
      author: MOCK_USERS[3],
      questTitle: "Karting King",
      image: "https://images.unsplash.com/photo-1504945005722-33670dcaf685?w=400&h=300&fit=crop",
      caption: "1:23.4 at TeamSport — who's beating that? 🏎️",
      likes: 31,
      comments: 8,
      timestamp: "1h ago",
      tier: "legendary",
    },
  ],
  com3: [
    {
      id: "cf4",
      author: MOCK_USERS[3],
      questTitle: "Street Art Safari",
      image: "https://images.unsplash.com/photo-1499781350541-7783f6c6a0c8?w=400&h=300&fit=crop",
      caption: "Shoreditch never disappoints! Found some incredible murals today 🎨",
      likes: 24,
      comments: 7,
      timestamp: "4h ago",
      tier: "gold",
    },
  ],
  com4: [
    {
      id: "cf5",
      author: MOCK_USERS[1],
      questTitle: "Wembley Selfie",
      image: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=400&h=300&fit=crop",
      caption: "Made it to Wembley with the squad! That arch is massive 🏟️⚽",
      likes: 12,
      comments: 3,
      timestamp: "2h ago",
      tier: "silver",
    },
  ],
};

type ContentTab = "feed" | "leaderboard";

const PREVIEW_COUNT = 5;

export default function CommunityView() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const community = MOCK_COMMUNITIES.find((c) => c.id === id);

  const [joined, setJoined] = useState(community?.joinedByDefault ?? false);
  const [contentTab, setContentTab] = useState<ContentTab>("feed");
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());

  if (!community) {
    return (
      <div className="pb-24 px-4 pt-6">
        <button
          onClick={() => setLocation("/")}
          className="flex items-center gap-1 text-sm text-muted-foreground mb-4"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <p className="text-sm text-muted-foreground">Community not found</p>
      </div>
    );
  }

  const members = community.memberIds
    .map((uid) => MOCK_USERS.find((u) => u.id === uid))
    .filter(Boolean) as typeof MOCK_USERS;

  const quests = community.questIds
    .map((qid) => MOCK_QUESTS.find((q) => q.id === qid))
    .filter(Boolean);

  const feedPosts = COMMUNITY_FEED[community.id] ?? [];
  const rankedMembers = [...members].sort((a, b) => b.score - a.score);
  const previewMembers = members.slice(0, PREVIEW_COUNT);
  const remainingCount = community.memberCount - previewMembers.length;

  const toggleJoin = () => {
    setJoined((prev) => {
      if (prev) {
        toast.info(`Left ${community.name}`);
        return false;
      }
      toast.success(`Joined ${community.name}! 🎉`);
      return true;
    });
  };

  const toggleLike = (postId: string) => {
    setLikedPosts((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  return (
    <div className="pb-24 px-4 pt-6">
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={() => setLocation("/")}
        className="flex items-center gap-1 text-sm text-muted-foreground mb-4 active:scale-[0.98] transition-spring"
      >
        <ArrowLeft size={16} /> Home
      </motion.button>

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-5"
      >
        <div className="w-20 h-20 rounded-2xl bg-[var(--qm-violet-light)] flex items-center justify-center text-4xl mx-auto mb-3">
          {community.icon}
        </div>
        <div className="flex items-center justify-center gap-1.5 mb-1">
          <h1 className="text-xl font-bold font-display">{community.name}</h1>
          <Globe size={16} className="text-[var(--qm-violet)]" />
        </div>
        <Badge variant="outline" className="text-[10px]">
          <Users size={10} className="mr-1" />
          {community.memberCount.toLocaleString()} members
        </Badge>
      </motion.div>

      {/* Join / Leave */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="mb-5"
      >
        <Button
          onClick={toggleJoin}
          variant={joined ? "outline" : "default"}
          className={`w-full active:scale-[0.98] transition-spring ${
            joined
              ? "border-red-200 text-red-600 hover:bg-red-50"
              : "bg-[var(--qm-green)] hover:bg-[var(--qm-green)]/90 text-white"
          }`}
        >
          {joined ? (
            <>
              <UserMinus size={16} className="mr-2" /> Leave Community
            </>
          ) : (
            <>
              <UserPlus size={16} className="mr-2" /> Join Community
            </>
          )}
        </Button>
      </motion.div>

      {/* About */}
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 }}
        className="mb-5"
      >
        <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-2">
          About
        </h2>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground leading-relaxed mb-3">{community.description}</p>
          <div className="flex flex-wrap gap-1.5">
            {community.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-[10px]">
                {TAG_ICONS[tag] ?? "🏷️"} {tag}
              </Badge>
            ))}
          </div>
        </Card>
      </motion.section>

      {/* Active Quests */}
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-5"
      >
        <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Active Quests
        </h2>
        <div className="space-y-2">
          {quests.map((quest, i) => {
            const tier = TIER_CONFIG[quest!.tier];
            return (
              <motion.div
                key={quest!.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 + i * 0.04 }}
              >
                <Card
                  className="p-3 cursor-pointer hover:shadow-md transition-spring active:scale-[0.98]"
                  onClick={() => setLocation(`/quests/${quest!.id}`)}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                      style={{ backgroundColor: tier.bg }}
                    >
                      {quest!.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-sm truncate">{quest!.title}</p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {quest!.location?.split(",")[0]}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Badge
                        className="text-[10px] border-0"
                        style={{ backgroundColor: tier.bg, color: tier.color }}
                      >
                        +{quest!.points}
                      </Badge>
                      <ChevronRight size={14} className="text-muted-foreground" />
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* Members preview */}
      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.14 }}
        className="mb-6"
      >
        <h2 className="text-sm font-display font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Members
        </h2>
        <Card className="p-4">
          <div className="flex items-center gap-1">
            {previewMembers.map((member) => (
              <div
                key={member.id}
                className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-lg border-2 border-white shadow-sm -ml-1 first:ml-0"
                title={member.name}
              >
                {member.avatar}
              </div>
            ))}
            {remainingCount > 0 && (
              <div className="w-10 h-10 rounded-full bg-[var(--qm-green-light)] flex items-center justify-center text-[10px] font-display font-semibold text-[var(--qm-green)] border-2 border-white -ml-1">
                +{remainingCount}
              </div>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground mt-2">
            {previewMembers.map((m) => m.name).slice(0, 3).join(", ")}
            {previewMembers.length > 3 ? " and others" : ""}
          </p>
        </Card>
      </motion.section>

      {/* Feed / Leaderboard tabs */}
      <div className="flex bg-muted/60 rounded-xl p-1 mb-4">
        {(["feed", "leaderboard"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setContentTab(tab)}
            className={`flex-1 py-2 rounded-lg text-sm font-display font-semibold capitalize transition-spring active:scale-[0.98] ${
              contentTab === tab ? "bg-white text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {contentTab === "feed" ? (
          <motion.div
            key="feed"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-3"
          >
            {feedPosts.length === 0 ? (
              <Card className="p-6 text-center text-sm text-muted-foreground">
                No posts yet — be the first to share a quest completion!
              </Card>
            ) : (
              feedPosts.map((post, i) => {
                const isLiked = likedPosts.has(post.id);
                const tierConfig = TIER_CONFIG[post.tier as QuestTier];
                return (
                  <motion.div
                    key={post.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <Card className="p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm">
                          {post.author.avatar}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium">{post.author.name}</p>
                          <p className="text-[10px] text-muted-foreground">{post.timestamp}</p>
                        </div>
                        <Badge
                          className="text-[10px] border-0"
                          style={{ backgroundColor: tierConfig.bg, color: tierConfig.color }}
                        >
                          {post.questTitle} ✓
                        </Badge>
                      </div>
                      <p className="text-sm mb-3">{post.caption}</p>
                      {post.image && (
                        <div className="rounded-xl overflow-hidden mb-3">
                          <img src={post.image} alt={post.questTitle} className="w-full h-40 object-cover" />
                        </div>
                      )}
                      <div className="flex items-center gap-4 pt-2 border-t border-border/50">
                        <button
                          onClick={() => toggleLike(post.id)}
                          className={`flex items-center gap-1 text-xs transition-spring ${
                            isLiked ? "text-red-500" : "text-muted-foreground"
                          }`}
                        >
                          <Heart size={14} fill={isLiked ? "currentColor" : "none"} />
                          {post.likes + (isLiked ? 1 : 0)}
                        </button>
                        <button className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MessageCircle size={14} /> {post.comments}
                        </button>
                      </div>
                    </Card>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        ) : (
          <motion.div
            key="leaderboard"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-2"
          >
            {rankedMembers.map((member, i) => {
              const rankIcon = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null;
              return (
                <motion.div
                  key={member.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className={`p-3 flex items-center gap-3 ${i === 0 ? "border-[var(--qm-gold)]/30 bg-[var(--qm-gold-light)]/20" : ""}`}>
                    <div className="w-8 text-center font-display font-bold text-sm text-muted-foreground">
                      {rankIcon ?? i + 1}
                    </div>
                    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-lg">
                      {member.avatar}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-sm truncate">{member.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {member.questsCompleted} quests completed
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-display font-bold text-sm text-[var(--qm-green)]">{member.score}</p>
                      <p className="text-[9px] text-muted-foreground">pts</p>
                    </div>
                    {i === 0 && <Trophy size={16} className="text-[var(--qm-gold)] flex-shrink-0" />}
                    {i === 1 && <Medal size={16} className="text-muted-foreground flex-shrink-0" />}
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
