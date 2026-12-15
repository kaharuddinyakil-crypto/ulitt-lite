/**
 * ULITT (Lab) — Cloudflare Worker
 * --------------------------------
 * Proxy sederhana di depan Web App Google Apps Script, supaya:
 *  1. Browser bisa fetch() dari domain GitHub Pages/Cloudflare Pages tanpa diblokir CORS
 *     (Apps Script sendiri tidak bisa diatur header CORS-nya).
 *  2. URL /exec Apps Script yang panjang tidak perlu ditaruh langsung di frontend.
 *
 * CARA PASANG:
 * 1. https://dash.cloudflare.com -> Workers & Pages -> Create -> Worker.
 * 2. Tempel kode ini, ganti APPS_SCRIPT_URL dengan URL /exec dari deployment Apps Script kamu.
 * 3. Deploy. Salin URL worker (https://ulitt-proxy.<subdomain>.workers.dev) ke:
 *      - index.html      -> konstanta ENDPOINT_URL
 *      - dashboard.html  -> konstanta ENDPOINT_URL
 */

const APPS_SCRIPT_URL = "https://script.google.com/macros/s/GANTI_DENGAN_DEPLOYMENT_ID/exec";

// Batasi asal (origin) yang boleh memanggil worker ini. Ganti dengan domain GitHub Pages/Cloudflare Pages kamu.
const ALLOWED_ORIGINS = [
  "https://USERNAME.github.io",
  "https://ulitt-lab.pages.dev"
];

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    const target = APPS_SCRIPT_URL + url.search;

    let upstreamResponse;
    if (request.method === "POST") {
      const body = await request.text();
      upstreamResponse = await fetch(target, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body,
        redirect: "follow",
      });
    } else {
      upstreamResponse = await fetch(target, { method: "GET", redirect: "follow" });
    }

    const text = await upstreamResponse.text();
    return new Response(text, {
      status: upstreamResponse.status,
      headers: { ...headers, "Content-Type": "application/json;charset=utf-8" },
    });
  },
};
