/**
 * ULITT (Lab) — Backend Google Apps Script
 * -----------------------------------------
 * Menyimpan data lokasi yang dikirim dengan consent eksplisit dari index.html,
 * dan menyediakannya kembali untuk dashboard.html.
 *
 * CARA PASANG:
 * 1. Buka https://script.google.com -> New Project -> tempel file ini sebagai Code.gs
 * 2. Buat Google Spreadsheet baru, salin Spreadsheet ID-nya (dari URL), isi di SHEET_ID di bawah.
 * 3. Di sheet pertama, beri nama tab "Lokasi" (atau biarkan default, kode akan membuatnya).
 * 4. Deploy -> New deployment -> type: Web app.
 *      - Execute as: Me
 *      - Who has access: Anyone (lalu dibatasi lewat Cloudflare Worker / token di langkah berikutnya)
 * 5. Salin URL /exec yang diberikan, pakai sebagai target di cloudflare-worker/worker.js (APPS_SCRIPT_URL).
 *
 * CATATAN PRIVASI:
 * - Hanya menyimpan data yang benar-benar dikirim oleh browser (tidak ada rekayasa koordinat).
 * - Sediakan cara hapus data (lihat fungsi hapusSemuaData / hapusSesi) sesuai kebutuhan audit.
 */

const SHEET_ID = "GANTI_DENGAN_SPREADSHEET_ID_KAMU";
const SHEET_NAME = "Lokasi";
const MAX_ROWS_RETURNED = 200;

function getSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow([
      "timestampServer", "sessionId", "latitude", "longitude",
      "accuracy", "heading", "speed", "timestampDevice", "source", "verificationStatus"
    ]);
  }
  return sheet;
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);

    // Validasi dasar — tolak data yang jelas tidak valid, jangan pernah mengarang nilai.
    const lat = Number(body.latitude);
    const lng = Number(body.longitude);
    if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return jsonOutput_({ ok: false, error: "Koordinat tidak valid." });
    }

    const sheet = getSheet_();
    sheet.appendRow([
      new Date().toISOString(),
      String(body.sessionId || ""),
      lat,
      lng,
      body.accuracy != null ? Number(body.accuracy) : "",
      body.heading != null ? body.heading : "",
      body.speed != null ? body.speed : "",
      body.timestampDevice || "",
      body.source || "unknown",
      "unverified" // status verifikasi awal; ubah manual/alur lain jika ada proses verifikasi
    ]);

    return jsonOutput_({ ok: true });
  } catch (err) {
    return jsonOutput_({ ok: false, error: String(err) });
  }
}

function doGet(e) {
  const action = (e.parameter.action || "").toLowerCase();

  if (action === "list") {
    const limit = Math.min(Number(e.parameter.limit) || 50, MAX_ROWS_RETURNED);
    const sheet = getSheet_();
    const values = sheet.getDataRange().getValues();
    const headers = values.shift(); // baris pertama = header

    const rows = values
      .map(function (r) {
        const obj = {};
        headers.forEach(function (h, i) { obj[h] = r[i]; });
        return obj;
      })
      .reverse() // terbaru dulu
      .slice(0, limit);

    return jsonOutput_(rows);
  }

  return jsonOutput_({ ok: true, info: "ULITT Lab backend aktif. Gunakan ?action=list" });
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Jalankan manual dari editor Apps Script untuk menghapus SEMUA data
 * (dipakai untuk memenuhi kebutuhan "penghapusan data lokasi" di prinsip privasi).
 */
function hapusSemuaData() {
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).clearContent();
}

/**
 * Hapus baris berdasarkan sessionId tertentu.
 * Jalankan manual dari editor, atau panggil lewat fungsi tambahan jika mau diekspos.
 */
function hapusSesi(sessionId) {
  const sheet = getSheet_();
  const values = sheet.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    if (values[i][1] === sessionId) {
      sheet.deleteRow(i + 1);
    }
  }
}
