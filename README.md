# ULITT v2 — GitHub Pages + Cloudflare Worker + OpenStreetMap

Paket ini menggunakan Leaflet + OpenStreetMap, tanpa Google Maps API key atau Google Cloud billing.

## URL Worker

Sudah diatur ke: `https://facebook.ulitt-ops.workers.dev`

## Isi paket

- `index.html` — halaman berbagi lokasi dengan persetujuan eksplisit.
- `dashboard.html` — dashboard peta dan riwayat lokasi.
- `config.js` — URL Worker (sudah diisi).
- `cloudflare-worker/worker.js` — kode backend ULITT v2.
- `motor.jpg`, `profil.jpg`, `globe.png` — aset tampilan.
- `.nojekyll` — konfigurasi GitHub Pages.

## Langkah pemasangan

### 1. GitHub Pages

Ekstrak ZIP ini, lalu unggah **isi ZIP langsung ke root repository** GitHub Pages. Jangan unggah folder pembungkus ZIP sebagai subfolder. Ganti `index.html` dan `dashboard.html` lama, tambahkan `config.js` dan folder `cloudflare-worker`. Pertahankan aset gambar jika namanya sama.

### 2. Cloudflare Worker yang sudah ada

Jangan buat Worker atau subdomain baru. Buka Worker dengan URL `https://facebook.ulitt-ops.workers.dev`, pilih **Edit code**, ganti isi kode dengan `cloudflare-worker/worker.js`, lalu **Deploy**.

Pastikan KV binding bernama `ULITT_KV` tetap terhubung ke namespace ULITT yang sudah dipakai. Jangan menghapus namespace lama.

### 3. Secret dashboard

Pada Worker yang sama, buka **Settings → Variables and Secrets** dan tambahkan secret:

- Name: `DASHBOARD_TOKEN`
- Value: buat token/password acak yang panjang, simpan sendiri, jangan masukkan ke GitHub.

Token ini dipakai saat login dashboard.

### 4. CORS / domain GitHub Pages

`ALLOWED_ORIGINS` pada `cloudflare-worker/worker.js` saat ini berisi `https://kaharuddinyakil-crypto.github.io` berdasarkan README repository yang dikirim. Jika alamat GitHub Pages kamu berbeda, ubah origin tersebut (hanya skema + host, tanpa path), lalu deploy ulang Worker.

### 5. Tes

1. Buka halaman `index.html` di GitHub Pages.
2. Baca pemberitahuan, lalu tekan **Setuju & Mulai Berbagi** hanya jika memang ingin membagikan lokasi perangkat.
3. Izinkan permintaan lokasi browser.
4. Pastikan halaman pengirim menyatakan pembaruan berhasil dikirim.
5. Buka `dashboard.html`, masukkan `DASHBOARD_TOKEN`, dan periksa titik serta riwayat.

## Endpoint Worker

- `GET ?action=health` — pemeriksaan layanan.
- `POST ?action=location` — menerima lokasi setelah persetujuan eksplisit.
- `POST ?action=stop` — menandai sesi berhenti.
- `GET ?action=list&limit=200` — membaca data, wajib `Authorization: Bearer DASHBOARD_TOKEN`.
- `POST ?action=clear` — menghapus riwayat, wajib token dashboard.

## Privasi dan peta

Halaman pengirim tidak meminta lokasi saat halaman dibuka. Pengguna harus membaca pemberitahuan, menekan tombol persetujuan, dan menyetujui prompt browser. Pengguna dapat menghentikan berbagi kapan saja.

Peta memakai tile publik OpenStreetMap dengan atribusi. Tile publik bersifat best-effort dan memiliki kebijakan penggunaan wajar: https://operations.osmfoundation.org/policies/tiles/
