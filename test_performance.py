"""Bounds and correctness independent of machine speed and scheduler jitter."""
import asyncio
import gc
import json
import unittest
import weakref
from unittest.mock import Mock, patch

import server
from campaign_collision import Field, cells
from model_terrain import TerrainField


class DeliveryTests(unittest.IsolatedAsyncioTestCase):
    def test_slow_consumer(self):
        q = server.Outbox()
        q.send(b"stale", True)
        q.send(b"a", True)
        q.send(b"event", False)
        q.send(b"abc", True)
        q.send(b"b", True)
        self.assertEqual(q.bytes, 7)
        self.assertEqual([q.get_nowait() for _ in range(3)], [b"a", b"event", b"b"])
        self.assertEqual(q.bytes, 0)
        writer = Mock()
        p = dict(queue=q, writer=writer)
        for _ in range(q.maxsize + 10):
            server.enqueue(p, b"event")
        self.assertEqual(q.qsize(), q.maxsize)
        writer.transport.abort.assert_called_once()
        small = server.Outbox()
        small.LIMIT = 10
        small.send(b"event", False)
        small.send(b"abc", True)
        with self.assertRaises(asyncio.QueueFull):
            small.send(b"abcdef", True)
        self.assertEqual(small.bytes, 8)

    async def test_probe_limits_and_private_echo(self):
        q = asyncio.Queue()
        session = dict(room="room", id="p")
        with patch.object(server, "rooms", {"room": dict(players={"p": dict(queue=q)})}):
            for value in ("bad", -1, True, 2**53, 14.5, 15.5):
                await server.handle_message(session, None, None, json.dumps(dict(t="diag", echo=value)))
        self.assertEqual(q.qsize(), 1)
        self.assertIn(b'"echo":14.5', q.get_nowait())

    async def test_room_failure_does_not_stop_practice_snapshots(self):
        now = 10.0
        hub = server.fresh_room()
        hub["players"]["p"] = server.new_player(hub, "p", "Captain", (1820, 1006), look="king")
        broken = server.fresh_room()
        broken["players"]["g"] = {}
        rooms = {"model": broken, server.HUB_CODE: hub}
        update = server.update_match
        attempts = 0

        def simulate(room, step, due):
            nonlocal attempts
            if room is broken:
                attempts += 1
                if attempts == 1:
                    raise RuntimeError("guard navigation")
                return
            update(room, step, due)

        class Timer:
            async def wait(self, deadline):
                nonlocal now
                if now > 11.2:
                    raise asyncio.CancelledError
                now = deadline

        with (patch.object(server, "rooms", rooms),
              patch.object(server, "tick_stats", server.tick_stats.copy()),
              patch.object(server.time, "monotonic", lambda: now),
              patch.object(server, "update_match", simulate),
              patch.object(server, "broadcast") as send,
              self.assertLogs("server", "ERROR") as errors,
              self.assertRaises(asyncio.CancelledError)):
            await server.run_ticks(Timer())
        self.assertIn("guard navigation", errors.output[0])
        self.assertGreater(attempts, 1)
        self.assertLess(attempts, send.call_count)
        self.assertGreater(send.call_count, 20)
        for call in send.call_args_list:
            snapshot = call.args[1]
            self.assertTrue(snapshot["players"][0]["hero"])
            self.assertEqual(len(snapshot["battle"]["units"]), len(server.CABIN["practiceBots"]))

    async def test_tick_burst_is_bounded(self):
        now = 10.0

        class Timer:
            async def wait(self, deadline):
                nonlocal now
                if now > 10:
                    raise asyncio.CancelledError
                now = deadline + .51

        stats = dict(tick=0, skipped=0, overruns=0)
        with (patch.object(server, "rooms", {"room": dict(players={"p": {}})}),
              patch.object(server, "tick_stats", stats),
              patch.object(server.time, "monotonic", lambda: now),
              patch.object(server, "update_match") as simulate,
              self.assertRaises(asyncio.CancelledError)):
            await server.run_ticks(Timer())
        self.assertEqual(simulate.call_count, 2)
        self.assertEqual(stats["skipped"], 9)
        self.assertEqual([call.args[1] for call in simulate.call_args_list], [.05, .05])


class FieldTests(unittest.TestCase):
    def test_grid_order_and_map_lifetime(self):
        world = Field([(0, 0), (600, 0), (600, 600), (0, 600)], [["wall", 210, 220, 60]])
        for end in (160, 250, 400, 1111):
            ids = dict.fromkeys(i for cell in cells(5, 5, end+15, end+15) for i in world.grid.get(cell, ()))
            self.assertEqual(list(world.nearby(20, 20, end, end, 15)), list(ids))
        world.neighbors((44, 44))
        ref = weakref.ref(world)
        del world
        gc.collect()
        self.assertIsNone(ref())

    def test_warm_links_leave_paths_unchanged(self):
        args = ([(0, 0), (600, 0), (600, 600), (0, 600)], [["wall", 300, 300, 80]])
        cold = Field(*args)
        warm = Field(*args)
        warm.warm_index = 0
        for _ in range(5):
            TerrainField.warm_links(warm, 600)
        self.assertGreater(warm.neighbors.cache_info().currsize, 0)
        for target in [(510, 480), (210, 310), (100, 90)]:
            self.assertEqual(cold.route((65, 50), target), warm.route((65, 50), target))
