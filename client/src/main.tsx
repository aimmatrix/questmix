import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { ensureSpotifyCompatibleHost } from "./lib/spotify";

// Spotify OAuth rejects the `localhost` alias as a redirect URI. Relocate to the
// 127.0.0.1 equivalent BEFORE mounting so the connect flow works no matter which
// dev URL was opened. No-op on 127.0.0.1, https deploys, or any other host.
if (!ensureSpotifyCompatibleHost()) {
  createRoot(document.getElementById("root")!).render(<App />);
}
