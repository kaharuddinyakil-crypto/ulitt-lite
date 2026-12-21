/**
 * ULITT v2 - Cloudflare Worker + KV
 * Lokasi hanya diterima dari halaman yang meminta persetujuan eksplisit.
 * Dashboard membaca data menggunakan secret DASHBOARD_TOKEN.
 * KV binding yang diperlukan: ULITT_KV
 */

const ALLOWED_ORIGINS = [
  "https://kaharuddinyakil-crypto.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080"
];

const LOCATIONS_KEY = "lokasi_list";
const SESSIONS_KEY = "ulitt_sessions";
const MAX_ITEMS = 500;
const MAX_SESSIONS = 100;

function json(data, status, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Vary": "Origin"
  };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return new Response(JSON.stringify(data), { status: status || 200, headers });
}

function isAllowedOrigin(origin) {
  return ALLOWED_ORIGINS.includes(origin);
}

function isAuthorized(request, env) {
  const expected = env.DASHBOARD_TOKEN;
  if (!expected) return false;
  const header = request.headers.get("Authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  return supplied.length > 0 && supplied === expected;
}

async function readJsonBody(request) {
  const raw = await request.text();
  if (!raw || raw.length > 12000) throw new Error("Isi permintaan kosong atau terlalu besar.");
  return JSON.parse(raw);
}

async function readLocations(env) {
  const raw = await env.ULITT_KV.get(LOCATIONS_KEY);
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch (_) {
    return [];
  }
}

async function readSessions(env) {
  const raw = await env.ULITT_KV.get(SESSIONS_KEY);
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch (_) {
    return {};
  }
}

async function updateSession(env, sessionId, patch) {
  const sessions = await readSessions(env);
  sessions[sessionId] = {
    ...(sessions[sessionId] || {}),
    sessionId,
    ...patch
  };

  const sorted = Object.values(sessions)
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
    .slice(0, MAX_SESSIONS);
  const compact = {};
  for (const session of sorted) compact[session.sessionId] = session;
  await env.ULITT_KV.put(SESSIONS_KEY, JSON.stringify(compact));
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);
    const action = (url.searchParams.get("action") || "health").toLowerCase();

    if (request.method === "OPTIONS") {
      if (!isAllowedOrigin(origin)) return json({ ok: false, error: "Origin tidak diizinkan." }, 403, origin);
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    if (action === "health" && request.method === "GET") {
      return json({
        ok: true,
        service: "ULITT Worker",
        version: "2.0.0",
        storage: env.ULITT_KV ? "ready" : "missing_binding",
        dashboardAuth: env.DASHBOARD_TOKEN ? "configured" : "missing_secret"
      }, 200, origin);
    }

    if (!isAllowedOrigin(origin)) {
      return json({ ok: false, error: "Origin tidak diizinkan. Periksa ALLOWED_ORIGINS pada Worker." }, 403, origin);
    }

    if (!env.ULITT_KV) {
      return json({ ok: false, error: "Binding ULITT_KV belum dipasang pada Cloudflare Worker." }, 503, origin);
    }

    if (request.method === "GET" && action === "list") {
      if (!env.DASHBOARD_TOKEN) {
        return json({ ok: false, error: "Secret DASHBOARD_TOKEN belum dibuat di Cloudflare." }, 503, origin);
      }
      if (!isAuthorized(request, env)) {
        return json({ ok: false, error: "Token dashboard salah atau belum diisi." }, 401, origin);
      }

      const requested = Number(url.searchParams.get("limit")) || 100;
      const limit = Math.max(1, Math.min(requested, MAX_ITEMS));
      const all = await readLocations(env);
      // Abaikan data versi lama yang tidak menyimpan bukti persetujuan eksplisit.
      const items = all.filter(item => item && item.consent === true).slice(0, limit);
      const sessions = await readSessions(env);
      return json({ ok: true, items, sessions: Object.values(sessions) }, 200, origin);
    }

    if (request.method === "POST") {
      if (action === "location") {
        try {
          const body = await readJsonBody(request);
          const latitude = Number(body.latitude);
          const longitude = Number(body.longitude);
          const sessionId = String(body.sessionId || "").trim();
          const accuracy = body.accuracy == null ? null : Number(body.accuracy);

          if (body.consent !== true || !body.consentAt) {
            return json({ ok: false, error: "Persetujuan eksplisit tidak ditemukan." }, 400, origin);
          }
          if (!sessionId || sessionId.length > 80) {
            return json({ ok: false, error: "ID sesi tidak valid." }, 400, origin);
          }
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
            return json({ ok: false, error: "Koordinat tidak valid." }, 400, origin);
          }
          if (accuracy !== null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100000)) {
            return json({ ok: false, error: "Nilai akurasi tidak valid." }, 400, origin);
          }

          const timestampServer = new Date().toISOString();
          const row = {
            timestampServer,
            timestampDevice: String(body.timestampDevice || ""),
            consentAt: String(body.consentAt),
            consent: true,
            sessionId,
            latitude,
            longitude,
            accuracy,
            heading: body.heading == null ? null : Number(body.heading),
            speed: body.speed == null ? null : Number(body.speed),
            source: "ulitt-consented-browser-geolocation"
          };

          const list = await readLocations(env);
          list.unshift(row);
          await env.ULITT_KV.put(LOCATIONS_KEY, JSON.stringify(list.slice(0, MAX_ITEMS)));
          await updateSession(env, sessionId, {
            status: "active",
            startedAt: body.consentAt,
            lastSeen: timestampServer,
            updatedAt: timestampServer
          });

          return json({ ok: true, stored: true, timestampServer }, 200, origin);
        } catch (error) {
          return json({ ok: false, error: error && error.message ? error.message : "Gagal memproses lokasi." }, 400, origin);
        }
      }

      if (action === "stop") {
        try {
          const body = await readJsonBody(request);
          const sessionId = String(body.sessionId || "").trim();
          if (body.consent !== true || !sessionId || sessionId.length > 80) {
            return json({ ok: false, error: "Data penghentian sesi tidak valid." }, 400, origin);
          }
          const timestampServer = new Date().toISOString();
          await updateSession(env, sessionId, {
            status: "stopped",
            stoppedAt: timestampServer,
            updatedAt: timestampServer
          });
          return json({ ok: true, stopped: true }, 200, origin);
        } catch (error) {
          return json({ ok: false, error: error && error.message ? error.message : "Gagal menghentikan sesi." }, 400, origin);
        }
      }

      if (action === "clear") {
        if (!isAuthorized(request, env)) {
          return json({ ok: false, error: "Token dashboard salah atau belum diisi." }, 401, origin);
        }
        await env.ULITT_KV.delete(LOCATIONS_KEY);
        await env.ULITT_KV.delete(SESSIONS_KEY);
        return json({ ok: true, message: "Riwayat lokasi berhasil dihapus." }, 200, origin);
      }
    }

    return json({ ok: false, error: "Endpoint tidak ditemukan. Gunakan action=health, list, location, stop, atau clear." }, 404, origin);
  }
};
