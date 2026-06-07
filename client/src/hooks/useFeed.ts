// QuestMix — useFeed hook (The Mix community feed).
// Loads the enriched feed and exposes optimistic addPost + likePost mutations.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getFeed, createPost, likePost as apiLikePost } from "@/lib/api";
import type { FeedPost, CreatePostRequest } from "@shared/schema";

export function useFeed() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPosts(await getFeed());
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load the feed");
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const addPost = useCallback(async (data: CreatePostRequest) => {
    try {
      const post = await createPost(data);
      setPosts((prev) => [post, ...prev]);
      return post;
    } catch (err) {
      toast.error("Failed to publish post");
      throw err;
    }
  }, []);

  const likePost = useCallback(async (postId: string) => {
    try {
      const res = await apiLikePost(postId);
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, likes: res.likes } : p)));
      return res;
    } catch (err) {
      toast.error("Failed to like post");
      throw err;
    }
  }, []);

  return { posts, loading, error, refetch, addPost, likePost };
}
