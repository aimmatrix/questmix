import { useState } from "react";
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Play,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

const MOCK_VIDEOS = [
  {
    id: "v1",
    author: { name: "Priya", avatar: "👩‍🎨" },
    thumbnail:
      "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=400&h=700&fit=crop",
    caption: "Wembley quest complete! Look at that arch 🏟️",
    questTitle: "Wembley Selfie",
    likes: 45,
    comments: 12,
  },
  {
    id: "v2",
    author: { name: "Kai", avatar: "🧑‍🎤" },
    thumbnail:
      "https://images.unsplash.com/photo-1504945005722-33670dcaf685?w=400&h=700&fit=crop",
    caption: "Fastest lap at TeamSport! 🏎️💨",
    questTitle: "Karting King",
    likes: 89,
    comments: 23,
  },
  {
    id: "v3",
    author: { name: "Zara", avatar: "👩‍🔬" },
    thumbnail:
      "https://images.unsplash.com/photo-1551913902-c92207136625?w=400&h=700&fit=crop",
    caption: "Shoreditch street art is unmatched 🎨",
    questTitle: "Street Art Safari",
    likes: 67,
    comments: 15,
  },
];

const CARD_HEIGHT = "calc(100dvh - 64px)";

export default function VideoFeed() {
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [bookmarked, setBookmarked] = useState<Set<string>>(new Set());

  const toggleLike = (id: string, authorName: string) => {
    setLiked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        toast("Like removed");
      } else {
        next.add(id);
        toast.success(`Liked ${authorName}'s video ❤️`);
      }
      return next;
    });
  };

  const toggleBookmark = (id: string) => {
    setBookmarked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        toast("Removed from saved");
      } else {
        next.add(id);
        toast.success("Saved to bookmarks 🔖");
      }
      return next;
    });
  };

  return (
    <div className="pb-24 bg-black">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute top-0 left-0 right-0 z-20 px-4 pt-6 pb-3 bg-gradient-to-b from-black/50 to-transparent pointer-events-none"
      >
        <h1 className="text-lg font-bold font-display text-white">Videos</h1>
        <p className="text-[10px] text-white/60">Swipe up for the next quest clip</p>
      </motion.div>

      <div
        className="overflow-y-scroll snap-y snap-mandatory scrollbar-hide"
        style={{ height: CARD_HEIGHT }}
      >
        {MOCK_VIDEOS.map((video, i) => {
          const isLiked = liked.has(video.id);
          const isBookmarked = bookmarked.has(video.id);
          const likeCount = video.likes + (isLiked ? 1 : 0);

          return (
            <motion.div
              key={video.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: i * 0.05 }}
              className="relative snap-start snap-always flex-shrink-0 w-full"
              style={{ height: CARD_HEIGHT }}
            >
              {/* Background thumbnail */}
              <img
                src={video.thumbnail}
                alt={video.questTitle}
                className="absolute inset-0 w-full h-full object-cover"
              />

              {/* Subtle top vignette */}
              <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/80" />

              {/* Play button overlay */}
              <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => toast("Video playback coming soon!")}
                  className="pointer-events-auto w-16 h-16 rounded-full bg-white/25 backdrop-blur-md flex items-center justify-center border border-white/30 shadow-lg active:scale-[0.95] transition-spring"
                  aria-label="Play video"
                >
                  <Play size={28} className="text-white ml-1" fill="white" />
                </motion.button>
              </div>

              {/* Right sidebar */}
              <div className="absolute right-3 bottom-32 z-20 flex flex-col items-center gap-5">
                <button
                  type="button"
                  onClick={() => toggleLike(video.id, video.author.name)}
                  className="flex flex-col items-center gap-1 active:scale-[0.9] transition-spring"
                >
                  <div className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center">
                    <Heart
                      size={22}
                      className={isLiked ? "text-red-500" : "text-white"}
                      fill={isLiked ? "currentColor" : "none"}
                    />
                  </div>
                  <span className="text-[11px] text-white font-semibold">{likeCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toast(`💬 ${video.comments} comments on this clip`)}
                  className="flex flex-col items-center gap-1 active:scale-[0.9] transition-spring"
                >
                  <div className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center">
                    <MessageCircle size={22} className="text-white" />
                  </div>
                  <span className="text-[11px] text-white font-semibold">{video.comments}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toast.success("Link copied to clipboard! 🔗")}
                  className="flex flex-col items-center gap-1 active:scale-[0.9] transition-spring"
                >
                  <div className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center">
                    <Share2 size={22} className="text-white" />
                  </div>
                  <span className="text-[11px] text-white font-semibold">Share</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleBookmark(video.id)}
                  className="flex flex-col items-center gap-1 active:scale-[0.9] transition-spring"
                >
                  <div className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center">
                    <Bookmark
                      size={22}
                      className={isBookmarked ? "text-[var(--qm-gold)]" : "text-white"}
                      fill={isBookmarked ? "currentColor" : "none"}
                    />
                  </div>
                  <span className="text-[11px] text-white font-semibold">Save</span>
                </button>
              </div>

              {/* Bottom overlay */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05, type: "spring", damping: 25, stiffness: 300 }}
                className="absolute bottom-0 left-0 right-0 z-20 px-4 pb-8 pt-16 bg-gradient-to-t from-black/90 via-black/50 to-transparent"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center text-base border border-white/25">
                    {video.author.avatar}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{video.author.name}</p>
                    <p className="text-[10px] text-white/70">
                      Quest: <span className="text-[var(--qm-green)]">{video.questTitle}</span>
                    </p>
                  </div>
                </div>
                <p className="text-sm text-white/95 leading-snug pr-16">{video.caption}</p>
              </motion.div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
