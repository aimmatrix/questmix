import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Users } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  getFriends,
  getFollowing,
  getFollowers,
  followUser,
  unfollowUser,
} from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import type { FriendUser, TeamMember } from "@shared/schema";

type Tab = "suggestions" | "following" | "followers";

/** A row in any of the lists, with the viewer's follow state tracked locally. */
interface FriendRow extends TeamMember {
  isFollowing: boolean;
  mutualInterests: number;
  /** Suggestions only — show shared-interest count instead of raw score. */
  isSuggestion?: boolean;
}

const TABS: { id: Tab; label: string }[] = [
  { id: "suggestions", label: "Suggestions" },
  { id: "following", label: "Following" },
  { id: "followers", label: "Followers" },
];

const EMPTY_COPY: Record<Tab, string> = {
  suggestions: "No suggestions right now",
  following: "You're not following anyone yet",
  followers: "No followers yet",
};

const isUrl = (avatar: string) => /^https?:\/\//.test(avatar);

export default function Friends() {
  const [, setLocation] = useLocation();
  const { refresh } = useAuth();

  const [tab, setTab] = useState<Tab>("suggestions");
  const [loading, setLoading] = useState(true);

  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [following, setFollowing] = useState<TeamMember[]>([]);
  const [followers, setFollowers] = useState<TeamMember[]>([]);

  // Tracks the viewer's live follow state per user id (overrides server snapshot
  // after optimistic follow/unfollow so every tab stays in sync).
  const [followState, setFollowState] = useState<Record<string, boolean>>({});
  // Per-row in-flight guard so double taps don't fire duplicate requests.
  const [pending, setPending] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getFriends("u1"), getFollowing("u1"), getFollowers("u1")])
      .then(([fr, fo, fl]) => {
        if (!active) return;
        setFriends(fr);
        setFollowing(fo);
        setFollowers(fl);
        const seed: Record<string, boolean> = {};
        for (const f of fr) seed[f.id] = !!f.isFollowing;
        for (const f of fo) seed[f.id] = true;
        setFollowState(seed);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err instanceof Error ? err.message : "Couldn't load friends");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rows: FriendRow[] = useMemo(() => {
    if (tab === "suggestions") {
      return friends
        .filter((f) => followState[f.id] === false)
        .sort(
          (a, b) =>
            (b.mutualInterests ?? 0) - (a.mutualInterests ?? 0) ||
            b.score - a.score,
        )
        .map((f) => ({
          ...f,
          isFollowing: followState[f.id] ?? false,
          mutualInterests: f.mutualInterests ?? 0,
          isSuggestion: true,
        }));
    }
    const list = tab === "following" ? following : followers;
    return list.map((m) => ({
      ...m,
      isFollowing: followState[m.id] ?? tab === "following",
      mutualInterests: friends.find((f) => f.id === m.id)?.mutualInterests ?? 0,
    }));
  }, [tab, friends, following, followers, followState]);

  async function toggleFollow(row: FriendRow) {
    if (pending[row.id]) return;
    const wasFollowing = followState[row.id] ?? row.isFollowing;
    // Optimistic flip.
    setPending((p) => ({ ...p, [row.id]: true }));
    setFollowState((s) => ({ ...s, [row.id]: !wasFollowing }));
    try {
      if (wasFollowing) {
        await unfollowUser(row.id);
        setFollowing((f) => f.filter((m) => m.id !== row.id));
        toast(`Unfollowed @${row.handle ?? row.name}`);
      } else {
        await followUser(row.id);
        setFollowing((f) =>
          f.some((m) => m.id === row.id) ? f : [...f, row],
        );
        toast.success(`Following @${row.handle ?? row.name} ✨`);
      }
      // Keep Profile follower/following counts fresh.
      void refresh();
    } catch (err) {
      // Roll back the optimistic flip.
      setFollowState((s) => ({ ...s, [row.id]: wasFollowing }));
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPending((p) => ({ ...p, [row.id]: false }));
    }
  }

  return (
    <div className="pb-6 px-4 bg-white min-h-full">
      <div className="app-page-top -mx-4 px-4 pt-6 pb-2">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={() => setLocation("/profile")}
            className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
            aria-label="Back to profile"
          >
            <ArrowLeft size={18} className="text-gray-600" />
          </button>
          <h1 className="font-semibold text-[15px] text-black">Friends</h1>
          <div className="w-9" />
        </div>

        {/* Tab switcher */}
        <div className="flex gap-2 mb-2 overflow-x-auto scrollbar-hide">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ease-out active:scale-[0.97] ${
                tab === t.id
                  ? "bg-[#22C55E] text-white"
                  : "bg-[#F5F5F7] text-[#6B7280]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-4">
        {loading ? (
          <FriendSkeletons />
        ) : rows.length === 0 ? (
          <EmptyState text={EMPTY_COPY[tab]} />
        ) : (
          <div className="space-y-1">
            {rows.map((row, i) => (
              <motion.div
                key={row.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.3) }}
                className="h-[68px] flex items-center gap-3 px-2 rounded-xl"
              >
                <div className="w-11 h-11 rounded-full bg-[#F5F5F7] flex items-center justify-center overflow-hidden flex-shrink-0">
                  {isUrl(row.avatar) ? (
                    <img
                      src={row.avatar}
                      alt={row.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg">{row.avatar}</span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[15px] text-black truncate">
                    {row.name}
                  </p>
                  <p className="text-xs text-[#9CA3AF] truncate">
                    {row.handle ?? `@${row.name}`}
                  </p>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {row.isSuggestion
                      ? row.mutualInterests > 0
                        ? `${row.mutualInterests} shared ${
                            row.mutualInterests === 1 ? "interest" : "interests"
                          }`
                        : `${row.score} pts`
                      : `${row.score} pts`}
                  </p>
                </div>

                <FollowButton
                  following={followState[row.id] ?? row.isFollowing}
                  busy={!!pending[row.id]}
                  onClick={() => toggleFollow(row)}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FollowButton({
  following,
  busy,
  onClick,
}: {
  following: boolean;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`flex-shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-all duration-200 ease-out active:scale-[0.97] disabled:opacity-60 ${
        following
          ? "border border-[#E5E7EB] bg-white text-[#6B7280]"
          : "bg-[#22C55E] text-white"
      }`}
    >
      {following ? "Following" : "Follow"}
    </button>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center text-center py-20 px-6"
    >
      <div className="w-16 h-16 rounded-full bg-[#DCFCE7] flex items-center justify-center mb-4">
        <Users size={26} className="text-[#22C55E]" />
      </div>
      <p className="font-semibold text-[15px] text-black">{text}</p>
      <p className="text-sm text-[#9CA3AF] mt-1">
        Complete quests to grow your circle 🌱
      </p>
    </motion.div>
  );
}

function FriendSkeletons() {
  return (
    <div className="space-y-1">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-[68px] flex items-center gap-3 px-2">
          <div className="w-11 h-11 rounded-full bg-[#F2F2F2] animate-pulse flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-28 rounded-full bg-[#F2F2F2] animate-pulse" />
            <div className="h-3 w-20 rounded-full bg-[#F2F2F2] animate-pulse" />
          </div>
          <div className="h-8 w-20 rounded-full bg-[#F2F2F2] animate-pulse flex-shrink-0" />
        </div>
      ))}
    </div>
  );
}
