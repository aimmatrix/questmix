// QuestMix — useProfile hook.
// Thin wrapper over AuthContext so pages get the current user's profile plus an
// updateProfile mutation that persists and updates the shared context.
import { useCallback } from "react";
import { toast } from "sonner";
import { updateProfile as apiUpdateProfile } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import type { UpdateProfileRequest } from "@shared/schema";

export function useProfile() {
  const { user, loading, error, setUser, refresh } = useAuth();

  const updateProfile = useCallback(
    async (data: UpdateProfileRequest) => {
      try {
        const updated = await apiUpdateProfile(data);
        setUser(updated);
        toast.success("Profile updated");
        return updated;
      } catch (err) {
        toast.error("Failed to update profile");
        throw err;
      }
    },
    [setUser],
  );

  return { profile: user, loading, error, updateProfile, refetch: refresh };
}
