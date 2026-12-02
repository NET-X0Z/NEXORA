export type TaskAnalysis = {
  objective: string;
  audience: string | null;
  category: "video" | "software" | "research" | "general";
  deliverables: string[];
  constraints: string[];
  acceptanceCriteria: string[];
  video: { durationSeconds: number; sceneCount: number; language: string } | null;
};

export type TaskPlan = {
  steps: Array<{ id: string; role: string; goal: string; output: string }>;
};

const has = (value: string, pattern: RegExp) => pattern.test(value);

function parseVideoDuration(input: string): number {
  const minuteSecond = input.match(/(\d+)\s*menit\s*(\d+)\s*detik/i);
  if (minuteSecond) return Math.min(600, Number(minuteSecond[1]) * 60 + Number(minuteSecond[2]));
  const seconds = input.match(/(\d+)\s*(?:detik|seconds?|secs?)\b/i);
  if (seconds) return Math.min(600, Math.max(10, Number(seconds[1])));
  const minutes = input.match(/(\d+)\s*menit\b/i);
  if (minutes) return Math.min(600, Math.max(10, Number(minutes[1]) * 60));
  return 45;
}

function parseSceneCount(input: string): number {
  const match = input.match(/(\d+)\s*(?:adegan|scene|scenes)\b/i);
  return match ? Math.min(12, Math.max(2, Number(match[1]))) : 4;
}

export function analyzeTask(input: string): TaskAnalysis {
  const normalized = input.trim().replace(/\s+/g, " ");
  const category: TaskAnalysis["category"] =
    has(normalized, /\b(video|film|reels|shorts|storyboard|animasi)\b/i) ? "video" :
    has(normalized, /\b(aplikasi|website|web|software|program|coding|kode|bug)\b/i) ? "software" :
    has(normalized, /\b(riset|research|analisis|analisa|data|bandingkan)\b/i) ? "research" : "general";

  const audienceMatch = normalized.match(/(?:untuk|target audiens(?:nya)?|audiens(?:nya)?)\\s+([^.,;]+)/i);
  const audience = audienceMatch?.[1]?.trim() || null;

  const deliverables = category === "video"
    ? ["Konsep dan tujuan video", "Target audiens dan pesan utama", "Naskah narasi", "Storyboard per adegan", "Catatan produksi"]
    : category === "software"
      ? ["Ringkasan kebutuhan", "Rancangan solusi", "Tahapan implementasi", "Risiko dan pengujian"]
      : category === "research"
        ? ["Pertanyaan riset", "Fakta yang perlu diverifikasi", "Kerangka analisis", "Kesimpulan dengan batasan sumber"]
        : ["Ringkasan tujuan", "Rencana pengerjaan", "Draf hasil", "Pemeriksaan kualitas"];

  return {
    objective: normalized,
    audience,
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
    ],
    video: category === "video" ? {
      durationSeconds: parseVideoDuration(normalized),
      sceneCount: parseSceneCount(normalized),
      language: has(normalized, /\bbahasa indonesia\b|\bindonesia\b/i) ? "Bahasa Indonesia" : "Bahasa sesuai instruksi pengguna"
    } : null
  };
}

export function createTaskPlan(analysis: TaskAnalysis): TaskPlan {
  return {
    steps: [
      { id: "research", role: "Researcher", goal: "Memetakan kebutuhan dan konteks tugas.", output: "Ringkasan kebutuhan, asumsi, dan informasi yang belum terverifikasi." },
      { id: "execute", role: "Executor", goal: "Menyusun draf hasil yang memenuhi instruksi.", output: analysis.category === "video" ? "Konsep, naskah, dan storyboard dengan durasi tepat." : "Draf solusi terstruktur." },
      { id: "review", role: "Reviewer", goal: "Memeriksa kelengkapan dan kecocokan terhadap instruksi.", output: "Temuan pemeriksaan dan rekomendasi perbaikan." }
    ]
  };
}

export function buildResearchBrief(analysis: TaskAnalysis): string {
  const categoryNotes: Record<TaskAnalysis["category"], string> = {
    video: "Konteks video disusun dari instruksi pengguna. Belum ada riset tren, data audiens, atau verifikasi fakta dari sumber eksternal.",
    software: "Jenis keluaran terdeteksi: rancangan perangkat lunak. Detail platform, pengguna, integrasi, dan batasan teknis perlu dikonfirmasi.",
    research: "Jenis keluaran terdeteksi: analisis/riset. Klaim faktual memerlukan sumber tepercaya yang belum diambil pada simulasi ini.",
    general: "Jenis keluaran terdeteksi: tugas umum. Ruang lingkup rinci perlu disesuaikan dengan konteks pengguna."
  };
  return [
    "RINGKASAN RESEARCHER (SIMULASI LOKAL)",
    "Tujuan: " + analysis.objective,
    categoryNotes[analysis.category],
    "",
    "Kebutuhan keluaran:",
    ...analysis.deliverables.map((item, index) => (index + 1) + ". " + item),
    "",
    "Asumsi dan batasan:",
    ...analysis.constraints.map((item) => "- " + item),
    "- Ringkasan ini berasal dari instruksi pengguna, bukan pencarian web."
  ].join("\n");
}

