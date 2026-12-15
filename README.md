# ULITT (Lab) — Simulasi Consent Lokasi

Demo lab keamanan: 1 halaman (`index.html`) yang meminta izin lokasi secara
**eksplisit dan transparan**, lalu 1 dashboard (`dashboard.html`) untuk melihat
hasilnya di peta + link langsung ke Google Maps.

Banner "SIMULASI LAB KEAMANAN" di `index.html` **selalu tampil** dan tidak bisa
disembunyikan lewat CSS — ini disengaja, supaya jelas bahwa ini materi edukasi/demo,
bukan halaman media sosial asli.

## Arsitektur (hanya Cloudflare, tanpa Google)

```
Browser (index.html)     --consent + GPS-->  Cloudflare Worker  -->  Cloudflare KV
Browser (dashboard.html) <--JSON lokasi----  Cloudflare Worker  <--  Cloudflare KV
```

Satu Worker menangani semuanya: terima data (POST), simpan ke KV, dan kembalikan
untuk dashboard (GET). Tidak perlu Google Sheets / Apps Script lagi.

## Langkah Deploy

### 1. Cloudflare Worker + KV (backend, satu-satunya yang perlu di-deploy)
1. `dash.cloudflare.com` → **Workers & Pages** → **Create** → **Worker**
2. Beri nama, misalnya `ulitt-proxy` → **Deploy** (boleh dengan kode default dulu)
3. Buka worker itu → **Settings** → **Variables** → bagian **KV Namespace Bindings** → **Add binding**:
   - Variable name: `ULITT_KV`
   - KV namespace: **Create new** → nama `ulitt-lokasi` → **Save**
4. Buka **Edit code** (atau **Quick edit**) → hapus semua isi default → tempel isi `cloudflare-worker/worker.js` dari repo ini
5. Di bagian atas kode, ganti `ALLOWED_ORIGINS` dengan domain GitHub Pages kamu (sudah terisi `https://kaharuddinyakil-crypto.github.io`)
6. **Deploy**
7. Salin URL worker-nya, formatnya: `https://ulitt-proxy.<subdomain-kamu>.workers.dev`

### 2. Sambungkan ke frontend
Kirim URL worker dari langkah 1 ke Claude (di chat ini) — nanti `ENDPOINT_URL` di
`index.html` dan `dashboard.html` diupdate otomatis dan di-push ke repo.

### 3. Tes
- Buka `index.html` → tap "Coba Simulasi Permintaan Lokasi" → Setuju → izinkan lokasi
- Buka `dashboard.html` → lokasi harusnya muncul di peta + tabel

## Privasi & Batasan

- Lokasi **hanya** terkirim setelah pengguna menekan "Setuju & Bagikan" DAN mengizinkan
  prompt lokasi bawaan browser. Tidak ada pengambilan diam-diam.
- Akurasi (`accuracy`) adalah nilai asli dari browser (meter), bukan angka rekaan.
- Tidak ada fitur pelacakan nomor telepon, BTS, atau identitas.
- Kalau belum ada data, dashboard menampilkan:
  **"LOKASI TIDAK TERSEDIA — BELUM ADA DATA LOKASI YANG DAPAT DIVERIFIKASI."**
- Untuk menghapus semua data: buka `<URL-WORKER>?action=hapus_semua` di browser.
- **Penting secara etis/hukum:** gunakan ini hanya terhadap orang yang benar-benar
  memberi persetujuan sadar (misalnya peserta pelatihan security awareness, atau
  demo ke tim sendiri) — jangan dipakai untuk mengambil lokasi orang lain tanpa
  sepengetahuan mereka, karena itu melanggar hukum privasi/ITE dan merupakan
  penyalahgunaan tool ini.
