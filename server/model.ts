/**
 * Live model layer for the studio pipeline.
 *
 * The deterministic lexicon in `generator.ts` stays as the offline fallback. When a
 * provider key is configured, the creative core (character bible + three scripts) is
 * written by a real model, then handed to the same assembly stage so editor cuts,
 * scheduling and QA keep their shape.
 */

import { assemblePackage, type ContentPackage, type Script } from "./generator";

export type Provider = "openai" | "anthropic" | "openrouter" | "groq" | "google";

export type EnginePrefs = { provider?: string | null; model?: string | null };
export type KeyStore = Partial<Record<Provider, string>>;

type EngineConfig = {
  provider: Provider;
  key: string;
  model: string;
  baseUrl: string;
  keySource: "session" | "server";
};

const LABELS: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  openrouter: "OpenRouter",
  groq: "Groq",
  google: "Google AI",
};

const DEFAULTS: Record<Provider, { model: string; baseUrl: string }> = {
  openai: { model: "gpt-4.1", baseUrl: "https://api.openai.com/v1" },
  anthropic: { model: "claude-sonnet-4-5", baseUrl: "https://api.anthropic.com/v1" },
  openrouter: { model: "anthropic/claude-sonnet-4.5", baseUrl: "https://openrouter.ai/api/v1" },
  groq: { model: "llama-3.3-70b-versatile", baseUrl: "https://api.groq.com/openai/v1" },
  google: { model: "gemini-2.5-flash", baseUrl: "https://generativelanguage.googleapis.com/v1beta" },
};

export const PROVIDERS = Object.keys(DEFAULTS) as Provider[];

export function isProvider(value: unknown): value is Provider {
  return typeof value === "string" && (PROVIDERS as string[]).includes(value);
}

export function providerLabel(provider: Provider) {
  return LABELS[provider];
}

export function defaultModel(provider: Provider) {
  return DEFAULTS[provider].model;
}

/** Provider keys can arrive from the server environment, one per vendor. */
function envKey(provider: Provider): string | null {
  const named: Record<Provider, string | undefined> = {
    openai: process.env.OPENAI_API_KEY,
    anthropic: process.env.ANTHROPIC_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
    groq: process.env.GROQ_API_KEY,
    google: process.env.GEMINI_API_KEY,
  };
  const key = process.env.MODEL_API_KEY || named[provider] || "";
  return key.trim() || null;
}

function envProvider(): Provider | null {
  const explicit = process.env.MODEL_PROVIDER;
  if (isProvider(explicit)) return explicit;
  return PROVIDERS.find((p) => !!envKey(p)) ?? null;
}

/**
 * A workspace stores the provider and model it prefers. The key itself never touches
 * the database: it comes from the signed-in session, then the server environment.
 */
export function resolveConfig(prefs?: EnginePrefs | null, keys?: KeyStore | null): EngineConfig | null {
  const wanted = isProvider(prefs?.provider) ? prefs.provider : null;
  const provider = wanted ?? envProvider();
  if (!provider) return null;

  const sessionKey = keys?.[provider]?.trim();
  const serverKey = envKey(provider);
  const key = sessionKey || serverKey;
  if (!key) return null;

  const fallback = DEFAULTS[provider];
  return {
    provider,
    key,
    model: prefs?.model?.trim() || (wanted ? fallback.model : process.env.MODEL_NAME || fallback.model),
    baseUrl: (process.env.MODEL_BASE_URL || fallback.baseUrl).replace(/\/$/, ""),
    keySource: sessionKey ? "session" : "server",
  };
}