function sceneBoundaries(totalSeconds: number, count: number): Array<{ start: number; end: number }> {
  return Array.from({ length: count }, (_, index) => ({
    start: Math.round(index * totalSeconds / count),
    end: Math.round((index + 1) * totalSeconds / count)
  }));
}

function videoSceneContent(analysis: TaskAnalysis, index: number): { title: string; visual: string; narration: string; overlay: string } {
  const securityTopic = has(analysis.objective, /keamanan jaringan|network security|keamanan siber|cybersecurity|jaringan/i);
  if (securityTopic) {
    const scenes = [
      { title: "Pembuka: jaringan perlu dilindungi", visual: "Ilustrasi laptop dan ikon jaringan; tampilkan judul video.", narration: "Pernah membayangkan data di jaringan sekolah bisa tersebar jika kita lengah? Keamanan jaringan dimulai dari kebiasaan sederhana.", overlay: "Keamanan jaringan dimulai dari kita" },
      { title: "Lindungi akun dan Wi-Fi", visual: "Animasi kata sandi kuat, autentikasi dua faktor, dan simbol WPA2 atau WPA3 pada Wi-Fi.", narration: "Gunakan kata sandi yang kuat dan unik, aktifkan autentikasi dua faktor, serta pastikan Wi-Fi memakai pengamanan WPA2 atau WPA3.", overlay: "Kata sandi kuat • 2FA • WPA2/WPA3" },
      { title: "Waspada dan perbarui perangkat", visual: "Perlihatkan notifikasi pembaruan, ikon firewall, dan contoh pesan phishing yang diberi tanda peringatan.", narration: "Perbarui sistem secara rutin, aktifkan firewall, dan jangan sembarang membuka tautan atau lampiran mencurigakan. Selalu periksa sumber pesan.", overlay: "Update • Firewall • Waspada phishing" },
      { title: "Penutup: jadikan kebiasaan", visual: "Siswa menggunakan komputer laboratorium dengan aman; tampilkan rangkuman tiga poin.", narration: "Ingat: lindungi akun, amankan jaringan, dan berpikir sebelum mengeklik. Yuk, jadikan keamanan jaringan kebiasaan di sekolah!", overlay: "Aman berinternet dimulai dari kebiasaan" }
    ];
    return scenes[index % scenes.length];
  }
  const generic = [
    { title: "Pembuka", visual: "Judul dan visual yang langsung menggambarkan topik.", narration: "Pernah bertanya mengapa topik ini penting? Mari kita bahas secara singkat.", overlay: "Kenali topiknya" },
    { title: "Konteks", visual: "Ilustrasi situasi sehari-hari yang relevan.", narration: "Dalam kehidupan sehari-hari, memahami konteks membantu kita melihat masalah dengan lebih jelas.", overlay: "Mengapa ini penting?" },
    { title: "Poin utama", visual: "Tiga poin inti ditampilkan sebagai kartu informasi.", narration: "Pertama, pahami konsep dasarnya. Kedua, perhatikan contoh penerapannya. Ketiga, evaluasi hasilnya dengan cermat.", overlay: "Pahami • Terapkan • Evaluasi" },
    { title: "Penutup", visual: "Rangkuman poin utama dan ajakan bertindak.", narration: "Itulah hal utama yang perlu diingat. Terus belajar dan terapkan pengetahuan ini dalam kegiatan sehari-hari.", overlay: "Mulai terapkan hari ini" }
  ];
  return generic[index % generic.length];
}

