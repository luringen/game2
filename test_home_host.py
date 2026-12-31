"""Checks for the dedicated home server. Never use live players or storage."""
import asyncio
from contextlib import closing
import base64
import json
import os
from pathlib import Path
import sqlite3
import tempfile
import time
import unittest
from unittest.mock import patch, AsyncMock

import accounts
import home_host
import host_activity
import server


class HomeServer(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        data = tempfile.TemporaryDirectory()
        self.addCleanup(data.cleanup)
        self.directory = Path(data.name)
        for setting in (patch.dict(os.environ, DREADWAKE_DATA=data.name),
                        patch.multiple(server, HOSTED=True, TUNNEL=True, LOCAL_ONLY=False),
                        patch.multiple(accounts, directory=self.directory, cloud=False,
                                       api_key="", url="", token=""),
                        patch.object(home_host, "logins", home_host.Limit(15, 60)),
                        patch.object(home_host, "registrations", home_host.Limit(8, 600))):
            setting.start()
            self.addCleanup(setting.stop)
        home_host.prepare()

    def test_browser_origins_and_static_files(self):
        for host in ("dreadwake.cloud", "www.dreadwake.cloud"):
            h = {"host": host, "cf-connecting-ip": "203.0.113.8",
                 "x-forwarded-proto": "https", "origin": "https://" + host}
            self.assertEqual(home_host.access(h, True), (200, "203.0.113.8"))
            for key, value in (("origin", "https://other.invalid"), ("host", "localhost:8736"),
                               ("x-forwarded-proto", "http"), ("cf-connecting-ip", "unknown")):
                self.assertEqual(home_host.access({**h, key:value}, True)[0], 403)
            h["x-forwarded-proto"] = "http"
            self.assertEqual(home_host.access(h, False)[0], 308)
        local = {"host":"127.0.0.1:8736", "origin":"http://127.0.0.1:8736"}
        self.assertEqual(home_host.access(local, True)[0], 200)
        self.assertEqual(home_host.access({"host":"dreadwake.cloud"}, False)[0], 403)
        self.assertTrue(server.safe_file("/js/net.js"))
        self.assertTrue(server.safe_file("/css/fonts/barlow-800-italic.woff2"))
        for path in ("/server.py", "/World/players.sqlite", "/tools/DreadwakeServer.cs",
                     "/.git/config", "/img/%2e%2e/index.html", "/tunnel.bin"):
            self.assertIsNone(server.safe_file(path))

    def test_rate_limits(self):
        limit = home_host.Limit(2, 60)
        with patch.object(home_host.time, "monotonic", return_value=101) as clock:
            self.assertEqual([limit.allow("one") for _ in range(3)], [True, True, False])
            self.assertTrue(limit.allow("two"))
            clock.return_value += 60
            self.assertTrue(limit.allow("one"))

    async def test_hosted_websocket_account_round_trip(self):
        visits=host_activity.Visits(self.directory)
        self.enterContext(patch.object(server, "visits", visits))
        listener = await asyncio.start_server(server.handle, "127.0.0.1", 0)
        async with listener:
            async def connect(origin):
                reader, writer = await asyncio.open_connection(*listener.sockets[0].getsockname())
                key = base64.b64encode(os.urandom(16)).decode()
                writer.write(("GET /ws HTTP/1.1\r\nHost: dreadwake.cloud\r\n"
                              "Upgrade: websocket\r\nConnection: Upgrade\r\n"
                              "CF-Connecting-IP: 192.0.2.28\r\nX-Forwarded-Proto: https\r\n"
                              f"Origin: {origin}\r\nSec-WebSocket-Key: {key}\r\n"
                              "Sec-WebSocket-Version: 13\r\n\r\n").encode())
                headers = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 3)
                return headers.split()[1], reader, writer

            status, _, writer = await connect("https://other.invalid")
            writer.close()
            await writer.wait_closed()
            self.assertEqual(status,b"403")
            for create in (True, False):
                status, reader, writer = await connect("https://dreadwake.cloud")
                try:
                    self.assertEqual(status,b"101")
                    data = json.dumps(dict(t="account",name="Ranger",create=create,
                                           password="test-only-fixture")).encode()
                    mask = os.urandom(4)
                    writer.write(bytes([129,128+len(data)]) + mask +
                                 bytes(x ^ mask[i%4] for i,x in enumerate(data)))
                    _, raw = await asyncio.wait_for(server.read_frame(reader, bytearray()), 6)
                    self.assertEqual(json.loads(raw), {"t":"account", "name":"Ranger"})
                    data = json.dumps(dict(t="dock",heroProtocol=server.HERO_PROTOCOL,look="monk")).encode()
                    writer.write(bytes([129,128+len(data)]) + mask +
                                 bytes(x ^ mask[i%4] for i,x in enumerate(data)))
                    _, raw = await asyncio.wait_for(server.read_frame(reader, bytearray()), 3)
                    self.assertEqual(json.loads(raw)["t"],"dock")
                    self.assertTrue(any(v["account"] for v in visits.live.values()))
                finally:
                    writer.close()
                    await writer.wait_closed()

    async def account(self, name, create=True, password="test-only-fixture"):
        session = dict(id=None, room=None, address="192.0.2.1")
        raw = json.dumps(dict(t="account", name=name, password=password, create=create))
        with patch.object(server, "send_json", new_callable=AsyncMock) as send:
            await server.handle_message(session, None, home_host.DOMAIN, raw)
            response = send.await_args.args[1]
        return session, response

    def match(self, mode, sessions):
        room = server.fresh_room()
        for key in ("jarl","rift")[:len(sessions)]:
            room["players"][key] = server.new_player(room, key, key, (0,0))
        # Exercise result persistence even for modes closed during alpha.
        server._setup_match(room, mode, time.monotonic())
        for player, session in zip(room["players"].values(), sessions):
            player["session"] = session
        return room

    async def finish(self, room):
        server.end_match(room, time.monotonic())
        server.end_match(room, room["deadline"] + .1)
        if server.pending_saves:
            await asyncio.gather(*list(server.pending_saves))
        return room["result"]["ranked"]

    async def test_friend_requests_need_two_accounts(self):
        first, _ = await self.account("Sailor")
        second, _ = await self.account("Captain")
        guest = dict(id=None, room=None, account="Captain", user=None)

        async def message(session, action, name=""):
            session.pop("contacts_"+action, None)
            raw = json.dumps(dict(t="contacts", action=action, name=name))
            with patch.object(server, "send_json", new_callable=AsyncMock) as send:
                await server.handle_message(session, None, home_host.DOMAIN, raw)
                return send.await_args.args[1] if send.await_count else None

        self.assertEqual((await message(first, "search", "APt"))["found"], ["Captain"])
        self.assertFalse((await message(first, "request", "sailor"))["changed"])
        self.assertFalse((await message(first, "request", "NoSuchName"))["changed"])
        self.assertTrue((await message(first, "request", "CAPTAIN"))["changed"])
        self.assertIsNone(await message(guest, "accept", "Sailor"))
        self.assertFalse((await message(first, "accept", "Captain"))["changed"])
        self.assertEqual((await message(second, "list"))["links"], [["Sailor","received"]])
        self.assertTrue((await message(second, "accept", "Sailor"))["changed"])
        again, _ = await self.account("SAILOR", False)
        with patch.dict(server.active_sessions, {None:second}, clear=True):
            self.assertEqual((await message(again, "list"))["links"],
                             [["Captain","friend","Online",None,None]])
            second.update(room=server.HUB_CODE, id="42")
            room = {"players":{"42":{"look":"siren"}}}
            with patch.dict(server.rooms, {server.HUB_CODE:room,"match":room}, clear=True):
                self.assertEqual((await message(again, "list"))["links"][0][2:], ["Practice Range","siren","42"])
                second["room"]="match"
                self.assertEqual((await message(again, "list"))["links"][0][2:], ["In match","siren",None])
        self.assertEqual((await message(again, "list"))["links"], [["Captain","friend"]])
        self.assertTrue((await message(again, "remove", "Captain"))["changed"])
        second.update(room=None,id=None)
        self.assertEqual((await message(second, "list"))["links"], [])

    async def test_leave_lobby_preserves_login_and_socket(self):
        session, _ = await self.account("Sailor")
        writer = unittest.mock.Mock(drain=AsyncMock())
        hello = dict(t="hello", look="rift", special="hand", heroProtocol=server.HERO_PROTOCOL,
                     snapshots="zlib1")
        with patch.dict(server.rooms, clear=True):
            for _ in range(2):
                await server.handle_message(session,writer,home_host.DOMAIN,json.dumps(hello))
                hub = server.rooms[server.HUB_CODE]
                player = hub["players"][session["id"]]
                await asyncio.sleep(0)
                await server.handle_message(session,writer,home_host.DOMAIN,'{"t":"leave_lobby"}')
                await player["pump"]
                writer.close.assert_not_called()
                self.assertNotIn(player["id"],hub["players"])
                self.assertEqual((session["account"],session["id"],session["room"]),("Sailor",None,None))
                self.assertIn(b"lobby_left",writer.write.call_args.args[0])

    async def test_briefing_before_joining(self):
        session, _ = await self.account("Sailor")
        await self.account("Neighbor")
        room = {"players": {"a": dict(name="Buccaneer", look="rift", session={"id":1}),
                            "b": dict(name="Bot", look="wick", bot=True)}}
        with patch.dict(server.rooms, {server.HUB_CODE:room}, clear=True), \
                patch.object(server, "send_json", new_callable=AsyncMock) as send:
            async def request(client, **options):
                await server.handle_message(client, None, home_host.DOMAIN,
                                            json.dumps(dict(t="briefing", **options)))
            await request(dict(id=None,room=None))
            send.assert_not_awaited()
            await request(session,user="neighbor")
            data = send.await_args.args[1]
            self.assertEqual(data["crew"], [["Buccaneer","rift"]])
            self.assertEqual(data["records"], {"personal":[("Sailor",0,0,0,0,None)]})
            self.assertIsNone(session["id"])
            self.assertEqual(len(room["players"]),2)
            await request(session,board=True)
            records=send.await_args.args[1]["records"]
            self.assertEqual(len(records["rows"]),12)
            self.assertEqual(len(records["demos"]),10)
            await request(session,board=True)
            self.assertEqual(send.await_count,2)
            guest = dict(id=None,room=None,account="Sailor",user=None)
            await request(guest)
            self.assertNotIn("records",send.await_args.args[1])

    def test_read_only_demo_accounts(self):
        data=accounts.stats("")
        self.assertEqual(data,accounts.stats(""))
        self.assertEqual(len(set(data["demos"])),10)
        self.assertEqual({row[5]//100 for row in data["rows"]},{2,3,4})
        self.assertEqual(data["rivals"],[])
        for label,games,wins,kills,deaths,sr in data["rows"]:
            self.assertIn(label,data["demos"])
            self.assertNotIn("bot",label.lower())
            self.assertTrue(10<=games<=30 and 0<=wins<=games)
            self.assertFalse(accounts.stats(label.casefold())["personal"])
        label=data["demos"][0]
        with closing(sqlite3.connect(self.directory/"players.sqlite")) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM users").fetchone()[0],0)
        real=label.swapcase()
        self.assertTrue(accounts.login(real,"test-only-pw",True))
        data=accounts.stats(real.casefold())
        self.assertNotIn(label,data["demos"])
        self.assertEqual(data["personal"],[(real,0,0,0,0,None)])

    async def test_accounts_hero_rating_rivals_and_reopen(self):
        a, reply = await self.account("Sailor")
        self.assertEqual(reply, {"t":"account", "name":"Sailor"})
        b, _ = await self.account("Captain")
        room = self.match("hero", [a,b])
        island = room["portgame"]
        island.tick(island.until + .01)
        winner, loser = (room["players"][k] for k in ("jarl","rift"))
        server.kill_player(room, loser, winner)
        self.assertEqual(room["duels"], [("sailor","captain")])
        winner.update(wallet=10000, objective=10000)
        self.assertTrue(await self.finish(room))
        self.assertEqual((a["rating"],b["rating"]), (225,225))
        home_host.prepare()
        self.assertEqual(len(list((self.directory/"Backups").glob("*.sqlite"))), 1)
        again, _ = await self.account("SAILOR", False)
        self.assertEqual(again["rating"], 225)
        stats = accounts.stats("sailor")
        self.assertEqual(stats["personal"], [("Sailor",1,1,1,0,225)])
        self.assertEqual(stats["rivals"], [("Captain",1,1,1,0)])
        _, wrong = await self.account("Sailor", False, "wrong-password")
        self.assertEqual(wrong["t"], "error")

    async def test_gold_placement_opening_games_and_floor(self):
        a,_=await self.account("Sailor")
        b,_=await self.account("Captain")
        self.assertEqual((a["rating"],b["rating"]),(None,None))
        for game in range(1,32):
            totals=accounts.record([("sailor",1,30),("captain",0,-10)],[])
            early=min(9,game-1)
            normal=game-1-early
            self.assertEqual(totals["sailor"],(225+early*36+normal*30,game,game,game))
            self.assertEqual(totals["captain"],(max(0,225-early*5-normal*10),game,game,0))
        self.assertEqual(accounts.stats("sailor")["personal"][0][1:3],(31,31))
        again,_=await self.account("Captain",False)
        self.assertEqual(again["rating"],0)

    def test_existing_account_places_once_and_keeps_history(self):
        with patch.object(accounts,"directory",self.directory/"legacy"):
            accounts.directory.mkdir()
            db=sqlite3.connect(accounts.directory/"players.sqlite")
            try:
                db.executescript("""
                    CREATE TABLE users(name TEXT PRIMARY KEY, label TEXT, salt BLOB, digest BLOB,
                        games INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, rating INTEGER DEFAULT 0);
                    INSERT INTO users VALUES('sailor','Sailor',NULL,NULL,70,23,714);
                """)
                self.assertEqual(accounts.stats("sailor")["personal"][0],("Sailor",70,23,0,0,None))
                self.assertEqual(accounts.record([("sailor",0,-10)],[])["sailor"],(225,1,71,23))
                self.assertEqual(accounts.record([("sailor",1,30)],[])["sailor"],(261,2,72,24))
                self.assertEqual(db.execute("SELECT rating FROM users").fetchone()[0],714)
            finally:
                db.close()

    def test_rank_curve(self):
        for count in range(2,13):
            scores=[accounts.placement_change({},place,count,place==1,100) for place in range(1,count+1)]
            self.assertEqual(scores[0],30)
            self.assertEqual(scores[-1],-10)
            self.assertTrue(all(x>0 for x in scores[:-2]))
            self.assertEqual(scores,sorted(scores,reverse=True))
            if count==4:self.assertEqual(scores,[30,14,-4,-10])
        self.assertEqual(accounts.placement_change(dict(frags=3,deaths=1,damage=102),3,4,False,100),4)
        self.assertEqual(accounts.placement_change(dict(frags=15),3,4,False,100),8)
        self.assertEqual(accounts.placement_change(dict(frags=15),4,4,False,100),-10)

    async def test_placements_include_guests_and_ranked_save_is_authoritative(self):
        a,_=await self.account("Captain")
        b,_=await self.account("Sailor")
        for first in (True,False):
            room=server.fresh_room()
            room.update(mode="hero",phase="score",participants={"a","b","c","d"},duels=[])
            for name,session in zip("abcd",(a,{},b,{})):
                p=room["players"][name]=server.new_player(room,name,name,(0,0))
                p["session"]=session
            rows=[dict(id=name,damage=100,frags=3,deaths=1) for name in "abcd"]
            room["locked"]=dict(rows=rows,mode="hero",draw=False,winners=["a"])
            with patch.object(server,"enqueue") as send:
                server.publish_result(room)
                await asyncio.gather(*list(server.pending_saves))
                changes=[msg for _,msg in (call.args[:2] for call in send.call_args_list)
                         if isinstance(msg,dict) and msg.get("t")=="rating"]
            self.assertEqual([m["place"] for m in changes],[1,3])
            self.assertEqual([m["points"] for m in changes],[0,0] if first else [36,5])
            self.assertEqual([m["wins"] for m in changes],[int(not first)+1,0])
            self.assertEqual([m["placement"] for m in changes],[first,first])
            self.assertEqual(b["rating"],225 if first else 230)

    async def test_rank_requires_two_human_finishers(self):
        for mode in ("hero","trial"):
            room = self.match(mode,[{}])
            self.assertFalse(await self.finish(room))
            room = self.match(mode,[{},{}])
            room["players"]["rift"]["absent"] = time.monotonic()
            self.assertFalse(await self.finish(room))
            room = self.match(mode,[{},{}])
            self.assertTrue(await self.finish(room))

    def test_trial_kills_stay_in_account_history_on_return(self):
        room = self.match("hero",[{"user":"a"},{"user":"b"}])
        island = room["portgame"]
        island.tick(island.until + .01)
        a, b = room["players"]["jarl"], room["players"]["rift"]
        server.kill_player(room,b,a)
        island.credit(a,5000,0,island.start)
        for phase in ("dusk","lift","stun","seal","slam","extract","muster",
                      "scatter","battle"):
            island.tick(island.until + .01)
            self.assertEqual(island.phase,phase)
        server.kill_player(room,a,b)
        island.restore(island.until + .01)
        self.assertEqual(room["duels"], [("a","b"),("b","a")])

    async def test_legacy_tunnel_stays_guest_only(self):
        with patch.object(server,"HOSTED",False):
            _, reply = await self.account("Sailor")
            self.assertEqual(reply["t"],"error")
            self.assertFalse(await self.finish(self.match("hero",[{},{}])))