export function engineStatus(prefs?: EnginePrefs | null, keys?: KeyStore | null) {
  const cfg = resolveConfig(prefs, keys);
  const wanted = isProvider(prefs?.provider) ? prefs.provider : null;
  const connected = PROVIDERS.filter((p) => !!keys?.[p]?.trim() || !!envKey(p));
  if (!cfg) {
    return {
      mode: "local" as const,
      provider: wanted,
      model: prefs?.model?.trim() || null,
      source: null,
      keyHint: null,
      connected,
      note: wanted
        ? `This studio is set to ${LABELS[wanted]}, but no ${LABELS[wanted]} key is connected.`
        : "Deterministic studio engine — no provider key configured.",
    };
  }
  return {
    mode: "model" as const,
    provider: cfg.provider,
    model: cfg.model,
    source: cfg.keySource,
    keyHint: cfg.key.length > 4 ? `…${cfg.key.slice(-4)}` : null,
    connected,
    note: "Scripts are written by a live model, then assembled by the studio pipeline.",
  };
}

export function modelEnabled(prefs?: EnginePrefs | null, keys?: KeyStore | null) {
  return resolveConfig(prefs, keys) !== null;
}

/** Cheap provider-side key check so settings can say "verified" instead of "saved". */
export async function verifyKey(provider: Provider, key: string): Promise<{ ok: boolean; message: string }> {
  if (!key.trim()) return { ok: false, message: "Add a key first." };
  const baseUrl = (process.env.MODEL_BASE_URL || DEFAULTS[provider].baseUrl).replace(/\/$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  const headers: Record<string, string> =
    provider === "anthropic"
      ? { "x-api-key": key.trim(), "anthropic-version": "2023-06-01" }
      : provider === "google"
        ? { "x-goog-api-key": key.trim() }
        : { authorization: `Bearer ${key.trim()}` };
  try {
    const res = await fetch(`${baseUrl}/models`, { headers, signal: controller.signal });
    if (res.ok) return { ok: true, message: `${LABELS[provider]} key verified.` };
    await res.text();
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        message: `The provider rejected that key (${res.status}). Check that it is an ${LABELS[provider]} key with no extra spaces.`,
      };
    }
    // Some gateways and proxies do not expose /models; the key may still work.
    return { ok: true, message: `Saved. ${LABELS[provider]} returned ${res.status} for its key check, which some gateways do.` };
  } catch (err) {
    return { ok: false, message: `Could not reach the provider: ${err instanceof Error ? err.message : err}` };
  } finally {
    clearTimeout(timer);
  }
}

const SYSTEM = `You are the creative core of a short-form content studio. Two agents work here:
the Creative Director locks a fictional character and visual world, the Prompt Engineer
turns it into three vertical video scripts. Downstream agents (editor, strategist, QA)
are automated and will consume your output, so stay strictly inside the schema.

Rules:
- The character is clearly fictional and invented for this brief. Never reference a real person.
- Write for the platform's native format: one idea per video, hook survives with sound off.
- Be specific and physical. No generic influencer language, no emoji, no hashtags in scripts.
- Scripts are 45-60 seconds. First line of dialogue is under 12 words.
- Tone must match the requested tone while keeping the character coherent.
- Return JSON only, matching the schema exactly. No commentary.`;

function schemaFor(count: number) {
  const beat = {
    type: "object",
    additionalProperties: false,
    required: ["time", "label", "action", "caption", "broll"],
    properties: {
      time: { type: "string", description: "e.g. 0.0 – 2.5s" },
      label: { type: "string", description: "Hook, Stakes, Escalation, Turn, Payoff or CTA" },
      action: { type: "string" },
      caption: { type: "string" },
      broll: { type: "string" },
    },
  };
  return {
    type: "object",
    additionalProperties: false,
    required: ["themeLabel", "director", "scripts"],
    properties: {
      themeLabel: { type: "string", description: "Two words, e.g. Gothic / vampire" },
      director: {
        type: "object",
        additionalProperties: false,
        required: [
          "characterName",
          "handle",
          "archetype",
          "logline",
          "bio",
          "audience",
          "palette",
          "wardrobe",
          "camera",
          "sets",
          "toneRules",
          "arc",
          "consistency",
        ],
        properties: {
          characterName: { type: "string" },
          handle: { type: "string", description: "starts with @" },
          archetype: { type: "string", description: "noun phrase, no article" },
          logline: { type: "string" },
          bio: { type: "string" },
          audience: { type: "string" },
          palette: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["name", "hex"],
              properties: { name: { type: "string" }, hex: { type: "string" } },
            },
          },
          wardrobe: { type: "string" },
          camera: { type: "string" },
          sets: { type: "string" },
          toneRules: { type: "array", items: { type: "string" } },
          arc: { type: "string" },
          consistency: { type: "array", items: { type: "string" } },
        },
      },
      scripts: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["id", "title", "hookVariants", "duration", "beats", "veoPrompt", "audio", "cta"],
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            hookVariants: { type: "array", items: { type: "string" } },
            duration: { type: "number" },
            beats: { type: "array", items: beat },
            veoPrompt: {
              type: "string",
              description: "Vertical video generation prompt: subject, wardrobe, set, palette, camera, action. No on-screen text.",
            },
            audio: { type: "string" },
            cta: { type: "string" },
          },
        },
      },
    },
    // Hint only — providers that reject count constraints get it stripped below.
    $comment: `exactly ${count} scripts, each with 6 beats, palette with 4 colours, 3 hookVariants, 4 toneRules, 4 consistency rules`,
  };
}

