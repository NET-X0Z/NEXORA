import Link from "next/link";

const modules = [
  ["01", "Security headers", "Kenali kebijakan browser seperti CSP, HSTS, frame protection, dan MIME protection."],
  ["02", "Input validation", "Pelajari validasi data di server, batas ukuran request, dan respons error yang aman."],
  ["03", "Security review", "Gunakan checklist untuk menilai konfigurasi, dependensi, dan permukaan aplikasi."]
];

export default function Home() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="brand">NEXORA<span>.</span></Link>
        <nav className="nav" aria-label="Navigasi utama">
          <span className="status">LAB ONLINE</span>
          <Link href="#modules">Modul</Link>
          <Link href="/lab">Security Lab ↗</Link>
        </nav>
      </header>
      <section className="hero">
        <div className="eyebrow">DEFENSIVE WEB SECURITY / LEARNING ENVIRONMENT</div>
        <h1>Understand.<br /><span>Harden.</span> Verify.</h1>
        <p className="lead">NEXORA adalah ruang belajar keamanan web. Pahami kontrol keamanan modern, periksa konfigurasi aplikasi, dan latih proses verifikasi pada lingkungan yang kamu miliki atau diizinkan untuk diuji.</p>
        <div className="actions">
          <Link className="button primary" href="/lab">Buka Security Lab ↗</Link>
          <Link className="button ghost" href="#modules">Jelajahi modul ↓</Link>
          <span className="meta">VERSION 1.0 / DEFENSIVE BY DESIGN</span>
        </div>
      </section>
      <section className="stats" aria-label="Ringkasan fitur">
        <div className="stat"><strong>01</strong><span>Local-first practice</span></div>
        <div className="stat"><strong>HTTPS</strong><span>Production transport</span></div>
        <div className="stat"><strong>CSP</strong><span>Browser policy</span></div>
        <div className="stat"><strong>JSON</strong><span>Validated API</span></div>
      </section>
      <section className="section" id="modules">
        <div className="section-head"><div><div className="eyebrow">CORE MODULES</div><h2>Security starts with fundamentals.</h2></div><span className="section-note">01 — 03</span></div>
        <div className="cards">
          {modules.map(([index, title, description]) => <article className="card" key={index}><span className="card-index">{index}</span><h3>{title}</h3><p>{description}</p></article>)}
        </div>
      </section>
      <section className="security">
        <div><div className="eyebrow">SECURITY BASELINE</div><h2>Small attack surface.<br />Clear controls.</h2></div>
        <div><p>Starter ini tidak menyimpan password, token, atau data pribadi. Tidak ada endpoint yang menjalankan perintah sistem, mengakses file arbitrer, atau menampilkan input pengguna sebagai HTML. Fokusnya adalah memahami kontrol defensif dan menguji konfigurasi secara bertanggung jawab.</p><div className="checklist" style={{marginTop:22}}><span className="check">Content Security Policy</span><span className="check">Same-origin API checks</span><span className="check">Strict input limits</span><span className="check">Safe JSON responses</span></div></div>
      </section>
      <footer><span>NEXORA SECURITY LAB © 2026</span><span>AUTHORIZED TESTING ONLY</span></footer>
    </main>
  );
}
