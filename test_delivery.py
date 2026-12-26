import asyncio
import gzip
import unittest

import server


class DeliveryTests(unittest.IsolatedAsyncioTestCase):
    async def test_spell_barrier(self):
        queue = server.Outbox()
        for packet in [b"old", b"before", b"cast", b"stale", b"after"]:
            queue.send(packet, packet != b"cast")
        self.assertEqual(queue.qsize(), 3)
        self.assertEqual([await queue.get() for _ in range(3)], [b"before", b"cast", b"after"])
        queue.send(b"next", True)
        self.assertEqual(queue.get_nowait(), b"next")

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
