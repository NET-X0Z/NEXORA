# Mengaktifkan Cloudflare Workers AI di NEXORA

NEXORA tetap menggunakan Vercel untuk hosting Next.js dan Supabase untuk autentikasi/database. Cloudflare Workers AI dipakai sebagai layanan inference melalui REST API OpenAI-compatible; Worker placeholder bernama `nexora` tidak perlu dipakai untuk jalur ini.

## Environment variables di Vercel

Atur di Project → Settings → Environment Variables:

- `NEXORA_AI_ENABLED`: `true` untuk mengaktifkan model; tetap `false` sampai seluruh konfigurasi dan persetujuan penggunaan siap.
- `NEXORA_AI_PROVIDER`: `cloudflare-workers-ai`.
- `CLOUDFLARE_ACCOUNT_ID`: Account ID Cloudflare.
- `CLOUDFLARE_API_TOKEN`: token server-side dengan izin minimum Account → Workers AI → Read.
- `NEXORA_AI_MODEL`: `@cf/zai-org/glm-4.7-flash` sebagai model awal yang disarankan.

Adapter membentuk endpoint secara otomatis:
`https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1/chat/completions`.

## Keamanan dan biaya

- Simpan token hanya sebagai Encrypted/Sensitive environment variable di Vercel. Jangan gunakan prefix `NEXT_PUBLIC_`, jangan commit, dan jangan kirim token ke chat.
- Gunakan izin minimum yang diperlukan. Jangan memakai Global API Key.
- Workers AI memiliki alokasi gratis harian 10.000 Neurons pada Workers Free. Jika batas tercapai pada paket Free, permintaan berikutnya gagal sampai kuota reset; penggunaan di atas alokasi pada Workers Paid dapat dikenai biaya. Periksa harga model dan dashboard Usage sebelum mengaktifkan.
- Jangan aktifkan billing berbayar tanpa persetujuan pemilik akun.
- Setelah mengubah environment variables, lakukan redeploy Production.
- Jika konfigurasi tidak lengkap, adapter akan menolak permintaan dan tidak diam-diam berpindah ke mock.

## Alur

1. Researcher menghasilkan ringkasan berdasarkan instruksi dan konteks yang tersedia; tidak mengaku melakukan riset web.
2. Executor membuat deliverable.
3. Reviewer mengaudit hasil.
4. Jika pemeriksaan aturan gagal, Executor mendapat maksimal satu kesempatan revisi.
5. Final output tetap harus ditinjau manusia.

Sumber resmi:
- https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/workers-ai/models/
