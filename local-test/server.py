"""
ULITT (Lab) - Server lokal sederhana, TANPA deploy, TANPA internet.
Menyajikan index.html + dashboard.html, dan menyimpan data lokasi
ke file lokasi_data.json di folder yang sama.

Jalankan:
    python3 server.py

Lalu buka di browser yang SAMA (Safari di HP yang sama dengan iSH):
    http://localhost:8080/index.html
    http://localhost:8080/dashboard.html
"""

import http.server
import json
import os
import urllib.parse
import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "lokasi_data.json")
MAX_ITEMS = 200


def load_data():
    if os.path.exists(DATA_FILE):
        try:
            with open(DATA_FILE, "r") as f:
                return json.load(f)
        except Exception:
            return []
    return []


def save_data(data):
    with open(DATA_FILE, "w") as f:
        json.dump(data, f)


class Handler(http.server.SimpleHTTPRequestHandler):
    def send_json(self, obj, status=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        if self.path.startswith("/api/lokasi"):
            try:
                length = int(self.headers.get("Content-Length", 0))
                body = self.rfile.read(length)
                payload = json.loads(body)

                lat = float(payload.get("latitude"))
                lng = float(payload.get("longitude"))
                if abs(lat) > 90 or abs(lng) > 180:
                    raise ValueError("Koordinat tidak valid.")

                data = load_data()
                data.insert(0, {
                    "timestampServer": datetime.datetime.utcnow().isoformat() + "Z",
                    "sessionId": str(payload.get("sessionId", "")),
                    "latitude": lat,
                    "longitude": lng,
                    "accuracy": payload.get("accuracy"),
                    "heading": payload.get("heading"),
                    "speed": payload.get("speed"),
                    "timestampDevice": payload.get("timestampDevice", ""),
                    "source": payload.get("source", "unknown"),
                })
                save_data(data[:MAX_ITEMS])
                self.send_json({"ok": True})
            except Exception as e:
                self.send_json({"ok": False, "error": str(e)}, status=400)
        else:
            self.send_error(404)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/lokasi"):
            qs = urllib.parse.parse_qs(parsed.query)
            action = qs.get("action", [""])[0]

            if action == "list":
                limit = int(qs.get("limit", ["50"])[0])
                self.send_json(load_data()[:limit])
            elif action == "hapus_semua":
                save_data([])
                self.send_json({"ok": True, "info": "Semua data lokasi dihapus."})
            else:
                self.send_json({"ok": True, "info": "ULITT local backend aktif. Gunakan ?action=list"})
        else:
            super().do_GET()


if __name__ == "__main__":
    os.chdir(BASE_DIR)
    port = 8080
    print(f"ULITT local server jalan di http://localhost:{port}/index.html")
    # ThreadingHTTPServer: supaya 1 koneksi yang "nyangkut" (misal dari tab Safari
    # yang masih terbuka) tidak memblokir request lain (misal POST dari tab lain).
    http.server.ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
