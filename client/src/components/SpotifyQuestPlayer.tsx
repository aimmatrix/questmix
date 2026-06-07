// Spotify Web Playback SDK integration with mock fallback when no token or no Premium.
// VITE_SPOTIFY_CLIENT_ID — OAuth Authorization Code + PKCE → access token → Web Playback SDK
//
// On connect the player auto-plays the user's "Liked Songs" (saved tracks). We
// fetch the track URIs (GET /v1/me/tracks) and play them by `uris`, NOT by a
// playlist `context_uri` — editorial playlist URIs 404 for dev-mode apps, which
// is what caused the old "Couldn't start that playlist" fallback.

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, SkipForward } from "lucide-react";
import { toast } from "sonner";
import {
  connectSpotifyOAuth,
  ensureSpotifyAccessToken,
  refreshSpotifyAccessToken,
  clearSpotifyTokens,
  loadSpotifySDK,
  getLikedTrackUris,
  playTracks,
  SPOTIFY_CLIENT_ID,
  SPOTIFY_INSUFFICIENT_SCOPE,
  SPOTIFY_SHOW_PICKER_KEY,
  spotifyRedirectHint,
  isSpotifyRedirectOriginValid,
} from "@/lib/spotify";

const STORAGE_KEY = "questmix_spotify_choice";
const SESSION_DISMISS_KEY = "questmix_spotify_session_dismissed";
const SPOTIFY_GREEN = "#1DB954";

// Mini-player art gradient when there's no real album art (mock mode or while a
// real track is still loading) — echoes Spotify's Liked Songs cover.
const LIKED_GRADIENT = "from-indigo-500 to-purple-500";
// How many Liked Songs to pull and queue (Spotify caps /v1/me/tracks at 50).
const LIKED_SONGS_LIMIT = 50;

const MOCK_TRACKS = [
  { name: "Blinding Lights", artist: "The Weeknd" },
  { name: "Levitating", artist: "Dua Lipa" },
  { name: "Stay", artist: "The Kid LAROI & Justin Bieber" },
  { name: "Heat Waves", artist: "Glass Animals" },
  { name: "good 4 u", artist: "Olivia Rodrigo" },
];

interface TrackDisplay {
  name: string;
  artist: string;
  albumArt?: string;
}

type Moment = "victory" | "overtake" | "ended" | null;

type PlayerState = {
  track_window: {
    current_track: {
      name: string;
      artists: { name: string }[];
      album: { images: { url: string }[] };
    };
  };
  paused: boolean;
};

function SpotifyLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}

/** In-place-safe Fisher-Yates shuffle (returns a new array) so each session
 *  starts the Liked Songs from a different point without relying on a play
 *  `offset` that could exceed a short library. */
