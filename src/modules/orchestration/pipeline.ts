export type TaskAnalysis = {
  objective: string;
  category: "video" | "software" | "research" | "general";
  deliverables: string[];
  constraints: string[];
  acceptanceCriteria: string[];
};

export type TaskPlan = {
  steps: Array<{ id: string; role: string; goal: string; output: string }>;
};

const has = (text: string, pattern: RegExp) => pattern.test(text);

export function analyzeTask(input: string): TaskAnalysis {
  const normalized = input.trim().replace(/\s+/g, " ");
  const category: TaskAnalysis["category"] =
    has(normalized, /\b(video|film|reels|shorts|storyboard|animasi)\b/i) ? "video" :
    has(normalized, /\b(aplikasi|website|web|software|program|coding|kode|bug)\b/i) ? "software" :
    has(normalized, /\b(riset|research|analisis|analisa|data|bandingkan)\b/i) ? "research" : "general";

  const deliverables = category === "video"
    ? ["Konsep dan tujuan video", "Target audiens dan pesan utama", "Naskah narasi", "Storyboard per adegan", "Catatan produksi dan aset yang dibutuhkan"]
    : category === "software"
      ? ["Ringkasan kebutuhan", "Rancangan solusi", "Tahapan implementasi", "Risiko dan pengujian"]
      : category === "research"
        ? ["Pertanyaan riset", "Fakta yang perlu diverifikasi", "Kerangka analisis", "Kesimpulan dengan batasan sumber"]
        : ["Ringkasan tujuan", "Rencana pengerjaan", "Draf hasil", "Pemeriksaan kualitas"];

  return {
    objective: normalized,
    category,
    deliverables,
    constraints: [
      "Jangan mengarang fakta atau sumber yang belum diverifikasi.",
      "Tandai asumsi dan informasi yang masih dibutuhkan.",
      "Tidak menjalankan aksi eksternal tanpa persetujuan manusia."
    ],
    acceptanceCriteria: [
      "Tujuan permintaan dijawab secara langsung.",
      "Semua bagian keluaran utama tersedia.",
      "Asumsi, keterbatasan, dan pekerjaan lanjutan dijelaskan."
    ]
  };
}

export function createTaskPlan(analysis: TaskAnalysis): TaskPlan {
  return {
    steps: [
      { id: "research", role: "Researcher", goal: "Memetakan kebutuhan dan konteks tugas.", output: "Ringkasan kebutuhan, asumsi, dan informasi yang belum terverifikasi." },
      { id: "execute", role: "Executor", goal: "Menyusun draf hasil berdasarkan analisis dan rencana.", output: analysis.category === "video" ? "Konsep, naskah, dan storyboard video." : "Draf solusi terstruktur." },
      { id: "review", role: "Reviewer", goal: "Memeriksa kelengkapan, konsistensi, dan keterbatasan.", output: "Temuan pemeriksaan dan rekomendasi perbaikan." }
    ]
  };
}

export function buildResearchBrief(analysis: TaskAnalysis): string {
  const categoryNotes: Record<TaskAnalysis["category"], string> = {
    video: "Jenis keluaran terdeteksi: konsep video. Belum ada riset tren, data audiens, atau verifikasi fakta dari sumber eksternal.",
    software: "Jenis keluaran terdeteksi: rancangan perangkat lunak. Detail platform, pengguna, integrasi, dan batasan teknis perlu dikonfirmasi.",
    research: "Jenis keluaran terdeteksi: analisis/riset. Klaim faktual memerlukan sumber tepercaya yang belum diambil pada simulasi ini.",
    general: "Jenis keluaran terdeteksi: tugas umum. Ruang lingkup rinci perlu disesuaikan dengan konteks pengguna."
  };
  return [
    "RINGKASAN RESEARCHER (SIMULASI LOKAL)",
    `Tujuan: ${analysis.objective}`,
    categoryNotes[analysis.category],
    "",
    "Kebutuhan keluaran:",
    ...analysis.deliverables.map((item, index) => `${index + 1}. ${item}`),
    "",
    "Asumsi dan batasan:",
    ...analysis.constraints.map((item) => `- ${item}`),
    "- Ringkasan ini disusun dari instruksi pengguna, bukan hasil pencarian web."
  ].join("\n");
}

