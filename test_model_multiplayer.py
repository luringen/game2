"""Model Map has one live simulation and an independent asset handshake per client."""
import asyncio
import json
import unittest
from unittest.mock import AsyncMock, Mock, patch

import server


class SharedModelMap(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        state = patch.dict(server.rooms, {}, clear=True)
        state.start()
        self.addCleanup(state.stop)
        self.hub = server.below_deck()

    def captain(self, pid):
        p = server.new_player(self.hub, pid, pid, (2300, 420), look="siren")
        p.update(session=dict(id=pid, room=server.HUB_CODE), special="hand")
        self.hub["players"][pid] = p
        return p

    async def send(self, p, kind, **data):
        await server.handle_message(p["session"], None, None, json.dumps(dict(t=kind, **data)))

    async def load(self, p):
        await self.send(p, "mode", mode="model", direct=True)
        self.assertEqual(p["session"]["room"], server.MODEL_CODE)
        return server.rooms[server.MODEL_CODE]

    async def ready(self, p):
        await self.send(p, "assets_ready", token=p["model_ticket"])

    async def test_late_join_preserves_clock_characters_and_camps(self):
        a, b, spectator = map(self.captain, ("a", "b", "c"))
        room = await self.load(a)
        await self.ready(a)
        battle, start = room["battle"], room["started"]
        a.update(wallet=300, level=6, hp=44)
        battle.units[0]["hp"] -= 9
        hp = battle.units[0]["hp"]
        with patch.object(server, "enqueue") as send:
            self.assertIs(await self.load(b), room)
            load = next(call.args[1] for call in send.call_args_list if call.args[0] is b)
            self.assertTrue(load["match"]["layout"][7]["model"])
            self.assertEqual(load["match"]["loading"], b["model_ticket"])
            self.assertFalse(any(call.args[0] is a for call in send.call_args_list))
        await self.send(b, "assets_ready", token="stale")
        server.update_match(room, .05, start + .05)
        self.assertEqual(set(room["players"]), {"a"})
        self.assertFalse(room.get("loading"))
        await self.ready(b)
        self.assertEqual(room["started"], start)
        self.assertIs(room["battle"], battle)
        self.assertEqual(battle.units[0]["hp"], hp)
        self.assertEqual((a["wallet"], a["hp"], b["level"], b["xp"]), (300, 44, 5, 776))
        self.assertEqual(room["participants"], {"a", "b"})
        self.assertIs(self.hub["players"]["c"], spectator)
        self.assertNotEqual(a["port"], b["port"])
        await self.send(a, "leave_harbor")
        self.assertEqual(set(room["players"]), {"b"})
        self.assertEqual(room["participants"], {"b"})
        await self.send(a, "lobby_ready")
        self.assertIs(await self.load(a), room)
        await self.ready(a)
        self.assertEqual(room["started"], start)
        await self.send(b, "leave_harbor")
        await self.send(a, "leave_harbor")
        self.assertNotIn(server.MODEL_CODE, server.rooms)

    async def test_more_than_four_and_legacy_portal_invitation(self):
        group = [self.captain(str(i)) for i in range(8)]
        room = await self.load(group[0])
        self.hub.update(invite=1, ready={"1","2"}, proposal="model")
        server.resolve_invite(self.hub, server.time.monotonic())
        for p in group[3:]:
            self.assertIs(await self.load(p), room)
        self.assertEqual(len(room["joining"]), 8)
        self.assertEqual(len({p["model_ticket"] for p in group}), 8)
        for p in reversed(group):
            await self.ready(p)
        self.assertEqual(len(room["players"]), 8)
        self.assertEqual(len({server.position(p) for p in group}), 8)
        self.assertTrue(all(room["portgame"].walk(*server.position(p)) for p in group))
        self.assertEqual(sorted(p["port"] for p in group), [0,0,1,1,2,2,3,3])
        await self.send(group[1], "leave_harbor")
        self.assertEqual(len(room["players"]), 7)
        self.assertFalse(any(p.get("bot") for p in room["players"].values()))

    async def test_loading_timeout_disconnect_and_empty_world(self):
        a, b, c = map(self.captain, ("a", "b", "c"))
        room = await self.load(a)
        await self.load(b)
        await self.ready(b)
        now = server.time.monotonic()
        a["model_deadline"] = now
        server.update_match(room, .05, now)
        self.assertIs(self.hub["players"]["a"], a)
        self.assertEqual(set(room["players"]), {"b"})
        await self.load(c)
        b.update(resume="slot", pump=Mock())
        await server.remove_player(server.MODEL_CODE, "b")
        server.update_match(room, .05, now+31)
        self.assertFalse(room["players"])
        self.assertIs(server.rooms[server.MODEL_CODE], room)
        await self.send(c, "leave_harbor")
        self.assertNotIn(server.MODEL_CODE, server.rooms)

    async def test_resume_while_loading_and_after_spawn(self):
        p = self.captain("siren")
        room = await self.load(p)
        p.update(resume="test-token", pump=Mock())
        for loading in (True, False):
            await server.remove_player(server.MODEL_CODE, p["id"])
            writer = Mock(drain=AsyncMock())
            session = dict(id=None, room=None)
            msg = dict(t="resume", token=p["resume"], heroProtocol=server.HERO_PROTOCOL)
            await server.handle_message(session, writer, None, json.dumps(msg))
            await asyncio.sleep(0)
            self.assertIs(server.session_player(session), p)
            self.assertEqual(writer.write.call_count, 1)
            self.assertIn(b'"layout":[', writer.write.call_args.args[0])
            self.assertEqual(p["id"] in room["joining"], loading)
            if loading:
                await self.ready(p)
        self.assertEqual(list(room["players"]), ["siren"])
        p["pump"].cancel()
