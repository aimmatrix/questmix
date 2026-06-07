export const SPOTIFY_TOKEN_KEY = "spotify_access_token";
export const SPOTIFY_TOKEN_EXPIRY_KEY = "spotify_token_expiry";
export const SPOTIFY_REFRESH_TOKEN_KEY = "spotify_refresh_token";
export const SPOTIFY_TOKEN_SCOPE_KEY = "spotify_token_scope";
export const SPOTIFY_CODE_VERIFIER_KEY = "spotify_code_verifier";
export const SPOTIFY_STATE_KEY = "spotify_oauth_state";
export const SPOTIFY_SHOW_PICKER_KEY = "questmix_spotify_show_picker";
export const SPOTIFY_OAUTH_RETURN_KEY = "questmix_spotify_oauth_return";

const SPOTIFY_CALLBACK_PATH = "/spotify-callback";

// `import.meta.env` is only defined under Vite; read it defensively so this
// module can also be imported by plain Node (unit tests under tsx) without
// throwing at load time.
const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

// No hard-coded fallback: an empty value keeps the "Spotify is not configured"
// guards live, so a fork without VITE_SPOTIFY_CLIENT_ID sees an actionable error
// instead of Spotify's opaque INVALID_CLIENT page. The demo id lives in the
// gitignored .env (see .env.example).
export const SPOTIFY_CLIENT_ID = ENV.VITE_SPOTIFY_CLIENT_ID || "";

// ---------------------------------------------------------------------------
// Redirect URI / loopback handling
//
// Since 2025, Spotify REJECTS the `localhost` alias as a redirect URI — only the
// explicit loopback IPs (http://127.0.0.1, http://[::1]) are accepted over HTTP,
// plus any https origin. The whole OAuth round-trip must run on a Spotify-
// accepted host because the PKCE code-verifier lives in sessionStorage, which is
// per-origin. We canonicalize every loopback alias (`localhost`, `[::1]`) to the
// single 127.0.0.1 we register, at app startup (see ensureSpotifyCompatibleHost)
// and everywhere the redirect URI is built.
// Ref: https://developer.spotify.com/documentation/web-api/concepts/redirect_uri
// ---------------------------------------------------------------------------

const CANONICAL_LOOPBACK = "127.0.0.1";

function isLoopbackHost(hostname: string): boolean {
  return hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
}

/** Hostnames that are valid loopback but not the single one we register, so we
 *  rewrite them to 127.0.0.1 to keep a single dashboard entry. */
function isLoopbackAlias(hostname: string): boolean {
  return hostname === "localhost" || hostname === "[::1]" || hostname === "::1";
}

/** If `href` is on a loopback alias (`localhost`/`[::1]`), return the equivalent
 *  URL on 127.0.0.1 (preserving port, path, query and hash); otherwise null.
 *  Pure. */
export function loopbackEquivalent(href: string): string | null {
  try {
    const url = new URL(href);
    if (isLoopbackAlias(url.hostname)) {
      url.hostname = CANONICAL_LOOPBACK;
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/** Whether an origin is usable as a Spotify redirect URI: any https origin, or
 *  an http loopback IP. The `localhost` alias is intentionally invalid. Pure. */
export function isOriginValidForSpotify(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol === "https:") return true;
    if (url.protocol === "http:") return isLoopbackHost(url.hostname);
    return false;
  } catch {
    return false;
  }
}

/** Build the redirect URI for an origin, canonicalizing loopback aliases to the
 *  127.0.0.1 loopback Spotify accepts. Pure. */
export function redirectUriForOrigin(origin: string): string {
  try {
    const url = new URL(origin);
    if (isLoopbackAlias(url.hostname)) url.hostname = CANONICAL_LOOPBACK;
    return `${url.origin}${SPOTIFY_CALLBACK_PATH}`;
  } catch {
    return `${origin}${SPOTIFY_CALLBACK_PATH}`;
  }
}

/** Human-facing hint of where to open the app so Spotify OAuth can succeed, used
 *  when the current origin is not Spotify-valid (e.g. plain-http on a LAN IP). */
export function spotifyRedirectHint(): string {
  if (typeof window === "undefined") return "http://127.0.0.1:3000";
  const port = window.location.port || "3000";
  return `http://${CANONICAL_LOOPBACK}:${port}`;
}

/** Run once at startup: relocate off the `localhost` alias to 127.0.0.1 so the
 *  Spotify OAuth flow works no matter which dev URL was opened. No-op on
 *  127.0.0.1, https deploys, or any non-localhost host. Returns true if it
 *  triggered a navigation (caller should skip rendering). */
export function ensureSpotifyCompatibleHost(): boolean {
  if (typeof window === "undefined") return false;
  const replacement = loopbackEquivalent(window.location.href);
  if (replacement) {
    window.location.replace(replacement);
    return true;
  }
  return false;
}

/** Redirect URI for the current page (browser) or env/default (SSR). Always a
 *  Spotify-accepted host. Must match exactly what is registered in the Spotify
 *  Developer Dashboard. */
export function getSpotifyRedirectUri(): string {
  if (typeof window !== "undefined") {
    return redirectUriForOrigin(window.location.origin);
  }
  return ENV.VITE_SPOTIFY_REDIRECT_URI || "http://127.0.0.1:3000/spotify-callback";
}

/** True when the current origin can complete Spotify OAuth (https or an http
 *  loopback IP). Drives the "open on 127.0.0.1" hint in the UI. */
export function isSpotifyRedirectOriginValid(): boolean {
  if (typeof window === "undefined") return false;
  return isOriginValidForSpotify(window.location.origin);
}

const SPOTIFY_REQUIRED_SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-modify-playback-state",
  "user-read-playback-state",
  // Read the user's "Liked Songs" (saved tracks) so we can play them directly.
  // Adding this scope invalidates older tokens for library reads — a token minted
  // before this scope existed returns 403 from /v1/me/tracks, which the player
  // treats as "reconnect needed".
  "user-library-read",
];

