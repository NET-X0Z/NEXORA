import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const modules = [
  { n: "01", name: "AI Workforce", desc: "Bangun tim digital dengan peran, instruksi, dan kemampuan terstruktur." },
  { n: "02", name: "Agent Studio", desc: "Konfigurasikan AI agents, provider, model, dan kebijakan eksekusi." },
  { n: "03", name: "Projects & Tasks", desc: "Rencanakan pekerjaan, tetapkan prioritas, dan pantau progres." },
  { n: "04", name: "Automation Studio", desc: "Rancang workflow dengan batasan dan persetujuan manusia." }
];

export default async function Home() {
  // Keep the public landing page buildable in environments where Supabase
  // variables have not been configured yet (for example, a fresh preview).
  // Authentication-aware navigation is enabled whenever the variables exist.
  const hasSupabaseConfig = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );

  let isAuthenticated = false;
  if (hasSupabaseConfig) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.auth.getClaims();
      isAuthenticated = Boolean(data?.claims?.sub);
    } catch {
      // A public landing page must remain available if auth lookup fails.
      isAuthenticated = false;
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/">NEXORA<span>.</span></Link>
        <div className="landing-nav">
          <span className="top-label">AI DIGITAL CIVILIZATION</span>
          {isAuthenticated ? <Link href="/dashboard">Dashboard</Link> : <Link href="/login">Masuk</Link>}
          <Link className="nav-cta" href={isAuthenticated ? "/dashboard" : "/register"}>
            {isAuthenticated ? "Buka workspace ↗" : "Mulai gratis ↗"}
          </Link>
        </div>
      </header>
      <section className="hero">
        <div className="eyebrow"><span className="pulse" /> DIGITAL ORGANIZATION PLATFORM</div>
        <h1>Build beyond<br /><span>intelligence.</span></h1>
        <p className="intro">Satu command center untuk membangun organisasi digital, mengelola AI workforce, mengoordinasikan pekerjaan, dan merancang otomasi yang tetap berada dalam kendali manusia.</p>
        <div className="hero-actions">
          <Link className="primary" href={isAuthenticated ? "/dashboard" : "/register"}>
            {isAuthenticated ? "Buka dashboard ↗" : "Bangun organisasi pertama ↗"}
          </Link>
          <Link className="secondary-link" href="#modules">Jelajahi platform ↓</Link>
          <span className="version">MVP · 0.2.0</span>
        </div>
      </section>
      <section className="platform-strip">
        {["Organizations", "AI Workforce", "Task orchestration", "Controlled automation"].map((item, index) => (
          <div key={item}><strong>0{index + 1}</strong><span>{item}</span></div>
        ))}
      </section>
      <section className="modules" id="modules">
        <div className="section-heading">
          <div><div className="eyebrow">CORE SYSTEMS</div><h2>One platform. Connected work.</h2></div>
          <span className="count">01 — 04</span>
        </div>
        <div className="grid">
          {modules.map((module) => (
            <article className="module-card" key={module.n}>
              <div className="card-top"><span>{module.n}</span><span className="arrow">↗</span></div>
              <h3>{module.name}</h3><p>{module.desc}</p>
              <Link className="module-link" href="/register">Mulai gunakan ↗</Link>
            </article>
          ))}
        </div>
      </section>
      <section className="security-band">
        <div><span className="eyebrow">BUILT WITH CONTROL</span><h2>Human oversight by design.</h2></div>
        <p>Prototype menggunakan mock AI provider, batas input, isolasi data per organisasi, dan log aktivitas. Provider berbayar maupun aksi eksternal tidak diaktifkan otomatis.</p>
      </section>
      <footer><span>NEXORA © 2026</span><span>MODULAR · SECURE · MULTI-AGENT</span></footer>
    </main>
  );
}
