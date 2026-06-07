// Pure-logic tests for the Spotify redirect-URI / loopback handling.
// Run with:  pnpm test
//
// These guard the rule that broke Spotify login: Spotify rejects the `localhost`
// alias as a redirect URI — only 127.0.0.1 / [::1] (http) or any https origin
// are accepted. We must coerce localhost -> 127.0.0.1 everywhere.

import { describe, expect, it } from "vitest";
import {
  loopbackEquivalent,
  isOriginValidForSpotify,
  redirectUriForOrigin,
  spotifyScopesSatisfyRequired,
} from "./spotify";

describe("Spotify redirect URI helpers", () => {
  it("converts loopback aliases to 127.0.0.1 while preserving the URL shape", () => {
    expect(loopbackEquivalent("http://localhost:3000/live-quest?a=1#x")).toBe(
      "http://127.0.0.1:3000/live-quest?a=1#x",
    );
    expect(loopbackEquivalent("http://localhost:3000/")).toBe("http://127.0.0.1:3000/");
    expect(loopbackEquivalent("http://[::1]:3000/x")).toBe("http://127.0.0.1:3000/x");
    expect(loopbackEquivalent("http://127.0.0.1:3000/x")).toBeNull();
    expect(loopbackEquivalent("https://app.example.com/x")).toBeNull();
    expect(loopbackEquivalent("not a url")).toBeNull();
  });

  it("emits a Spotify-accepted callback URL", () => {
    expect(redirectUriForOrigin("http://localhost:3000")).toBe(
      "http://127.0.0.1:3000/spotify-callback",
    );
    expect(redirectUriForOrigin("http://127.0.0.1:3000")).toBe(
      "http://127.0.0.1:3000/spotify-callback",
    );
    expect(redirectUriForOrigin("https://x.manusvm.computer")).toBe(
      "https://x.manusvm.computer/spotify-callback",
    );
  });

  it("accepts only https or http loopback origins", () => {
    expect(isOriginValidForSpotify("http://localhost:3000")).toBe(false);
    expect(isOriginValidForSpotify("http://127.0.0.1:3000")).toBe(true);
    expect(isOriginValidForSpotify("http://[::1]:3000")).toBe(true);
    expect(isOriginValidForSpotify("https://app.example.com")).toBe(true);
    expect(isOriginValidForSpotify("http://192.168.1.5:3000")).toBe(false);
    expect(isOriginValidForSpotify("garbage")).toBe(false);
  });

  it("rejects stale tokens missing the Liked Songs scope", () => {
    expect(
      spotifyScopesSatisfyRequired(
        "streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state user-library-read",
      ),
    ).toBe(true);
    expect(
      spotifyScopesSatisfyRequired(
        "streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state",
      ),
    ).toBe(false);
    expect(spotifyScopesSatisfyRequired(null)).toBe(false);
  });
});