function shuffle<T>(input: T[]): T[] {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fallbackToMock(
  setUseMockPlayback: (v: boolean) => void,
  message?: string
): void {
  if (message) toast.error(message);
  setUseMockPlayback(true);
}

interface SpotifyQuestPlayerProps {
  active: boolean;
  sessionComplete: boolean;
  completedCount: number;
  userRank: number | null;
}

export default function SpotifyQuestPlayer({
  active,
  sessionComplete,
  completedCount,
  userRank,
}: SpotifyQuestPlayerProps) {
  const [spotifyConnected, setSpotifyConnected] = useState(false);
  const [useMockPlayback, setUseMockPlayback] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [currentTrack, setCurrentTrack] = useState<TrackDisplay>(MOCK_TRACKS[0]);
  // True once any playback (real or mock) has been kicked off — gates the
  // mini-player. Replaces the old "a playlist was picked" signal.
  const [playbackStarted, setPlaybackStarted] = useState(false);

  const [showPopup, setShowPopup] = useState(false);
  const [moment, setMoment] = useState<Moment>(null);
  const [playerHidden, setPlayerHidden] = useState(false);

  const decidedRef = useRef(false);
  const wasActiveRef = useRef(false);
  const momentTimer = useRef<number | undefined>(undefined);
  const prevCompleted = useRef(completedCount);
  const prevRank = useRef(userRank);

  const playerRef = useRef<any | null>(null);
  const deviceIdRef = useRef<string | null>(null);
  // Track URIs queued for the next "ready"/reuse to play.
  const pendingUrisRef = useRef<string[] | null>(null);
  // True from player creation until "ready" or failure — blocks creating a 2nd
  // SDK player while the first is still connecting.
  const connectingRef = useRef(false);
  const readyTimerRef = useRef<number | undefined>(undefined);
  const mountedRef = useRef(true);
  // Mirrors useMockPlayback for use inside SDK event callbacks (whose closures
  // would otherwise read a stale value).
  const useMockRef = useRef(true);

  const playerVisible = spotifyConnected && playbackStarted && !playerHidden;

  useEffect(() => {
    useMockRef.current = useMockPlayback;
  }, [useMockPlayback]);

  const startMockPlayback = useCallback(() => {
    useMockRef.current = true; // sync so SDK callbacks see mock immediately
    setUseMockPlayback(true);
    setPlaybackStarted(true);
    setTrackIndex(0);
    setCurrentTrack(MOCK_TRACKS[0]);
    setIsPlaying(true);
  }, []);

  const handlePlaybackFailure = useCallback(
    (message = "Spotify Premium required for playback") => {
      useMockRef.current = true; // sync so a late player_state_changed can't flicker
      fallbackToMock(setUseMockPlayback, message);
      setPlaybackStarted(true);
      setTrackIndex(0);
      setCurrentTrack(MOCK_TRACKS[0]);
      setIsPlaying(true);
    },
    []
  );

  // Disconnect and forget the real player so the next start re-initializes cleanly
  // (and so we never PUT playback to a dead device or leak SDK instances).
  const teardownPlayer = useCallback(() => {
    window.clearTimeout(readyTimerRef.current);
    try {
      playerRef.current?.disconnect();
    } catch {
      /* ignore */
    }
    playerRef.current = null;
    deviceIdRef.current = null;
    connectingRef.current = false;
  }, []);

  // Single funnel for every "start these tracks" request. Refreshes + retries
  // once on 401, treats 403 as the Premium wall, and falls back to mock playback
  // on ANY other failure (404 device, 429, 5xx) or network error — so the UI can
  // never get stuck on a silent, non-playing real player.
  const attemptPlay = useCallback(
    async (deviceId: string, uris: string[]): Promise<void> => {
      const token = await ensureSpotifyAccessToken();
      if (!token) {
        handlePlaybackFailure("Spotify session expired — using demo playback");
        return;
      }
      try {
        let res = await playTracks(deviceId, uris, token);
        if (res.status === 401) {
          const refreshed = await refreshSpotifyAccessToken();
          if (refreshed) res = await playTracks(deviceId, uris, refreshed);
        }
        if (res.ok) {
          setIsPlaying(true);
          return;
        }
        handlePlaybackFailure(
          res.status === 401 || res.status === 403
            ? "Spotify Premium required for playback"
            : "Couldn't start playback — using demo playback"
        );
      } catch {
        handlePlaybackFailure("Could not reach Spotify — using demo playback");
      }
    },
    [handlePlaybackFailure]
  );

  // The whole flow: pull the user's Liked Songs, then play them on an SDK device.
  const startLikedPlayback = useCallback(async () => {
    const token = await ensureSpotifyAccessToken();
    if (!mountedRef.current) return;
    if (!token) {
      startMockPlayback();
      return;
    }

    // 1. Fetch Liked Songs (refresh + retry once on 401).
    let liked;
    try {
      liked = await getLikedTrackUris(token, LIKED_SONGS_LIMIT);
      if (liked.status === 401) {
        const refreshed = await refreshSpotifyAccessToken();
        if (refreshed) liked = await getLikedTrackUris(refreshed, LIKED_SONGS_LIMIT);
      }
    } catch {
      startMockPlayback();
      toast.error("Could not reach Spotify — using demo playback");
      return;
    }
    if (!mountedRef.current) return;

    // Token predates the user-library-read scope → force a clean reconnect.
    if (liked.status === SPOTIFY_INSUFFICIENT_SCOPE) {
      clearSpotifyTokens();
      localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new Event("questmix-spotify-change"));
      setSpotifyConnected(false);
      setPlaybackStarted(false);
      setShowPopup(true);
      toast.error("Reconnect Spotify to play your Liked Songs");
      return;
    }
    if (liked.uris.length === 0) {
      startMockPlayback();
      toast.error("No Liked Songs found — using demo playback");
      return;
    }

    // 2. Hand the (shuffled) URIs to the SDK player.
    const uris = shuffle(liked.uris);
    setPlaybackStarted(true);
    useMockRef.current = false; // sync so the real player's events are honored
    setUseMockPlayback(false);
    setCurrentTrack({ name: "Liked Songs", artist: "Spotify" });
    pendingUrisRef.current = uris;

    try {
      await loadSpotifySDK();
      // Bail if the user navigated away during the SDK load so we never create
      // (and leak) a player on an unmounted component.
      if (!mountedRef.current) {
        teardownPlayer();
        return;
      }

      // Reuse an already-ready player for subsequent starts.
      if (playerRef.current && deviceIdRef.current) {
        await attemptPlay(deviceIdRef.current, uris);
        return;
      }

      // A connect is already in flight: its pending "ready"/watchdog will use the
      // latest pending URIs — don't create a second SDK player.
      if (connectingRef.current) return;

      // A previous player exists but its device dropped (not_ready) — discard it
      // before creating a fresh one so we never leak or double-play.
      if (playerRef.current) teardownPlayer();

      connectingRef.current = true;

      const player = new window.Spotify.Player({
        name: "QuestMix Player",
        getOAuthToken: (cb: (token: string) => void) => {
          void ensureSpotifyAccessToken()
            .then((t) => {
              if (t) {
                cb(t);
              } else {
                // SDK asked for a token mid-session and refresh failed: don't
                // leave it hanging tokenless — tear down and use demo playback.
                teardownPlayer();
                handlePlaybackFailure("Spotify session expired — using demo playback");
              }
            })
            .catch(() => {
              teardownPlayer();
              handlePlaybackFailure("Spotify session expired — using demo playback");
            });
        },
        volume: 0.5,
      });

      player.addListener("ready", ({ device_id }: { device_id: string }) => {
        window.clearTimeout(readyTimerRef.current);
        connectingRef.current = false;
        deviceIdRef.current = device_id;
        const playUris = pendingUrisRef.current;
        if (playUris) void attemptPlay(device_id, playUris);
      });

      player.addListener("not_ready", () => {
        // Device went offline / another device took over the session — drop the
        // stale id so the next start waits for a fresh "ready".
        deviceIdRef.current = null;
      });

      player.addListener("player_state_changed", (state: any) => {
        // Ignore late real-player events once we've fallen back to mock, so the
        // mini-player can't flicker between a stale real track and the mock one.
        if (useMockRef.current) return;
        const s = state as PlayerState | null;
        if (!s?.track_window?.current_track) return;
        const track = s.track_window.current_track;
        setCurrentTrack({
          name: track.name,
          artist: track.artists[0]?.name ?? "Unknown artist",
          albumArt: track.album.images[0]?.url,
        });
        setIsPlaying(!s.paused);
      });

      player.addListener("playback_error", () => {
        // Tear down so no further SDK events arrive after we switch to mock.
        teardownPlayer();
        handlePlaybackFailure("Playback interrupted — using demo playback");
      });

      player.addListener("account_error", () => {
        teardownPlayer();
        handlePlaybackFailure("Spotify Premium required for playback");
      });

      player.addListener("authentication_error", () => {
        clearSpotifyTokens();
        teardownPlayer();
        handlePlaybackFailure("Spotify session expired — using demo playback");
      });

      player.addListener("initialization_error", () => {
        teardownPlayer();
        handlePlaybackFailure("Could not start Spotify player — using demo playback");
      });

      playerRef.current = player;

      // Readiness watchdog: if "ready" never fires (DRM/EME unavailable, the SDK
      // websocket is blocked, or the session is held by another device), fall
      // back to mock instead of hanging on a silent real player.
      window.clearTimeout(readyTimerRef.current);
      readyTimerRef.current = window.setTimeout(() => {
        if (!deviceIdRef.current) {
          teardownPlayer();
          handlePlaybackFailure("Spotify is taking too long — using demo playback");
        }
      }, 10000);

      const connected = await player.connect();
      if (!mountedRef.current) {
        teardownPlayer();
        return;
      }
      if (!connected) {
        teardownPlayer();
        handlePlaybackFailure("Could not connect to Spotify — using demo playback");
      }
    } catch {
      teardownPlayer();
      startMockPlayback();
      toast.error("Could not load Spotify — using demo playback");
    }
  }, [attemptPlay, handlePlaybackFailure, startMockPlayback, teardownPlayer]);

  // Start playback (or prompt connect) 3s after the live session becomes active.
  useEffect(() => {
    if (!active) {
      wasActiveRef.current = false;
      return;
    }

    const justBecameActive = !wasActiveRef.current;
    wasActiveRef.current = true;
    if (!justBecameActive) return;

    // Fresh live session — allow the prompt again unless user permanently dismissed.
    decidedRef.current = false;
    sessionStorage.removeItem(SESSION_DISMISS_KEY);

    // Just returned from the OAuth round-trip → connect succeeded, play now.
    const fromOAuth = sessionStorage.getItem(SPOTIFY_SHOW_PICKER_KEY);
    if (fromOAuth) {
      sessionStorage.removeItem(SPOTIFY_SHOW_PICKER_KEY);
      decidedRef.current = true;
      setSpotifyConnected(true);
      void startLikedPlayback();
      return;
    }

    const t = window.setTimeout(() => {
      if (decidedRef.current) return;
      decidedRef.current = true;

      const pref = localStorage.getItem(STORAGE_KEY);
      if (pref === "dismissed") return;

      if (pref === "connected") {
        void ensureSpotifyAccessToken().then((token) => {
          if (!mountedRef.current) return;
          if (token) {
            setSpotifyConnected(true);
            void startLikedPlayback();
          } else {
            setShowPopup(true);
          }
        });
        return;
      }

      setShowPopup(true);
    }, 3000);

    return () => window.clearTimeout(t);
  }, [active, startLikedPlayback]);

  useEffect(() => {
    if (sessionComplete) {
      setShowPopup(false);
    }
  }, [sessionComplete]);

  // Mock: simulate track changes every 30s while playing.
  useEffect(() => {
    if (!useMockPlayback || !isPlaying) return;
    const id = window.setInterval(() => {
      setTrackIndex((i) => {
        const next = (i + 1) % MOCK_TRACKS.length;
        setCurrentTrack(MOCK_TRACKS[next]);
        return next;
      });
    }, 30000);
    return () => window.clearInterval(id);
  }, [useMockPlayback, isPlaying]);

  // Keep mock track display in sync when using mock mode.
  useEffect(() => {
    if (useMockPlayback) {
      setCurrentTrack(MOCK_TRACKS[trackIndex]);
    }
  }, [useMockPlayback, trackIndex]);

  const triggerMoment = (m: Exclude<Moment, null | "ended">) => {
    setMoment(m);
    window.clearTimeout(momentTimer.current);
    momentTimer.current = window.setTimeout(() => setMoment(null), 2000);
  };

  useEffect(() => {
    if (completedCount > prevCompleted.current && playerVisible) {
      triggerMoment("victory");
    }
    prevCompleted.current = completedCount;
  }, [completedCount, playerVisible]);

  useEffect(() => {
    if (
      userRank != null &&
      prevRank.current != null &&
      userRank > prevRank.current &&
      playerVisible
    ) {
      triggerMoment("overtake");
    }
    prevRank.current = userRank;
  }, [userRank, playerVisible]);

  useEffect(() => {
    if (sessionComplete && playerVisible) {
      window.clearTimeout(momentTimer.current);
      setMoment("ended");
      setIsPlaying(false);
      void playerRef.current?.pause();
      const t = window.setTimeout(() => setPlayerHidden(true), 2200);
      return () => window.clearTimeout(t);
    }
  }, [sessionComplete, playerVisible]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      // Mark unmounted so any in-flight startLikedPlayback bails after its awaits,
      // and disconnect any player/timer that already exists.
      mountedRef.current = false;
      window.clearTimeout(momentTimer.current);
      teardownPlayer();
    };
  }, [teardownPlayer]);

  const handleConnect = () => {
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

    void (async () => {
      const token = await ensureSpotifyAccessToken();
      if (token) {
        localStorage.setItem(STORAGE_KEY, "connected");
        window.dispatchEvent(new Event("questmix-spotify-change"));
        setSpotifyConnected(true);
        setShowPopup(false);
        void startLikedPlayback();
        return;
      }

      try {
        await connectSpotifyOAuth();
      } catch (err) {
        console.error(err);
        toast.error("Could not open Spotify login — try again");
      }
    })();
  };

  const handleDismiss = () => {
    sessionStorage.setItem(SESSION_DISMISS_KEY, "1");
    localStorage.setItem(STORAGE_KEY, "dismissed");
    setShowPopup(false);
  };

  const handleTogglePlay = () => {
    if (!useMockPlayback && playerRef.current) {
      void playerRef.current.togglePlay();
    } else {
      setIsPlaying((v) => !v);
    }
  };

  const handleSkipNext = () => {
    if (!useMockPlayback && playerRef.current) {
      void playerRef.current.nextTrack();
    } else {
      setTrackIndex((i) => {
        const next = (i + 1) % MOCK_TRACKS.length;
        setCurrentTrack(MOCK_TRACKS[next]);
        return next;
      });
    }
  };

  const portalTarget =
    typeof document !== "undefined"
      ? document.querySelector(".iphone-screen") ?? document.body
      : null;

  const overlay = (
    <>
      <AnimatePresence>
        {showPopup && (
          <>
            <motion.div
              key="popup-backdrop"
              className="fixed inset-0 z-[55] bg-black/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={handleDismiss}
            />
            <motion.div
              key="popup-sheet"
              className="fixed bottom-0 left-1/2 z-[60] w-full max-w-[430px] -translate-x-1/2 rounded-t-3xl bg-white px-6 pb-8 pt-7"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-gray-200" />
              <h2 className="text-xl font-bold text-black">🎵 Quest Soundtrack</h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                Connect Spotify to play your Liked Songs while you complete your quests.
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleConnect();
                }}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3.5 font-semibold text-white transition-all duration-200 ease-out active:scale-[0.98]"
                style={{ backgroundColor: SPOTIFY_GREEN }}
              >
                <SpotifyLogo className="h-5 w-5" />
                Connect Spotify
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="mt-3 w-full py-2 text-center text-sm font-medium text-gray-400 transition-all duration-200 ease-out active:scale-[0.98]"
              >
                Not now
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {playerVisible && (
          <motion.div
            key="mini-player"
            className="fixed bottom-20 left-0 right-0 z-40 mx-auto max-w-[430px] px-3"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: moment === "ended" ? 0.35 : 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: moment === "ended" ? 1.8 : 0.2, ease: "easeOut" }}
          >
            <motion.div
              className="flex items-center gap-3 rounded-2xl bg-[#1a1a2e] p-3 shadow-lg"
              animate={
                moment === "victory"
                  ? {
                      boxShadow: [
                        "0 0 0 0 rgba(29,185,84,0)",
                        "0 0 0 4px rgba(29,185,84,0.7)",
                        "0 0 0 0 rgba(29,185,84,0)",
                      ],
                    }
                  : moment === "overtake"
                    ? { x: [0, -4, 4, -4, 4, 0] }
                    : { boxShadow: "0 8px 24px rgba(0,0,0,0.25)" }
              }
              transition={{
                duration: moment === "overtake" ? 0.5 : 1,
                ease: "easeOut",
                repeat: moment === "victory" ? 1 : 0,
              }}
            >
              {currentTrack.albumArt && !useMockPlayback ? (
                <motion.img
                  src={currentTrack.albumArt}
                  alt=""
                  className="h-10 w-10 flex-shrink-0 rounded-lg object-cover"
                  animate={
                    isPlaying && !moment
                      ? { scale: [1, 1.06, 1] }
                      : moment === "overtake"
                        ? { rotate: [0, -6, 6, -6, 6, 0] }
                        : {}
                  }
                  transition={{
                    duration: moment === "overtake" ? 0.5 : 2.4,
                    repeat: moment ? 0 : Infinity,
                    ease: "easeInOut",
                  }}
                />
              ) : (
                <motion.div
                  className={`h-10 w-10 flex-shrink-0 rounded-lg bg-gradient-to-br ${LIKED_GRADIENT}`}
                  animate={
                    isPlaying && !moment
                      ? { scale: [1, 1.06, 1] }
                      : moment === "overtake"
                        ? { rotate: [0, -6, 6, -6, 6, 0] }
                        : {}
                  }
                  transition={{
                    duration: moment === "overtake" ? 0.5 : 2.4,
                    repeat: moment ? 0 : Infinity,
                    ease: "easeInOut",
                  }}
                />
              )}

              <div className="min-w-0 flex-1">
                <AnimatePresence mode="wait">
                  {moment === "victory" ? (
                    <motion.p
                      key="m-victory"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="truncate text-sm font-semibold"
                      style={{ color: SPOTIFY_GREEN }}
                    >
                      🎉 Quest Complete!
                    </motion.p>
                  ) : moment === "overtake" ? (
                    <motion.p
                      key="m-overtake"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="truncate text-sm font-semibold text-amber-400"
                    >
                      ⚡ Pick up the pace!
                    </motion.p>
                  ) : moment === "ended" ? (
                    <motion.p
                      key="m-ended"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="truncate text-sm font-medium text-gray-300"
                    >
                      Session over — great tunes!
                    </motion.p>
                  ) : (
                    <motion.div
                      key="m-track"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                    >
                      <p className="truncate text-sm font-medium text-white">
                        {currentTrack.name}
                      </p>
                      <p className="truncate text-xs text-gray-400">
                        {currentTrack.artist}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex flex-shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  className="text-white transition-transform duration-200 ease-out active:scale-90"
                >
                  {isPlaying ? (
                    <Pause size={22} fill="currentColor" />
                  ) : (
                    <Play size={22} fill="currentColor" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSkipNext}
                  aria-label="Skip to next track"
                  className="text-gray-400 transition-transform duration-200 ease-out active:scale-90"
                >
                  <SkipForward size={20} fill="currentColor" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  if (!portalTarget) return null;
  return createPortal(overlay, portalTarget);
}
