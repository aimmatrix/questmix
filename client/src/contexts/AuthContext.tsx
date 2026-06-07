// QuestMix — AuthContext.
// For the hackathon there is no login screen: the app auto-authenticates as the
// main demo user ("u1") by fetching GET /api/profile on mount. The current user
// profile is then provided app-wide so any component can read `useAuth().user`.
//
// Exposes: { user, loading, error, isAuthenticated, refresh, setUser }.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { getProfile } from "@/lib/api";
import type { Profile } from "@shared/schema";

/** The auto-authenticated demo user id. */
export const CURRENT_USER_ID = "u1";

interface AuthState {
  /** The logged-in user's profile (null while loading or on error). */
  user: Profile | null;
  loading: boolean;
  error: string | null;
  /** True once a profile has loaded. */
  isAuthenticated: boolean;
  /** Re-fetch the profile from the server. */
  refresh: () => Promise<void>;
  /** Replace the in-context profile (e.g. after an optimistic update). */
  setUser: (user: Profile | null) => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const profile = await getProfile();
      setUser(profile);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      toast.error("Failed to load your profile");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value: AuthState = {
    user,
    loading,
    error,
    isAuthenticated: !!user,
    refresh,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an <AuthProvider>");
  }
  return ctx;
}
