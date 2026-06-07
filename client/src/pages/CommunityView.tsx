import { useEffect, useMemo, useState } from "react";
import { useParams, useLocation } from "wouter";
import {
  MOCK_USERS,
  MOCK_QUESTS,
  CURRENT_USER,
  CATEGORIES,
} from "@/lib/data";
import { getCommunityById, updateGroup } from "@/lib/api";
import InterestPicker from "@/components/InterestPicker";
import {
  ArrowLeft,
  Globe,
  UserPlus,
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  Share2,
  CheckCircle2,
  Pencil,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import type { CommunityDetail, CommunityPost } from "@shared/schema";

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

const COMMUNITY_FEED: Record<string, (CommunityPost & { aiVerified?: boolean; reposts?: number })[]> = {
  com1: [
    {
      id: "cf1",
      author: MOCK_USERS[6],
      questTitle: "Camden Culinary Quest",
      image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=300&fit=crop",
      caption: "First time trying Ethiopian food — absolutely incredible! 🔥",
      likes: 8,
      comments: 2,
      reposts: 1,
      timestamp: "6h ago",
      tier: "bronze",
      aiVerified: true,
    },
    {
      id: "cf2",
      author: MOCK_USERS[4],
      questTitle: "Borough Market Taste Test",
      image: "https://images.unsplash.com/photo-1555939593-7a0c0c0c0c0c?w=400&h=300&fit=crop",
      caption: "3 stalls, 3 cuisines, 1 very full stomach 🍜",
      likes: 19,
      comments: 5,
      reposts: 3,
      timestamp: "1d ago",
      tier: "silver",
      aiVerified: true,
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
      reposts: 5,
      timestamp: "1h ago",
      tier: "legendary",
      aiVerified: true,
    },
  ],
  com3: [
    {
      id: "cf4",
      author: MOCK_USERS[3],
      questTitle: "Street Art Safari",
      image: "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=600",
      caption: "Shoreditch never disappoints! Found some incredible murals today 🎨",
      likes: 24,
      comments: 7,
      reposts: 2,
      timestamp: "4h ago",
      tier: "gold",
      aiVerified: true,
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
      reposts: 1,
      timestamp: "2h ago",
      tier: "silver",
      aiVerified: true,
    },
  ],
};

type ContentTab = "feed" | "leaderboard" | "members";

function getAuthorHandle(author: { name: string; handle?: string }) {
  return author.handle ?? `@${author.name.toLowerCase().replace(/\s/g, "_")}`;
}

export default function CommunityView() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const fallbackCommunity = MOCK_COMMUNITIES.find((c) => c.id === id);

  const [community, setCommunity] = useState<CommunityDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [joined, setJoined] = useState(fallbackCommunity?.joinedByDefault ?? false);
  const [contentTab, setContentTab] = useState<ContentTab>("feed");
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [tags, setTags] = useState<string[]>(fallbackCommunity?.tags ?? []);
  const [editingTags, setEditingTags] = useState(false);
  const [tagDraft, setTagDraft] = useState<string[]>(fallbackCommunity?.tags ?? []);
  const [savingTags, setSavingTags] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!id) return;

    setLoading(true);
    getCommunityById(id)
      .then((detail) => {
        if (cancelled) return;
        setCommunity(detail);
        setTags(detail.tags);
        setTagDraft(detail.tags);
        setJoined(true);
      })
      .catch(() => {
        if (cancelled) return;
        setCommunity(null);
        if (fallbackCommunity) {
          setTags(fallbackCommunity.tags);
          setTagDraft(fallbackCommunity.tags);
          setJoined(fallbackCommunity.joinedByDefault);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, fallbackCommunity]);

  const members = useMemo(() => {
    if (community) return community.members;
    return fallbackCommunity
      ? (fallbackCommunity.memberIds
          .map((uid) => MOCK_USERS.find((u) => u.id === uid))
          .filter(Boolean) as typeof MOCK_USERS)
      : [];
  }, [community, fallbackCommunity]);

  const feedPosts = useMemo(
    () => (community ? community.posts : fallbackCommunity ? (COMMUNITY_FEED[fallbackCommunity.id] ?? []) : []),
    [community, fallbackCommunity],
  );

  const rankedMembers = useMemo(
    () => (community ? community.leaderboard : [...members].sort((a, b) => b.score - a.score)),
    [community, members],
  );

  const displayCommunity = community ?? fallbackCommunity;
  const communityIcon = community?.emoji ?? fallbackCommunity?.icon ?? "🌍";

  if (loading) {
    return (
      <div className="pb-24 px-4 pt-6 bg-white">
        <div className="h-9 w-9 rounded-full bg-[#F5F5F7] mb-4" />
        <div className="h-32 rounded-2xl bg-[#F5F5F7] mb-4 animate-pulse" />
        <div className="h-6 w-40 rounded-full bg-[#F5F5F7] mb-3 animate-pulse" />
        <div className="h-4 w-full rounded-full bg-[#F5F5F7] animate-pulse" />
      </div>
    );
  }

  if (!displayCommunity) {
    return (
      <div className="pb-24 px-4 pt-6 bg-white">
        <button
          type="button"
          onClick={() => setLocation("/")}
          className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center mb-4"
        >
          <ArrowLeft size={18} className="text-gray-600" />
        </button>
        <p className="text-sm text-[#6B7280]">Community not found</p>
      </div>
    );
  }

  const toggleJoin = () => {
    setJoined((prev) => {
      if (prev) {
        toast.info(`Left ${displayCommunity.name}`);
        return false;
      }
      toast.success(`Joined ${displayCommunity.name}! 🎉`);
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

  const tagCats = tags
    .map((id) => CATEGORIES.find((c) => c.id === id))
    .filter(Boolean) as (typeof CATEGORIES)[number][];

  const openTagEditor = () => {
    setTagDraft(tags);
    setEditingTags(true);
  };

  const saveTags = async () => {
    setSavingTags(true);
    // Optimistic: always reflect the change locally, then sync when an API row exists.
    setTags(tagDraft);
    setEditingTags(false);
    try {
      const updated = await updateGroup(displayCommunity.id, { interestTags: tagDraft });
      if (updated?.interestTags) setTags(updated.interestTags);
      toast.success("Community tags updated ✨");
    } catch {
      // Fallback/mock communities may not exist on the server — keep the local edit.
      toast.success("Community tags updated ✨");
    } finally {
      setSavingTags(false);
    }
  };

  const tabs: { id: ContentTab; label: string }[] = [
    { id: "feed", label: "Feed" },
    { id: "leaderboard", label: "Leaderboard" },
    { id: "members", label: "Members" },
  ];

  return (
    <div className="pb-24 px-4 pt-4 bg-white min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <button
          type="button"
          onClick={() => setLocation("/")}
          className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <ArrowLeft size={18} className="text-gray-600" />
        </button>
        <h1 className="font-semibold text-[15px] text-black">{displayCommunity.name}</h1>
        <button
          type="button"
          onClick={() => toast.success("Link copied!")}
          className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <Share2 size={18} className="text-gray-600" />
        </button>
      </div>

      {/* Community info card */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-5"
      >
        <div className="h-32 rounded-2xl bg-[#F5F5F7] flex items-center justify-center text-5xl mb-4">
          {communityIcon}
        </div>
        <h2 className="font-bold text-xl text-black">{displayCommunity.name}</h2>
        <div className="flex items-center gap-3 mt-2">
          <span className="text-sm text-[#6B7280]">
            {displayCommunity.memberCount.toLocaleString()} members
          </span>
          <span className="flex items-center gap-1 text-xs bg-green-50 text-[#22C55E] px-2 py-0.5 rounded-full">
            <Globe size={12} />
            Open community
          </span>
        </div>
        <p className="text-[#6B7280] text-sm mt-3 leading-relaxed">{displayCommunity.description}</p>

        {/* Interest tags + edit */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wide">
              Interests
            </span>
            {!editingTags && (
              <button
                type="button"
                onClick={openTagEditor}
                className="flex items-center gap-1 text-[#22C55E] text-sm font-medium active:scale-[0.97] transition-all duration-200 ease-out"
              >
                <Pencil size={14} />
                Edit
              </button>
            )}
          </div>

          <AnimatePresence mode="wait">
            {editingTags ? (
              <motion.div
                key="tag-editor"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="bg-[#F5F5F7] rounded-2xl p-4"
              >
                <InterestPicker selected={tagDraft} onChange={setTagDraft} />
                <div className="flex gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => setEditingTags(false)}
                    disabled={savingTags}
                    className="flex-1 h-10 rounded-full border border-gray-200 bg-white text-[#6B7280] font-semibold text-sm active:scale-[0.97] transition-all duration-200 ease-out disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void saveTags()}
                    disabled={savingTags}
                    className="flex-1 h-10 rounded-full bg-[#22C55E] text-white font-semibold text-sm active:scale-[0.97] transition-all duration-200 ease-out disabled:opacity-60"
                  >
                    {savingTags ? "Saving…" : "Save"}
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="tag-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-wrap gap-2"
              >
                {tagCats.length === 0 ? (
                  <span className="text-sm text-[#9CA3AF]">No tags yet — tap Edit to add some.</span>
                ) : (
                  tagCats.map((cat) => (
                    <span
                      key={cat.id}
                      className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium bg-[#DCFCE7] text-[#16A34A]"
                    >
                      <span className="text-base leading-none">{cat.icon}</span>
                      {cat.name}
                    </span>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={toggleJoin}
          className={`w-full h-11 rounded-full font-semibold mt-4 active:scale-[0.98] transition-all duration-200 ease-out ${
            joined
              ? "border border-gray-200 text-[#6B7280] bg-white"
              : "bg-[#22C55E] text-white"
          }`}
        >
          {joined ? "Joined ✓" : (
            <>
              <UserPlus size={16} className="inline mr-1.5 -mt-0.5" />
              Join
            </>
          )}
        </button>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto scrollbar-hide">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setContentTab(t.id)}
            className={`flex-shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ease-out ${
              contentTab === t.id
                ? "bg-[#22C55E] text-white"
                : "bg-[#F5F5F7] text-[#6B7280]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {contentTab === "feed" && (
          <motion.div
            key="feed"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            {feedPosts.length === 0 ? (
              <p className="text-center text-sm text-[#6B7280] py-8">
                No posts yet — be the first to share!
              </p>
            ) : (
              feedPosts.map((post, i) => {
                const isLiked = likedPosts.has(post.id);
                const isSelf = post.author.id === CURRENT_USER.id;
                const handle = getAuthorHandle(post.author);

                return (
                  <div key={post.id}>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#F5F5F7] flex items-center justify-center text-base">
                        {post.author.avatar}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center flex-wrap gap-x-1">
                          <span className="font-semibold text-[15px] text-black">{post.author.name}</span>
                          <span className="text-sm text-[#6B7280]">{handle}</span>
                          <span className="text-sm text-[#9CA3AF]">· {post.timestamp}</span>
                        </div>
                      </div>
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => setFollowing((p) => {
                            const n = new Set(p);
                            if (n.has(post.author.id)) n.delete(post.author.id);
                            else n.add(post.author.id);
                            return n;
                          })}
                          className={`text-sm px-4 py-1.5 rounded-full font-medium ${
                            following.has(post.author.id)
                              ? "bg-[#F5F5F7] text-[#6B7280]"
                              : "bg-black text-white"
                          }`}
                        >
                          {following.has(post.author.id) ? "Following" : "Follow"}
                        </button>
                      )}
                    </div>

                    <p className="text-[15px] leading-relaxed text-black mt-2">{post.caption}</p>

                    {post.aiVerified && (
                      <span className="inline-flex items-center gap-1 text-xs bg-green-50 text-[#22C55E] px-2 py-0.5 rounded-full mt-2">
                        <CheckCircle2 size={10} />
                        AI Verified ✓
                      </span>
                    )}

                    {post.image && (
                      <img
                        src={post.image}
                        alt={post.questTitle}
                        className="w-full rounded-xl mt-3 object-cover max-h-72"
                      />
                    )}

                    <div className="flex items-center justify-between mt-3 px-1">
                      <button
                        type="button"
                        onClick={() => toggleLike(post.id)}
                        className="flex items-center gap-1.5"
                      >
                        <Heart
                          size={20}
                          className={isLiked ? "text-red-500" : "text-[#6B7280]"}
                          fill={isLiked ? "currentColor" : "none"}
                        />
                        <span className="text-sm text-[#6B7280]">
                          {post.likes + (isLiked ? 1 : 0)}
                        </span>
                      </button>
                      <button type="button" className="flex items-center gap-1.5">
                        <MessageCircle size={20} className="text-[#6B7280]" />
                        <span className="text-sm text-[#6B7280]">{post.comments}</span>
                      </button>
                      <button type="button" className="flex items-center gap-1.5">
                        <Repeat2 size={20} className="text-[#6B7280]" />
                        <span className="text-sm text-[#6B7280]">{post.reposts ?? 0}</span>
                      </button>
                      <button type="button" className="flex items-center gap-1.5">
                        <Send size={20} className="text-[#6B7280]" />
                      </button>
                    </div>

                    {i < feedPosts.length - 1 && <div className="h-px bg-gray-100 my-4" />}
                  </div>
                );
              })
            )}
          </motion.div>
        )}

        {contentTab === "leaderboard" && (
          <motion.div
            key="leaderboard"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-1"
          >
            {rankedMembers.map((member, i) => {
              const isCurrentUser = member.id === CURRENT_USER.id;
              return (
                <div
                  key={member.id}
                  className={`h-16 flex items-center gap-3 px-3 rounded-xl ${
                    isCurrentUser ? "bg-[#DCFCE7]" : ""
                  }`}
                >
                  <span className="w-6 font-bold text-sm text-black text-center">{i + 1}</span>
                  <div className="w-10 h-10 rounded-full bg-[#F5F5F7] flex items-center justify-center text-lg">
                    {member.avatar}
                  </div>
                  <span className="flex-1 font-semibold text-[15px] text-black truncate">
                    {member.name}
                  </span>
                  <span className="font-bold text-[#22C55E]">{member.score}</span>
                </div>
              );
            })}
          </motion.div>
        )}

        {contentTab === "members" && (
          <motion.div
            key="members"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <div className="grid grid-cols-4 gap-4">
              {members.map((member) => (
                <div key={member.id} className="flex flex-col items-center gap-2">
                  <div className="w-14 h-14 rounded-full bg-[#F5F5F7] flex items-center justify-center text-xl">
                    {member.avatar}
                  </div>
                  <span className="text-xs text-black font-medium text-center truncate w-full">
                    {member.name}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
