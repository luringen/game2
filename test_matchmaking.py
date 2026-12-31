import asyncio
import json
import unittest
from unittest.mock import patch, AsyncMock, Mock

import server
from matchmaking import Matchmaker


class SearchTests(unittest.TestCase):
    @patch("matchmaking.uniform", return_value=92)
    def test_staged_reservations_then_fill(self, delay):
        queue = Matchmaker()
        queue.enter(["a"], 10)
        self.assertFalse(queue.enter(["a"], 13))
        self.assertEqual(queue.pop_ready(39.99), [])
        self.assertEqual(queue.searching["a"], 1)
        self.assertEqual(queue.pop_ready(40), [])
        self.assertEqual(queue.searching["a"], 2)
        self.assertEqual(queue.next_event, 55)
        self.assertEqual(queue.pop_ready(55), [])
        self.assertEqual(queue.searching["a"], 3)
        self.assertEqual(queue.pop_ready(101.99), [])
        self.assertEqual(queue.pop_ready(102), [["a"]])
        delay.assert_called_once_with(60, 120)
        self.assertFalse(queue.searching)

    def test_real_players_replace_reservations_until_launch(self):
        queue = Matchmaker()
        queue.enter(["a"], 0)
        end = queue.tickets[0].deadline
        queue.pop_ready(46)
        queue.enter(["b","c"], 47)
        self.assertEqual(queue.searching, dict.fromkeys("abc", 3))
        self.assertEqual(queue.next_event, end)
        queue.enter(["d"], end-.1)
        self.assertEqual(queue.pop_ready(end-.1), [["a","b","c","d"]])

    def test_full_real_parties_have_priority(self):
        queue = Matchmaker()
        queue.enter(["a"], 0)
        queue.enter(["b","c"], 15)
        queue.enter(["d","e"], 16)
        self.assertEqual(queue.pop_ready(16), [["b","c","d","e"]])
        self.assertEqual(queue.searching, {"a":1})

    def test_cancellation_and_no_split(self):
        queue = Matchmaker()
        queue.enter(["a", "b", "c"], 0)
        queue.enter(["d", "e"], 5)
        queue.enter(["f"], 10)
        self.assertEqual(queue.pop_ready(10), [["a", "b", "c", "f"]])
        queue.enter(["g"], 11)
        self.assertEqual(queue.cancel("e",12), ("d", "e"))
        self.assertEqual(queue.searching, {"g": 1})

    def test_new_search_does_not_delay_an_existing_hero_choice(self):
        queue=Matchmaker()
        choice=queue.start_selection(["a","b"],100)
        queue.enter(["c"],120)
        self.assertEqual(queue.next_event,choice.deadline)
        queue.lock("a",choice.token,"monk","",123)
        queue.lock("b",choice.token,"siren","",131)
        queue.pop_ready(130)
        self.assertEqual(queue.take_selections(130),[choice])
        self.assertEqual(choice.choices,{"a":("monk","")})
        self.assertEqual(queue.next_event,150)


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
        self.assertEqual(set(server.ffa.picking),{a,b,c,d})
        token=server.ffa.picking[a].token
        await self.send("B","search",pick="stale",look="king")
        await self.send("D","search",pick=token,look="invalid")
        self.assertFalse(server.ffa.picking[a].choices)
        await self.send("A","search",pick=token,look="rift",skin="eclipse_fang")
        await self.send("A","search",pick=token,look="wick")
        await self.send("C","search",pick=token,look="siren",skin="eclipse_fang")
        await self.send("D","search",pick=token,look="monk")
        server.launch_searches(server.time.monotonic())
        self.assertIn(a,server.menu_players)
        self.assertFalse(server.ffa.enter([a],server.time.monotonic()))
        await self.send("B","search",pick=token,look="rogue")
        server.launch_searches(server.time.monotonic())
        self.assertFalse(server.ffa.picking)
        self.assertEqual(len({s["room"] for s,_ in self.sockets.values()}), 1)
        room = server.rooms[self.sockets["A"][0]["room"]]
        self.assertEqual(room["mode"], "hero")
        self.assertEqual(set(room["players"]), {a,b,c,d})
        self.assertEqual(room["players"][a]["party"], {a,b})
        self.assertEqual([room["players"][pid]["look"] for pid in (a,b,c,d)],["rift","rogue","siren","monk"])
        self.assertEqual(room["players"][a]["skin"],"eclipse_fang")
        self.assertFalse(room["players"][c]["skin"])
        self.assertFalse(server.menu_players)
        self.assertFalse(server.ffa.searching)

    async def test_duo_timeout_adds_two_opponents(self):
        a,b,_,_ = await self.party()
        await self.send("A", "search", mode="hero")
        server.launch_searches(server.ffa.tickets[0].deadline)
        match=server.ffa.picking[a]
        await self.send("A","search",pick=match.token,look="shadowgem")
        server.launch_searches(match.deadline)
        room = server.rooms[self.sockets["B"][0]["room"]]
        self.assertEqual(room["players"][a]["look"],"shadowgem")
        self.assertEqual(room["players"][b]["look"],"jarl")
        self.assertEqual(room["participants"], {a,b})
        self.assertEqual(len(room["players"]), 4)
        self.assertEqual(sum(bool(p.get("bot")) for p in room["players"].values()), 2)
        self.assertFalse(any("bot" in p["name"].casefold() for p in room["players"].values()))
        self.assertNotIn(server.HUB_CODE, server.rooms)

    async def test_disconnect_during_selection_releases_only_that_seat(self):
        a,b,_,_=await self.party()
        await self.send("A","search",mode="hero")
        server.launch_searches(server.ffa.tickets[0].deadline)
        await self.send("B","search",pick=server.ffa.picking[b].token,look="wick")
        server.exit_menu(self.sockets["A"][0])
        self.assertNotIn(a,server.ffa)
        server.launch_searches(server.time.monotonic())
        room=server.rooms[self.sockets["B"][0]["room"]]
        self.assertEqual(room["participants"],{b})
        self.assertEqual(len(room["players"]),4)
        self.assertFalse(server.ffa.picking)
