export type AIProviderStatus =
  | { configured: false; provider: "mock"; model: "structured-local-v2" }
  | { configured: true; provider: "openai-compatible"; model: string };

export type AIMessage = { role: "system" | "user"; content: string };

const MAX_PROMPT_CHARS = 12000;
const MAX_OUTPUT_TOKENS = 1800;
const TIMEOUT_MS = 7000;

function getConfig() {
  if (process.env.NEXORA_AI_ENABLED !== "true") return null;

  const baseUrl = process.env.NEXORA_AI_BASE_URL?.trim();
  const apiKey = process.env.NEXORA_AI_API_KEY?.trim();
  const model = process.env.NEXORA_AI_MODEL?.trim();

  if (!baseUrl && !apiKey && !model) return null;
  if (!baseUrl || !apiKey || !model) {
    throw new Error("Konfigurasi AI belum lengkap. Isi NEXORA_AI_BASE_URL, NEXORA_AI_API_KEY, dan NEXORA_AI_MODEL.");
  }

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("NEXORA_AI_BASE_URL bukan URL yang valid.");
  }

  const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && isLocal)) {
    throw new Error("Endpoint AI harus menggunakan HTTPS di lingkungan production.");
  }

  return { baseUrl: parsed.toString().replace(/\/$/, ""), apiKey, model };
}

export function getAIProviderStatus(): AIProviderStatus {
  const config = getConfig();
  return config
    ? { configured: true, provider: "openai-compatible", model: config.model }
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
      max_tokens: MAX_OUTPUT_TOKENS
    }),
    signal: AbortSignal.timeout(Math.max(1000, Math.min(TIMEOUT_MS, remainingMs))),
    cache: "no-store"
  });

  if (!response.ok) {
    const status = response.status;
    throw new Error("Penyedia AI mengembalikan HTTP " + status + ". Periksa konfigurasi provider dan kuota akun.");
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
