import type { ReactNode } from "react";
import { useEffect, useState, useMemo } from "react";
import {
  getUser,
  getUserCompletions,
  getQuests,
  getGoogleStatus,
  connectGoogle,
  disconnectGoogle,
  updateProfile,
} from "@/lib/api";
import type { TeamMember, Completion, Quest } from "@shared/schema";
import { CURRENT_TEAM, CATEGORIES } from "@/lib/data";
import AchievementBadge from "@/components/AchievementBadge";
import InterestPicker from "@/components/InterestPicker";
import { Skeleton } from "@/components/ui/skeleton";
import {
  clearSpotifyTokens,
  connectSpotifyOAuth,
  ensureSpotifyAccessToken,
  spotifyRedirectHint,
  isSpotifyRedirectOriginValid,
  SPOTIFY_CLIENT_ID,
} from "@/lib/spotify";
import {
  ChevronRight,
  Wallet,
  Globe,
  Users,
  Trophy,
  Clock,
  UserCog,
  Lock,
  LayoutGrid,
  CheckCircle2,
  CalendarDays,
  Sparkles,
  Pencil,
  UserPlus,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { toast } from "sonner";

const QUICK_ACTIONS = [
  { label: "Lucky Spin", emoji: "🎡" },
  { label: "Daily Check-in", emoji: "✅" },
  { label: "Invite & Earn", emoji: "🎁" },
];

const ACHIEVEMENTS = [
  { name: "First Quest", icon: "🎯", description: "Complete your very first quest", earned: true, earnedDate: "May 28", rarity: "common" as const },
  { name: "Streak Master", icon: "🔥", description: "Maintain a 5-day quest streak", earned: true, earnedDate: "Jun 5", rarity: "rare" as const },
  { name: "AI Verified", icon: "🤖", description: "Get 10 quests AI-verified", earned: true, earnedDate: "Jun 2", rarity: "common" as const },
  { name: "Explorer", icon: "🗺️", description: "Complete quests in 3+ areas of London", earned: true, earnedDate: "Jun 4", rarity: "epic" as const },
  { name: "Night Owl", icon: "🦉", description: "Complete a quest after midnight", earned: false, rarity: "rare" as const },
  { name: "Legendary", icon: "👑", description: "Complete a legendary-tier quest", earned: false, rarity: "legendary" as const },
];

const DEFAULT_USER_ID = "u1";
const NEXT_LEVEL_BASE = 350;

type MenuRow = {
  icon: ReactNode;
  label: string;
  badge?: ReactNode;
  count?: number;
};

function MenuItem({ row, onClick }: { row: MenuRow; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-14 flex items-center gap-3 px-4 active:bg-black/5 transition-all duration-200 ease-out"
    >
      <span className="w-5 text-gray-600 flex items-center justify-center">{row.icon}</span>
      <span className="font-medium text-[15px] text-black flex-1 text-left">{row.label}</span>
      {row.badge}
      {row.count !== undefined && (
        <span className="text-xs bg-[#EF4444] text-white rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
          {row.count}
        </span>
      )}
      <ChevronRight size={18} className="text-gray-400" />
    </button>
  );
}

const SPOTIFY_STORAGE_KEY = "questmix_spotify_choice";

export default function Profile() {
  const [, setLocation] = useLocation();
  const [showQuestHistory, setShowQuestHistory] = useState(false);
  const [spotifyConnected, setSpotifyConnected] = useState(
    () => localStorage.getItem(SPOTIFY_STORAGE_KEY) === "connected"
  );
  const [profile, setProfile] = useState<TeamMember | null>(null);
  const [editingInterests, setEditingInterests] = useState(false);
  const [interestDraft, setInterestDraft] = useState<string[]>([]);
  const [savingInterests, setSavingInterests] = useState(false);
  const [completions, setCompletions] = useState<Completion[]>([]);
  const [questsById, setQuestsById] = useState<Record<string, Quest>>({});
  const [loading, setLoading] = useState(true);
  const [googleStatus, setGoogleStatus] = useState({
    configured: false,
    connected: false,
    email: undefined as string | undefined,
  });
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleParam = params.get("google");
    if (googleParam === "connected") {
      toast.success("Google Calendar connected!");
      window.history.replaceState({}, "", "/profile");
    } else if (googleParam === "error") {
      toast.error("Failed to connect Google Calendar");
      window.history.replaceState({}, "", "/profile");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      if (localStorage.getItem(SPOTIFY_STORAGE_KEY) !== "connected") {
        setSpotifyConnected(false);
        return;
      }

      void ensureSpotifyAccessToken().then((token) => {
        if (cancelled) return;
        if (token) {
          setSpotifyConnected(true);
          return;
        }
        localStorage.removeItem(SPOTIFY_STORAGE_KEY);
        setSpotifyConnected(false);
      });
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("questmix-spotify-change", sync);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", sync);
      window.removeEventListener("questmix-spotify-change", sync);
    };
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [user, userCompletions, allQuests] = await Promise.all([
          getUser(DEFAULT_USER_ID),
          getUserCompletions(DEFAULT_USER_ID),
          getQuests(),
        ]);
        setProfile(user);
        setCompletions(userCompletions);
        setQuestsById(Object.fromEntries(allQuests.map((q) => [q.id, q])));
      } catch {
        toast.error("Failed to load profile");
        setProfile(null);
        setCompletions([]);
        setQuestsById({});
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  useEffect(() => {
    const loadGoogle = async () => {
      try {
        const status = await getGoogleStatus(DEFAULT_USER_ID);
        setGoogleStatus({
          configured: status.configured,
          connected: status.connected,
          email: status.email,
        });
      } catch {
        setGoogleStatus({ configured: false, connected: false, email: undefined });
      }
    };
    void loadGoogle();
  }, []);

  const handleGoogleToggle = async () => {
    if (googleBusy) return;
    if (!googleStatus.configured) {
      toast.error("Google Calendar is not configured on the server");
      return;
    }
    if (googleStatus.connected) {
      setGoogleBusy(true);
      try {
        await disconnectGoogle(DEFAULT_USER_ID);
        setGoogleStatus((s) => ({ ...s, connected: false, email: undefined }));
        toast.success("Google Calendar disconnected");
      } catch {
        toast.error("Failed to disconnect Google Calendar");
      } finally {
        setGoogleBusy(false);
      }
    } else {
      connectGoogle(DEFAULT_USER_ID);
    }
  };

  const handleSpotifyToggle = async () => {
    if (spotifyConnected) {
      clearSpotifyTokens();
      localStorage.removeItem(SPOTIFY_STORAGE_KEY);
      window.dispatchEvent(new Event("questmix-spotify-change"));
      setSpotifyConnected(false);
      toast.success("Spotify disconnected");
      return;
    }

    if (!SPOTIFY_CLIENT_ID) {
      toast.error("Spotify is not configured — add VITE_SPOTIFY_CLIENT_ID to .env");
      return;
    }

    if (!isSpotifyRedirectOriginValid()) {
      toast.error(
        `Open QuestMix at ${spotifyRedirectHint()} (or an https URL) for Spotify login to work`
      );
      return;
    }

    const token = await ensureSpotifyAccessToken();
    if (token) {
      localStorage.setItem(SPOTIFY_STORAGE_KEY, "connected");
      window.dispatchEvent(new Event("questmix-spotify-change"));
      setSpotifyConnected(true);
      toast.success("Spotify connected");
      return;
    }

    try {
      await connectSpotifyOAuth();
    } catch (err) {
      console.error(err);
      toast.error("Could not open Spotify login — try again");
    }
  };

  const questScore = profile?.score ?? 0;
  const completedCount = profile?.questsCompleted ?? 0;
  const streak = CURRENT_TEAM.streak;
  const nextLevel = Math.max(NEXT_LEVEL_BASE, Math.ceil((questScore + 1) / 50) * 50);

  const stats = [
    { label: "Quest Score", value: questScore },
    { label: "Completed", value: completedCount },
    { label: "Streak", value: `${streak}🔥` },
  ];

  const progressPercent = Math.min(100, Math.round((questScore / nextLevel) * 100));

  const questHistory = useMemo(
    () =>
      completions.map((c) => {
        const quest = questsById[c.questId];
        return {
          id: c.id,
          title: quest?.title ?? "Quest",
          icon: quest?.icon ?? "🎯",
          date: new Date(c.createdAt).toLocaleDateString("en-GB", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          points: quest?.points ?? 0,
        };
      }),
    [completions, questsById]
  );

  const comingSoon = (label: string) => () => toast(`${label} — coming soon`);

  const interests = profile?.interests ?? [];
  const interestCats = interests
    .map((id) => CATEGORIES.find((c) => c.id === id))
    .filter(Boolean) as (typeof CATEGORIES)[number][];

  const openInterestEditor = () => {
    setInterestDraft(interests);
    setEditingInterests(true);
  };

  const saveInterests = async () => {
    setSavingInterests(true);
    try {
      const updated = await updateProfile({ interests: interestDraft });
      setProfile((prev) =>
        prev ? { ...prev, interests: updated.interests ?? interestDraft } : prev,
      );
      setEditingInterests(false);
      toast.success("Interests updated ✨");
    } catch {
      toast.error("Couldn't save interests — try again");
    } finally {
      setSavingInterests(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-10 w-24 rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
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
        className="flex items-start justify-between mb-6"
      >
        <h1 className="text-[32px] font-bold text-black">Me</h1>
        <button
          type="button"
          onClick={() => toast("QR code — coming soon")}
          className="w-9 h-9 rounded-full bg-[#F5F5F7] flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
        >
          <LayoutGrid size={18} className="text-gray-600" />
        </button>
      </motion.div>
      </div>

      {/* Profile section */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="flex items-center gap-4 mb-4"
      >
        <div className="w-20 h-20 rounded-full bg-[#F5F5F7] flex items-center justify-center text-3xl flex-shrink-0">
          {profile?.avatar ?? "🧑‍💻"}
        </div>
        <div>
          <p className="font-bold text-xl text-black">{profile?.name ?? "QuestMix"}</p>
          <p className="text-sm text-gray-500">@{profile?.name?.toLowerCase().replace(/\s/g, "_") ?? "user"}</p>
          <p className="text-sm text-[#22C55E] mt-1">0 followers · 0 following</p>
        </div>
      </motion.div>

      {/* Stats row */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-3"
      >
        <div className="flex items-center">
          {stats.map((stat, i) => (
            <div key={stat.label} className="flex items-center flex-1">
              {i > 0 && <div className="w-px h-10 bg-[#F0F0F0] mr-4" />}
              <div className={`flex-1 text-center ${i > 0 ? "pl-4" : ""}`}>
                <p className="font-bold text-2xl text-black">{stat.value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 px-1">
          <div className="flex justify-between text-[10px] text-gray-400 mb-1">
            <span>Level progress</span>
            <span>{questScore}/{nextLevel} pts</span>
          </div>
          <div className="h-1.5 bg-[#F5F5F7] rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.6, ease: "easeOut", delay: 0.2 }}
              className="h-full bg-[#22C55E] rounded-full"
            />
          </div>
        </div>
      </motion.div>

      {/* Quick action cards */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="flex gap-3 mb-8 mt-6"
      >
        {QUICK_ACTIONS.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={() => toast(`${action.label} — coming soon`)}
            className="flex-1 bg-[#F5F5F7] rounded-2xl p-4 flex flex-col items-center gap-2 active:scale-[0.97] transition-all duration-200 ease-out"
          >
            <span className="text-2xl">{action.emoji}</span>
            <span className="text-sm font-medium text-black text-center leading-tight">
              {action.label}
            </span>
          </button>
        ))}
      </motion.div>

      {/* Interests */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.17 }}
        className="mb-8"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-lg text-black flex items-center gap-1.5">
            <Sparkles size={18} className="text-[#22C55E]" />
            Interests
          </h2>
          {!editingInterests && (
            <button
              type="button"
              onClick={openInterestEditor}
              className="flex items-center gap-1 text-[#22C55E] text-sm font-medium active:scale-[0.97] transition-all duration-200 ease-out"
            >
              <Pencil size={14} />
              Edit
            </button>
          )}
        </div>

        <AnimatePresence mode="wait">
          {editingInterests ? (
            <motion.div
              key="editor"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="bg-[#F5F5F7] rounded-2xl p-4"
            >
              <p className="text-xs text-gray-500 mb-3">
                Pick what you're into — we'll tune your quests to match.
              </p>
              <InterestPicker selected={interestDraft} onChange={setInterestDraft} />
              <div className="flex gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => setEditingInterests(false)}
                  disabled={savingInterests}
                  className="flex-1 h-10 rounded-full border border-gray-200 bg-white text-[#6B7280] font-semibold text-sm active:scale-[0.97] transition-all duration-200 ease-out disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void saveInterests()}
                  disabled={savingInterests}
                  className="flex-1 h-10 rounded-full bg-[#22C55E] text-white font-semibold text-sm active:scale-[0.97] transition-all duration-200 ease-out disabled:opacity-60"
                >
                  {savingInterests ? "Saving…" : "Save"}
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {interestCats.length === 0 ? (
                <button
                  type="button"
                  onClick={openInterestEditor}
                  className="w-full bg-[#F5F5F7] rounded-2xl p-4 text-sm text-gray-500 text-left active:scale-[0.99] transition-all duration-200 ease-out"
                >
                  No interests yet — tap to add the stuff you love 🎯
                </button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {interestCats.map((cat) => (
                    <span
                      key={cat.id}
                      className="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium bg-[#DCFCE7] text-[#16A34A]"
                    >
                      <span className="text-base leading-none">{cat.icon}</span>
                      {cat.name}
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* Achievements showcase */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.18 }}
        className="mb-8"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-lg text-black">Achievements</h2>
          <button
            type="button"
            onClick={() => toast("All achievements — coming soon")}
            className="text-[#22C55E] text-sm font-medium"
          >
            View All →
          </button>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-hide">
          {ACHIEVEMENTS.map((badge, i) => (
            <motion.div
              key={badge.name}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 + i * 0.07, duration: 0.2 }}
            >
              <AchievementBadge {...badge} />
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* Menu sections */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="space-y-4"
      >
        <div className="bg-[#F5F5F7] rounded-2xl overflow-hidden">
          <MenuItem
            row={{
              icon: <Wallet size={20} />,
              label: "Wallet",
              badge: (
                <span className="text-xs bg-orange-50 text-[#F97316] px-2 py-0.5 rounded-full font-medium">
                  Unverified
                </span>
              ),
            }}
            onClick={comingSoon("Wallet")}
          />
        </div>

        <div className="bg-[#F5F5F7] rounded-2xl overflow-hidden">
          <MenuItem
            row={{ icon: <Globe size={20} />, label: "The Mix" }}
            onClick={comingSoon("The Mix")}
          />
          <div className="h-px bg-gray-200/50 mx-4" />
          <MenuItem
            row={{ icon: <Users size={20} />, label: "My Friends" }}
            onClick={() => setLocation("/friends")}
          />
          <div className="h-px bg-gray-200/50 mx-4" />
          <MenuItem
            row={{ icon: <UserPlus size={20} />, label: "Add Friends" }}
            onClick={() => setLocation("/friends")}
          />
        </div>

        <div className="bg-[#F5F5F7] rounded-2xl overflow-hidden">
          <MenuItem
            row={{ icon: <CalendarDays size={20} />, label: "Group Calendar" }}
            onClick={() => setLocation("/calendar")}
          />
          <div className="h-px bg-gray-200/50 mx-4" />
          <MenuItem
            row={{ icon: <Trophy size={20} />, label: "Achievements", count: 4 }}
            onClick={comingSoon("Achievements")}
          />
          <div className="h-px bg-gray-200/50 mx-4" />
          <MenuItem
            row={{ icon: <Clock size={20} />, label: "Quest History" }}
            onClick={() => setShowQuestHistory((v) => !v)}
          />
          <AnimatePresence>
            {showQuestHistory && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="overflow-hidden px-4 pb-4"
              >
                {questHistory.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-2">No completed quests yet</p>
                ) : (
                  questHistory.map((quest, i) => (
                    <motion.div
                      key={quest.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="bg-white rounded-xl p-3 mb-2 last:mb-0"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-[#22C55E] flex-shrink-0" />
                        <span className="text-base mr-1">{quest.icon}</span>
                        <span className="font-medium text-[15px] text-black flex-1 truncate">
                          {quest.title}
                        </span>
                        <span className="text-[#22C55E] font-semibold text-sm flex-shrink-0">
                          +{quest.points} pts
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-1 pl-6">{quest.date}</p>
                    </motion.div>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="bg-[#F5F5F7] rounded-2xl overflow-hidden">
          <MenuItem
            row={{ icon: <UserCog size={20} />, label: "Account" }}
            onClick={comingSoon("Account")}
          />
          <div className="h-px bg-gray-200/50 mx-4" />
          <MenuItem
            row={{ icon: <Lock size={20} />, label: "Privacy" }}
            onClick={comingSoon("Privacy")}
          />
        </div>

        {/* Connected Accounts */}
        <div>
          <h2 className="mb-3 px-1 font-semibold text-lg text-black">
            Connected Accounts
          </h2>
          <div className="space-y-2">
            {/* Google Calendar */}
            <button
              type="button"
              onClick={() => void handleGoogleToggle()}
              disabled={googleBusy || !googleStatus.configured}
              className="w-full flex items-center justify-between p-3 bg-gray-50 rounded-xl active:bg-gray-100 transition-colors disabled:opacity-60"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#4285F4] flex items-center justify-center">
                  <CalendarDays className="w-4 h-4 text-white" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-medium">Google Calendar</p>
                  <p className="text-xs text-gray-500">
                    {!googleStatus.configured
                      ? "Not available"
                      : googleStatus.connected
                        ? googleStatus.email ?? "Connected"
                        : "Not connected"}
                  </p>
                </div>
              </div>
              <div
                className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-colors duration-200 ease-out ${
                  googleStatus.connected ? "bg-green-500 justify-end" : "bg-gray-300 justify-start"
                }`}
              >
                <div className="w-4 h-4 bg-white rounded-full" />
              </div>
            </button>

            {/* Spotify */}
            <button
              type="button"
              onClick={() => void handleSpotifyToggle()}
              className="w-full flex items-center justify-between p-3 bg-gray-50 rounded-xl active:bg-gray-100 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#1DB954] flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Spotify</p>
                  <p className="text-xs text-gray-500">
                    {spotifyConnected ? "Connected" : "Not connected"}
                  </p>
                </div>
              </div>
              <div
                className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-colors duration-200 ease-out ${
                  spotifyConnected ? "bg-green-500 justify-end" : "bg-gray-300 justify-start"
                }`}
              >
                <div className="w-4 h-4 bg-white rounded-full" />
              </div>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
