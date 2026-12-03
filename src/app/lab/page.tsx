"use client";

import Link from "next/link";
import { useState } from "react";

type ValidationResult = {
  ok: boolean;
  message: string;
  length: number;
  stored: false;
  renderedAsHtml: false;
  execution: "browser";
};

export default function SecurityLab() {
  const [value, setValue] = useState("NEXORA local security check");
  const [result, setResult] = useState("Hasil pemeriksaan akan muncul di sini.");
  const [failed, setFailed] = useState(false);

  function validateInput() {
    setFailed(false);

    if (value.length > 500) {
      setFailed(true);
      setResult("Teks melewati batas maksimal 500 karakter.");
      return;
    }

    const data: ValidationResult = {
      ok: true,
      message: "Input diterima dan lolos validasi dasar di browser.",
      length: value.length,
      stored: false,
      renderedAsHtml: false,
      execution: "browser"
    };

    setResult(JSON.stringify(data, null, 2));
  }

  return (
    <main className="shell">
      <header className="topbar"><Link href="/" className="brand">NEXORA<span>.</span></Link><nav className="nav"><span className="status">STATIC LAB</span><Link href="/">Beranda</Link></nav></header>
      <section className="lab-wrap">
        <div className="eyebrow">MODULE / 01 — INPUT VALIDATION</div>
        <h1 style={{fontSize:"clamp(42px,8vw,68px)"}}>Safe input<br /><span>validation.</span></h1>
        <p className="lead">Demo ini memvalidasi teks di browser tanpa mengirimkannya ke server. Input tidak dieksekusi, tidak disimpan, dan ditampilkan sebagai teks biasa.</p>
        <div className="lab-panel">
          <h2>Input validation check</h2>
          <p>Masukkan teks uji yang tidak berisi data rahasia. Batas maksimal 500 karakter.</p>
          <div className="lab-form">
            <label htmlFor="test-value">Teks pengujian<input id="test-value" value={value} maxLength={500} onChange={(event) => setValue(event.target.value)} /></label>
            <button className="button primary" type="button" onClick={validateInput}>Jalankan validasi</button>
            <pre className={failed ? "result error" : "result"} role="status" aria-live="polite">{result}</pre>
          </div>
          <p className="small">Jangan masukkan password, API key, token, atau informasi pribadi. Demo ini berjalan di sisi browser dan bukan validasi server.</p>
        </div>
        <div className="lab-panel">
          <h2>Deployment mode</h2>
          <p>NEXORA dipublikasikan sebagai situs statis melalui GitHub Pages. Situs statis tidak menyediakan endpoint backend atau API server.</p>
          <code className="result">HOSTING: GITHUB PAGES / STATIC EXPORT</code>
        </div>
        <p className="small" style={{marginTop:24}}>Gunakan hanya pada instance lokal atau sistem yang kamu miliki / telah mendapat izin tertulis.</p>
      </section>
      <footer><span>NEXORA SECURITY LAB © 2026</span><span>INPUT VALIDATION DEMO</span></footer>
    </main>
  );
}
