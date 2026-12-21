"""Offline checks for the optional Python launcher. No HTTP requests or real keys."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "play"))
import start_game as game


class LauncherTests(unittest.TestCase):
    def test_local_bridge(self):
        self.assertEqual(game.PAGE.count(b'<meta name="cloud-bridge" content="local-v2">'), 1)
        self.assertIn(b'src="./game.js?v=', game.PAGE)
        self.assertIn(b'href="./game.css?v=', game.PAGE)

    def test_release_routes(self):
        handler = Mock()
        handler.server.authority = "127.0.0.1:18539"
        handler.headers = {"Host": handler.server.authority}
        for file, mime in [
            ("game.js", "text/javascript; charset=utf-8"),
            ("game.css", "text/css; charset=utf-8"),
            ("favicon.svg", "image/svg+xml"),
            ("art/atlas.webp", "image/webp"),
            ("audio/" + next((game.ROOT / "audio").glob("*-*.mp3")).name, "audio/mpeg"),
            ("music/u01-hello.ogg", "audio/ogg"),
            ("music/u01-hello.mp3", "audio/mpeg"),
        ]:
            handler.path = "/" + file + "?v=1"
            game.Handler.do_GET(handler)
            handler.answer.assert_called_with(200, (game.ROOT / file).read_bytes(), mime)
        for handler.path in ["/src/js/main.js", "/dist/../index.html", "/dist/index.html",
                             "/art/missing.webp", "/music/playlist.json"]:
            game.Handler.do_GET(handler)
            handler.answer.assert_called_with(404)
        handler.path = "/game.js"
        handler.headers["Host"] = "example.invalid"
        game.Handler.do_GET(handler)
        handler.answer.assert_called_with(404)

    @patch.object(game, "HTTPSConnection")
    def test_destinations(self, client):
        result = client.return_value.getresponse.return_value
        result.status = 200
        result.read.return_value = b'{"ok":true}'
        auth = 'Bearer sk-sampleonly'
        for region, host in game.HOSTS.items():
            for task, (target, model) in game.TARGETS.items():
                with self.subTest(region=region, task=task):
                    path = f'/bailian/{region}/{task}'
                    raw = json.dumps({"model": model}).encode()
                    self.assertEqual(game.relay(path, raw, auth), (200, b'{"ok":true}'))
                    client.assert_called_with(host, timeout=19)
                    client.return_value.request.assert_called_with(
                        'POST', target, raw, {'Content-Type': 'application/json', 'Authorization': auth}
                    )
        self.assertEqual(client.call_count, 3)

    @patch.object(game, "HTTPSConnection")
    def test_rejects_invalid_input(self, client):
        auth = 'Bearer sk-sampleonly'
        data = b'{"model":"deepseek-v4.1-flash-1214"}'
        for req in [
            ('/deepseek/llm', data, auth), ('/deepseek/asr', data, auth),
            ('/deepseek/tts', b'{"text":"Hello","voice_id":"unknown","format":"wav"}', auth),
            ('/deepseek/test', data, auth), ('/deepseek/llm', b'{"model":"deepseek-flash"}', ''),
            ('/other', data, auth), ('/bailian/xx/llm', data, auth), ('/bailian/sg/llm', data, auth),
            ('/bailian/cn/llm', data, ''), ('/bailian/cn/llm', b'{}', auth),
            ('/bailian/cn/tts', data, auth)
        ]:
            self.assertEqual(game.relay(*req)[0], 400)
        self.assertEqual(game.relay('/deepseek/asr', b'--test', auth,
                                    'multipart/form-data; boundary=test')[0], 400)
        client.assert_not_called()

    @patch.object(game, "HTTPSConnection")
    def test_no_redirects(self, client):
        client.return_value.getresponse.return_value.status = 302
        self.assertEqual(game.relay('/bailian/cn/llm', b'{"model":"deepseek-v4.1-flash-1214"}',
                                    'Bearer sk-sampleonly'), (502, b'{}'))
        self.assertEqual(client.call_count, 1)


if __name__ == '__main__':
    unittest.main()
