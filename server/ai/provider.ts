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
  /** Configured fallback provider, if any (e.g. Gemini). */
  fallback?: { provider: string; model: string; baseUrl: string } | null;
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
//
// Two providers can be configured: a PRIMARY (z.ai / any OpenAI-compatible
// endpoint via AI_*) and an optional GEMINI fallback (GEMINI_*). A request
// tries the primary first and fails over to Gemini on any error or timeout;
// only when every configured provider fails do callers drop to their
// deterministic mock.
// ---------------------------------------------------------------------------
const DEFAULT_BASE_URL = "https://api.z.ai/api/paas/v4";
const DEFAULT_MODEL = "glm-4.5-flash";
const DEFAULT_VISION_MODEL = "glm-4.5v";
const GEMINI_DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const GEMINI_DEFAULT_MODEL = "gemini-2.5-flash";

interface ProviderCfg {
  name: string;
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  visionModel: string;
  temperature: number;
  timeoutMs: number;
  // Provider-specific fields merged into every request body. Used to DISABLE
  // step-by-step "thinking": GLM-4.5 and Gemini-2.5 are reasoning models, and
  // with it on the reasoning tokens eat the small per-feature max_tokens caps
  // (caption=80, chat=220, validate=300), leaving empty/truncated content.
  extraBody?: Record<string, unknown>;
}

// Shared knobs apply to every provider in the chain.
const sharedTemperature = () => Number(process.env.AI_TEMPERATURE ?? "0.8");
const sharedTimeoutMs = () => Number(process.env.AI_TIMEOUT_MS ?? "30000");

/** Primary provider — z.ai by default, or any OpenAI-compatible endpoint. */
function primaryCfg(): ProviderCfg {
  const name = process.env.AI_PROVIDER || "zai";
  const baseUrl = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  // GLM-4.5/4.6 take a `thinking` flag; disable it so short capped completions
  // return content. Only sent for z.ai — other OpenAI-compatible providers
  // (OpenAI, OpenRouter, …) would reject an unknown field.
  const isZai = name === "zai" || /z\.ai|bigmodel|zhipu/i.test(baseUrl);
  return {
    name,
    baseUrl,
    apiKey:
      process.env.AI_API_KEY ||
      process.env.ZAI_API_KEY ||
      process.env.ZHIPU_API_KEY ||
      process.env.ZHIPUAI_API_KEY ||
      process.env.GLM_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.OPENROUTER_API_KEY ||
      process.env.ANTHROPIC_API_KEY ||
      "",
    chatModel: process.env.AI_MODEL || DEFAULT_MODEL,
    visionModel: process.env.AI_VISION_MODEL || DEFAULT_VISION_MODEL,
    temperature: sharedTemperature(),
    timeoutMs: sharedTimeoutMs(),
    extraBody: isZai ? { thinking: { type: "disabled" } } : undefined,
  };
}

/** Optional Gemini fallback via its OpenAI-compatible endpoint. */
function geminiCfg(): ProviderCfg | null {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL;
  return {
    name: "gemini",
    baseUrl: (process.env.GEMINI_BASE_URL || GEMINI_DEFAULT_BASE_URL).replace(/\/+$/, ""),
    apiKey,
    chatModel: model,
    // Gemini Flash models are multimodal — reuse the chat model for vision
    // unless GEMINI_VISION_MODEL overrides it.
    visionModel: process.env.GEMINI_VISION_MODEL || model,
    temperature: sharedTemperature(),
    timeoutMs: sharedTimeoutMs(),
    // gemini-2.5 is a thinking model; "none" stops reasoning from consuming the
    // max_tokens budget on short outputs (OpenAI-compat reasoning_effort).
    extraBody: { reasoning_effort: "none" },
  };
}

/** Ordered list of usable providers (those with a key), primary first. */
function providerChain(): ProviderCfg[] {
  const chain: ProviderCfg[] = [];
  const primary = primaryCfg();
  if (primary.apiKey) chain.push(primary);
  const gemini = geminiCfg();
  if (gemini) chain.push(gemini);
  return chain;
}

export function isAiConfigured(): boolean {
  return providerChain().length > 0;
}

export function providerInfo(): ProviderInfo {
  const chain = providerChain();
  // Show the intended primary even when no key is set (configured=false).
  const primary = chain[0] ?? primaryCfg();
  const fb = chain[1] ?? null;
  return {
    configured: chain.length > 0,
    provider: primary.name,
    model: primary.chatModel,
    visionModel: primary.visionModel,
    baseUrl: primary.baseUrl,
    fallback: fb ? { provider: fb.name, model: fb.chatModel, baseUrl: fb.baseUrl } : null,
  };
}

// ---------------------------------------------------------------------------
// Low-level request
// ---------------------------------------------------------------------------
interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: any;
}

interface CallOpts {
  kind: "chat" | "vision";
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  /** Explicit model override; honored for the primary provider only. */
  modelOverride?: string;
}

/** One attempt against a single provider. Throws on HTTP error/timeout/empty. */
async function doRequest(
  p: ProviderCfg,
  model: string,
  messages: ChatMessage[],
  opts: CallOpts,
): Promise<string> {
  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: opts.temperature ?? p.temperature,
  };
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (opts.json) body.response_format = { type: "json_object" };
  if (p.extraBody) Object.assign(body, p.extraBody);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), p.timeoutMs);
  try {
    const res = await fetch(`${p.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${p.apiKey}`,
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

/**
 * Walk the provider chain (primary → Gemini), returning the first success.
 * Throws the last error only when every configured provider fails — callers
 * treat that as "fall back to a mock".
 */
async function callChatCompletions(
  messages: ChatMessage[],
  opts: CallOpts,
): Promise<string> {
  const chain = providerChain();
  if (chain.length === 0) throw new Error("AI not configured (no API key)");

  let lastErr: unknown;
  for (let i = 0; i < chain.length; i++) {
    const p = chain[i];
    const model =
      i === 0 && opts.modelOverride
        ? opts.modelOverride
        : opts.kind === "vision"
          ? p.visionModel
          : p.chatModel;
    try {
      return await doRequest(p, model, messages, opts);
    } catch (err) {
      lastErr = err;
      const next = chain[i + 1];
      if (next) {
        console.warn(
          `[ai] provider "${p.name}" failed (${String(err).slice(0, 120)}); ` +
            `falling back to "${next.name}"`,
        );
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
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
  const messages: ChatMessage[] = [];
  if (opts.system) messages.push({ role: "system", content: opts.system });
  messages.push({ role: "user", content: opts.user });
  return callChatCompletions(messages, {
    kind: "chat",
    json: opts.json,
    temperature: opts.temperature,
    maxTokens: opts.maxTokens,
    modelOverride: opts.model,
  });
}

export async function chatJson<T>(opts: ChatOptions): Promise<T> {
  const raw = await chat({ ...opts, json: true });
  return extractJson<T>(raw);
}

export async function vision(opts: VisionOptions): Promise<string> {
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
    kind: "vision",
    json: opts.json,
    temperature: opts.temperature,
    maxTokens: opts.maxTokens,
    modelOverride: opts.model,
  });
}

export async function visionJson<T>(opts: VisionOptions): Promise<T> {
  const raw = await vision({ ...opts, json: true });
  return extractJson<T>(raw);
}
