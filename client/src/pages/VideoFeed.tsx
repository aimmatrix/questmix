import { useState } from "react";
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Camera,
  Disc3,
  Plus,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

const MOCK_VIDEOS = [
  {
    id: "v1",
    author: { name: "priya.creates", handle: "@priya.creates", avatar: "👩‍🎨" },
    gradient: "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)",
    thumbnail:
      "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=400&h=700&fit=crop",
    caption: "Wembley quest complete! Look at that arch 🏟️",
    timestamp: "6h",
    likes: 45,
    comments: 12,
    bookmarks: 8,
  },
  {
    id: "v2",
    author: { name: "kai.runs", handle: "@kai.runs", avatar: "🧑‍🎤" },
    gradient: "linear-gradient(135deg, #2d1b69 0%, #11998e 100%)",
    thumbnail:
      "https://images.unsplash.com/photo-1504945005722-33670dcaf685?w=400&h=700&fit=crop",
    caption: "Fastest lap at TeamSport! 🏎️💨",
    timestamp: "3h",
    likes: 89,
    comments: 23,
    bookmarks: 15,
  },
  {
    id: "v3",
    author: { name: "zara_vibes", handle: "@zara_vibes", avatar: "👩‍🔬" },
    gradient: "linear-gradient(135deg, #434343 0%, #000000 100%)",
    thumbnail:
      "https://images.unsplash.com/photo-1551913902-c92207136625?w=400&h=700&fit=crop",
    caption: "Shoreditch street art is unmatched 🎨",
    timestamp: "1d",
    likes: 67,
    comments: 15,
    bookmarks: 11,
  },
];

const CARD_HEIGHT = "100dvh";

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
    <div className="bg-black min-h-screen">
      {/* Camera button top-right */}
      <button
        type="button"
        onClick={() => toast("Camera coming soon!")}
        className="fixed top-6 right-4 z-30 w-10 h-10 rounded-full bg-black/30 flex items-center justify-center active:scale-[0.97] transition-all duration-200 ease-out"
        style={{ marginTop: "env(safe-area-inset-top)" }}
      >
        <Camera size={20} className="text-white" />
      </button>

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
              {/* Video frame */}
              <div
                className="absolute inset-0"
                style={{ background: video.gradient }}
              >
                <img
                  src={video.thumbnail}
                  alt={video.caption}
                  className="w-full h-full object-cover opacity-60"
                />
              </div>

              <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/70" />

              {/* Right side actions */}
              <div className="absolute right-4 bottom-1/3 z-20 flex flex-col items-center gap-5">
                {/* Avatar with follow badge */}
                <button
                  type="button"
                  onClick={() => toast(`Follow ${video.author.name}?`)}
                  className="relative active:scale-[0.9] transition-all duration-200 ease-out"
                >
                  <div className="w-11 h-11 rounded-full border-2 border-white bg-white/20 flex items-center justify-center text-lg">
                    {video.author.avatar}
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#22C55E] flex items-center justify-center border-2 border-black">
                    <Plus size={12} className="text-white" strokeWidth={3} />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => toggleLike(video.id, video.author.name)}
                  className="flex flex-col items-center gap-1 active:scale-[0.9] transition-all duration-200 ease-out"
                >
                  <Heart
                    size={28}
                    className="text-white"
                    fill={isLiked ? "#EF4444" : "none"}
                    color={isLiked ? "#EF4444" : "white"}
                  />
                  <span className="text-white text-xs font-medium">{likeCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toast(`💬 ${video.comments} comments`)}
                  className="flex flex-col items-center gap-1 active:scale-[0.9] transition-all duration-200 ease-out"
                >
                  <MessageCircle size={28} className="text-white" />
                  <span className="text-white text-xs font-medium">{video.comments}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleBookmark(video.id)}
                  className="flex flex-col items-center gap-1 active:scale-[0.9] transition-all duration-200 ease-out"
                >
                  <Bookmark
                    size={28}
                    className="text-white"
                    fill={isBookmarked ? "white" : "none"}
                  />
                  <span className="text-white text-xs font-medium">
                    {video.bookmarks + (isBookmarked ? 1 : 0)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toast.success("Link copied!")}
                  className="flex flex-col items-center gap-1 active:scale-[0.9] transition-all duration-200 ease-out"
                >
                  <Share2 size={28} className="text-white" />
                  <span className="text-white text-xs font-medium">Share</span>
                </button>
              </div>

              {/* Bottom-left overlay */}
              <div className="absolute bottom-24 left-4 right-20 z-20">
                <p className="font-bold text-white text-base">{video.author.name}</p>
                <p className="text-sm text-white/70 mt-0.5">
                  {video.author.handle} · {video.timestamp}
                </p>
                <p className="text-sm text-white mt-2 line-clamp-2 leading-snug">
                  {video.caption}
                </p>
              </div>

              {/* Music disc bottom-right */}
              <div className="absolute bottom-24 right-4 z-20">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                  className="w-10 h-10 rounded-full bg-white/20 border border-white/30 flex items-center justify-center backdrop-blur-sm"
                >
                  <Disc3 size={20} className="text-white" />
                </motion.div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
