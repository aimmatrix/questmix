// QuestMix — Provider-agnostic LLM adapter (OpenAI-compatible Chat Completions).
// Default target is Z.ai / Orbit (GLM models), but works with any
// OpenAI-compatible endpoint (OpenAI, OpenRouter, Groq, local, …) by setting
// AI_BASE_URL / AI_API_KEY / AI_MODEL / AI_VISION_MODEL.
//
// Every caller should treat a thrown error as "fall back to a mock" — the
// feature modules (quests/validate/match/caption/chat) do exactly that, so the
// demo keeps working with no key, no network, or a flaky provider.

export interface ProviderInfo {
  configured: boolean;
  provider: string;
  model: string;
  visionModel: string;
  baseUrl: string;
}

export interface ChatOptions {
  system?: string;
  user: string;
  json?: boolean;
  temperature?: number;
  model?: string;
  maxTokens?: number;
}

export interface VisionOptions {
  system?: string;
  prompt: string;
  /** Remote image URL OR a data: URL. Exactly one of imageUrl / imageDataUrl. */
  imageUrl?: string;
  imageDataUrl?: string;
  json?: boolean;
  temperature?: number;
  model?: string;
  maxTokens?: number;
}

// ---------------------------------------------------------------------------
// Config (read lazily so .env / runtime changes are honored)
// ---------------------------------------------------------------------------
const DEFAULT_BASE_URL = "https://api.z.ai/api/paas/v4";
const DEFAULT_MODEL = "glm-4-flash";
const DEFAULT_VISION_MODEL = "glm-4v-flash";

function cfg() {
  const baseUrl = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const apiKey =
    process.env.AI_API_KEY ||
    process.env.ZAI_API_KEY ||
    process.env.ZHIPUAI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    process.env.ANTHROPIC_API_KEY ||
    "";
  const provider = process.env.AI_PROVIDER || "zai";
  const model = process.env.AI_MODEL || DEFAULT_MODEL;
  const visionModel = process.env.AI_VISION_MODEL || DEFAULT_VISION_MODEL;
  const temperature = Number(process.env.AI_TEMPERATURE ?? "0.8");
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS ?? "30000");
  return { baseUrl, apiKey, provider, model, visionModel, temperature, timeoutMs };
}

export function isAiConfigured(): boolean {
  return cfg().apiKey.length > 0;
}

export function providerInfo(): ProviderInfo {
  const c = cfg();
  return {
    configured: c.apiKey.length > 0,
    provider: c.provider,
    model: c.model,
    visionModel: c.visionModel,
    baseUrl: c.baseUrl,
  };
}

// ---------------------------------------------------------------------------
// Low-level request
// ---------------------------------------------------------------------------
interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: any;
}

async function callChatCompletions(
  messages: ChatMessage[],
  opts: { model: string; json?: boolean; temperature?: number; maxTokens?: number },
): Promise<string> {
  const c = cfg();
  if (!c.apiKey) throw new Error("AI not configured (no API key)");

  const body: Record<string, unknown> = {
    model: opts.model,
    messages,
    temperature: opts.temperature ?? c.temperature,
  };
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (opts.json) body.response_format = { type: "json_object" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), c.timeoutMs);
  try {
    const res = await fetch(`${c.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${c.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`AI provider ${res.status}: ${text.slice(0, 300)}`);
    }
    const data: any = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new Error("AI provider returned empty content");
    }
    return content;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// JSON extraction (tolerant of ```json fences and surrounding prose)
// ---------------------------------------------------------------------------
export function extractJson<T>(raw: string): T {
  let s = raw.trim();
  // strip code fences
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  // fast path
  try {
    return JSON.parse(s) as T;
  } catch {
    /* fall through to candidate scan */
  }
  // Try each {...} / [...] candidate span until one parses. This tolerates
  // leading/trailing prose AND a stray brace inside the prose before the JSON.
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== "{" && ch !== "[") continue;
    const close = ch === "{" ? "}" : "]";
    for (let j = s.lastIndexOf(close); j > i; j--) {
      if (s[j] !== close) continue;
      try {
        return JSON.parse(s.slice(i, j + 1)) as T;
      } catch {
        /* keep shrinking the span */
      }
    }
  }
  throw new Error("No parseable JSON found in model output");
}

// ---------------------------------------------------------------------------
// Public helpers
// ---------------------------------------------------------------------------
export async function chat(opts: ChatOptions): Promise<string> {
  const c = cfg();
  const messages: ChatMessage[] = [];
  if (opts.system) messages.push({ role: "system", content: opts.system });
  messages.push({ role: "user", content: opts.user });
  return callChatCompletions(messages, {
    model: opts.model ?? c.model,
    json: opts.json,
    temperature: opts.temperature,
    maxTokens: opts.maxTokens,
  });
}

export async function chatJson<T>(opts: ChatOptions): Promise<T> {
  const raw = await chat({ ...opts, json: true });
  return extractJson<T>(raw);
}

export async function vision(opts: VisionOptions): Promise<string> {
  const c = cfg();
  const url = opts.imageDataUrl || opts.imageUrl;
  if (!url) throw new Error("vision() requires imageUrl or imageDataUrl");
  const messages: ChatMessage[] = [];
  if (opts.system) messages.push({ role: "system", content: opts.system });
  messages.push({
    role: "user",
    content: [
      { type: "text", text: opts.prompt },
      { type: "image_url", image_url: { url } },
    ],
  });
  return callChatCompletions(messages, {
    model: opts.model ?? c.visionModel,
    json: opts.json,
    temperature: opts.temperature,
    maxTokens: opts.maxTokens,
  });
}

export async function visionJson<T>(opts: VisionOptions): Promise<T> {
  const raw = await vision({ ...opts, json: true });
  return extractJson<T>(raw);
}