/** Claude's structured-output endpoint rejects count/keyword constraints, so keep those out. */
function stripUnsupported(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(stripUnsupported);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (["$comment", "minItems", "maxItems", "minimum", "maximum", "minLength", "maxLength"].includes(k)) continue;
    out[k] = stripUnsupported(v);
  }
  return out;
}

async function callProvider(cfg: EngineConfig, prompt: string, schema: unknown): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);
  try {
    if (cfg.provider === "anthropic") {
      const res = await fetch(`${cfg.baseUrl}/messages`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-api-key": cfg.key,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: cfg.model,
          max_tokens: 4000,
          system: SYSTEM,
          messages: [{ role: "user", content: prompt }],
          tools: [
            {
              name: "content_core",
              description: "Return the director bible and three scripts.",
              input_schema: schema,
            },
          ],
          tool_choice: { type: "tool", name: "content_core" },
        }),
      });
      if (!res.ok) throw new Error(`anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const data = (await res.json()) as {
        content?: { type: string; input?: unknown }[];
      };
      const tool = data.content?.find((c) => c.type === "tool_use");
      if (!tool?.input) throw new Error("anthropic returned no tool output");
      return JSON.stringify(tool.input);
    }

    if (cfg.provider === "google") {
      const res = await fetch(`${cfg.baseUrl}/models/${cfg.model}:generateContent`, {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json", "x-goog-api-key": cfg.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: schema,
            temperature: 0.9,
            maxOutputTokens: 4096,
          },
        }),
      });
      if (!res.ok) throw new Error(`google ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (!text.trim()) throw new Error("google returned no text");
      return text;
    }

    // OpenAI, OpenRouter and Groq all speak the chat completions API.
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${cfg.key}`,
        ...(cfg.provider === "openrouter" ? { "x-title": "Viral AI Studio" } : {}),
      },
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: 4000,
        temperature: 0.9,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "content_core", strict: false, schema },
        },
      }),
    });
    if (!res.ok) throw new Error(`${cfg.provider} ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content ?? "";
    if (!text.trim()) throw new Error(`${cfg.provider} returned no content`);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function parseJson(raw: string): unknown {
  const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in model output");
  return JSON.parse(cleaned.slice(start, end + 1));
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strArray = (v: unknown) =>
  Array.isArray(v) ? v.map(str).filter(Boolean).slice(0, 6).filter((s) => s.length > 0) : [];

function normalizeCore(raw: unknown): {
  themeLabel: string;
  director: ContentPackage["director"];
  scripts: Script[];
} {
  const data = raw as Record<string, unknown>;
  const d = (data.director ?? {}) as Record<string, unknown>;
  const paletteRaw = Array.isArray(d.palette) ? d.palette : [];
  const palette = paletteRaw
    .map((p) => {
      const item = p as Record<string, unknown>;
      const hex = str(item.hex);
      return { name: str(item.name), hex: /^#?[0-9a-f]{6}$/i.test(hex) ? (hex.startsWith("#") ? hex : `#${hex}`) : "" };
    })
    .filter((p) => p.name && p.hex)
    .slice(0, 5);

  const characterName = str(d.characterName);
  if (!characterName) throw new Error("model returned no character name");

  const director: ContentPackage["director"] = {
    characterName,
    handle: str(d.handle).startsWith("@") ? str(d.handle) : `@${str(d.handle).replace(/[^a-z0-9._]/gi, "")}`,
    archetype: str(d.archetype),
    logline: str(d.logline),
    bio: str(d.bio),
    audience: str(d.audience),
    palette: palette.length >= 3 ? palette : [{ name: "Base", hex: "#111214" }, { name: "Accent", hex: "#c0452f" }, { name: "Type", hex: "#efe9e2" }],
    wardrobe: str(d.wardrobe),
    camera: str(d.camera),
    sets: str(d.sets),
    toneRules: strArray(d.toneRules).slice(0, 5),
    arc: str(d.arc),
    consistency: strArray(d.consistency).slice(0, 5),
  };
  if (director.toneRules.length < 3 || director.consistency.length < 3) {
    throw new Error("director rules incomplete");
  }

  const scriptsRaw = Array.isArray(data.scripts) ? data.scripts : [];
  const scripts: Script[] = scriptsRaw.slice(0, 3).map((s, i) => {
    const item = s as Record<string, unknown>;
    const beatsRaw = Array.isArray(item.beats) ? item.beats : [];
    const beats = beatsRaw.slice(0, 6).map((b) => {
      const beat = b as Record<string, unknown>;
      return {
        time: str(beat.time),
        label: str(beat.label),
        action: str(beat.action),
        caption: str(beat.caption),
        broll: str(beat.broll),
      };
    });
    if (beats.length < 4) throw new Error(`script ${i + 1} has too few beats`);
    const title = str(item.title);
    const hooks = strArray(item.hookVariants);
    return {
      id: `s${i + 1}`,
      title: title || beats[0].caption || `Script ${i + 1}`,
      hookVariants: hooks.length >= 2 ? hooks.slice(0, 3) : [beats[0].caption, title, `${title} (alt)`].filter(Boolean),
      duration: Number.isFinite(Number(item.duration)) ? Math.min(60, Math.max(30, Number(item.duration))) : 58 - i * 4,
      beats,
      veoPrompt: str(item.veoPrompt),
      audio: str(item.audio),
      cta: str(item.cta) || beats[beats.length - 1].caption,
    };
  });
  if (scripts.length < 3) throw new Error("model returned fewer than three scripts");

  return {
    themeLabel: str(data.themeLabel) || "Character-led",
    director,
    scripts,
  };
}

export async function generateWithModel(
  opts: {
    brief: string;
    platform: string;
    tone: string;
    agentNames?: string[];
  },
  prefs?: EnginePrefs | null,
  keys?: KeyStore | null,
): Promise<ContentPackage | null> {
  const cfg = resolveConfig(prefs, keys);
  if (!cfg) return null;

  const prompt = [
    `Brief: ${opts.brief}`,
    `Platform: ${opts.platform}`,
    `Tone: ${opts.tone}`,
    opts.agentNames?.length ? `Studio agents on the line: ${opts.agentNames.join(", ")}` : "",
    "",
    "Write the character bible and exactly three distinct scripts for this brief.",
    "Each script needs six beats covering hook, stakes, escalation, turn, payoff and CTA,",
    "with camera-ready b-roll notes. Give the character a handle that matches their name.",
  ]
    .filter(Boolean)
    .join("\n");

  const schema = stripUnsupported(schemaFor(3));
  const raw = await callProvider(cfg, prompt, schema);
  const core = normalizeCore(parseJson(raw));

  const pkg = assemblePackage(
    { brief: opts.brief, platform: opts.platform, tone: opts.tone },
    core,
  );
  return { ...pkg, engine: "model", modelName: `${cfg.provider}:${cfg.model}` };
}
