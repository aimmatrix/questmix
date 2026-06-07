import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  exchangeCodeForToken,
  saveTokenResponse,
  SPOTIFY_CODE_VERIFIER_KEY,
  SPOTIFY_OAUTH_RETURN_KEY,
  SPOTIFY_SCOPES,
  SPOTIFY_SHOW_PICKER_KEY,
  SPOTIFY_STATE_KEY,
} from "@/lib/spotify";

const STORAGE_KEY = "questmix_spotify_choice";

export default function SpotifyCallback() {
  const [, setLocation] = useLocation();
  const [message, setMessage] = useState("Connecting to Spotify...");
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const returnPath =
      sessionStorage.getItem(SPOTIFY_OAUTH_RETURN_KEY) || "/live-quest";

    // Every exit path clears the one-shot OAuth artifacts so a stale verifier or
    // state can never poison a later attempt.
    const finish = (path: string) => {
      sessionStorage.removeItem(SPOTIFY_OAUTH_RETURN_KEY);
      sessionStorage.removeItem(SPOTIFY_CODE_VERIFIER_KEY);
      sessionStorage.removeItem(SPOTIFY_STATE_KEY);
      setLocation(path);
    };

    const run = async () => {
      const query = new URLSearchParams(window.location.search);
      const error = query.get("error");

      if (error) {
        toast.error(
          error === "access_denied"
            ? "Spotify authorization was cancelled"
            : `Spotify authorization failed: ${error}`
        );
        finish(returnPath);
        return;
      }

      const code = query.get("code");
      if (!code) {
        finish(returnPath);
        return;
      }

      // CSRF check: the state we sent must come back unchanged. Only enforced
      // when a state was stored (lenient across upgrades / direct hits).
      const returnedState = query.get("state");
      const expectedState = sessionStorage.getItem(SPOTIFY_STATE_KEY);
      sessionStorage.removeItem(SPOTIFY_STATE_KEY);
      if (expectedState && returnedState !== expectedState) {
        toast.error("Spotify login could not be verified — please try again");
        finish(returnPath);
        return;
      }

      const codeVerifier = sessionStorage.getItem(SPOTIFY_CODE_VERIFIER_KEY);
      sessionStorage.removeItem(SPOTIFY_CODE_VERIFIER_KEY);

      if (!codeVerifier) {
        toast.error("Spotify session expired — please try connecting again");
        finish(returnPath);
        return;
      }

      try {
        setMessage("Finishing Spotify connection...");
        const tokens = await exchangeCodeForToken(code, codeVerifier);
        saveTokenResponse(tokens, SPOTIFY_SCOPES);
        localStorage.setItem(STORAGE_KEY, "connected");
        sessionStorage.setItem(SPOTIFY_SHOW_PICKER_KEY, "1");
        window.dispatchEvent(new Event("questmix-spotify-change"));
      } catch (err) {
        console.error(err);
        toast.error("Could not connect to Spotify — check your app settings");
        finish(returnPath);
        return;
      }

      finish(returnPath);
    };

    void run();
  }, [setLocation]);

  return (
    <div className="flex h-screen items-center justify-center bg-white">
      <p className="text-sm text-gray-500">{message}</p>
    </div>
  );
}
