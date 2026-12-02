export type AIProviderStatus =
  | { configured: false; provider: "mock"; model: "structured-local-v2" }
  | { configured: true; provider: "cloudflare-workers-ai" | "openai-compatible"; model: string };

export type AIMessage = { role: "system" | "user"; content: string };

const MAX_PROMPT_CHARS = 12000;
const MAX_OUTPUT_TOKENS = 1800;
const TIMEOUT_MS = 7000;

function getConfig() {
  if (process.env.NEXORA_AI_ENABLED !== "true") return null;

  const provider = process.env.NEXORA_AI_PROVIDER?.trim() || "openai-compatible";
  const model = process.env.NEXORA_AI_MODEL?.trim() ||
    (provider === "cloudflare-workers-ai" ? "@cf/zai-org/glm-4.7-flash" : "");

  let baseUrl = "";
  let apiKey = "";

  if (provider === "cloudflare-workers-ai") {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    apiKey = process.env.CLOUDFLARE_API_TOKEN?.trim() || "";
    if (!accountId || !apiKey || !model) {
      throw new Error("Cloudflare Workers AI belum dikonfigurasi. Periksa CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, dan NEXORA_AI_MODEL.");
    }
    if (!/^[a-f0-9]{32}$/i.test(accountId)) {
      throw new Error("CLOUDFLARE_ACCOUNT_ID tidak valid.");
    }
    baseUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`;
  } else if (provider === "openai-compatible") {
    baseUrl = process.env.NEXORA_AI_BASE_URL?.trim() || "";
    apiKey = process.env.NEXORA_AI_API_KEY?.trim() || "";
    if (!baseUrl || !apiKey || !model) {
      throw new Error("Konfigurasi OpenAI-compatible belum lengkap.");
    }
  } else {
    throw new Error("NEXORA_AI_PROVIDER tidak dikenal.");
  }

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Endpoint AI bukan URL yang valid.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Endpoint AI harus menggunakan HTTPS.");
  }

  return { provider: provider as "cloudflare-workers-ai" | "openai-compatible", baseUrl: parsed.toString().replace(/\/$/, ""), apiKey, model };
}

export function getAIProviderStatus(): AIProviderStatus {
  const config = getConfig();
  return config
    ? { configured: true, provider: config.provider, model: config.model }
    : { configured: false, provider: "mock", model: "structured-local-v2" };
}

export async function generateAIText(messages: AIMessage[], remainingMs = TIMEOUT_MS): Promise<string | null> {
  const config = getConfig();
  if (!config) return null;

  const promptSize = messages.reduce((sum, message) => sum + message.content.length, 0);
  if (promptSize > MAX_PROMPT_CHARS) {
    throw new Error("Konteks AI terlalu panjang. Ringkas instruksi sebelum mencoba lagi.");
  }

  const response = await fetch(config.baseUrl + "/chat/completions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + config.apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 0.4,
      max_tokens: MAX_OUTPUT_TOKENS,
      stream: false
    }),
    signal: AbortSignal.timeout(Math.max(1000, Math.min(TIMEOUT_MS, remainingMs))),
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error("Cloud/AI provider mengembalikan HTTP " + response.status + ". Periksa token, akses model, kapasitas, dan kuota akun.");
  }

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || !("choices" in payload) || !Array.isArray(payload.choices)) {
    throw new Error("Format respons dari penyedia AI tidak dikenali.");
  }

  const first = payload.choices[0] as { message?: { content?: unknown } } | undefined;
  const content = first?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Penyedia AI tidak mengembalikan teks.");
  }

  return content.trim().slice(0, 14000);
}
