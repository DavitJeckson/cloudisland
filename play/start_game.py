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
STATIC = re.compile(r"/(?:favicon\.svg|game\.(?:css|js)|art/[\w-]+\.webp|audio/\d+(?:-[A-Za-z]+)?\.mp3|music/[\w-]+\.(?:ogg|mp3))", re.ASCII)
MIME = {".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg"}
HOSTS = {"cn": "dashscope.aliyuncs.com"}
CHAT = "/compatible-mode/v1/chat/completions"
TARGETS = {
    "llm": (CHAT, "deepseek-v4.1-flash-1214"),
    "asr": (CHAT, "qwen3-asr-flash"),
    "tts": ("/api/v1/services/audio/tts/SpeechSynthesizer", "qwen-audio-3.1-tts-plus"),
}

DEEPSEEK = {"llm": "/chat/completions", "asr": "/v1/tools/asr", "tts": "/v1/tools/tts"}


def relay(path, raw, auth, content_type="application/json"):
    ali = re.fullmatch(r"/bailian/(cn)/(tts|asr|llm)", path)
    deep = re.fullmatch(r"/deepseek/(tts|asr|llm)", path)
    if not (ali or deep) or not re.fullmatch(r"Bearer sk-[A-Za-z0-9_~.=-]{6,220}", auth):
        return 400, b"{}"
    if deep:
        task = deep[1]
        host, dest = "api.deepseek.com", DEEPSEEK[task]
        model = "deepseek-flash"
    else:
        area, task = ali.groups()
        host = HOSTS[area]
        dest, model = TARGETS[task]

    if deep and task == "asr":
        boundary = re.fullmatch(r"multipart/form-data; boundary=([A-Za-z0-9_-]{1,70})", content_type)
        if not boundary or not raw.startswith(b"--" + boundary[1].encode() + b"\r\n"):
            return 400, b"{}"
        fields, _, wav = raw.partition(b"\r\n\r\n")
        if b'name="file"' not in fields or not wav.startswith(b"RIFF") or wav[8:12] != b"WAVE":
            return 400, b"{}"
    else:
        if content_type != "application/json":
            return 400, b"{}"
        try:
            content = json.loads(raw)
        except (ValueError, RecursionError):
            return 400, b"{}"
        if not isinstance(content, dict):
            return 400, b"{}"
        if deep and task == "tts":
            if (set(content) != {"text", "voice_id", "format"} or
                    content["format"] != "wav" or content["voice_id"] not in ("stella", "tide") or
                    not isinstance(content["text"], str) or not 0 < len(content["text"]) <= 1000):
                return 400, b"{}"
        elif content.get("model") != model:
            return 400, b"{}"

    conn = HTTPSConnection(host, timeout=19)
    try:
        conn.request("POST", dest, raw, {"Content-Type":content_type, "Authorization":auth})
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
        versioned = (code == 200 and self.command in ("GET", "HEAD")
                     and STATIC.fullmatch(self.path.partition("?")[0])
                     and re.fullmatch(r"v=[a-f0-9]{12}", self.path.partition("?")[2]))
        self.send_header("Cache-Control", "private, max-age=604800" if versioned else "no-store")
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
        if not 0 < n < 1_500_000:
            return self.answer(400)
        code, body = relay(self.path, self.rfile.read(n), self.headers.get("Authorization", ""),
                           self.headers.get("Content-Type", ""))
        mime = "audio/wav" if code == 200 and self.path == "/deepseek/tts" else "application/json"
        self.answer(code, body, mime)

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

