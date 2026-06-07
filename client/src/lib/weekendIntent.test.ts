import { describe, expect, it } from "vitest";
import { shouldAutoFindWeekendEvents } from "./weekendIntent";

const matchingMessages = [
  "What should we do this weekend?",
  "What are we doing this week?",
  "plans this weekend?",
  "Anything happening Saturday?",
  "what's on this weekend",
  "Any events on Sunday for us?",
  "Ideas for this weekend in London?",
];

const nonMatchingMessages = [
  "",
  "what should we eat tonight?",
  "I am busy this weekend",
  "Saturday was fun",
  "find an activity",
  "what should we do next week?",
];

describe("shouldAutoFindWeekendEvents", () => {
  it("matches weekend planning prompts", () => {
    for (const message of matchingMessages) {
      expect(shouldAutoFindWeekendEvents(message), `Expected to match: ${message}`).toBe(true);
    }
  });

  it("ignores messages without a planning intent", () => {
    for (const message of nonMatchingMessages) {
      expect(shouldAutoFindWeekendEvents(message), `Expected not to match: ${message}`).toBe(false);
    }
  });
});
