export type ProviderName = "mock" | "openai" | "anthropic" | "google";

export interface AgentRequest {
  instruction: string;
  input: string;
  maxOutputCharacters?: number;
}

export interface AgentResponse {
  provider: ProviderName;
  model: string;
  output: string;
}

/**
 * Safe prototype adapter. Real providers are intentionally not called until
 * server-side secrets, quotas, approvals, and provider-specific adapters exist.
 */
export async function runMockAgent(request: AgentRequest): Promise<AgentResponse> {
  const instruction = request.instruction.trim().slice(0, 2000);
  const input = request.input.trim().slice(0, 8000);
  const limit = Math.min(Math.max(request.maxOutputCharacters ?? 1200, 100), 4000);

  if (!input) throw new Error("Input agent tidak boleh kosong.");

  const output = [
    "NEXORA MOCK AGENT",
    "",
    "Mode: simulasi lokal (tidak memanggil penyedia AI berbayar).",
    instruction ? `Instruksi: ${instruction}` : "Instruksi: belum ditentukan.",
    "",
    "Input yang diterima:",
    input,
    "",
    "Langkah berikutnya: hubungkan provider di server setelah batas penggunaan dan persetujuan dikonfigurasi."
  ].join("\n").slice(0, limit);

  return { provider: "mock", model: "mock-v1", output };
}
