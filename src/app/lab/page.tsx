"use client";

import Link from "next/link";
import { useState } from "react";

export default function SecurityLab() {
  const [value, setValue] = useState("NEXORA local security check");
  const [result, setResult] = useState("Hasil pemeriksaan akan muncul di sini.");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function validateInput() {
    setBusy(true);
    setFailed(false);
    setResult("Memeriksa input...");
    try {
      const response = await fetch("/api/lab/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value })
      });
      const data = await response.json() as { ok?: boolean; message?: string; length?: number };
      if (!response.ok) throw new Error(data.message ?? "Permintaan ditolak.");
      setResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setFailed(true);
      setResult(error instanceof Error ? error.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar"><Link href="/" className="brand">NEXORA<span>.</span></Link><nav className="nav"><span className="status">LOCAL LAB</span><Link href="/">Beranda</Link></nav></header>
      <section className="lab-wrap">
        <div className="eyebrow">MODULE / 01 — INPUT VALIDATION</div>
        <h1 style={{fontSize:"clamp(42px,8vw,68px)"}}>Safe input<br /><span>validation.</span></h1>
        <p className="lead">Endpoint demonstrasi ini memvalidasi teks biasa dengan batas ukuran ketat dan mengembalikan JSON. Input tidak dieksekusi, tidak disimpan, dan tidak dirender sebagai HTML.</p>
        <div className="lab-panel">
          <h2>Input validation check</h2>
          <p>Masukkan teks uji yang tidak berisi data rahasia. Batas maksimal 500 karakter.</p>
          <div className="lab-form">
            <label htmlFor="test-value">Teks pengujian<input id="test-value" value={value} maxLength={1000} onChange={(event) => setValue(event.target.value)} /></label>
            <button className="button primary" type="button" onClick={validateInput} disabled={busy}>{busy ? "Memeriksa..." : "Jalankan validasi"}</button>
            <div className={failed ? "result error" : "result"} role="status" aria-live="polite">{result}</div>
          </div>
          <p className="small">Jangan masukkan password, API key, token, atau informasi pribadi.</p>
        </div>
        <div className="lab-panel">
          <h2>Endpoint health</h2>
          <p>Endpoint pemeriksaan status tidak membutuhkan autentikasi dan tidak mengungkap konfigurasi rahasia.</p>
          <code className="result">GET /api/health</code>
        </div>
        <p className="small" style={{marginTop:24}}>Gunakan hanya pada instance lokal atau sistem yang kamu miliki / telah mendapat izin tertulis.</p>
      </section>
      <footer><span>NEXORA SECURITY LAB © 2026</span><span>INPUT VALIDATION DEMO</span></footer>
    </main>
  );
}