export function buildExecutionDraft(analysis: TaskAnalysis, research: string): string {
  if (analysis.category === "video") {
    return [
      "DRAF EXECUTOR — KONSEP VIDEO (BELUM DIRNDER)",
      "",
      `Topik: ${analysis.objective}`,
      "Format awal: video pendek informatif, sekitar 30–45 detik.",
      "Tujuan: menjelaskan topik secara ringkas dan mengajak audiens memahami ide utama.",
      "",
      "Naskah narasi awal:",
      "Adegan 1 (0–5 dtk) — Pembuka: tampilkan pertanyaan atau masalah utama yang relevan dengan topik.",
      "Adegan 2 (5–15 dtk) — Konteks: jelaskan mengapa topik ini penting bagi audiens.",
      "Adegan 3 (15–30 dtk) — Isi: sampaikan tiga poin utama dengan visual pendukung.",
      "Adegan 4 (30–40 dtk) — Penutup: rangkum pesan utama dan berikan ajakan bertindak yang sesuai.",
      "",
      "Storyboard dan aset:",
      "- Adegan 1: judul singkat, visual pembuka, dan musik latar berlisensi.",
      "- Adegan 2: ilustrasi konteks atau rekaman pendukung yang sah digunakan.",
      "- Adegan 3: tiga kartu informasi/animasi sederhana.",
      "- Adegan 4: ringkasan dan identitas kanal.",
      "",
      "Catatan produksi:",
      "- Ganti instruksi umum dengan fakta, contoh, dan gaya visual yang sudah diverifikasi.",
      "- Pastikan hak penggunaan musik, gambar, dan rekaman.",
      "- Durasi dan gaya akhir perlu disesuaikan dengan platform tujuan.",
      "",
      "Masukan Researcher:",
      research.slice(0, 1400)
    ].join("\n");
  }

  return [
    "DRAF EXECUTOR (SIMULASI LOKAL)",
    "",
    `Tujuan: ${analysis.objective}`,
    "",
    "Rencana solusi:",
    "1. Konfirmasi ruang lingkup dan hasil akhir yang diharapkan.",
    "2. Kumpulkan informasi atau aset yang diperlukan.",
    "3. Kerjakan setiap bagian sesuai urutan prioritas.",
    "4. Uji hasil terhadap kriteria penerimaan.",
    "5. Dokumentasikan hasil, asumsi, dan pekerjaan lanjutan.",
    "",
    "Kriteria penerimaan:",
    ...analysis.acceptanceCriteria.map((item) => `- ${item}`),
    "",
    "Masukan Researcher:",
    research.slice(0, 1400)
  ].join("\n");
}

export function reviewExecutionDraft(analysis: TaskAnalysis, draft: string): {
  passed: boolean;
  score: number;
  findings: string[];
  output: string;
} {
  const checks = [
    { label: "Tujuan tugas dicantumkan", pass: draft.toLowerCase().includes(analysis.objective.toLowerCase().slice(0, 24)) },
    { label: "Draf hasil tersedia", pass: draft.trim().length > 180 },
    { label: "Tahapan/struktur hasil tersedia", pass: /\n\d\.|Adegan|Storyboard|Rencana solusi/i.test(draft) },
    { label: "Batasan dan pekerjaan lanjutan diperhatikan", pass: /Catatan produksi|Masukan Researcher|Kriteria penerimaan/i.test(draft) }
  ];
  const passedCount = checks.filter((item) => item.pass).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const findings = checks.map((item) => `${item.pass ? "LULUS" : "PERLU DILENGKAPI"} — ${item.label}`);
  const passed = passedCount === checks.length;
  const output = [
    "HASIL REVIEWER (PEMERIKSAAN BERBASIS ATURAN)",
    `Skor kelengkapan: ${score}/100`,
    `Status: ${passed ? "LULUS" : "PERLU REVISI"}`,
    "",
    ...findings,
    "",
    "Catatan: pemeriksaan ini memvalidasi struktur dan kelengkapan dasar, bukan kebenaran faktual atau kualitas kreatif oleh model AI."
  ].join("\n");
  return { passed, score, findings, output };
}
