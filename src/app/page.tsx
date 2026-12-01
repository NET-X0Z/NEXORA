import Link from "next/link";

const modules = [
  { name: "AI Workforce", detail: "Kelola tim dan karyawan AI.", status: "Dalam persiapan" },
  { name: "Agent Studio", detail: "Rancang agen dengan peran dan kemampuan khusus.", status: "Dalam persiapan" },
  { name: "Projects & Tasks", detail: "Atur proyek, penugasan, dan progres kerja.", status: "Dalam persiapan" },
  { name: "Automation Studio", detail: "Bangun alur kerja dengan kontrol dan persetujuan.", status: "Direncanakan" }
];

export default function Home() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/">NEXORA<span>.</span></Link>
        <span className="top-label">AI DIGITAL CIVILIZATION</span>
      </header>
      <section className="hero">
        <div className="eyebrow"><span className="pulse" /> PLATFORM FOUNDATION</div>
        <h1>Build beyond<br /><span>intelligence.</span></h1>
        <p className="intro">Satu ruang kerja untuk membangun organisasi digital, mengoordinasikan AI agents, dan mengelola pekerjaan secara terstruktur.</p>
        <div className="hero-actions">
          <Link className="primary" href="#modules">Jelajahi platform <span>↗</span></Link>
          <span className="version">PROTOTYPE · 0.1.0</span>
        </div>
      </section>
      <section className="modules" id="modules">
        <div className="section-heading">
          <div><div className="eyebrow">CORE SYSTEMS</div><h2>Platform modules</h2></div>
          <span className="count">01 — 04</span>
        </div>
        <div className="grid">
          {modules.map((module, index) => (
            <article className="module-card" key={module.name}>
              <div className="card-top"><span>0{index + 1}</span><span className="arrow">↗</span></div>
              <h3>{module.name}</h3>
              <p>{module.detail}</p>
              <div className="card-status"><i />{module.status}</div>
            </article>
          ))}
        </div>
      </section>
      <footer><span>NEXORA © 2026</span><span>MODULAR · SECURE · MULTI-AGENT</span></footer>
    </main>
  );
}
