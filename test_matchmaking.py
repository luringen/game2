import asyncio
import json
import unittest
from unittest.mock import patch, AsyncMock, Mock

import server
from matchmaking import Matchmaker


class SearchTests(unittest.TestCase):
    def test_fill_early_and_wait_twenty_seconds(self):
        queue = Matchmaker()
        queue.enter(["a", "b"], 10)
        queue.enter(["c"], 12)
        self.assertFalse(queue.enter(["a"], 13))
        self.assertEqual(queue.searching["c"], (3, 30))
        self.assertEqual(queue.pop_ready(29.99), [])
        self.assertEqual(queue.pop_ready(30), [["a", "b", "c"]])
        queue.enter(["e", "f"], 33)
        queue.enter(["g", "h"], 34)
        self.assertEqual(queue.pop_ready(34), [["e", "f", "g", "h"]])
        self.assertFalse(queue.searching)

    def test_cancellation_and_no_split(self):
        queue = Matchmaker()
        queue.enter(["a", "b", "c"], 0)
        queue.enter(["d", "e"], 5)
        queue.enter(["f"], 10)
        self.assertEqual(queue.pop_ready(10), [["a", "b", "c", "f"]])
        queue.enter(["g"], 11)
        self.assertEqual(queue.cancel("e"), ("d", "e"))
        self.assertEqual(queue.searching, {"g": (1, 31)})


class CrewTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.enterContext(patch.dict(server.rooms, clear=True))
        self.enterContext(patch.dict(server.menu_players, clear=True))
        self.enterContext(patch.object(server, "ffa", Matchmaker()))
        self.sockets = {}

    async def asyncTearDown(self):
        for session, writer in self.sockets.values():
            server.exit_menu(session)
            if session.get("id"):
                server.session_player(session)["pump"].cancel()
        await asyncio.sleep(0)

    async def send(self, name, kind, **data):
        if name not in self.sockets:
            self.sockets[name] = dict(account=name, room=None, id=None), Mock(drain=AsyncMock())
        session, writer = self.sockets[name]
        await server.handle_message(session, writer, "localhost", json.dumps(dict(t=kind, **data)))
        return session.get("menu_id") or session["id"]

    async def party(self):
        ids = [await self.send(n, "dock", heroProtocol=server.HERO_PROTOCOL, look="jarl")
               for n in ("A", "B", "C", "D")]
        await self.send("A", "party", action="invite", id=ids[1])
        await self.send("B", "party", action="accept", id=ids[0])
        return ids

    async def test_party_and_whispers_never_broadcast(self):
        a,b,c,d = await self.party()
        await self.send("A", "say", channel="party", text="secret1")
        await self.send("C", "say", channel="whisper", id=b, text="secret2")
        await self.send("D", "say", channel="party", id=a, text="secret3")
        await asyncio.sleep(0)
        received = {name: b"".join(call.args[0] for call in writer.write.call_args_list)
                    for name, (_,writer) in self.sockets.items()}
        self.assertEqual([n for n in received if b"secret1" in received[n]], ["A","B"])
        self.assertEqual([n for n in received if b"secret2" in received[n]], ["B","C"])
        self.assertFalse(any(b"secret3" in log for log in received.values()))

    async def test_disconnect_cancels_both_members(self):
        await self.party()
        await self.send("A", "search", mode="hero")
        self.assertEqual(len(server.ffa.searching), 2)
        server.exit_menu(self.sockets["B"][0])
        self.assertFalse(server.ffa.searching)

    async def test_direct_and_practice_players_share_ffa(self):
        a,b,c,d = await self.party()
        await self.send("C", "hello", look="monk", special="hand", heroProtocol=server.HERO_PROTOCOL)
        for name in ("B","C","D"):
            await self.send(name, "search", mode="hero")
        server.launch_searches(server.time.monotonic())
        self.assertEqual(len({s["room"] for s,_ in self.sockets.values()}), 1)
        room = server.rooms[self.sockets["A"][0]["room"]]
        self.assertEqual(room["mode"], "hero")
        self.assertEqual(set(room["players"]), {a,b,c,d})
        self.assertEqual(room["players"][a]["party"], {a,b})
        self.assertEqual(room["players"][c]["look"], "monk")
        self.assertFalse(server.menu_players)
        self.assertFalse(server.ffa.searching)

    async def test_duo_timeout_adds_two_opponents(self):
        a,b,_,_ = await self.party()
        await self.send("A", "search", mode="hero")
        server.launch_searches(server.ffa.deadline)
        room = server.rooms[self.sockets["B"][0]["room"]]
        self.assertEqual(room["participants"], {a,b})
        self.assertEqual(len(room["players"]), 4)
        self.assertEqual(sum(bool(p.get("bot")) for p in room["players"].values()), 2)
        self.assertFalse(any("bot" in p["name"].casefold() for p in room["players"].values()))
        self.assertNotIn(server.HUB_CODE, server.rooms)
