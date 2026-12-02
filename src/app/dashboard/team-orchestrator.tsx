"use client";

import { useState } from "react";

export default function TeamOrchestrator({
  organizationId,
  activeAgentCount
}: {
  organizationId: string;
  activeAgentCount: number;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  async function runTeam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId || input.trim().length < 3) return;
    setBusy(true);
    setError("");
    setResult("");
    try {
      const response = await fetch("/api/agents/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, input: input.trim() })
      });
      const data = await response.json() as { error?: string; output?: string };
      if (!response.ok) throw new Error(data.output ?? data.error ?? "Kolaborasi agent gagal dijalankan.");
      setResult(data.output ?? "Simulasi selesai.");
      setInput("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel form-panel">
      <span className="eyebrow">MULTI-AGENT ORCHESTRATION</span>
      <h3>Jalankan kolaborasi tim</h3>
      <p className="panel-copy">
        Analyzer → Planner → Researcher → Executor → Reviewer → Evaluator.
        Minimal 2 AI employee aktif. Setiap peran menggunakan instruksi agent masing-masing.
        Jika provider AI server-side dikonfigurasi, tahap menggunakan model AI dan maksimal satu revisi otomatis;
        jika belum, NEXORA memakai simulasi lokal. Riset web dan aksi eksternal tetap nonaktif.
      </p>
      <form className="stack-form" onSubmit={runTeam}>
        <label>
          Instruksi untuk tim
          <textarea
            rows={4}
            maxLength={4000}
            required
            minLength={3}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Contoh: Buat konsep video edukasi tentang keamanan jaringan untuk pelajar SMK."
          />
        </label>
        <button className="primary" disabled={busy || !organizationId || activeAgentCount < 2 || input.trim().length < 3}>
          {busy ? "Tim sedang bekerja..." : "Jalankan kolaborasi"}
        </button>
      </form>
      {activeAgentCount < 2 && (
        <p className="empty-state">Aktifkan minimal 2 AI employee agar kolaborasi tim dapat dijalankan.</p>
      )}
      {error && <p className="notice" role="alert">{error}</p>}
      {result && (
        <div className="panel section-panel" aria-live="polite">
          <h3>Hasil kolaborasi</h3>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "inherit", fontSize: "0.9rem", lineHeight: 1.6 }}>{result}</pre>
        </div>
      )}
    </section>
  );
}
