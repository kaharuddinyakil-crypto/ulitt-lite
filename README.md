# ULITT (Lab) — Simulasi Consent Lokasi

Versi sederhana: 1 halaman demo lab keamanan (`index.html`) yang meminta izin lokasi
secara **eksplisit dan transparan**, lalu 1 dashboard (`dashboard.html`) untuk melihat
hasilnya di peta + link langsung ke Google Maps.

Banner "SIMULASI LAB KEAMANAN" di `index.html` **selalu tampil** dan tidak bisa
disembunyikan lewat CSS — ini disengaja, supaya jelas bahwa ini materi edukasi/demo,
bukan halaman media sosial asli.

## Arsitektur

```
Browser (index.html)  --consent + GPS-->  Cloudflare Worker  -->  Google Apps Script  -->  Google Sheet
Browser (dashboard.html) <--JSON lokasi--  Cloudflare Worker  <--  Google Apps Script  <--  Google Sheet
```

Worker dipakai sebagai proxy karena Apps Script Web App tidak bisa diatur header CORS-nya
secara langsung — tanpa proxy ini, `fetch()` dari domain GitHub Pages/Cloudflare Pages akan
diblokir browser.

## Langkah Deploy

### 1. Google Apps Script (backend + penyimpanan)
1. Buat Google Spreadsheet baru, salin **Spreadsheet ID** dari URL-nya.
2. Buka https://script.google.com → *New project* → tempel isi `apps-script/Code.gs`.
3. Ganti `SHEET_ID` di baris atas dengan Spreadsheet ID kamu.
4. *Deploy* → *New deployment* → type **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Salin URL `.../exec` yang muncul.

### 2. Cloudflare Worker (proxy + CORS)
1. https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Worker**.
2. Tempel isi `cloudflare-worker/worker.js`.
3. Ganti `APPS_SCRIPT_URL` dengan URL `/exec` dari langkah 1.
4. Ganti `ALLOWED_ORIGINS` dengan domain tempat kamu akan hosting `index.html` & `dashboard.html`
   (misalnya `https://USERNAME.github.io` atau domain Cloudflare Pages kamu).
5. Deploy, salin URL worker-nya (`https://ulitt-proxy.<subdomain>.workers.dev`).

### 3. Frontend (GitHub Pages / Cloudflare Pages)
1. Push folder ini ke repo GitHub.
2. Di `index.html` dan `dashboard.html`, ganti konstanta `ENDPOINT_URL` dengan URL worker dari langkah 2.
3. Aktifkan GitHub Pages (Settings → Pages → branch `main` → folder root), **atau**
   hubungkan repo ke Cloudflare Pages.
4. Buka `index.html` dari HP/laptop → klik tombol demo → setujui → cek `dashboard.html`.

## Privasi & Batasan (jujur, sesuai yang benar-benar terjadi)

- Lokasi **hanya** terkirim setelah pengguna menekan "Setuju & Bagikan" di modal consent
  DAN mengizinkan prompt lokasi bawaan browser. Tidak ada pengambilan diam-diam.
- Akurasi (`accuracy`) adalah nilai asli dari browser (meter), bukan angka rekaan.
  Kategori HIGH/MEDIUM/LOW di dashboard dihitung langsung dari nilai itu.
- Tidak ada fitur pelacakan nomor telepon, BTS, atau identitas — sesuai permintaan,
  fokus hanya pada izin lokasi → GPS → peta.
- Jika belum ada data sama sekali, dashboard akan menampilkan:
  **"LOKASI TIDAK TERSEDIA — BELUM ADA DATA LOKASI YANG DAPAT DIVERIFIKASI."**
- Untuk menghapus data: jalankan fungsi `hapusSemuaData()` atau `hapusSesi(sessionId)`
  langsung dari editor Apps Script.
- **Penting secara etis/hukum:** gunakan ini hanya terhadap orang yang benar-benar
  memberi persetujuan sadar (misalnya peserta pelatihan security awareness, atau
  demo ke tim sendiri) — jangan dipakai untuk mengambil lokasi orang lain tanpa
  sepengetahuan mereka, karena itu melanggar hukum privasi/ITE dan merupakan
  penyalahgunaan tool ini.
