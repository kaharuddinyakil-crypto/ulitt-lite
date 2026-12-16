import http.server, base64, os, urllib.parse

HTML = b"""<!DOCTYPE html><html><body style='font-family:sans-serif;padding:20px'>
<h3>Unggah foto (lokal)</h3>
<p>Pilih tujuan foto:</p>
<label><input type='radio' name='tujuan' value='motor.jpg' checked> Foto postingan (motor.jpg)</label><br>
<label><input type='radio' name='tujuan' value='profil.jpg'> Foto profil (profil.jpg)</label><br>
<label><input type='radio' name='tujuan' value='globe.png'> Ikon globe (globe.png)</label><br><br>
<input type='file' id='f' accept='image/*'><br><br>
<button onclick='kirim()'>Unggah</button>
<p id='s'></p>
<script>
function kirim(){
  var f = document.getElementById('f').files[0];
  if(!f){alert('Pilih foto dulu');return;}
  var tujuan = document.querySelector('input[name=tujuan]:checked').value;
  var r = new FileReader();
  r.onload = function(){
    fetch('/upload?nama=' + tujuan, {method:'POST', body:r.result})
      .then(function(res){return res.text();})
      .then(function(t){document.getElementById('s').textContent = t;});
  };
  r.readAsDataURL(f);
}
</script>
</body></html>"""

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(HTML)
    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        nama = qs.get('nama', ['motor.jpg'])[0]
        if nama not in ('motor.jpg', 'profil.jpg', 'globe.png'):
            nama = 'motor.jpg'
        length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(length).decode('utf-8')
        if ',' in body:
            body = body.split(',', 1)[1]
        data = base64.b64decode(body)
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), nama)
        with open(path, 'wb') as fobj:
            fobj.write(data)
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(("Berhasil disimpan sebagai " + nama).encode())

http.server.HTTPServer(("0.0.0.0", 8081), H).serve_forever()