export const SPOTIFY_SCOPES = SPOTIFY_REQUIRED_SCOPES.join(" ");

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
}

function generateRandomString(length: number): string {
  const charset =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (x) => charset[x % charset.length]).join("");
}

async function generateCodeChallenge(codeVerifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier)
  );
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export function clearSpotifyTokens(): void {
  localStorage.removeItem(SPOTIFY_TOKEN_KEY);
  localStorage.removeItem(SPOTIFY_TOKEN_EXPIRY_KEY);
  localStorage.removeItem(SPOTIFY_REFRESH_TOKEN_KEY);
  localStorage.removeItem(SPOTIFY_TOKEN_SCOPE_KEY);
}

export function spotifyScopesSatisfyRequired(scope: string | null | undefined): boolean {
  if (!scope) return false;
  const granted = new Set(scope.split(/\s+/).filter(Boolean));
  return SPOTIFY_REQUIRED_SCOPES.every((required) => granted.has(required));
}

export function saveTokenResponse(
  data: SpotifyTokenResponse,
  fallbackScope?: string
): void {
  localStorage.setItem(SPOTIFY_TOKEN_KEY, data.access_token);
  localStorage.setItem(
    SPOTIFY_TOKEN_EXPIRY_KEY,
    String(Date.now() + data.expires_in * 1000)
  );
  if (data.refresh_token) {
    localStorage.setItem(SPOTIFY_REFRESH_TOKEN_KEY, data.refresh_token);
  }
  const scope = data.scope ?? fallbackScope;
  if (scope) {
    localStorage.setItem(SPOTIFY_TOKEN_SCOPE_KEY, scope);
  }
}

/** @deprecated Use saveTokenResponse — kept for compatibility */
export function saveAccessToken(accessToken: string, expiresInSeconds: number): void {
  saveTokenResponse({
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: expiresInSeconds,
  });
}

// Refresh ~30s early so a token that is technically still valid but about to
// expire mid-SDK-load doesn't sail through and then 401 once playback starts.
const TOKEN_EXPIRY_SKEW_MS = 30_000;

export function getValidAccessToken(): string | null {
  const token = localStorage.getItem(SPOTIFY_TOKEN_KEY);
  const expiry = localStorage.getItem(SPOTIFY_TOKEN_EXPIRY_KEY);
  if (!token || !expiry) return null;
  if (Date.now() >= Number(expiry) - TOKEN_EXPIRY_SKEW_MS) return null;
  if (!spotifyScopesSatisfyRequired(localStorage.getItem(SPOTIFY_TOKEN_SCOPE_KEY))) {
    return null;
  }
  return token;
}

export async function refreshSpotifyAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem(SPOTIFY_REFRESH_TOKEN_KEY);
  if (!refreshToken) return null;

  let response: Response;
  try {
    response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: SPOTIFY_CLIENT_ID,
      }),
    });
  } catch {
    // Network/offline error: keep the refresh token (it may still be valid) and
    // signal "no token right now" so callers fall back to demo playback.
    return null;
  }

  if (!response.ok) {
    clearSpotifyTokens();
    return null;
  }

  const data = (await response.json()) as SpotifyTokenResponse;
  saveTokenResponse(data);
  if (!spotifyScopesSatisfyRequired(localStorage.getItem(SPOTIFY_TOKEN_SCOPE_KEY))) {
    clearSpotifyTokens();
    return null;
  }
  return data.access_token;
}

/** Returns a valid token, refreshing silently when possible. */
export async function ensureSpotifyAccessToken(): Promise<string | null> {
  const existing = getValidAccessToken();
  if (existing) return existing;
  return refreshSpotifyAccessToken();
}

