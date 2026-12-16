"""Cloud Island optional loopback launcher. Python 3.9+, standard library only."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from http.client import HTTPSConnection
import json
import re
import threading
import webbrowser

ROOT = Path(__file__).resolve().parents[1] / "dist"
PAGE = (ROOT / "index.html").read_bytes().replace(
    b"<head>", b'<head><meta name="cloud-bridge" content="local-v2">', 1
)
STATIC = re.compile(r"/(?:game\.(?:css|js)|art/[\w-]+\.webp|audio/\d+(?:-[A-Za-z]+)?\.mp3|music/[\w-]+\.mp3)", re.ASCII)
MIME = {".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".webp": "image/webp", ".mp3": "audio/mpeg"}
HOSTS = {"cn": "dashscope.aliyuncs.com", "sg": "dashscope-intl.aliyuncs.com"}
CHAT = "/compatible-mode/v1/chat/completions"
TARGETS = {
    "llm": (CHAT, "deepseek-v4.1-flash-1214"),
    "asr": (CHAT, "qwen3-asr-flash"),
    "tts": ("/api/v1/services/audio/tts/SpeechSynthesizer", "qwen-audio-3.1-tts-plus"),
}

def relay(path, raw, auth):
    match = re.fullmatch(r"/bailian/(cn|sg)/(tts|asr|llm)", path)
    if not match or not re.fullmatch(r"Bearer sk-[A-Za-z0-9_~.=-]{6,220}", auth):
        return 400, b"{}"
    area, task = match.groups()
    dest, model = TARGETS[task]
    try:
        content = json.loads(raw)
        if not isinstance(content, dict) or content.get("model") != model:
            return 400, b"{}"
    except (ValueError, RecursionError):
        return 400, b"{}"
    conn = HTTPSConnection(HOSTS[area], timeout=19)
    try:
        conn.request("POST", dest, raw, {"Content-Type":"application/json", "Authorization":auth})
        resp = conn.getresponse()
        if resp.status != 200:
            return (resp.status if 400 <= resp.status < 600 else 502), b"{}"
        body = resp.read(4_194_305)
        if len(body) > 4_194_304:
            return 502, b"{}"
        return 200, body
    except Exception:
        return 502, b"{}"
    finally:
        conn.close()

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def answer(self, code, payload=b"{}", mime="application/json"):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(payload)

    def do_GET(self):
        if self.headers.get("Host") != self.server.authority:
            return self.answer(404)
        path = self.path.partition("?")[0]
        if path in ("/", "/index.html", "/CloudIsland.html"):
            return self.answer(200, PAGE, "text/html; charset=utf-8")
        if not STATIC.fullmatch(path):
            return self.answer(404)
        asset = ROOT / path[1:]
        if not asset.is_file():
            return self.answer(404)
        self.answer(200, asset.read_bytes(), MIME[asset.suffix])

    do_HEAD = do_GET

    def do_POST(self):
        if self.headers.get("Host") != self.server.authority or self.headers.get("Origin") != "http://" + self.server.authority:
            return self.answer(403)
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self.answer(400)
        if not 0 < n < 1_500_000 or self.headers.get_content_type() != "application/json":
            return self.answer(400)
        self.answer(*relay(self.path, self.rfile.read(n), self.headers.get("Authorization", "")))

def run():
    for port in range(18539, 18550):
        try:
            server = ThreadingHTTPServer(("127.0.0.1",port), Handler)
            break
        except OSError:
            continue
    else:
        raise SystemExit("No local port available.")
    server.authority = f"127.0.0.1:{port}"
    url = "http://" + server.authority + "/"
    print("Cloud Island   " + url + "\nKeep this window open. Press Ctrl+C to stop.")
    threading.Timer(.5,lambda: webbrowser.open(url)).start()
    with server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == "__main__":
    run()

