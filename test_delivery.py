import asyncio
import gzip
import json
import unittest
from unittest.mock import patch
import zlib

import server


class DeliveryTests(unittest.IsolatedAsyncioTestCase):
    def test_public_module_versions(self):
        index = server.ROOT / "index.html"
        body = server.public_index(index,False)
        self.assertEqual(body,gzip.decompress(server.public_index(index,True)))
        html = body.decode()
        imports = json.loads(html.split('<script type="importmap">')[1].split('</script>')[0])["imports"]
        for module in (server.ROOT / "js").glob("*.js"):
            path = "./js/" + module.name
            self.assertEqual(imports[path], f"{path}?v={module.stat().st_mtime_ns:x}")
        self.assertIn('import("./js/main.js")',html)
        self.assertIn('href="css/style.css?v=',html)

    async def test_spell_barrier(self):
        queue = server.Outbox()
        for packet in [b"old", b"before", b"cast", b"stale", b"after"]:
            queue.send(packet, packet != b"cast")
        self.assertEqual(queue.qsize(), 3)
        self.assertEqual([await queue.get() for _ in range(3)], [b"before", b"cast", b"after"])
        queue.send(b"next", True)
        self.assertEqual(queue.get_nowait(), b"next")

    def test_compression_only_sees_delivered_snapshots(self):
        queue = server.Outbox(deflate=True)
        plain = server.Outbox()
        decoder = zlib.decompressobj()
        first = server.encode_frame("players" * 800)
        second = server.encode_frame("players" * 12000)
        event = server.encode_frame("cast" * 200)
        for q in (queue, plain):
            q.send(server.encode_frame("stale" * 300), True)
            q.send(first, True)
            q.send(event, False)
            q.send(first, True)
            q.send(second, True)
        for original, header in [(first, 4), (event, None), (second, 10)]:
            self.assertEqual(plain.get_nowait(), original)
            packet = queue.get_nowait()
            if header is None:
                self.assertEqual(packet, original)
                continue
            self.assertEqual(packet[0], 0x82)
            offset = {126: 4, 127: 10}.get(packet[1], 2)
            self.assertEqual(decoder.decompress(packet[offset:]), original[header:] + b"\n")

    @patch.object(server, "TUNNEL", True)
    async def test_guest_tunnel_only_serves_game_and_denies_login(self):
        self.assertIsNotNone(server.safe_file("/"))
        self.assertIsNotNone(server.safe_file("/js/main.js?v=1"))
        for path in ("/package-lock.json", "/js/../turn-check.png", "/tools/check.js", "/.git/config"):
            self.assertIsNone(server.safe_file(path))
        self.assertEqual(server.share_origin("play.example.org"), "https://play.example.org")
        with patch.object(server, "send_json") as reply, patch.object(server.accounts, "login") as login:
            await server.handle_message({"id": None}, None, "play.example.org", '{"t":"account"}')
            login.assert_not_called()
            self.assertEqual(reply.await_args.args[1]["t"], "error")

    async def test_cached_asset_and_pipelined_requests(self):
        listener = await asyncio.start_server(server.handle, "127.0.0.1", 0)
        async with listener:
            reader, writer = await asyncio.open_connection(*listener.sockets[0].getsockname())
            request = b"GET /js/main.js HTTP/1.1\r\nHost: localhost\r\n"
            writer.write(request + b"Accept-Encoding: gzip\r\n\r\n")
            async def response():
                head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 3)
                status, fields = server.header_map(head.decode())
                body = await reader.readexactly(int(fields.get("content-length", 0)))
                return status, fields, body

            _, headers, body = await response()
            source = (server.ROOT / "js/main.js").read_bytes()
            self.assertEqual(gzip.decompress(body), source)
            self.assertLess(len(body), len(source))
            tag = headers["etag"].encode()
            writer.write(request + b"Accept-Encoding: gzip\r\nIf-None-Match: " + tag +
                         b"\r\n\r\n" + request + b"Accept-Encoding: gzip;q=0\r\nConnection: close\r\n\r\n")
            self.assertIn("304", (await response())[0])
            self.assertEqual((await response())[2], source)
            writer.close()
            await writer.wait_closed()