export function buildExecutionDraft(analysis: TaskAnalysis, _research: string): string {
  if (analysis.category === "video" && analysis.video) {
    const { durationSeconds, sceneCount, language } = analysis.video;
    const boundaries = sceneBoundaries(durationSeconds, sceneCount);
    const scenes = boundaries.map((range, index) => {
      const content = videoSceneContent(analysis, index);
      return [
        "ADEGAN " + (index + 1) + " (" + range.start + "–" + range.end + " detik, " + (range.end - range.start) + " detik)",
        "Fungsi: " + content.title,
        "Visual: " + content.visual,
        "Narasi: " + content.narration,
        "Teks layar: " + content.overlay
      ].join("\n");
    });
    return [
      "DRAF EXECUTOR — NASKAH DAN STORYBOARD (SIMULASI LOKAL)",
      "",
      "Topik: " + analysis.objective,
      "Target audiens: " + (analysis.audience ?? "belum disebutkan; perlu ditentukan sebelum produksi."),
      "Bahasa: " + language,
      "Durasi target: " + durationSeconds + " detik",
      "Jumlah adegan: " + sceneCount,
      "",
      "NASKAH NARASI DAN STORYBOARD",
      ...scenes.flatMap((scene) => [scene, ""]),
      "CATATAN PRODUKSI",
      "- Gunakan transisi sederhana dan teks layar yang mudah dibaca.",
      "- Pastikan narasi dibacakan dengan tempo wajar dan sesuaikan penyuntingan dengan timecode.",
      "- Verifikasi klaim faktual dan gunakan aset visual yang memiliki izin penggunaan.",
      "- Draf ini berupa naskah teks; belum menghasilkan file video."
    ].join("\n");
  }

  return [
    "DRAF EXECUTOR (SIMULASI LOKAL)",
    "",
    "Tujuan: " + analysis.objective,
    "",
    "Rencana solusi:",
    "1. Konfirmasi ruang lingkup dan hasil akhir yang diharapkan.",
    "2. Kumpulkan informasi atau aset yang diperlukan.",
    "3. Kerjakan setiap bagian sesuai urutan prioritas.",
    "4. Uji hasil terhadap kriteria penerimaan.",
    "5. Dokumentasikan hasil, asumsi, dan pekerjaan lanjutan.",
    "",
    "Kriteria penerimaan:",
    ...analysis.acceptanceCriteria.map((item) => "- " + item)
  ].join("\n");
}

export function reviewExecutionDraft(analysis: TaskAnalysis, draft: string): {
  passed: boolean;
  score: number;
  findings: string[];
  output: string;
} {
  const checks: Array<{ label: string; pass: boolean }> = [
    { label: "Tujuan tugas dicantumkan", pass: draft.toLowerCase().includes(analysis.objective.toLowerCase().slice(0, 24)) },
    { label: "Draf hasil tersedia", pass: draft.trim().length > 180 },
    { label: "Struktur keluaran tersedia", pass: /\n\d\.|ADEGAN|NASKAH|Rencana solusi/i.test(draft) },
    { label: "Catatan produksi atau kriteria penerimaan tersedia", pass: /CATATAN PRODUKSI|Kriteria penerimaan/i.test(draft) }
  ];

  if (analysis.category === "video" && analysis.video) {
    const { durationSeconds, sceneCount } = analysis.video;
    const timecodes = Array.from(draft.matchAll(/\((\d+)–(\d+) detik,/g));
    const actualCount = (draft.match(/^ADEGAN \d+/gm) ?? []).length;
    const lastEnd = timecodes.length ? Number(timecodes[timecodes.length - 1][2]) : -1;
    checks.push(
      { label: "Jumlah adegan sesuai instruksi (" + sceneCount + ")", pass: actualCount === sceneCount },
      { label: "Timecode berakhir tepat pada " + durationSeconds + " detik", pass: timecodes.length === sceneCount && lastEnd === durationSeconds },
      { label: "Setiap adegan memiliki narasi dan visual", pass: (draft.match(/Narasi:/g) ?? []).length === sceneCount && (draft.match(/Visual:/g) ?? []).length === sceneCount },
      { label: "Naskah dan storyboard tersedia", pass: /NASKAH NARASI DAN STORYBOARD/.test(draft) },
      ...(analysis.audience ? [{ label: "Target audiens sesuai instruksi", pass: draft.toLowerCase().includes(analysis.audience.toLowerCase()) }] : [])
    );
    if (/keamanan jaringan|network security|keamanan siber|cybersecurity/i.test(analysis.objective)) {
      checks.push({ label: "Materi keamanan jaringan memuat praktik perlindungan dasar", pass: /kata sandi|password/i.test(draft) && /firewall/i.test(draft) && /phishing/i.test(draft) });
    }
  }

  const passedCount = checks.filter((item) => item.pass).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const findings = checks.map((item) => (item.pass ? "LULUS — " : "PERLU DILENGKAPI — ") + item.label);
  const passed = passedCount === checks.length;
  const output = [
    "HASIL REVIEWER (PEMERIKSAAN BERBASIS ATURAN)",
    "Skor kelengkapan: " + score + "/100",
    "Status: " + (passed ? "LULUS PEMERIKSAAN" : "PERLU REVISI"),
    "",
    ...findings,
    "",
    "Catatan: pemeriksaan ini memvalidasi aturan dan kelengkapan yang terdeteksi, bukan kebenaran faktual atau kualitas kreatif oleh model AI."
  ].join("\n");
  return { passed, score, findings, output };
}
