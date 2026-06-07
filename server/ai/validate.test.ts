import assert from "node:assert/strict";
import { validateProof } from "./validate";
import type { Quest } from "@shared/schema";

const quest: Quest = {
  id: "q-test",
  title: "Tower Bridge Crossing",
  description: "Walk across Tower Bridge and capture a creative angle showing both towers.",
  category: "explore",
  tier: "gold",
  points: 75,
  location: "Tower Bridge, London",
  proof: "photo",
  status: "active",
  icon: "map",
};

async function runsVisionWithGlmApiKey() {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };
  let requestedBody: any;

  process.env.GLM_API_KEY = "test-glm-key";
  delete process.env.AI_API_KEY;
  delete process.env.ZAI_API_KEY;
  delete process.env.ZHIPU_API_KEY;
  delete process.env.ZHIPUAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;

  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    requestedBody = JSON.parse(String(init?.body));
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                valid: true,
                confidence: 91,
                reason: "The image shows Tower Bridge towers from the walkway.",
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const result = await validateProof({
      quest,
      imageDataUrl: "data:image/png;base64,AAAA",
    });

    assert.equal(result.source, "ai");
    assert.equal(result.confidence, 91);
    assert.equal(result.reason, "The image shows Tower Bridge towers from the walkway.");
    assert.equal(requestedBody.model, "glm-4.5v");
    assert.equal(requestedBody.messages[1].content[1].image_url.url, "data:image/png;base64,AAAA");
  } finally {
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
  }
}

async function rejectsMismatchedTheme() {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };

  process.env.GLM_API_KEY = "test-glm-key";
  delete process.env.AI_API_KEY;
  delete process.env.ZAI_API_KEY;
  delete process.env.ZHIPU_API_KEY;
  delete process.env.ZHIPUAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;

  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                valid: false,
                confidence: 18,
                reason: "The image shows a pizza, not Tower Bridge or an explore landmark.",
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as typeof fetch;

  try {
    const result = await validateProof({
      quest,
      imageDataUrl: "data:image/png;base64,BBBB",
    });

    assert.equal(result.source, "ai");
    assert.equal(result.valid, false);
    assert.equal(result.confidence, 18);
    assert.match(result.reason, /pizza|theme|Tower Bridge/i);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
  }
}

await runsVisionWithGlmApiKey();
await rejectsMismatchedTheme();
