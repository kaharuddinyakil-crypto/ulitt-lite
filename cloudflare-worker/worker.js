/**
 * ULITT (Lab) — Cloudflare Worker (all-in-one backend)
 * -----------------------------------------------------
 * Tidak perlu Google Apps Script sama sekali. Worker ini:
 *  1. Menerima lokasi dari index.html (POST) dan menyimpannya ke Cloudflare KV.
 *  2. Menyediakan data itu lagi untuk dashboard.html (GET ?action=list).
 *  3. Menangani CORS, supaya bisa diakses dari GitHub Pages.
 *
 * CARA PASANG (semua di dash.cloudflare.com, lewat HP juga bisa):
 * 1. Workers & Pages -> Create -> Worker -> kasih nama (misal "ulitt-proxy") -> Deploy dulu (boleh kosong).
 * 2. Buka Worker itu -> Settings -> Variables -> "KV Namespace Bindings" -> Add binding:
 *      - Variable name : ULITT_KV
 *      - KV namespace  : Create new -> beri nama "ulitt-lokasi" -> Save
 * 3. Buka tab "Edit code" (atau Quick edit) -> hapus semua isi default -> tempel kode ini -> Deploy.
 * 4. Ganti ALLOWED_ORIGINS di bawah dengan domain GitHub Pages kamu.
 * 5. Salin URL worker-nya (https://ulitt-proxy.<subdomain>.workers.dev), pakai sebagai
 *    ENDPOINT_URL di index.html dan dashboard.html.
 */

const ALLOWED_ORIGINS = [
  "https://kaharuddinyakil-crypto.github.io",
];

const MAX_ITEMS = 200;
const KV_KEY = "lokasi_list";

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json;charset=utf-8",
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (request.method === "POST") {
      try {
        const body = await request.json();
        const lat = Number(body.latitude);
        const lng = Number(body.longitude);

        if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
          return new Response(JSON.stringify({ ok: false, error: "Koordinat tidak valid." }), { status: 400, headers });
        }

        const existingRaw = await env.ULITT_KV.get(KV_KEY);
        const list = existingRaw ? JSON.parse(existingRaw) : [];

        list.unshift({
          timestampServer: new Date().toISOString(),
          sessionId: String(body.sessionId || ""),
          latitude: lat,
          longitude: lng,
          accuracy: body.accuracy != null ? Number(body.accuracy) : null,
          heading: body.heading ?? null,
          speed: body.speed ?? null,
          timestampDevice: body.timestampDevice || "",
          source: body.source || "unknown",
          verificationStatus: "unverified",
        });

        await env.ULITT_KV.put(KV_KEY, JSON.stringify(list.slice(0, MAX_ITEMS)));

        return new Response(JSON.stringify({ ok: true }), { headers });
      } catch (err) {
        return new Response(JSON.stringify({ ok: false, error: String(err) }), { status: 500, headers });
      }
    }

    // GET
    const action = (url.searchParams.get("action") || "").toLowerCase();

    if (action === "list") {
      const limit = Math.min(Number(url.searchParams.get("limit")) || 50, MAX_ITEMS);
      const raw = await env.ULITT_KV.get(KV_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return new Response(JSON.stringify(list.slice(0, limit)), { headers });
    }

    if (action === "hapus_semua") {
      await env.ULITT_KV.delete(KV_KEY);
      return new Response(JSON.stringify({ ok: true, info: "Semua data lokasi dihapus." }), { headers });
    }

    return new Response(JSON.stringify({ ok: true, info: "ULITT Lab backend aktif. Gunakan ?action=list" }), { headers });
  },
};