export async function exchangeCodeForToken(
  code: string,
  codeVerifier: string
): Promise<SpotifyTokenResponse> {
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: getSpotifyRedirectUri(),
      client_id: SPOTIFY_CLIENT_ID,
      code_verifier: codeVerifier,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Spotify token exchange failed (${response.status}): ${body}`);
  }

  return response.json() as Promise<SpotifyTokenResponse>;
}

export async function connectSpotifyOAuth(): Promise<void> {
  if (!SPOTIFY_CLIENT_ID) {
    throw new Error("Missing VITE_SPOTIFY_CLIENT_ID");
  }

  // Final safety net: never start OAuth from the forbidden `localhost` alias —
  // relocate to 127.0.0.1 (carrying the current path) so the retry succeeds.
  const replacement = loopbackEquivalent(window.location.href);
  if (replacement) {
    window.location.replace(replacement);
    return;
  }

  // PKCE needs Web Crypto, which browsers expose only in secure contexts
  // (https or http://127.0.0.1). Fail with a clear message instead of a raw
  // "cannot read properties of undefined" from crypto.subtle.
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      "Spotify login requires a secure context — open QuestMix on https or http://127.0.0.1"
    );
  }

  const returnPath = `${window.location.pathname}${window.location.search}`;
  sessionStorage.setItem(SPOTIFY_OAUTH_RETURN_KEY, returnPath || "/live-quest");

  const codeVerifier = generateRandomString(64);
  sessionStorage.setItem(SPOTIFY_CODE_VERIFIER_KEY, codeVerifier);
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const state = generateRandomString(16);
  sessionStorage.setItem(SPOTIFY_STATE_KEY, state);

  const authUrl = new URL("https://accounts.spotify.com/authorize");
  authUrl.search = new URLSearchParams({
    client_id: SPOTIFY_CLIENT_ID,
    response_type: "code",
    redirect_uri: getSpotifyRedirectUri(),
    scope: SPOTIFY_SCOPES,
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
    state,
    show_dialog: "true",
  }).toString();

  window.location.assign(authUrl.toString());
}

const SDK_SRC = "https://sdk.scdn.co/spotify-player.js";
const SDK_LOAD_TIMEOUT_MS = 15_000;

let sdkLoadPromise: Promise<void> | null = null;

export function loadSpotifySDK(): Promise<void> {
  if (window.Spotify?.Player) {
    return Promise.resolve();
  }
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise((resolve, reject) => {
    let settled = false;
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SDK_SRC}"]`
    );

    // Bound the wait: if the SDK script is blocked (ad-blocker, offline, CSP) the
    // ready callback may never fire — reject so callers fall back to demo mode
    // instead of hanging forever.
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      sdkLoadPromise = null;
      reject(new Error("Spotify Web Playback SDK load timed out"));
    }, SDK_LOAD_TIMEOUT_MS);

    const onReady = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    window.onSpotifyWebPlaybackSDKReady = onReady;

    // If the SDK already loaded and fired its ready callback before this promise
    // was created, window.Spotify is set — resolve immediately.
    if (window.Spotify?.Player) {
      onReady();
      return;
    }

    if (existing) {
      // Script tag exists (from a prior attempt); just wait for onReady/timeout.
      return;
    }

    const script = document.createElement("script");
    script.src = SDK_SRC;
    script.async = true;
    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      sdkLoadPromise = null;
      script.remove(); // let a future attempt take the fresh-load path
      reject(new Error("Failed to load Spotify Web Playback SDK"));
    };
    document.body.appendChild(script);
  });

  return sdkLoadPromise;
}

/** HTTP status that signals the access token is missing a required scope (e.g. a
 *  token minted before `user-library-read` was added). */
export const SPOTIFY_INSUFFICIENT_SCOPE = 403;

export interface LikedSongsResult {
  /** Spotify track URIs (spotify:track:...) from the user's Liked Songs. */
  uris: string[];
  /** HTTP status of the underlying request (200 on success). */
  status: number;
}

/** Fetch the first `limit` (max 50 per request) of the user's Liked Songs as
 *  track URIs. Returns the HTTP status so callers can distinguish "no liked
 *  songs" (200 + empty) from "token lacks user-library-read" (403) from auth
 *  failure (401). Never throws on HTTP errors — only on network failure. */
export async function getLikedTrackUris(
  token: string,
  limit = 50
): Promise<LikedSongsResult> {
  const res = await fetch(
    `https://api.spotify.com/v1/me/tracks?limit=${Math.min(limit, 50)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return { uris: [], status: res.status };
  const data = (await res.json()) as {
    items?: { track?: { uri?: string } | null }[];
  };
  const uris = (data.items ?? [])
    .map((i) => i.track?.uri)
    .filter((u): u is string => typeof u === "string" && u.startsWith("spotify:track:"));
  return { uris, status: res.status };
}

/** Start playback of an explicit list of track URIs on the given SDK device.
 *  Unlike a `context_uri` (playlist), playing the user's own saved track URIs is
 *  not subject to the editorial-playlist API restrictions that 404 for dev-mode
 *  apps — so this is the reliable way to play someone's Liked Songs. */
export async function playTracks(
  deviceId: string,
  uris: string[],
  token: string
): Promise<Response> {
  return fetch(`https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    // Spotify accepts up to 100 uris; we send <=50. No `offset` — the array is
    // pre-shuffled by the caller, so position 0 is already a random starting song.
    body: JSON.stringify({ uris: uris.slice(0, 100) }),
  });
}
