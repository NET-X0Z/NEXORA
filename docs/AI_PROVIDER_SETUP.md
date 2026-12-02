# Mengaktifkan AI Provider NEXORA

NEXORA tetap berjalan dalam mode simulasi lokal secara default. Provider eksternal hanya dapat digunakan setelah opt-in eksplisit.

Untuk lingkungan yang dikelola oleh orang dewasa yang berwenang dan telah menyetujui ketentuan provider, aktifkan provider dengan empat Environment Variables pada Vercel Project Settings → Environment Variables:

- `NEXORA_AI_ENABLED`: isi `true` untuk opt-in eksplisit; nilai lain mempertahankan mock mode.\n- `NEXORA_AI_BASE_URL`: URL dasar API provider, tanpa akhiran `/chat/completions`.
- `NEXORA_AI_API_KEY`: API key provider.
- `NEXORA_AI_MODEL`: ID model yang disediakan provider.

Contoh format URL (placeholder, bukan endpoint yang bisa langsung dipakai):
`https://provider.example/v1`

Ketentuan keamanan:
- Isi variabel hanya di server-side Vercel Environment Variables.
- Jangan gunakan awalan `NEXT_PUBLIC_` untuk API key.
- Jangan commit file `.env` atau mengirim API key ke chat.
- Gunakan endpoint HTTPS untuk production.
- Periksa kebijakan harga, batas gratis, kuota, dan usia/izin akun provider sebelum mengaktifkannya.
- Jangan mengaktifkan billing berbayar tanpa persetujuan pemilik akun.

Jika `NEXORA_AI_ENABLED` bukan `true`, NEXORA menggunakan mock/local engine dan tidak membaca kredensial provider. Jika opt-in aktif tetapi salah satu konfigurasi provider tidak tersedia, proses akan menolak konfigurasi yang tidak lengkap.

Batasan adapter saat ini:
- Mendukung satu endpoint OpenAI-compatible untuk text chat completions.
- Belum menjalankan web search, browser tools, file tools, atau aksi eksternal.
- Setiap tugas menjalankan Researcher, Executor, dan Reviewer secara berurutan.
- Revisi otomatis maksimal satu kali.
- Batas waktu provider maksimal 7 detik per request dan total orkestrasi maksimal 42 detik.\n- Hasil AI tetap harus diperiksa manusia.
