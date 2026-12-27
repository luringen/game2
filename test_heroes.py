"""Run with python -B -m unittest test_heroes. No accounts or sockets."""
from unittest import TestCase
from unittest.mock import patch
import asyncio
import json
import math
import heroes
import server


class BelowDeck(TestCase):
    def test_arrivals_use_free_lounge_spots_in_front_of_chart_table(self):
        room=server.fresh_room()
        self.assertEqual(server.hub_spawn(room),(1820,1006))
        self.assertEqual(len(set(server.HUB_SPAWNS)),21)
        for i,spot in enumerate(server.HUB_SPAWNS):
            self.assertEqual(server.hub_spawn(room),spot)
            self.assertTrue(all(math.dist(spot,other)>=80 for other in server.HUB_SPAWNS[:i]))
            self.assertFalse(server.ship_contact(*spot,server.RADIUS))
            self.assertFalse(server.circle_hits(*spot,95,server.CAPTAINS_VAULT))
            room["players"][i]=server.new_player(room,str(i),"guest",spot)
        room["players"][0].update(x=1820,y=462)
        self.assertEqual(server.hub_spawn(room),(1820,1006))

    def test_vault_interaction_and_clearance(self):
        room=server.fresh_room()
        a,b=[server.new_player(room,key,"guest",(815,670)) for key in ("one","two")]
        room["players"]={p["id"]:p for p in (a,b)}
        sim=heroes.Arena(server,room,True)
        async def run():
            async def visit(p,x,**args):
                p["last_state"]=0
                await server.on_state(room,p,dict(x=x,y=670,**args))
                return server.match_blob(room).get("vaultOpen",False)
            self.assertFalse(await visit(a,815,useVault=True))
            self.assertTrue(await visit(a,690,useVault=True))
            self.assertTrue(await visit(b,830,useVault=False))
            self.assertFalse(await visit(b,450,useVault=False))
            self.assertTrue(await visit(a,690,useVault=True))
            self.assertFalse(await visit(a,820))
            self.assertFalse(await visit(a,690))
            self.assertFalse(await visit(a,559))
            self.assertEqual(server.position(a),(690,670))
        asyncio.run(run())
        self.assertTrue(sim.blocked(559,670,20))
        for x,y in [(640,610),(640,670),(640,740),(478,670),(559,540),(559,800)]:
            self.assertFalse(sim.blocked(x,y,20),(x,y))

    def test_lounge_globe_clearance_and_table_edges(self):
        sim=heroes.Arena(server,server.fresh_room(),True)
        for y in range(780,931,5):
            self.assertFalse(sim.blocked(1158,y,20))
        for x,y,w,h,rise in server.CABIN["tables"]:
            for u in (x+24,x+w/2,x+w-24):
                self.assertFalse(sim.blocked(u,y-rise-21,20))
                self.assertTrue(sim.blocked(u,y-rise,20))
                self.assertFalse(sim.blocked(u,y+h+21,20))

    def test_cabin_seats_and_range_walls(self):
        async def run():
            room=server.fresh_room()
            a,b=[server.new_player(room,str(i),"guest",(1616,620)) for i in range(2)]
            room["players"]={p["id"]:p for p in (a,b)}
            async def sit(p,seat):
                p["last_state"]=0
                await server.on_state(room,p,dict(seat=seat))
            for i,(x,y) in enumerate(server.HUB_SEATS):
                for p in (a,b):
                    # Approach each cushion from the open side facing the table.
                    if i<6:p.update(x=x+(88 if x<1820 else -88),y=y)
                    else:p.update(x=x,y=y+(80 if i<9 else -80))
                    self.assertFalse(any(server.circle_hits(p["x"],p["y"],20,box)
                                         for box in server.CABIN_COVER))
                await sit(a,i)
                await sit(b,i)
                self.assertEqual(a.get("seat"),i)
                self.assertIsNone(b.get("seat"))
                await sit(a,None)
                await sit(b,i)
                self.assertEqual(b.get("seat"),i)
                await sit(b,None)
            await sit(b,0)
            self.assertIsNone(b.get("seat"))
            self.assertEqual(len(server.HUB_SEATS),12)
            for x in (1722,1918):
                self.assertFalse(any(server.circle_hits(x,930,20,box) for box in server.CABIN_COVER))
            for x,y in server.HUB_SPAWNS:
                self.assertFalse(any(server.circle_hits(x,y,21,box) for box in server.CABIN_COVER))
            sim=heroes.Arena(server,room,True)
            self.assertFalse(server.public_packs(room))
            self.assertTrue(server.clear_shot(room,(2220,640),(4200,640)))
            for x,y in [(3120,270),(3700,270),(4270,450),(3080,1260),(2610,330),(2610,514),(2610,598),(2610,900)]:
                self.assertTrue(sim.blocked(x,y,7))
                self.assertFalse(server.clear_shot(room,(3410,640),(x,y)))
                a.update(last_state=0,x=3410,y=640)
                await server.on_state(room,a,dict(x=x,y=y))
                self.assertEqual(server.position(a),(3410,640))
            for y in (681,755,829):
                self.assertTrue(server.clear_shot(room,(2328,y),(2932,y)))
                self.assertFalse(sim.blocked(2610,y,20))
            for x in (2640,2610,2580):
                a.update(last_state=0)
                await server.on_state(room,a,dict(x=x,y=755))
                self.assertEqual(server.position(a),(x,755))
        asyncio.run(run())

    def test_lobby_ship_walkways_and_rail(self):
        room=server.fresh_room()
        p=server.new_player(room,"one","one",(1820,462),look="jarl")
        room["players"]["one"]=p
        sim=heroes.Arena(server,room,True)
        # Exercise movement packets on both walks, across both ends, and
        # through all five door openings. Keep the centre of each base solid.
        async def run():
            for x,y in [(1060,640),(1039,850),(1810,1280),(1975,1280),(3530,1280),
                        (3612,1280),(4284,640),(4284,830),(3410,270),(3410,-45),(500,-81),
                        (1610,-178),(2890,-180),(4350,-120),(5010,656),(4820,440),(4960,520),
                        (4530,1500),(3400,1470),(1140,1460),(345,670)]:
                self.assertFalse(sim.blocked(x,y,20),(x,y))
                self.assertTrue(sim.rewind_clear(x,y))
                self.assertTrue(sim.valid_gate(x,y))
                p["last_state"]=0
                await server.on_state(room,p,dict(x=x,y=y))
                self.assertEqual(server.position(p),(x,y))
            for x,y in [(20,650),(5610,670),(2200,-470),(3200,1820),
                        (1060,880),(2610,590),(2610,895),(4284,880),
                        (1039,985),(1820,300),(1820,150),(1820,-40),(2550,-40),(2180,-332),(4820,670),(4820,505),(4910,502),(559,670)]:
                self.assertTrue(sim.blocked(x,y,20),(x,y))
                self.assertFalse(sim.valid_gate(x,y))
                p["last_state"]=0
                await server.on_state(room,p,dict(x=x,y=y))
                self.assertEqual(server.position(p),(345,670))
        asyncio.run(run())
        for x,y,nx,ny in server.SHIP_PLANES:
            self.assertFalse(server.off_ship(x,y,0))
            self.assertTrue(server.off_ship(x+nx*19,y+ny*19,20))
        self.assertFalse(server.clear_shot(room,(4560,670),(5150,670)))
        self.assertTrue(server.clear_shot(room,(4560,430),(5150,430)))
        p.update(x=2700,y=-180)
        sim.push(p,-math.pi/2,1200)
        self.assertFalse(server.off_ship(*server.position(p),20))
        self.assertLess(p["y"],-375)

    def test_deck_passages_allow_three_players_abreast(self):
        room=server.fresh_room()
        sim=heroes.Arena(server,room,True)
        # Sweep full-width players through the newly opened parts of each wall.
        for x,y,dx,dy in [(940,745,300,0),(4160,780,300,0),(2328,755,604,0),(1850,1100,0,350),
                          (3570,1100,0,350),(3410,-185,0,570)]:
            for offset in (-60,0,60):
                a=x+(offset if dy else 0)
                b=y+(offset if dx else 0)
                self.assertTrue(server.clear_shot(room,(a,b),(a+dx,b+dy)))
                for t in range(101):
                    u,v=a+dx*t/100,b+dy*t/100
                    self.assertFalse(sim.blocked(u,v,20),(u,v))
                    self.assertTrue(sim.valid_gate(u,v),(u,v))

    def test_range_furniture_and_bypasses(self):
        room=server.fresh_room()
        sim=heroes.Arena(server,room,True)
        p=server.new_player(room,"one","guest",(3170,760))
        room["players"]["one"]=p
        async def run():
            # The old doors and furniture positions must not leave ghost walls.
            for x,y in [(1490,600),(2150,600),(1820,639),(1158,858),(2610,790),(1665,1280),
                        (3260,1280),(3260,735),(3560,735),(3550,1280),(3410,965)]:
                self.assertFalse(sim.blocked(x,y,20),(x,y))
                p["last_state"]=0
                await server.on_state(room,p,dict(x=x,y=y))
                self.assertEqual(server.position(p),(x,y))
            for x,y in [(1490,893),(2150,893),(1820,648),(1820,848),(2852,395),(2852,1163),
                        (3410,735),(3930,302),(2610,612),(3740,1280),(2050,1280)]:
                self.assertTrue(sim.blocked(x,y,20),(x,y))
                self.assertFalse(sim.valid_gate(x,y))
                p["last_state"]=0
                await server.on_state(room,p,dict(x=x,y=y))
                self.assertEqual(server.position(p),(3410,965))
        asyncio.run(run())

    def test_archived_deathmatch_maps_stay_disabled(self):
        room=server.fresh_room()
        p=server.new_player(room,"one","one",(2300,420),look="jarl")
        room["players"]["one"]=p
        for mode in ("dm","dm2"):
            asyncio.run(server.on_mode(room,p,dict(mode=mode)))
            self.assertFalse(room.get("invite"))
            server.begin_match(room,mode,100)
            self.assertEqual(room["phase"],"hub")
            room.update(invite=99,ready={"one"},proposal=mode)
            server.resolve_invite(room,100)
            self.assertEqual(room["phase"],"hub")
        asyncio.run(server.on_mode(room,p,dict(mode="harbor")))
        self.assertTrue(room["invite"])
        self.assertEqual(room["proposal"],"harbor")

    def test_shared_lobby_and_private_matches(self):
        async def run():
            async def join(i):
                session=dict(id=None,account=f"guest{i}")
                await server.on_hello(session,None,dict(look="jarl",special="hand",
                    heroProtocol=server.HERO_PROTOCOL),"localhost")
                self.assertEqual(session["room"],server.HUB_CODE)
                return session["id"]

            ids=[await join(i) for i in range(14)]
            hub=server.below_deck()
            now=server.time.monotonic()
            server.update_match(hub,.05,now)
            hub.update(invite=now+20,ready=set(ids[:3]),proposal="harbor")
            await join(14)
            server.resolve_invite(hub,now)
            self.assertEqual(len(hub["players"]),15)
            hub["ready"].add(ids[3])
            server.resolve_invite(hub,now)
            arena=next(r for r in server.rooms.values() if r is not hub)
            self.assertEqual(set(arena["players"]),set(ids[:4]))
            self.assertEqual(hub["phase"],"hub")
            self.assertEqual(len(hub["players"]),11)
            await join(15)
            server.restart_lobby(arena)
            self.assertEqual(len(hub["players"]),16)
            self.assertEqual(list(server.rooms),[server.HUB_CODE])
            self.assertTrue(all(p["session"]["room"]==server.HUB_CODE for p in hub["players"].values()))
            server.restart_lobby(hub)
            self.assertEqual(len(hub["players"]),16)

        with patch.dict(server.rooms,{},clear=True),patch("server.pump"),patch("builtins.print"):
            asyncio.run(run())


class ArenaDeathmatch(TestCase):
    def setUp(self):
        room=self.room=server.fresh_room()
        self.p=server.new_player(room,"one","guest",server.MAP_BUTTONS["riviera"],look="jarl")
        room["players"]["one"]=self.p
        asyncio.run(server.on_mode(room,self.p,dict(mode="pit")))
        self.assertEqual(room["proposal"],"pit")
        server.resolve_invite(room,server.time.monotonic())
        self.start=room["started"]
        server.update_match(room,.03,self.start)

    def test_round_and_spawns(self):
        room=self.room
        self.assertEqual(room["mode"],"pit")
        positions=[server.position(p) for p in room["players"].values()]
        self.assertEqual(len(set(positions)),4)
        self.assertEqual({server.PIT["spawns"].index(list(pos))//3 for pos in positions},set(range(4)))
        self.assertEqual(room["deadline"]-self.start,60)
        server.update_match(room,.03,self.start+59.99)
        self.assertEqual(room["phase"],"play")
        server.update_match(room,.01,self.start+60)
        self.assertEqual(room["phase"],"score")

    def test_cover_and_health(self):
        sim=self.room["battle"]
        self.assertTrue(sim.blocked(320,1554,1))
        for x,y,a,w,h in server.PIT["walls"]:
            self.assertTrue(sim.blocked(x,y,1))
        self.assertEqual(len(sim.coins),5)
        center=server.PIT["heals"][0]
        for x,y in server.PIT["spawns"]+server.PIT["heals"]:
            self.assertFalse(sim.blocked(x,y,48),(x,y))
            if [x,y]!=center:self.assertTrue(server.routes["pit"].route((x,y),center))
        self.p.update(x=center[0],y=center[1],hp=30)
        sim.tick(.05,self.start+.05)
        self.assertEqual(self.p["hp"],75)
        self.assertEqual(sim.coins[0]["at"],sim.now+15)


class DeckDeathmatch(TestCase):
    def solo(self):
        room=server.fresh_room()
        room["bot_limit"]=0
        p=server.new_player(room,"one","guest",(0,0),look="jarl")
        room["players"]["one"]=p
        server.begin_match(room,"deck",server.time.monotonic())
        server.update_match(room,.03,room["started"])
        return room,p

    def test_open_lanes_and_cover(self):
        room,_=self.solo()
        sim=room["battle"]
        self.assertFalse(sim.practice)
        self.assertFalse(sim.units)
        for x,y in [*server.DECK_SPAWNS,*server.DECK["heals"],(1346,760),(2294,760),(3638,1034)]:
            self.assertTrue(server.walkable(x,y,"deck"),(x,y))
        self.assertTrue(server.routes["deck"].route((800,238),(4580,1110)))
        self.assertFalse(server.clear_shot(room,(4600,670),(5080,670)))
        for x in (2670,2825,2980):
            for y in range(-330,1631,10):
                self.assertFalse(sim.blocked(x,y,20),(x,y))
        for x in range(1550,3951,10):
            for y in (-348,-20,1270,1625):
                self.assertFalse(sim.blocked(x,y,20),(x,y))
        for x in range(2380,4551,10):
            self.assertFalse(sim.blocked(x,738,20),x)
        for x in (1470,2160,3330,3946):
            for y in range(1000,1301,10):
                self.assertFalse(sim.blocked(x,y,20),(x,y))
        self.assertTrue(server.clear_shot(room,(2825,-320),(2825,1630)))
        for x,y in [(1780,-130),(3730,1530),(3756,-180),(1822,1450),
                    (1820,750)]:
            self.assertTrue(sim.blocked(x,y,20),(x,y))
            self.assertFalse(server.clear_shot(room,(x-195,y),(x+195,y)),(x,y))

    def test_lobby_grapple_rules_do_not_change_deathmatch(self):
        room,p=self.solo()
        sim=room["battle"]
        p.update(look="wick",dodge=False)
        heroes.reset(p)
        for x,y,a in [(350,670,0),(350,670,math.pi),(4500,670,0)]:
            p.update(x=x,y=y)
            sim.cast(p,"hook",a)
            self.assertEqual(p["hook_until"],0)
        p.update(x=1820,y=530)
        sim.cast(p,"hook",math.pi/2)
        self.assertGreater(p["hook_until"],sim.now)

    def test_reusable_health_packs_and_north_lane(self):
        room,p=self.solo()
        sim=room["battle"]
        now=room["started"]
        self.assertEqual(len(sim.coins),6)
        self.assertTrue(all(c.get("heal") for c in sim.coins))
        p.update(x=2120,y=-130,hp=heroes.cap(p)-54)
        sim.tick(.02,now+.03)
        self.assertEqual(p["hp"],heroes.cap(p)-9)
        self.assertEqual(len(sim.snapshot()["coins"]),5)
        sim.tick(.02,now+14.9)
        self.assertEqual(p["hp"],heroes.cap(p)-9)
        sim.tick(.02,now+15.1)
        self.assertEqual(p["hp"],heroes.cap(p))
        p.update(y=1480)
        sim.tick(.02,now+15.2)
        self.assertEqual(len(sim.snapshot()["coins"]),5)
        p.update(x=2300,y=-120,last_state=0)
        asyncio.run(server.on_state(room,p,dict(x=2300,y=-145)))
        self.assertEqual(server.position(p),(2300,-145))

    def test_queue_score_and_return_to_shared_lobby(self):
        async def run():
            first,second,other=sessions=[dict(id=None,account=name) for name in ("alice","bob","carol")]
            for session in sessions:
                await server.on_hello(session,None,dict(look="jarl",special="hand",
                    heroProtocol=server.HERO_PROTOCOL),"localhost")
            home=server.below_deck()
            server.update_match(home,.03,server.time.monotonic())
            p=home["players"][first["id"]]
            p.update(x=2300,y=416)
            await server.on_mode(home,p,dict(mode="deck"))
            await server.handle_message(second,None,None,'{"t":"ready","mode":"deck"}')
            server.resolve_invite(home,home["invite"]+.01)
            arena=server.rooms[first["room"]]
            self.assertEqual(arena["mode"],"deck")
            self.assertEqual(len(arena["players"]),4)
            self.assertEqual(set(home["players"]),{other["id"]})
            self.assertEqual(len(home["battle"].units),6)
            server.update_match(arena,.03,arena["started"])
            self.assertEqual(arena["deadline"]-arena["started"],300)
            server.hurt_player(arena,arena["players"][second["id"]],p,500)
            self.assertEqual(p["frags"],1)
            server.update_match(arena,.03,arena["deadline"]+3.1)
            self.assertEqual(arena["phase"],"score")
            server.end_match(arena,arena["deadline"]+1)
            if arena["phase"]=="highlight":
                server.end_match(arena,arena["deadline"]+1)
            self.assertEqual(arena["phase"],"result")
            self.assertIn(first["id"],arena["result"]["winners"])
            for session in (first,second):
                await server.handle_message(session,None,None,'{"t":"continue"}')
            server.update_match(arena,.03,server.time.monotonic())
            self.assertEqual(list(server.rooms),[server.HUB_CODE])
            self.assertEqual(set(home["players"]),{s["id"] for s in sessions})

        with patch.dict(server.rooms,{},clear=True),patch("server.pump"),patch("builtins.print"):
            asyncio.run(run())


class PausedSkills(TestCase):
    def test_inactive_skills_stay_paused(self):
        room=server.fresh_room()
        p=server.new_player(room,"one","one",(0,0))
        room["players"]["one"]=p
        sim=heroes.Arena(server,room,True)
        for key in heroes.KITS:
            with self.subTest(key=key):
                p.update(look=key)
                heroes.reset(p,True)
                locked={"wraith":"r","king":"","rift":"","wick":"","jarl":"e","corsair":"qe","ember":"","rogue":""}.get(key,"qer")
                self.assertEqual(heroes.public(p,sim.now)["skillsPaused"],"r" in locked)
                before=sim.snapshot()
                with patch.object(sim,"emit") as emit:
                    for slot in locked:
                        self.assertFalse(heroes.rank(p,slot))
                        sim.cast(p,slot,0)
                    emit.assert_not_called()
                self.assertEqual(sim.snapshot(),before)
                self.assertFalse(p["cd"])
                for slot in ("a","s","dash","move","hook"):
                    self.assertEqual(bool(heroes.rank(p,slot)),key!="wraith" or slot!="move")


    def test_lobby_and_range_recasts_stop_at_match_start(self):
        room=server.fresh_room()
        room.update(phase="hub",place="hub")
        p=server.new_player(room,"one","one",(1820,462),look="wick")
        room["players"][p["id"]]=p
        sim=heroes.Arena(server,room,True)
        sim.now=100
        for x in (1820,3100):
            p["x"]=x
            shots,zones=len(sim.shots),len(sim.zones)
            for _ in range(2):
                for slot in ("a","s","q","e","r"):sim.cast(p,slot,0)
                sim.now+=.1
            self.assertEqual(len(sim.shots)-shots,19)  # One M1 + 2 × (M2 + seven pellets + hook)
            self.assertEqual(heroes.public(p,sim.now)["cds"],[.5,0,0,0])
            self.assertEqual(len(sim.zones)-zones,2)
            with patch.object(sim,"blocked",return_value=True):
                sim.cast(p,"hook",0)
                sim.now+=.25
                sim.cast(p,"hook",0)
                self.assertGreater(p["hook_until"],sim.now)
            sim.now+=.25
            sim.cast(p,"dash",0)
            end=p["dash_end"]
            sim.now+=.05
            sim.cast(p,"dash",0)
            self.assertEqual(p["dash_end"],end)  # Active movement cannot stack.
            sim.now=end+.01
            sim.cast(p,"dash",0)
            self.assertGreater(p["dash_end"],sim.now)
            sim.now+=.2
            sim.tick(.2,sim.now)
            state=heroes.public(p,sim.now)
            self.assertEqual((state["cds"],state["sniper"],state["dash"],state["hook"]),([0]*4,0,[],0))
        server._setup_match(room,"dm",sim.now)
        match=room["battle"]
        match.now=room["started"]
        match.cast(p,"q",0)
        match.cast(p,"q",0)
        self.assertEqual(len(match.shots),7)
        self.assertEqual(heroes.public(p,match.now)["cds"][1],7)

    def test_practice_primary_recovers_at_match_cadence(self):
        for look,delay in (("ember",.7),("rift",.25),("wraith",.6)):
            with self.subTest(look=look):
                room=server.fresh_room()
                room.update(phase="hub",place="hub")
                p=server.new_player(room,"one","one",(3100,502),look=look)
                room["players"][p["id"]]=p
                sim=heroes.Arena(server,room,True)
                sim.now=100
                sim.cast(p,"a",0)
                ready=100+delay
                self.assertEqual(p["cd"]["a"],ready)
                sim.now=ready-.01
                sim.cast(p,"a",0)
                self.assertEqual(p["cd"]["a"],ready)
                sim.now=ready
                sim.cast(p,"a",0)
                self.assertEqual(p["cd"]["a"],ready+delay)

    def test_practice_movement_and_scoped_rounds(self):
        room=server.fresh_room()
        p=server.new_player(room,"one","one",(3100,502),look="ember")
        room["players"][p["id"]]=p
        sim=heroes.Arena(server,room,True)
        sim.now=100
        for _ in range(2):
            sim.cast(p,"move",0)
            self.assertEqual(p["storm_end"],sim.now+2)
            sim.now+=.25
        self.assertEqual(heroes.public(p,sim.now)["hook"],0)
        p.update(look="corsair")
        heroes.reset(p,True)
        for _ in range(2):
            sim.cast(p,"r",0)
            for i in range(3):
                self.assertEqual(heroes.public(p,sim.now)["roundCd"],0)
                sim.cast(p,"round",0)
            self.assertFalse(heroes.scoped(p,sim.now))
        self.assertEqual(len(sim.shots),6)
        self.assertFalse(p["cd"])

    def test_storm_spiral_combo(self):
        room=server.fresh_room()
        room["phase"]="hub"
        x,y=server.CABIN["practiceBots"][0]
        p=server.new_player(room,"one","one",(x-310,y),look="jarl")
        room["players"]["one"]=p
        sim=heroes.Arena(server,room,True)
        sim.now=100
        v,other=sim.units[:2]
        other.update(x=x+90,y=y)
        sim.cast(p,"thunder",0,310)
        sim.cast(p,"q",0)
        sim.cast(p,"q",0)
        self.assertEqual(len(sim.shots),2)
        self.assertFalse(p["cd"])
        sim.now+=.45
        sim.advance(sim.shots[0],.45)
        for bot in (v,other):
            self.assertEqual(bot["hp"],bot["cap"]-19)
            self.assertGreater(bot["air"],101)
        sim.now=101
        sim.update_zone(sim.zones[0],.05)
        self.assertEqual(v["hp"],v["cap"]-19-54)


class GrandHall(TestCase):
    def setUp(self):
        self.room=server.fresh_room()
        self.room["bot_limit"]=4
        server._setup_match(self.room,"dm2",2000)
        self.battle=self.room["battle"]
        self.room["phase"]="play"

    def test_floor_and_cover(self):
        for point in server.spawns(self.room)+server.HALL["heals"]:
            self.assertTrue(server.walkable(*point,"dm2"))
        x,y=server.HALL_W/2,server.HALL_H/2
        self.assertFalse(server.deck_clear(self.room,(x-200,y),(x+200,y),20))
        self.assertTrue(server.deck_clear(self.room,(x-200,y+160),(x+200,y+160),20))
        self.assertTrue(server.routes["dm2"].route((x-200,y),(x+200,y)))
        self.assertFalse(server.walkable(10,y,"dm2"))

    def test_kills_only(self):
        a,b,v=self.room["players"].values()
        v.update(hp=1,helpers={b["id"]:2001})
        heroes.credit(self.room,a,v,10,2001,False)
        self.assertEqual(a["xp"],0)
        v.update(hp=0,level=3)
        heroes.credit(self.room,a,v,1,2002,False)
        server.kill_player(self.room,v,a)
        self.assertGreater(a["xp"],0)
        self.assertEqual(b["xp"],0)
        self.assertEqual(len(self.battle.coins),4)
        self.assertTrue(all(c["heal"] for c in self.battle.coins))
        self.assertFalse(self.room["items"] or self.room["drops"])

    def test_gate_pairs_and_cooldown(self):
        p=next(iter(self.room["players"].values()))
        gates=server.HALL["gates"]
        for i,(x,y,_) in enumerate(gates):
            p.update(x=x,y=y,gate_at=0)
            server.hall_portal(self.room,p,2008)
            dest=tuple(gates[i^1][:2])
            self.assertEqual(server.position(p),dest)
            self.assertTrue(server.walkable(*dest,"dm2"))
            server.hall_portal(self.room,p,2009)
            self.assertEqual(server.position(p),dest)
            server.hall_portal(self.room,p,2011)
            self.assertEqual(server.position(p),(x,y))

    def test_gate_validation_and_exit(self):
        p,q,_=self.room["players"].values()
        start=server.position(p)
        server.hall_portal(self.room,p,2004)
        self.assertEqual(server.position(p),start)
        a,b=server.HALL["gates"][:2]
        p.update(x=a[0],y=a[1],root=2006)
        q.update(x=b[0],y=b[1])
        server.hall_portal(self.room,p,2005)
        self.assertEqual(server.position(p),tuple(a[:2]))
        server.hall_portal(self.room,p,2007)
        self.assertGreater(math.dist(server.position(p),server.position(q)),40)
        self.assertLess(math.dist(server.position(p),server.position(q)),128)
        self.assertTrue(server.walkable(*server.position(p),"dm2"))

    def test_cover_blocks_fire_and_leaves_routes(self):
        for x,y,w,h in server.HALL["walls"]:
            self.assertFalse(server.walkable(x+w/2,y+h/2,"dm2"))
            self.assertFalse(server.clear_shot(self.room,(x-10,y+h/2),(x+w+10,y+h/2)))
        for x,y,_ in server.HALL["gates"]:
            self.assertTrue(server.routes["dm2"].route((x,y),(990,715)))

    def test_corner_heal(self):
        player=next(iter(self.room["players"].values()))
        x,y=server.HALL["heals"][0]
        player.update(x=x,y=y,hp=30)
        self.battle.tick(.05,2005)
        self.assertEqual(player["hp"],75)
        self.assertEqual(player["xp"],0)
        self.assertEqual(self.battle.coins[0]["at"],2020)


class Deathmatch(TestCase):
    def test_expanded_hull_keeps_central_layout(self):
        self.assertEqual(server.DM_CENTER,(1400,1220))
        self.assertEqual(server.DM_CENTERS,[(700,800),(2100,800),(700,1640),(2100,1640)])
        left,right=server.horizontal_limits("dm")
        self.assertEqual(right-left,3196)
        self.assertEqual(server.DM_H-2*server.DM_EDGE,round(1720*1.15))
        for x,y,dx,dy in [(-155,1220,-1,0),(3041,1220,1,0),
                          (1400,231,0,-1),(1400,2209,0,1)]:
            with self.subTest(rail=(x,y)):
                self.assertTrue(server.walkable(x-21*dx,y-21*dy))
                self.assertTrue(server.outside_hull(x-19*dx,y-19*dy,20))

    def test_bow_lanes(self):
        self.assertEqual(server.DM_HOOK_WALLS[1][:2],(2706,1220))
        for y in (720,1720):
            self.assertTrue(server.deck_clear(self.room,(2650,y),(2840,y),20))
        for point in server.DM_PACKS:
            self.assertTrue(server.walkable(*point))

    def test_open_deck_and_bow_routes(self):
        pools = [(1450,1700),(1450,740)]
        for x,y in pools:
            self.assertFalse(server.in_lagoon(x,y,20,"dm"))
            self.assertTrue(server.deck_clear(self.room,(x-115,y),(x+115,y),20))
        self.assertFalse(server.walkable(2720,2190))
        for start in [*server.DM_SPAWNS,*server.DM_CENTERS,*server.DM_HEALS,*pools]:
            with self.subTest(start=start):
                self.assertTrue(server.walkable(*start))
                for goal in [(2980,1220),(-100,1220)]:
                    prev=start
                    path = server.navigation.route(start,goal)
                    self.assertTrue(path)
                    for point in path:
                        self.assertTrue(server.navigation.clear(prev,point))
                        prev=point
                    self.assertTrue(server.navigation.clear(prev,goal))

    def test_two_open_stairs_and_two_walls_per_platform(self):
        width,height,_,gap=server.DM_LANDING
        for x,y,vertical in server.DM_PLATS:
            for side in (-1,1):
                for offset in (-70,70):
                    self.assertLess(abs(offset)+server.RADIUS,gap/2)
                    entry=(x+offset,y+side*(height/2+108))
                    self.assertTrue(server.deck_clear(self.room,entry,(x+offset,y),server.RADIUS))
            for dx,dy in [(width/2+45,0),(-width/2-45,0),(0,height/2+108),(0,-height/2-108)]:
                with self.subTest(center=(x,y),direction=(dx,dy)):
                    entry=(x+dx,y+dy)
                    self.assertTrue(vertical)
                    open_side=bool(dy)
                    self.assertEqual(server.deck_clear(self.room,entry,(x,y),server.RADIUS),open_side)
                    self.assertEqual(server.navigation.clear(entry,(x,y)),open_side)
                    self.assertEqual(server.clear_shot(self.room,entry,(x,y)),open_side)

    def test_bastions_block_fire_and_allow_flanking(self):
        for x,y,w,h,c,s in server.DM_BASTIONS:
            with self.subTest(wall=(x,y)):
                a,b=(x+s*90,y-c*90),(x-s*90,y+c*90)
                self.assertFalse(server.deck_clear(self.room,a,b,server.RADIUS))
                self.assertFalse(server.clear_shot(self.room,a,b))
                self.assertFalse(server.navigation.clear(a,b))
                for u in (-w/2-42,w/2+42):
                    start=(x+c*u+s*52,y+s*u-c*52)
                    end=(x+c*u-s*52,y+s*u+c*52)
                    self.assertTrue(server.deck_clear(self.room,start,end,server.RADIUS))
                    self.assertTrue(server.clear_shot(self.room,start,end))
                self.wick.update(x=a[0],y=a[1],hook_until=0)
                self.wick["cd"]["hook"]=0
                self.sim.cast(self.wick,"hook",math.atan2(c,-s))
                self.assertGreater(self.wick["hook_until"],self.now)

    def test_cover_clearance(self):
        for x,y,w,h,c,s in server.DM_HOOK_WALLS:
            self.assertEqual((w,h),(192,24))
            for side in (-1,1):
                a=(x-c*110-s*side*64,y-s*110+c*side*64)
                b=(x+c*110-s*side*64,y+s*110+c*side*64)
                with self.subTest(wall=(x,y),side=side):
                    self.assertTrue(server.deck_clear(self.room,a,b,20))
            for px,py in server.DM_CENTERS:
                self.assertGreater(math.hypot(x-px,y-py),420)

    def test_side_hook_walls_and_crate_bounds(self):
        for x,y,w,h,c,s in server.DM_HOOK_WALLS:
            self.assertTrue(server.room_blocked(self.room,x,y,7))
            p=self.wick
            p.update(x=x+s*80,y=y-c*80,hook_until=0)
            self.assertFalse(server.clear_shot(self.room,(x+s*80,y-c*80),(x-s*80,y+c*80)))
            self.assertFalse(server.room_blocked(self.room,x+s*40,y-c*40,7))
            p["cd"]["hook"]=0
            self.sim.cast(p,"hook",math.atan2(c,-s))
            self.assertGreater(p["hook_until"],self.now)
        for x,y,w,h in server.CARGO:
            self.assertEqual((w,h),(60,60))
            self.assertFalse(server.room_blocked(self.room,x-21,y+30,20))
            self.assertTrue(server.room_blocked(self.room,x-19,y+30,20))

    def test_rail_hooks_and_dash(self):
        for x,y,a in [(2840,1220,0),(30,1220,3.142),(2800,1750,.83)]:
            p=self.wick
            p.update(x=x,y=y,hook_until=0)
            p["cd"]["hook"]=0
            self.assertTrue(server.walkable(x,y))
            self.sim.cast(p,"hook",a)
            self.assertGreater(p["hook_until"],self.now)
        self.sim.cast(self.rook,"dash",0)
        self.assertGreater(self.rook["dash_end"],self.now)

    def setUp(self):
        # Keep exercising the saved kits while they are disabled in live play.
        self.enterContext(patch.object(heroes,"ACTIVE_KITS",set(heroes.KITS)))
        self.now=2000.
        clock=patch.object(server.time,"monotonic",lambda:self.now)
        clock.start()
        self.addCleanup(clock.stop)
        self.room=server.fresh_room()
        self.room["bot_limit"]=4
        for i,key in enumerate(("wick","rook","hex","pearl")):
            p=server.new_player(self.room,key,key,(0,0))
            p.update(look=key,bot=True)
            self.room["players"][key]=p
        server._setup_match(self.room,"dm",self.now)
        self.now+=server.READY+.1
        server.update_match(self.room,.05,self.now)
        self.sim=self.room["battle"]
        self.sim.now=self.now
        self.wick,self.rook,self.hex,self.pearl=self.room["players"].values()
        for i,p in enumerate(self.room["players"].values()):
            p.update(x=1100+80*i,y=1220,safe=0)

    def advance(self,n=1):
        for _ in range(n):
            self.now+=.05
            self.sim.tick(.05,self.now)

    def spawn_wraith(self):
        p=self.wick
        p.update(look="wraith",dodge=False)
        heroes.reset(p)
        return p

    def test_wraith_slash_and_feast(self):
        p=self.spawn_wraith()
        self.sim.cast(p,"r",0)
        self.sim.cast(p,"q",0)
        self.assertFalse(p["cd"])
        self.hex["x"]=1200
        front=self.rook["hp"]
        p["cd"]["e"]=self.now+8
        self.sim.cast(p,"a",0)
        self.assertAlmostEqual(p["cd"]["a"]-self.now,.6)
        self.advance(2)
        self.assertEqual(self.rook["hp"],front)
        self.advance(3)
        self.assertEqual(self.rook["hp"],front-15)
        self.assertEqual((p["fury"],p["slashes"]),(10,1))
        self.assertAlmostEqual(p["cd"]["e"]-self.now,6.75)
        for angle in (math.pi,0,0):
            self.advance(8)
            hp=self.rook["hp"]
            self.sim.cast(p,"a",angle)
            self.advance(5)
        self.assertGreater(hp-self.rook["hp"],22)
        self.assertEqual((p["fury"],p["slashes"]),(30,0))
        p["hp"]=70
        self.sim.cast(p,"q",0)
        self.assertAlmostEqual(p["cd"]["q"]-self.now,10)
        self.advance(3)
        self.assertEqual((p["hp"],p["fury"]),(70,30))
        self.advance()
        self.assertEqual((p["hp"],p["fury"]),(84,0))

    def test_wraith_fury_cap_decay_and_late_contact(self):
        p=self.spawn_wraith()
        self.hex["x"]=1500
        self.rook["dodge"]=True
        p.update(fury=95,combat_at=self.now,hp=15)
        self.sim.cast(p,"a",0)
        self.advance(3)
        self.assertEqual(p["fury"],95)
        self.rook["dodge"]=False
        hp=self.rook["hp"]
        self.advance()
        self.assertEqual(p["fury"],100)
        self.assertGreater(hp-self.rook["hp"],19)
        self.advance(157)
        server.hurt_player(self.room,p,None,1)
        self.advance(159)
        self.assertEqual(p["fury"],100)
        self.advance(21)
        self.assertAlmostEqual(p["fury"],95)

    def test_dread_curse_only_on_retreat(self):
        p=self.spawn_wraith()
        self.sim.cast(p,"s",0)
        self.assertAlmostEqual(p["cd"]["s"]-self.now,12)
        self.advance(3)
        self.assertFalse(self.rook.get("dread"))
        self.advance(2)
        for dx,dy,expected in [(1,0,.65),(-1,0,1),(0,1,1)]:
            self.assertEqual(heroes.dread_factor(self.room,self.rook,self.now,dx,dy),expected)
        self.assertEqual(heroes.public(self.rook,self.now)["dread"],p["id"])
        self.advance(60)
        self.assertEqual(heroes.dread_factor(self.room,self.rook,self.now,1,0),1)

    def test_wraith_cyclone_and_dash(self):
        p=self.spawn_wraith()
        x=p["x"]
        front=self.rook["hp"]
        self.sim.cast(p,"e",0)
        self.assertAlmostEqual(p["cd"]["e"]-self.now,8)
        self.advance(4)
        self.assertGreater(p["x"],x)
        self.assertLess(p["x"],x+240)
        self.assertEqual(self.rook["hp"],front-24)
        self.advance(5)
        self.assertAlmostEqual(p["x"],x+240)
        self.assertLess(p["root"],self.now)
        self.assertEqual(self.rook["hp"],front-24)
        self.assertEqual(p["fury"],0)
        self.sim.cast(p,"dash",0)
        self.assertAlmostEqual(p["dashes"][0]-self.now,3)

    def test_wraith_cover_stops_both_rush_and_damage(self):
        p=self.spawn_wraith()
        self.hex["x"]=1200
        self.rook.update(x=1130,dodge=True)
        health=self.hex["hp"],self.rook["hp"]
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x>=1180), \
             patch.object(server,"clear_shot",side_effect=lambda room,a,b:b[0]<1180):
            self.sim.cast(p,"a",0)
            self.advance(4)
            self.sim.cast(p,"e",0)
            self.advance(12)
        self.assertLess(p["x"],1180)
        self.assertEqual((self.hex["hp"],self.rook["hp"]),health)

    def test_wraith_deathless(self):
        p=self.spawn_wraith()
        self.hex["x"]=1600
        server.hurt_player(self.room,p,self.rook,500)
        self.assertEqual((p["hp"],p["deaths"],self.rook["frags"]),(1,0,0))
        self.assertEqual(heroes.public(p,self.now)["deathless"],3)
        self.assertEqual(heroes.public(p,self.now)["cds"][3],60)
        self.sim.cast(p,"a",0)
        self.advance(59)
        server.hurt_player(self.room,p,self.rook,500)
        self.assertEqual((p["hp"],p["souls"]),(1,1))
        self.advance(2)
        self.assertEqual((p["hp"],p["souls"]),(9,0))
        server.hurt_player(self.room,p,self.rook,500)
        self.assertFalse(p["alive"])
        self.assertEqual(self.rook["frags"],1)
        self.assertGreater(p["cd"]["r"],self.now)

    def spawn_rift(self):
        p=self.wick
        p.update(look="rift")
        heroes.reset(p)
        self.assertEqual(p["hp"],148)
        return p

    def test_rift_swing(self):
        p=self.spawn_rift()
        self.hex.update(x=1000)
        front,back=self.rook["hp"],self.hex["hp"]
        self.sim.cast(p,"a",0)
        self.assertAlmostEqual(p["cd"]["a"]-self.now,.25)
        self.advance(2)
        self.assertEqual(self.rook["hp"],front)
        self.advance()
        self.assertEqual(self.rook["hp"],front-20)
        self.sim.cast(p,"a",0)
        self.assertFalse(self.sim.zones)
        # Releasing after the first cut schedules no further damage.
        self.advance(60)
        self.assertEqual(self.rook["hp"],front-20)
        self.assertEqual(self.hex["hp"],back)

    def test_rift_hammer_interrupted(self):
        p=self.spawn_rift()
        hp=self.rook["hp"]
        self.sim.cast(p,"a",0)
        self.advance()
        self.sim.cast(p,"move",3.14)
        self.advance(14)
        self.assertEqual(self.rook["hp"],hp)
        self.assertEqual(p["blood_hits"],0)

    def test_rift_triple_strike_restarts_on_last_spin_frame(self):
        p=self.spawn_rift()
        self.hex.update(x=1000)
        hp=self.rook["hp"]
        rear=self.hex["hp"]
        with patch.object(server,"broadcast") as send:
            for i,ticks in enumerate((3,2,7)):
                self.sim.cast(p,"a",0)
                self.sim.cast(p,"a",0)
                self.advance(ticks-1)
                self.assertEqual(self.rook["hp"],hp-20*i)
                self.advance()
                self.assertEqual(self.rook["hp"],hp-20*(i+1))
                if i<2:self.advance(5-ticks)
            self.assertEqual(self.hex["hp"],rear)
            self.assertEqual(self.rook["air"],0)
            self.assertLessEqual(self.rook.get("stun_end",0),self.now)
            self.assertGreater(p["blood_end"],self.now)
            self.advance(2)
            self.sim.cast(p,"a",0)
            self.assertFalse(self.sim.zones)
            self.advance()
            self.assertEqual(heroes.public(p,self.now)["cds"][:2],[0,0])
            self.sim.cast(p,"a",0)
            self.assertEqual(len(self.sim.zones),1)
            events=[c.args[1] for c in send.call_args_list]
            self.assertEqual([(m["swing"],m["duration"]) for m in events if m.get("kind")=="riftCast"],
                             [(0,.15),(1,.10),(2,.35),(0,.15)])
            self.assertEqual([m["contacts"] for m in events if m.get("kind")=="riftHit"],
                             [[(1180,1220)]]*3)

    def test_rift_chain_counts_misses_and_breaks_on_pause_or_skill(self):
        p=self.spawn_rift()
        with patch.object(server,"broadcast") as send:
            for delay,slot in [(0,"a"),(6,"a"),(11,"a"),(5,"a"),(5,"s"),(9,"a")]:
                self.advance(delay)
                self.sim.cast(p,slot,3.14)
            swings=[c.args[1]["swing"] for c in send.call_args_list
                    if c.args[1].get("kind")=="riftCast" and c.args[1]["slot"]=="a"]
            self.assertEqual(swings,[0,1,0,1,0])
            self.assertEqual(p["blood_hits"],0)
            self.assertFalse(any(c.args[1].get("kind")=="riftHit" for c in send.call_args_list))

    def test_rift_ink_is_independent_of_damage_and_chain(self):
        p=self.spawn_rift()
        start=self.now
        self.sim.cast(p,"a",math.pi)
        self.advance(5)
        self.sim.cast(p,"a",math.pi)
        self.advance(35)
        self.assertEqual(heroes.public(p,self.now)["ink"],[2,1.75])
        self.assertEqual(p["blood_hits"],0)
        self.assertEqual(p["blood_end"],0)
        self.assertEqual(p["rift_ink"][0],start)
        self.advance(125)
        self.assertEqual(heroes.public(p,self.now)["ink"],[2,8])
        self.sim.cast(p,"a",math.pi)
        self.assertEqual(heroes.public(p,self.now)["ink"],[1,0])
        self.assertNotIn("ink",heroes.public(p,self.now+9))
        heroes.reset(p)
        self.assertNotIn("ink",heroes.public(p,self.now))

    def test_rift_charge_crosses_enemies_once_without_damage(self):
        p=self.spawn_rift()
        v=self.rook
        v.update(x=1170,y=1220)
        self.hex.update(x=1670,y=1220)
        self.pearl.update(x=1250,y=1060)
        hp=v["hp"]
        self.sim.cast(p,"move",0,10)
        self.assertEqual(self.sim.snapshot()["zones"],[])
        self.assertAlmostEqual(self.sim.zones[0]["duration"],.27)
        self.assertEqual(heroes.public(p,self.now)["rushes"],[2])
        self.assertEqual(heroes.public(p,self.now)["dash"],[])
        self.assertEqual(heroes.public(p,self.now)["hook"],0)
        self.advance(2)
        until=v["air"]
        self.assertGreater(until,self.now)
        self.assertAlmostEqual(v["air_duration"],.6)
        self.assertEqual(v["stun_end"],until)
        self.advance(5)
        self.assertAlmostEqual(p["x"],1730)
        self.assertEqual((v["air"],v["hp"]),(until,hp))
        self.assertGreater(self.hex["air"],self.now)
        self.assertEqual(self.pearl["air"],0)
        self.assertFalse(p["dodge"])
        self.assertFalse(self.sim.zones)

        self.advance(3)
        self.sim.cast(p,"move",3.14159)
        hud=heroes.public(p,self.now)
        self.assertEqual((hud["rushes"],hud["hook"]),([1.5,3.5],1.5))
        self.advance(10)
        self.sim.cast(p,"move",0)
        self.assertFalse(self.sim.zones)
        self.sim.cast(p,"dash",0)
        self.assertTrue(p["dodge"])
        self.assertFalse(self.sim.zones)
        hud=heroes.public(p,self.now)
        self.assertEqual((hud["dash"],hud["dashMax"],hud["rushes"]),([10],10,[1,3]))
        self.advance(21)
        self.sim.cast(p,"move",0)
        self.assertEqual(self.sim.zones[0]["slot"],"rift_move")
        self.assertEqual(heroes.public(p,self.now)["dash"],[8.95])

    def test_rift_dodge_does_not_consume_or_trigger_hellrush(self):
        p=self.spawn_rift()
        p["bot"]=False
        self.sim.cast(p,"dash",0)
        self.assertAlmostEqual(p["dash_end"]-self.now,.17)
        self.sim.cast(p,"move",0)
        self.assertFalse(self.sim.zones)
        self.assertEqual(heroes.public(p,self.now)["rushes"],[])
        self.advance(4)
        self.assertFalse(p["dodge"])
        self.assertFalse(self.rook["air"])
        self.sim.cast(p,"dash",0)
        self.assertFalse(p["dodge"])
        self.sim.cast(p,"move",0)
        self.assertEqual(heroes.public(p,self.now)["rushes"],[2])
        self.assertEqual(heroes.public(p,self.now)["dash"],[9.8])
        heroes.reset(p)
        self.assertFalse(p["rushes"] or p["dashes"])

    def test_blood_aura_reduces_all_sources_and_expires(self):
        p=self.spawn_rift()
        hp=p["hp"]
        self.hex.update(x=self.rook["x"],y=self.rook["y"])
        for angle,count,ticks in [(0,1,5),(3.14159,1,5),(0,2,10),(0,0,3)]:
            self.sim.cast(p,"a",angle)
            self.advance(ticks)
            hud=heroes.public(p,self.now)
            self.assertEqual(hud["bloodHits"],count)
            self.assertEqual(bool(hud["blood"]),count==0)
        self.assertTrue(4.5<hud["blood"]<=5)
        server.hurt_player(self.room,p,None,10)
        self.sim.hit(self.rook,p,15,"a",0)
        self.assertEqual(p["hp"],hp-20)
        self.advance(101)
        self.sim.cast(p,"move",0)
        self.assertFalse(heroes.public(p,self.now)["blood"])
        server.hurt_player(self.room,p,None,10)
        self.assertEqual(p["hp"],hp-30)

    def test_charge_stops_at_cover_and_respects_dodge(self):
        p=self.spawn_rift()
        self.rook.update(dodge=True,x=1130)
        self.hex.update(x=1200)
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x>=1180), \
             patch.object(server,"clear_shot",side_effect=lambda room,a,b:b[0]<1180):
            self.sim.cast(p,"move",0)
            self.advance(6)
        self.assertEqual(p["x"],1175)
        self.assertFalse(self.rook["air"] or self.hex["air"])

    def test_rift_swing_reaches_body_but_shows_no_zone(self):
        p=self.spawn_rift()
        self.rook.update(x=1239)
        self.hex.update(x=1250,y=1240,look="wick",a=0)
        heroes.reset(self.hex)
        hp=self.hex["hp"]
        self.sim.cast(p,"a",0)
        self.assertFalse(self.sim.snapshot()["zones"])
        self.advance(24)
        self.assertEqual(self.rook["hp"],116)
        self.assertEqual(self.hex["hp"],hp-20)

    def test_rift_shipbreaker(self):
        p=self.spawn_rift()
        self.pearl.update(x=1381)
        targets=[self.rook,self.hex,self.pearl]
        hp=[v["hp"] for v in targets]
        self.sim.cast(p,"r",0)
        self.advance(12)
        self.assertEqual(hp,[v["hp"] for v in targets])
        self.advance()
        self.assertEqual([h-v["hp"] for h,v in zip(hp,targets)],[52,42,0])
        self.assertEqual(heroes.movement(self.rook,self.now),.65)
        self.assertLessEqual(self.rook.get("stun_end",0),self.now)
        self.assertAlmostEqual(p["cd"]["r"]-self.now,19.35)

    def test_rift_engage(self):
        p=self.spawn_rift()
        v=self.rook
        hp=v["hp"]
        with patch.object(self.sim,"emit") as emit:
            self.sim.cast(p,"e",0,100)
        event=emit.call_args.kwargs
        self.assertEqual((event["tx"],event["ty"],event["duration"]),(1200,1220,.5))
        self.advance(10)
        self.assertAlmostEqual(p["x"],1200)
        self.assertEqual(v["hp"],hp-28)
        self.assertAlmostEqual(v["stun_end"]-self.now,.75)
        self.advance(2)
        self.sim.cast(p,"q",0)
        self.advance(7)
        self.assertEqual(v["hp"],hp-47)
        self.assertAlmostEqual(v["air"]-self.now,.65)
        self.assertAlmostEqual(v["stun_end"]-self.now,.95)

    def test_shared_secondary_cooldown(self):
        for key in server.LOOKS:
            p=self.wick
            p.update(look=key)
            heroes.reset(p)
            self.sim.cast(p,"s",0)
            hud=heroes.public(p,self.now)
            if key=="wraith":
                self.assertEqual((hud["sniper"],hud["m2Max"]),(12,12))
                continue
            self.assertEqual(hud["sniper"],2.8)
            self.assertEqual(hud["m2Max"],hud["sniper"])
            self.assertEqual(heroes.public(p,self.now+2.8)["sniper"],0)

    def test_rift_shockwave(self):
        p=self.spawn_rift()
        hp=self.rook["hp"]
        self.sim.cast(p,"s",0)
        self.advance(3)
        self.assertEqual(self.rook["hp"],hp-24)
        self.assertAlmostEqual(p["cd"]["s"]-self.now,2.65)

    def test_storm_crew(self):
        p=self.wick
        for key,duration,move,loss in [("jet",1,2.35,40),("astra",2,1.55,0)]:
            p.update(look=key)
            heroes.reset(p)
            self.sim.cast(p,"move",0)
            self.assertEqual(heroes.public(p,self.now)["storm"],duration)
            self.assertEqual(heroes.movement(p,self.now),move)
            server.hurt_player(self.room,p,self.rook,40)
            self.assertEqual(p["hp"],116-loss)
            self.now+=duration
            self.sim.now=self.now
            self.assertEqual(heroes.movement(p,self.now),1)
            server.hurt_player(self.room,p,self.rook,40)
            self.assertEqual(p["hp"],76-loss)

    def test_sable_pin_executes(self):
        p=self.wick
        p.update(look="echo")
        heroes.reset(p)
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r=5:x>1210):
            self.sim.cast(p,"q",0)
            self.advance(3)
        self.assertGreater(self.rook["pin"],self.now)
        self.sim.cast(p,"r",0)
        self.advance(15)
        self.assertFalse(self.rook["alive"])
        self.assertEqual(self.hex["hp"],heroes.cap(self.hex)-58)

    def test_flight_and_landing(self):
        p=self.wick
        p.update(look="astra",x=135,y=1220)
        heroes.reset(p)
        self.sim.cast(p,"move",0)
        self.assertFalse(heroes.flying(p,self.now))
        self.advance(6)
        self.assertTrue(heroes.flying(p,self.now))
        asyncio.run(server.on_state(self.room,p,dict(x=180,y=1220)))
        self.assertEqual(p["x"],180)
        self.assertTrue(server.room_blocked(self.room,*heroes.pos(p),20))
        self.advance(35)
        self.assertFalse(server.room_blocked(self.room,*heroes.pos(p),20))
        self.assertLessEqual(math.dist(heroes.pos(p),(180,1220)),35)
        self.assertFalse(heroes.flying(p,self.now))
        self.advance(3)
        landing=heroes.pos(p)
        asyncio.run(server.on_state(self.room,p,dict(x=180,y=1220)))
        self.assertEqual(heroes.pos(p),landing)

    def test_flight_hull(self):
        p=self.wick
        p.update(look="astra",x=1400,y=265)
        heroes.reset(p)
        self.sim.cast(p,"move",0)
        self.advance(6)
        asyncio.run(server.on_state(self.room,p,dict(x=1400,y=200)))
        self.assertFalse(server.outside_hull(*heroes.pos(p),20))

    def test_volley_animation_ids(self):
        p=self.wick
        p.update(look="echo")
        heroes.reset(p)
        self.sim.cast(p,"e",0)
        self.assertEqual(len(set(b["id"] for b in self.sim.shots)),7)

    def test_corsair_three_manual_rounds_and_movement_lock(self):
        p,v=self.wick,self.rook
        p.update(look="corsair",last_state=0)
        heroes.reset(p)
        with patch.object(heroes,"ACTIVE_KITS",{"rift"}):
            state=heroes.public(p,self.now)
            self.assertFalse(state["qReady"] or state["eReady"] or state["skillsPaused"])
        start=heroes.pos(p)
        self.sim.cast(p,"round",0)
        self.assertFalse(self.sim.shots)
        self.sim.cast(p,"r",0)
        self.assertEqual(heroes.public(p,self.now)["rounds"],3)
        self.assertEqual(p["cd"]["r"],self.now+50)
        asyncio.run(server.on_state(self.room,p,dict(x=1500,y=1200,a=1)))
        self.assertEqual(heroes.pos(p),start)
        self.assertEqual(p["a"],1)
        for slot in ("round","dash","hook","a","s","r"):self.sim.cast(p,slot,0)
        self.assertFalse(self.sim.shots or p["dodge"] or p["hook_until"])
        self.advance(8)
        v["hp"]=120
        self.sim.cast(p,"round",0)
        self.sim.cast(p,"round",0)
        self.assertEqual(p["rounds"],2)
        self.advance(21)
        self.assertEqual(v["hp"],120-95)  # 70% of Rook's max 136, even if injured
        self.assertEqual(self.hex["hp"],heroes.cap(self.hex))
        self.sim.cast(p,"round",math.pi)
        self.assertEqual(p["rounds"],1)
        self.advance(21)
        self.sim.cast(p,"round",math.pi/2)
        self.assertFalse(heroes.scoped(p,self.now))
        self.assertNotIn("scope",heroes.public(p,self.now))
        count=len(self.sim.shots)
        self.sim.cast(p,"round",0)
        self.assertEqual(len(self.sim.shots),count)
        self.sim.cast(p,"dash",0)
        self.assertTrue(p["dodge"])

    def test_corsair_cover_and_expiry(self):
        p=self.wick
        p.update(look="corsair")
        heroes.reset(p)
        self.sim.cast(p,"r",0)
        self.advance(9)
        self.sim.cast(p,"round",0)
        with patch.object(self.sim,"blocked",return_value=True):
            self.advance()
        self.assertFalse(self.sim.shots)
        self.assertEqual(self.rook["hp"],heroes.cap(self.rook))
        self.advance(112)
        self.sim.cast(p,"round",0)
        self.assertFalse(heroes.scoped(p,self.now) or self.sim.shots)
        self.sim.cast(p,"a",0)
        self.assertEqual(len(self.sim.shots),1)

    def test_dragon_breath_single_hit_cone_and_cover(self):
        p,v,w,out=self.wick,self.rook,self.hex,self.pearl
        p.update(look="ember")
        heroes.reset(p)
        # Clear ground. One target on the 50 degree edge, one behind the caster.
        self.room["deck"]=((60,60,8,8),)
        w.update(x=p["x"]+200*math.cos(math.radians(50)),y=p["y"]-200*math.sin(math.radians(50)))
        out.update(x=p["x"]-90)
        before=[u["hp"] for u in (v,w,out)]
        self.assertTrue(heroes.public(p,self.now)["eReady"])
        with patch.object(self.sim,"emit") as emit:
            self.sim.cast(p,"e",0,10)
            self.sim.cast(p,"e",0)
            self.assertEqual(emit.call_count,1)
            self.assertAlmostEqual(emit.call_args.kwargs["half"],math.radians(50))
            self.assertEqual(emit.call_args.kwargs["r"],350)
        self.assertEqual(p["cd"]["e"],self.now+9)
        self.assertEqual([u["hp"] for u in (v,w,out)],[before[0]-15,before[1]-15,before[2]])
        self.assertTrue(all(heroes.disoriented(u,self.now) for u in (v,w)))
        self.assertFalse(heroes.disoriented(out,self.now))
        self.now+=9
        self.sim.now=self.now
        self.room["deck"]=((1140,1195,14,50),)
        w.update(x=1500,y=1220)
        out.update(x=1100,y=1010)
        hp=[u["hp"] for u in (v,w,out)]
        with patch.object(self.sim,"emit") as emit:
            self.sim.cast(p,"e",0)
            self.assertLessEqual(emit.call_args.kwargs["rays"][12],40)
        self.assertEqual([u["hp"] for u in (v,w,out)],hp)

    def test_disorient_moves_without_inputs_and_expires(self):
        p,v=self.wick,self.rook
        p.update(look="ember")
        v.update(look="wick",bot=False,a=0)
        heroes.reset(p)
        heroes.reset(v)
        self.sim.cast(p,"e",0)
        for slot in ("a","s","q","e","r","dash","hook"):
            self.sim.cast(v,slot,math.pi)
        self.assertFalse(v["cd"] or v["dashes"] or self.sim.shots or self.sim.zones)
        origin=heroes.pos(v)
        asyncio.run(server.on_state(self.room,v,dict(x=1000,y=700,a=2)))
        self.assertEqual((heroes.pos(v),v["a"]),(origin,0))
        for i in range(5):
            self.assertTrue(heroes.public(v,self.now)["disoriented"])
            self.advance(8)
            self.assertAlmostEqual(math.dist(origin,heroes.pos(v)),340*.4*.4)
            self.assertGreater((v["y"]-origin[1])*(-1)**i,0)
            origin=heroes.pos(v)
        self.assertFalse(heroes.public(v,self.now)["disoriented"])
        self.sim.cast(v,"dash",0)
        self.assertTrue(v["dashes"])

    def test_disorient_interrupts_cast_and_breaks_on_next_damage(self):
        p,v,w,dead=self.wick,self.rook,self.hex,self.pearl
        p.update(look="ember")
        v.update(look="jarl")
        w.update(look="rift")
        for u in (p,v,w):heroes.reset(u)
        dead["hp"]=12
        self.sim.cast(v,"r",0)
        self.sim.cast(w,"e",0,220)
        self.sim.cast(p,"e",0)
        self.assertFalse(heroes.channeling(v,self.now) or self.sim.zones or w["jump_until"])
        self.assertFalse(heroes.disoriented(dead,self.now))
        self.advance(3)
        self.assertEqual(v["hp"],heroes.cap(v)-15)
        self.assertTrue(heroes.disoriented(v,self.now))
        server.hurt_player(self.room,v,None,1,source="kraken")
        self.assertFalse(heroes.disoriented(v,self.now))
        self.assertTrue(heroes.disoriented(w,self.now))
        self.sim.cast(v,"a",0)
        self.assertEqual(len(self.sim.shots),1)
        self.sim.hit(p,w,1,"a",0)
        self.sim.cast(w,"dash",math.pi)
        self.assertTrue(w["dashes"])

    def test_disorient_practice_movement_and_recovery(self):
        p=self.wick
        x,y=server.CABIN["practiceBots"][2]
        p.update(look="ember",x=x-200,y=y+85)
        heroes.reset(p,True)
        self.room.update(phase="hub",place="hub")
        self.sim=heroes.Arena(server,self.room,True)
        v=self.sim.units[2]
        self.sim.cast(p,"e",0)
        self.advance(4)
        self.assertIn(v["id"],self.sim.snapshot()["disoriented"])
        self.assertAlmostEqual(math.dist(heroes.pos(v),v["home"]),27.2)
        self.sim.hit(p,v,10,"a",0)
        self.assertNotIn(v["id"],self.sim.snapshot()["disoriented"])
        self.advance()
        self.assertNotEqual(heroes.pos(v),v["home"])
        self.advance(5)
        self.assertEqual(heroes.pos(v),v["home"])

    def test_emberclaw_cinderfall(self):
        p,v=self.wick,self.rook
        p.update(look="ember")
        heroes.reset(p)
        hp=v["hp"]
        self.sim.cast(p,"q",0,80)
        self.assertEqual(p["cd"]["q"],self.now+5)
        self.assertEqual(self.sim.zones[0]["slot"],"cinderfall")
        self.advance(19)
        self.assertEqual(v["hp"],hp)
        self.advance(2)
        self.assertEqual(v["hp"],hp-20)
        self.assertGreater(v["stun_end"],self.now+.7)

    def test_ember_firestorm_cursor_and_stagger(self):
        p,v=self.wick,self.rook
        p.update(look="ember")
        heroes.reset(p)
        v.update(x=1500,hp=500)
        self.hex.update(x=1180)
        self.pearl.update(x=1506)
        start=self.now
        self.sim.cast(p,"r",math.pi,fire_view=(900,900,1505,1600,1504,1220,.8))
        self.assertEqual(len(self.sim.snapshot()["zones"]),1)
        self.assertEqual(p["cd"]["r"],start+40)
        self.assertEqual(heroes.public(p,start)["firestorm"],7)
        self.assertEqual(len(self.sim.zones),2)
        self.assertTrue(all(z["mark"]["enemy"] is v for z in self.sim.zones))
        # The second flies while the first finishes.
        for frame in range(210):
            visible=self.sim.snapshot()["zones"]
            self.assertEqual(len(visible),sum(i<=frame<i+77 for i in (0,60)))
            if frame in (0,60):
                self.assertEqual(visible[-1][5],3.85)
            for z in self.sim.zones:
                if self.now+1e-8>=z["launch"]+.85:
                    self.assertAlmostEqual(heroes.dist(heroes.pos(v),heroes.pos(z)),0)
            if frame in (17,77,137,209):
                self.assertEqual(v["hp"],{17:500,77:464,137:428,209:428}[frame])
            v["y"]+=.5
            self.advance()
        self.assertFalse(self.sim.zones)
        self.assertNotIn("firestorm",heroes.public(p,self.now))
        self.sim.break_travel()
        self.assertNotIn("firestorm_end",p)

    def test_firestorm_retargets_after_kill(self):
        p,v=self.wick,self.rook
        p.update(look="ember")
        heroes.reset(p)
        self.sim.units.clear()
        v.update(x=1400,hp=3)
        self.hex.update(x=1200,hp=200)
        self.pearl.update(x=1410,hp=200)  # Closer but outside the camera.
        self.sim.cast(p,"r",0,fire_view=(900,900,1405,1500,1400,1220,.8))
        first,second=self.sim.zones
        end=first["end"]
        self.advance(23)
        self.assertFalse(v["alive"])
        self.assertIs(first["target"],self.hex)
        self.assertEqual(first["end"],end)
        self.advance(11)
        self.assertEqual(heroes.pos(first),heroes.pos(self.hex))
        self.assertLess(self.hex["hp"],200)
        with patch.object(self.sim,"emit") as emit:
            self.advance(30)
            self.assertEqual(sum(call.args[0]=="firestormEcho" for call in emit.call_args_list),1)
        self.assertIs(second["target"],self.hex)
        self.assertEqual(len(self.sim.zones),2)

    def test_ember_firestorm_without_targets(self):
        p=self.wick
        p.update(look="ember")
        heroes.reset(p)
        self.sim.units.clear()
        self.sim.cast(p,"r",0,fire_view=(900,900,1150,1400,1150,1220,.8))
        self.assertFalse(self.sim.zones)
        self.assertEqual(heroes.public(p,self.now)["firestorm"],7)

    def test_ember_firestorm_burst_and_secondary_lock(self):
        p=self.wick
        p.update(look="ember")
        heroes.reset(p)
        self.sim.cast(p,"r",0,fire_view=(900,900,1500,1400,1180,1220,.8))
        self.sim.cast(p,"s",0)
        self.assertFalse(self.sim.shots)
        self.sim.cast(p,"a",0)
        self.sim.now=self.now+.16
        self.sim.primary_burst(p)
        self.assertEqual([(s["slot"],s["damage"]) for s in self.sim.shots],
                         [("a",10),("a",10),("r",39)])
        self.assertEqual(len(self.sim.zones),2)
        self.sim.now=self.now+6.99
        self.sim.cast(p,"s",0)
        self.assertEqual(len(self.sim.shots),3)
        self.sim.now=self.now+7
        self.assertNotIn("firestorm",heroes.public(p,self.sim.now))
        self.assertFalse(self.sim.fire_twister(self.sim.zones[0]))
        self.sim.cast(p,"s",0)
        self.assertEqual(len(self.sim.shots),4)
        self.sim.cast(p,"a",0)
        self.sim.now+=.16
        self.sim.primary_burst(p)
        self.assertEqual([s["slot"] for s in self.sim.shots[-3:]],["a"]*3)

    def test_emberclaw_run(self):
        p=self.wick
        p.update(look="ember")
        heroes.reset(p)
        self.sim.cast(p,"hook",0,200)
        self.assertNotIn("hook",p["cd"])
        self.sim.cast(p,"move",0,200)
        self.assertEqual(p["cd"]["move"],self.now+8)
        self.assertEqual(heroes.movement(p,self.now+1.99),1.8)
        self.assertEqual(heroes.movement(p,self.now+2),1)

    def test_playable_roster(self):
        expected={"wick","rook","hex","pearl","brine","dredge","jarl","jet","astra","echo","riptide","tick"}
        self.assertEqual(server.LOOKS, ("jarl","rift","wick","ember","king","wraith","rogue"))
        expected.update(("rift","ember","corsair","king","wraith","rogue"))
        self.assertEqual(set(heroes.KITS),expected)

    def test_king_ruby_shot(self):
        p=self.spawn_king()
        with patch.object(self.sim,"emit") as emit:
            self.sim.cast(p,"a",.3)
            self.sim.cast(p,"a",-.1)
            self.assertEqual(len(self.sim.shots),1)
            b=self.sim.shots[0]
            self.assertEqual((b["damage"],b["a"],b["left"]),(9,.3,850))
            emit.assert_called_once()
            self.assertEqual(emit.call_args.kwargs["firstShot"],b["id"])
            self.assertEqual(emit.call_args.kwargs["pellets"],1)
        self.assertAlmostEqual(p["cd"]["a"],self.now+.7)
        self.sim.cast(p,"s",.1)
        self.assertEqual([s["slot"] for s in self.sim.shots],["a","r"])
        self.assertEqual(self.sim.shots[-1]["damage"],39)
        self.assertAlmostEqual(heroes.public(p,self.now+.35)["pistolAge"],.35)
        self.assertNotIn("pistolAge",heroes.public(p,self.now+4))

    def test_three_distinct_rounds_per_trigger(self):
        p=self.wick
        start=self.now
        for key,damage,radius,cd in (("king",9,8,.7),("jarl",10,10,.6),("wick",10,8,.7),("ember",10,8,.7)):
            with self.subTest(key=key),patch.object(self.sim,"emit") as emit:
                self.sim.now=start
                self.sim.shots.clear()
                p.update(look=key,dodge=False,x=1100)
                heroes.reset(p)
                self.sim.cast(p,"a",.3)
                for elapsed,count in ((.05,1),(.075,2),(.14,2),(.15,3),(.25,3)):
                    self.sim.now=start+elapsed
                    p["x"]=1100+elapsed*200
                    if "primary_burst" in p:self.sim.primary_burst(p)
                    self.sim.cast(p,"a",-.1)
                    self.assertEqual(len(self.sim.shots),count)
                self.assertEqual([(c.kwargs["firstShot"],c.kwargs["look"]) for c in emit.call_args_list],
                                 [(b["id"],key) for b in self.sim.shots])
                self.assertEqual([b["x"] for b in self.sim.shots],[1100,1115,1130])
                self.assertEqual([(b["damage"],b["r"],b["a"]) for b in self.sim.shots],[(damage,radius,.3)]*3)
                self.assertAlmostEqual(p["cd"]["a"],start+cd)
                self.assertNotIn("primary_burst",p)

    def test_tempest_channel_interrupts_remaining_rounds(self):
        p=self.wick
        p.update(look="jarl",dodge=False)
        heroes.reset(p)
        self.sim.cast(p,"a",0)
        self.sim.cast(p,"r",0)
        self.advance(4)
        self.assertNotIn("primary_burst",p)
        self.assertEqual(self.sim.shots,[])
        self.assertEqual(self.rook["hp"],heroes.KITS["rook"][0]-10)

    def spawn_king(self):
        p=self.wick
        p.update(look="king",dodge=False)
        heroes.reset(p)
        return p

    def test_shadowstep_protection_and_second_aim(self):
        p=self.spawn_king()
        hp=p["hp"]
        start=self.now
        self.sim.cast(p,"move",math.pi,500)
        hud=heroes.public(p,self.now)
        self.assertEqual((hud["hook"],hud["stepLeft"]),(.5,2))
        self.assertNotIn(p,list(self.sim.targets(self.rook)))
        self.assertFalse(self.sim.hit(self.rook,p,10,"a",0))
        server.hurt_player(self.room,p,self.rook,500)
        self.assertEqual(p["hp"],hp)
        self.advance(9)
        self.sim.cast(p,"move",math.pi,100)
        self.assertNotIn("dive",p)
        self.advance()
        self.assertEqual(heroes.public(p,self.now)["hook"],0)
        self.sim.cast(p,"move",0,200)
        self.assertEqual(heroes.public(p,self.now)["diveLeft"],.4)
        self.assertEqual(p["cd"]["move"],start+6)
        self.sim.cast(p,"dash",0)
        self.assertFalse(p["dodge"])
        self.advance(3)
        self.assertEqual(heroes.pos(p),(1100,1220))
        self.advance()
        self.assertEqual(heroes.pos(p),(1300,1220))
        self.assertTrue(heroes.public(p,self.now)["surfacing"])
        server.hurt_player(self.room,p,self.rook,5)
        self.assertEqual(p["hp"],hp)
        self.advance(4)
        self.assertFalse(heroes.stationary(p,self.now))
        self.assertIn(p,list(self.sim.targets(self.rook)))
        server.hurt_player(self.room,p,self.rook,5)
        self.assertEqual(p["hp"],hp-5)
        self.sim.cast(p,"move",0,100)
        self.assertNotIn("dive",p)
        self.assertFalse(heroes.shadowstep(p,self.now))

    def test_shadowstep_expires_without_a_second_press(self):
        p=self.spawn_king()
        origin=heroes.pos(p)
        self.sim.cast(p,"move",0,240)
        self.advance(39)
        self.assertTrue(heroes.shadowstep(p,self.now))
        self.advance()
        self.assertFalse(heroes.shadowstep(p,self.now))
        self.assertAlmostEqual(heroes.public(p,self.now)["hook"],4)
        self.sim.cast(p,"move",0,310)
        self.advance(10)
        self.assertEqual(heroes.pos(p),origin)
        self.assertNotIn("stepLeft",heroes.public(p,self.now))

    def test_shadowstep_validates_destination_twice(self):
        p=self.spawn_king()
        self.sim.cast(p,"move",0,100)
        self.advance(10)
        with patch.object(self.sim,"blocked",return_value=True):
            self.sim.cast(p,"move",0,400)
            self.assertNotIn("dive",p)
            self.assertTrue(heroes.shadowstep(p,self.now))
        with patch.object(self.sim,"valid_gate",side_effect=lambda x,y:x<1800):
            self.sim.cast(p,"move",0,3000)
            self.assertEqual(p["dive"]["point"],(1790,1220))
        with patch.object(self.sim,"blocked",return_value=True):
            self.advance(5)
        self.assertEqual(heroes.pos(p),(1100,1220))
        self.sim.clear_attacks(p)
        self.assertNotIn("dive",p)
        self.assertFalse(heroes.shadowstep(p,self.now))
        self.assertEqual(p["root"],0)

    def test_king_vortex_captures_only_enemies_inside_at_one_second(self):
        p=self.spawn_king()
        p["team"]=self.pearl["team"]="crew"
        v=self.rook
        v.update(x=1640,dodge=False)
        self.hex.update(x=1390,dodge=False)
        self.sim.cast(p,"e",0,240)
        self.assertEqual(p["cd"]["e"],self.now+8)
        self.assertEqual(self.hex["brine"],self.now+1)
        self.assertFalse(self.hex.get("stun_end",0)>self.now)
        for other in (p,self.pearl,v):self.assertLessEqual(other.get("brine",0),self.now)
        self.assertEqual(self.sim.snapshot()["zones"][0][1:6],["blackVortex",1340,1220,210,1])
        self.advance(19)
        self.assertEqual(self.hex["x"],1390)
        self.hex["x"]=1620
        v["x"]=1200
        self.pearl["x"]=1210
        hp=v["hp"]
        self.advance()
        self.assertEqual(v["hp"],hp-35)
        self.assertEqual(v["x"],1200)
        self.assertFalse(self.sim.snapshot()["zones"])
        self.hex["x"]=1390
        self.advance(3)
        self.assertAlmostEqual(v["x"],1270)
        self.advance(3)
        self.assertAlmostEqual(v["x"],1340)
        self.assertEqual(v["hp"],hp-35)
        self.assertAlmostEqual(v["stun_end"],self.now+1.5)
        self.assertEqual(v["stun_end"],v["root"])
        self.assertFalse(heroes.in_vortex(v,self.now))
        self.assertLessEqual(self.hex.get("stun_end",0),self.now)
        self.assertEqual((self.pearl["x"],self.hex["x"],p["x"]),(1210,1390,1100))
        self.assertFalse(self.sim.zones)
        self.advance(29)
        self.sim.cast(v,"a",0)
        self.assertFalse(self.sim.shots)
        self.sim.now=v["stun_end"]
        self.sim.cast(v,"a",0)
        self.assertEqual(len(self.sim.shots),1)

    def test_vortex_respects_cover_and_dodge(self):
        p=self.spawn_king()
        self.hex.update(dodge=True,dash_end=self.now+2)
        with patch.object(server,"clear_shot",side_effect=lambda room,a,b:b[0]!=1180):
            self.sim.cast(p,"e",0,220)
            for other in (self.rook,self.hex):self.assertLessEqual(other.get("brine",0),self.now)
            self.advance(27)
        self.assertEqual((self.rook["x"],self.hex["x"]),(1180,1260))
        self.assertAlmostEqual(self.pearl["x"],1320)

    def test_shadowform_is_mobile_and_vulnerable(self):
        p=self.spawn_king()
        self.sim.cast(p,"s",0)
        self.sim.cast(p,"q",0)
        hud=heroes.public(p,self.now)
        self.assertEqual(p["cd"]["q"],self.now+15)
        self.assertEqual(hud["m1Max"],.2)
        self.assertEqual((hud["shade"],hud["move"],hud["sniper"],hud["m2Max"]),(10,1.15,1.4,1.4))
        self.assertFalse(heroes.stationary(p,self.now))
        hp=p["hp"]
        self.sim.hit(self.rook,p,10,"a",0)
        self.assertEqual(p["hp"],hp-10)
        self.advance(29)
        self.sim.cast(p,"s",0)
        self.assertEqual(heroes.public(p,self.now)["sniper"],1.4)
        self.advance(172)
        self.assertEqual(heroes.movement(p,self.now),1)
        self.sim.cast(p,"s",0)
        self.assertEqual(heroes.public(p,self.now)["sniper"],2.8)

    def test_darkfall_five_waves_and_thirteen_fixed_marks(self):
        p=self.spawn_king()
        v=self.rook
        self.hex["team"]=self.pearl["team"]=p["team"]="crew"
        v.update(x=1400,dodge=False,hp=500)
        start=self.now
        with patch.object(self.sim,"emit") as emit:
            self.sim.cast(p,"r",0)
            self.sim.cast(p,"r",0)
            self.assertEqual(p["cd"]["r"],start+40)
            self.assertEqual(heroes.public(p,start)["darkfall"],5)
            marks=[]
            for wave,count in enumerate((3,2,3,2,3)):
                zones=self.sim.snapshot()["zones"]
                self.assertEqual(len(zones),count)
                self.assertTrue(all(z[1]=="darkfall" and z[4:6]==[128,1] for z in zones))
                points=[tuple(z[2:4]) for z in zones]
                self.assertEqual(len(set(points)),count)
                marks.extend(points)
                self.advance(19)
                self.assertEqual([tuple(z[2:4]) for z in self.sim.snapshot()["zones"]],points)
                self.advance()
            self.assertEqual(len([e for e in emit.call_args_list if e.args[0]=="darkfall"]),13)
        self.assertEqual(marks.count((1400,1220)),5)
        self.assertEqual(v["hp"],500-44*5)
        self.assertFalse(self.sim.zones)
        self.assertNotIn("darkfall",p)

    def test_darkfall_warns_then_erupts_and_retargets(self):
        p=self.spawn_king()
        v=self.rook
        self.hex["team"]=self.pearl["team"]=p["team"]="crew"
        v.update(x=1400,dodge=False)
        hp=v["hp"]
        self.sim.cast(p,"r",0)
        self.advance(19)
        self.assertEqual(v["hp"],hp)
        self.advance()
        self.assertEqual(v["hp"],hp-44)
        self.assertAlmostEqual(v["root"],self.now+.8)
        v["x"]=2550
        p["x"]=2400
        self.advance(20)
        self.assertTrue(all(math.dist(heroes.pos(z),heroes.pos(p))<=850 for z in self.sim.zones))
        self.assertEqual(v["hp"],hp-44)

    def test_darkfall_targets_lowest_health_and_nearest_each_wave(self):
        p=self.spawn_king()
        self.rook.update(x=1200,hp=125,dodge=False)
        self.hex.update(x=1690,hp=70,dodge=False)
        self.pearl.update(x=1400,hp=110,dodge=False)
        self.sim.cast(p,"r",0)
        marks=[heroes.pos(z) for z in self.sim.zones]
        self.assertEqual(marks[:2],[heroes.pos(self.hex),heroes.pos(self.rook)])
        self.pearl.update(hp=10)
        self.advance(20)
        self.assertEqual(heroes.pos(self.sim.zones[0]),heroes.pos(self.pearl))

    def test_darkfall_empty_deck_and_cleanup(self):
        p=self.spawn_king()
        for v in self.room["players"].values():v["team"]="crew"
        self.sim.cast(p,"r",1)
        self.advance(20)
        self.assertEqual(len(self.sim.zones),2)
        self.assertTrue(all(self.sim.valid_gate(*heroes.pos(z)) for z in self.sim.zones))
        self.sim.clear_attacks(p)
        self.advance(60)
        self.assertFalse(self.sim.zones)

    def test_king_training_and_interruption(self):
        p=self.wick
        x,y=server.CABIN["practiceBots"][0]
        p.update(look="king",dodge=False,x=x-310,y=y)
        sim=heroes.Arena(server,self.room,True)
        sim.now=self.now
        bot=sim.units[0]
        before=bot["hp"]
        sim.cast(p,"a",0)
        sim.cast(p,"a",0)
        for i in range(1,15):sim.tick(.05,self.now+.05*i)
        self.assertEqual(bot["hp"],before-27)
        self.assertFalse(sim.shots)
        sim.cast(p,"a",0)
        p["stun_end"]=self.now+1
        sim.tick(.05,self.now+.75)
        self.assertEqual(len(sim.shots),1)
        sim.tick(.1,self.now+.85)
        self.assertEqual(len(sim.shots),1)

    def record_tick(self):
        p=self.wick
        p.update(look="tick")
        heroes.reset(p)
        self.sim.coins=[]
        for i in range(61):
            p.update(x=1100+i*4,y=1210+i%30,hp=96-i)
            self.advance()
        return p

    def test_tick_auto_rewind(self):
        p=self.record_tick()
        p.update(shield=7,level=8,weapon=2)
        with patch.object(self.sim,"emit") as send:
            self.sim.cast(p,"move",math.pi/2)
            for i in (45,30,15,0):
                self.assertEqual(heroes.pos(p),(1100+i*4,1210+i%30))
                self.sim.cast(p,"move",math.pi)
                self.advance(2)
            self.advance(4)
            self.sim.cast(p,"move",0)
            hops=[call.kwargs["n"] for call in send.call_args_list if call.args[0]=="rewind"]
            self.assertEqual(hops,[0,1,2,3])
            self.assertIsNone(p["rewind"])
            self.assertEqual((p["hp"],p["shield"],p["level"],p["weapon"]),(96,7,8,2))

    def test_tick_lower_hp_and_repaired_cover(self):
        p=self.record_tick()
        p["hp"]=116
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x<1120):
            self.sim.cast(p,"move",0)
            self.advance(8)
        self.assertEqual(heroes.pos(p),(1120,1215))
        self.assertEqual(p["hp"],96)

    def test_tick_new_life_and_interrupt(self):
        p=self.record_tick()
        self.sim.cast(p,"move",0)
        p.update(alive=False,hp=0)
        self.advance(4)
        self.assertIsNone(p["rewind"])
        self.assertFalse(p["timeline"])
        p.update(alive=True,hp=116,cd={},root=0,x=900)
        self.advance(12)
        self.sim.cast(p,"move",0)
        self.assertNotIn("move",p["cd"])
        self.assertGreater(heroes.public(p,self.now)["hook"],2)
        self.assertEqual(p["x"],900)

    def test_tidal_wall(self):
        self.hex.update(look="astra",x=1100)
        self.wick.update(x=1290,y=1150)
        self.rook.update(x=1290,y=1290)
        self.pearl.update(x=1290,y=1360)
        for _ in range(2):self.sim.cast(self.hex,"e",0)
        self.assertEqual(len(self.sim.zones),1)
        z=self.sim.zones[0]
        self.assertEqual(z["slot"],"wave")
        self.sim.now+=.27
        self.sim.update_zone(z,.27)
        for v in (self.wick,self.rook):
            self.assertEqual(v["air"],self.sim.now+.75)
            self.assertEqual(v["root"],v["air"])
        self.assertFalse(self.pearl["air"] or self.hex["air"])
        self.sim.now+=1
        self.assertFalse(self.sim.update_zone(z,1))

    def test_wall_lanes_and_shield(self):
        self.hex.update(look="astra",x=2500,y=790)
        self.wick.update(x=2720,y=890)
        self.rook.update(x=2720,y=690)
        self.pearl.update(x=2720,y=790,a=math.pi,wall_end=self.now+2)
        sim=heroes.Arena(server,self.room,True)
        sim.now=self.now
        sim.units=[self.wick,self.rook,self.pearl]
        sim.cast(self.hex,"e",0)
        z=sim.zones[0]
        sim.now+=.4
        sim.update_zone(z,.4)
        self.assertFalse(self.wick["air"])  # behind the lower door jamb
        self.assertGreater(self.rook["air"],sim.now)
        self.assertFalse(self.pearl["air"])  # facing the wave with shield raised
        self.assertNotEqual(z["lanes"],(1<<heroes.WAVE_LANES)-1)

    def test_scatter_outer_souls_reach_both_edges_of_wider_fan(self):
        p=self.wick
        for side,v in ((-1,self.hex),(1,self.pearl)):
            v.update(x=p["x"]+390,y=p["y"]+side*199)
        self.rook.update(x=p["x"]+980)
        targets=(self.hex,self.pearl,self.rook)
        before=[v["hp"] for v in targets]
        self.sim.cast(p,"q",0)
        self.advance(20)
        self.assertEqual([hp-v["hp"] for hp,v in zip(before,targets)],[7,7,0])
        self.assertFalse(self.sim.shots)

    def test_scatter_at_range(self):
        p,v=self.wick,self.rook
        v.update(x=p["x"]+880,y=p["y"])
        self.hex.update(y=p["y"]+400)
        self.pearl.update(y=p["y"]+500)
        self.sim.cast(p,"q",0)
        self.assertEqual([s["left"] for s in self.sim.shots],[920]*7)
        self.advance(18)
        self.assertEqual(v["hp"],136-7)

    def test_scatter(self):
        p,v=self.wick,self.rook
        v.update(x=p["x"]+64,y=p["y"])
        self.sim.cast(p,"q",0)
        self.sim.cast(p,"q",0)
        self.assertEqual(len(self.sim.shots),7)
        self.assertEqual(p["cd"]["q"],self.now+7)
        self.advance(5)
        self.assertEqual(v["hp"],136-49)

    def test_prison_hex_and_exit(self):
        p,v=self.wick,self.rook
        self.sim.cast(p,"r",0,200)
        self.sim.cast(p,"r",1,500)
        self.assertEqual(self.sim.snapshot()["zones"],[[p["id"],"prison",1300,1220,360,5,232,5]])
        self.assertEqual(p["cd"]["r"],self.now+30)
        self.assertEqual(heroes.movement(p,self.now),1)
        self.assertEqual(heroes.public(v,self.now)["move"],.6)
        hp=v["hp"]
        self.advance(10)
        self.assertEqual(v["hp"],hp)
        self.advance(10)
        self.assertEqual(v["hp"],hp-8)
        # Test the diagonal chain halfway between the right and top vertices.
        v.update(x=1570,y=1104)
        self.advance()
        self.assertTrue(v["caged"])
        v.update(x=1571,dodge=True,dash_end=self.now+.14)
        self.advance(2)
        self.assertEqual(v["hp"],hp-8-hp//2)
        self.assertEqual(heroes.movement(v,self.now),1)
        v["x"]=1569
        self.advance()
        v["x"]=1572
        self.advance(4)
        self.assertEqual(v["hp"],hp-8-hp//2)
        v.update(x=1300,dodge=False)
        self.advance(25)
        v["y"]=1453
        self.advance()
        self.assertEqual(v["hp"],0)

    def test_prison_hook_exit_costs_half_of_max_health(self):
        p,v=self.wick,self.rook
        self.hex.update(y=980)
        self.pearl.update(y=920)
        v.update(x=1510,dodge=False)
        hp=v["hp"]
        self.sim.cast(p,"r",0,550)
        self.assertTrue(v["caged"])
        self.sim.cast(p,"e",0)
        self.advance(22)
        self.assertFalse(v["caged"])
        self.assertLess(v["x"],1290)
        self.assertEqual(v["hp"],hp-8-hp//2)

    def test_prison_duration_allies_and_range(self):
        p,v,ally,other=self.wick,self.rook,self.hex,self.pearl
        p.update(team="A")
        ally.update(team="A",x=1850)
        v.update(x=1900)
        other.update(x=1539)
        hp=v["hp"]
        self.sim.cast(p,"r",0,3000)
        self.assertEqual(self.sim.zones[0]["x"],1900)
        self.assertFalse(ally["caged"] or other["caged"])
        self.advance(100)
        self.assertFalse(self.sim.zones)
        self.assertEqual(v["hp"],hp-40)
        self.assertEqual(heroes.movement(v,self.now),1)
        self.assertEqual(ally["hp"],heroes.cap(ally))
        self.assertEqual(other["hp"],heroes.cap(other))

    def test_prison_practice_and_cleanup(self):
        p=self.wick
        x,y=server.CABIN["practiceBots"][0]
        p.update(x=x-410,y=y)
        sim=self.sim=heroes.Arena(server,self.room,True)
        heroes.reset(p,True)
        sim.now=self.now
        sim.cast(p,"r",0,410)
        v=sim.units[0]
        hp=v["hp"]
        self.advance(21)
        self.assertEqual(v["hp"],hp-8)
        self.assertEqual(self.rook["hp"],heroes.cap(self.rook))
        p["alive"]=False
        self.advance()
        self.assertFalse(sim.zones or v["caged"])

    def test_every_kit(self):
        for key in heroes.KITS:
            for slot in ("a","s","q","e","r"):
                with self.subTest(key=key,slot=slot):
                    self.wick.update(look=key,root=0,x=1100,y=1220,alive=True)
                    self.rook.update(alive=True,x=1180,y=1220)
                    self.sim=heroes.Arena(server,self.room)
                    self.sim.now=self.now
                    if key=="wraith" and slot=="q":self.wick["fury"]=40
                    self.sim.cast(self.wick,slot,0,100)
                    if not heroes.rank(self.wick,slot):continue
                    self.assertGreater(self.wick["cd"][slot],self.now)
                    self.advance(18)
                    json.dumps(self.sim.snapshot())

    def test_tick_dome_and_knife(self):
        p=self.wick
        p.update(look="tick")
        heroes.reset(p)
        self.sim.cast(p,"q",0,80)
        self.advance(17)
        self.assertGreater(self.rook["frozen"],self.now)
        self.sim.cast(p,"e",0)
        self.advance(3)
        old=self.rook["hp"]
        self.sim.cast(p,"e",0)
        self.assertEqual(self.rook["hp"],old-62)
        self.assertGreater(p["x"],1170)

    def test_lobby_grapple_anchors_on_cover_and_curved_rail(self):
        sim=heroes.Arena(server,self.room,True)
        p=self.wick
        for x,y,a in [(4150,450,0),(3100,350,-math.pi/2),(3080,1100,math.pi/2),(2770,980,math.pi),
                      (1820,530,math.pi/2),(350,670,0),(350,670,math.pi),(4500,670,0),
                      (1370,-150,-math.pi/2),(3210,750,0),(2850,620,-math.pi/2)]:
            p.update(x=x,y=y,hook_until=0)
            sim.cast(p,"hook",a)
            self.assertGreater(p["hook_until"],sim.now,(x,y,a))
            self.assertNotIn("hook",p["cd"])
        p.update(x=2300,y=575,hook_until=0)
        sim.cast(p,"hook",-math.pi/2)
        self.assertAlmostEqual(p["hook_until"],sim.now+216/heroes.hook_speed(1)+.14)
        p.update(x=1610,y=-185,hook_until=0)
        sim.cast(p,"hook",0)
        self.assertEqual(p["hook_until"],0)

    def test_training_no_pickups_or_rewards(self):
        for refit in (False,True):
            self.room["refit"]=refit
            sim=heroes.Arena(server,self.room,True)
            p=self.wick
            sim.now=self.now
            before=p["xp"],p["level"],p["wallet"]
            # Former hook pads and the old level trap are open deck.
            for x,y in [(2853,500),(3943,500),(2915,874),(3905,874),(3410,1195),(4125,1110)]:
                self.assertFalse(sim.blocked(x,y,20))
                p.update(x=x,y=y)
                sim.tick(.05,self.now)
                self.assertEqual(heroes.pos(p),(x,y))
            bot=sim.units[0]
            sim.hit(p,bot,500,"a",0)
            self.assertFalse(bot["alive"])
            sim.tick(.05,self.now+4)
            self.assertTrue(bot["alive"])
            self.assertEqual((p["xp"],p["level"],p["wallet"]),before)
            state=sim.snapshot()
            self.assertFalse({"orbs","step","trap","trapStep"} & state.keys())
            self.assertFalse(state["coins"] or state["xpWait"])

    def test_hook_escape(self):
        self.rook.update(root=self.now+2,vortex_end=self.now+2)
        p=self.rook
        self.assertTrue(heroes.in_vortex(p,self.now))
        with patch.object(self.sim,"blocked",return_value=False):
            self.sim.cast(p,"hook",0)
            self.assertTrue(heroes.in_vortex(p,self.now))
        with patch.object(self.sim,"blocked",return_value=True):
            self.sim.cast(p,"hook",0)
        self.assertFalse(p["root"])
        x=p["x"]
        self.advance(2)
        self.assertEqual(p["x"],x)
        p.update(root=self.now+1,cd={},hook_until=0)
        with patch.object(self.sim,"blocked",return_value=True):
            self.sim.cast(p,"hook",0)
        self.assertFalse(p["hook_until"])

    def test_protection(self):
        heroes.award(self.room,self.hex,heroes.XP[5])
        for _ in range(10):heroes.lose(self.hex)
        self.assertEqual(self.hex["level"],5)
        self.assertEqual(self.hex["weapon"],1)

    def test_clone(self):
        self.sim.cast(self.pearl,"move",0)
        self.assertGreater(self.pearl["hidden"],self.now)
        self.sim.cast(self.pearl,"a",0)
        self.assertEqual(len(self.sim.shots),2)
        self.assertFalse(self.pearl["hidden"])
        self.sim.cast(self.pearl,"move",0)
        self.assertFalse(self.pearl["shadow"])

    def test_no_mobs_and_xp(self):
        self.assertFalse(self.sim.units)
        self.assertEqual(len(self.sim.coins),13)
        self.rook.update(x=server.DM_CENTER[0],y=server.DM_CENTER[1])
        self.advance()
        self.assertGreater(self.rook["xp"],0)
        self.assertEqual(self.sim.coins[0]["at"],self.now+7)
        self.assertIn([*server.DM_CENTER,7],self.sim.snapshot()["xpWait"])
        for x,y in server.DM_HEALS[4:]:
            self.rook.update(x=x,y=y,hp=20)
            self.advance()
            self.assertEqual(self.rook["hp"],65)
            self.assertNotIn([x,y,15],self.sim.snapshot()["xpWait"])

    def test_storm_reset(self):
        p=self.wick
        p.update(look="jarl")
        heroes.reset(p)
        self.sim.cast(p,"q",0)
        self.advance(3)
        self.sim.cast(p,"e",0)
        self.assertEqual(p["cd"]["e"],0)
        self.assertTrue(p["extended"])

    def test_crossing_target_and_teleport(self):
        p,v=self.wick,self.rook
        v.update(x=1110,y=1236)
        self.advance()
        # A crossing target is in the shot path early, outside it at tick end.
        v["y"]=1258
        self.sim.projectile(p,0,"a",10,500,960,8)
        before=v["hp"]
        self.advance()
        self.assertEqual(v["hp"],before-10)
        v["y"]=1170
        self.sim.projectile(p,0,"a",10,500,960,8)
        self.advance()
        self.assertEqual(v["hp"],before-10)

    def test_long_range_aimed_at_training_head(self):
        sim=heroes.Arena(server,self.room,True)
        p=self.wick
        bot=sim.units[0]
        sim.units=[bot]
        self.assertTrue(bot["training_bot"])
        for key in ("wick","jarl","ember","corsair"):
            with self.subTest(key=key):
                p.update(look=key,x=2750,y=420)
                heroes.reset(p,True)
                bot.update(x=3550,y=490)
                before=bot["hp"]
                sim.cast(p,"a",0)
                self.assertEqual(sim.shots[0]["left"],850)
                with patch.object(sim,"blocked",return_value=False),patch.object(server,"clear_shot",return_value=True):
                    self.assertFalse(sim.advance(sim.shots.pop(),1))
                self.assertEqual(bot["hp"],before-10)

    def test_ember_blaze_run_silhouette(self):
        import hitboxes
        for stance in range(5):
            v=dict(look="ember",stance=stance,storm_end=2)
            sprint=hitboxes.frame(v,1)
            ordinary=hitboxes.frame(v,2)
            self.assertEqual(sprint!=ordinary,stance==1)

    def test_projected_head_hits_and_empty_space_misses(self):
        import hitboxes
        for key in server.LOOKS:
            for i in range(16):
                shape=hitboxes.frame({"look":key,"a":i*heroes.pi/8},0)
                with self.subTest(hero=key,facing=i):
                    # Wraith scales around his feet. The old head height now clears his hood.
                    head_y=-33 if key=="wraith" else -60
                    self.assertIsNotNone(hitboxes.sweep(shape,-160,head_y,320,0,8))
                    if key=="wraith":
                        self.assertIsNone(hitboxes.sweep(shape,-160,-70,320,0,8))
                    self.assertIsNotNone(hitboxes.sweep(shape,-160,0,320,0,8))
                    self.assertIsNone(hitboxes.sweep(shape,-160,-138,320,0,8))
                    self.assertIsNone(hitboxes.sweep(shape,120,-100,0,210,8))

    def test_grazing_shot_and_clear_miss(self):
        p,v=self.wick,self.rook
        for offset,damage in [(32,10),(32.1,0)]:
            v.update(x=1124,y=p["y"]+offset)
            before=v["hp"]
            self.sim.projectile(p,0,"a",10,500,800,8)
            self.sim.advance(self.sim.shots.pop(),.05)
            self.assertEqual(v["hp"],before-damage)

    def test_vortex_body_overlap_in_range(self):
        sim=heroes.Arena(server,self.room,True)
        bot=sim.units[0]
        bot.update(x=3189,y=320)
        zone=dict(x=3000,y=320,r=166,end=sim.now+2,next=sim.now,slot="r",p=self.hex)
        before=bot["hp"]
        sim.update_zone(zone,.05)
        self.assertEqual(bot["hp"],before-6)
        bot["x"]=3191
        zone["next"]=sim.now
        sim.update_zone(zone,.05)
        self.assertEqual(bot["hp"],before-6)

    def test_link_does_not_recurse(self):
        self.sim.cast(self.rook,"q",0)
        self.advance(2)
        old=self.pearl["hp"]
        self.sim.hit(self.rook,self.hex,20,"a",0)
        self.assertEqual(self.pearl["hp"],old-20)
        self.assertEqual(self.hex["hp"],heroes.cap(self.hex)-41)
        self.advance(82)
        self.sim.hit(self.rook,self.hex,10,"a",0)
        self.assertEqual(self.pearl["hp"],old-20)

    def test_training_combat(self):
        sim=heroes.Arena(server,self.room,True)
        sim.now=self.now
        p=self.wick
        bot,other,*_=sim.units
        self.assertTrue(bot["bot"])
        p.update(x=bot["x"]-90,y=bot["y"],level=14,shield=0)
        with patch.object(server,"broadcast") as send:
            bot["hp"]=20
            sim.cast(p,"q",0)
            sim.tick(.4,self.now+.4)
            self.assertFalse(bot["alive"])
            self.assertEqual(p["shield"],0)
            sim.hit(p,other,200,"a",0)
            events=[call.args[1] for call in send.call_args_list if call.args[1].get("kind")=="trainingKill"]
            self.assertEqual([(m["streak"],m["combo"]) for m in events],[(1,1),(2,2)])
        self.assertEqual(p["frags"],0)
        bot.update(root=self.now+8,stun_end=self.now+8,brine=self.now+8)
        sim.tick(.05,self.now+3.4)
        self.assertTrue(bot["alive"])
        self.assertEqual(bot["hp"],heroes.cap(bot))
        self.assertFalse(bot["root"] or bot["brine"] or bot["stun_end"])

    def test_training_control(self):
        sim=heroes.Arena(server,self.room,True)
        sim.now=self.now
        bot=sim.units[0]
        zone=dict(x=bot["x"]+50,y=bot["y"],p=self.hex,r=120,end=self.now+2,next=self.now+2,slot="vortex")
        for _ in range(10):
            sim.now+=.05
            sim.npcs(.05)
            sim.update_zone(zone,.05)
        self.assertLess(heroes.dist(heroes.pos(bot),heroes.pos(zone)),1)
        sim.sonic_burst(dict(p=self.rook,x=bot["x"]-40,y=bot["y"]))
        after=heroes.pos(bot)
        self.assertAlmostEqual(after[0]-zone["x"],175)
        sim.npcs(.05)
        self.assertEqual(heroes.pos(bot),after)
        sim.now+=.7
        zone.update(x=bot["x"],slot="ice")
        sim.update_zone(zone,.05)
        sim.npcs(.05)
        self.assertEqual(heroes.pos(bot),bot["home"])

    def test_jet_volley(self):
        self.wick.update(look="jet")
        heroes.reset(self.wick)
        self.sim.cast(self.wick,"r",0)
        self.advance()
        self.assertEqual(len(self.sim.shots),7)
        self.assertEqual(len(self.sim.magic.effects),2)

    def test_training_stationary(self):
        sim=heroes.Arena(server,self.room,True)
        walls=server.CABIN["range"]
        # Feet are the anchor. Allow room for the hoods under the screen
        # and the lanterns projecting above the lower rail.
        upper=walls["display"][1]+walls["display"][3]+114
        lower=walls["southReturn"][1]-66
        homes=[(x,y) for y in (upper,lower) for x in (3796,3966,4136)]
        self.assertEqual([(v["id"],v["home"]) for v in sim.units],
                         [(f"npc{i}",pos) for i,pos in enumerate(homes,1)])
        for v in sim.units:
            self.assertIn(v["npc"],heroes.KITS)
            self.assertFalse(sim.blocked(*v["home"],server.RADIUS))
        for i in range(220):
            sim.tick(.05,self.now+i*.05)
            for v in sim.units:self.assertEqual(heroes.pos(v),v["home"])

    def test_manual_basic_only(self):
        for key in server.LOOKS:
            p=self.wick
            p.update(look=key,dodge=False)
            heroes.reset(p)
            self.advance(25)
            self.assertNotIn("a",p["cd"])
            self.sim.cast(p,"a",0)
            self.sim.cast(p,"a",0)
            self.assertEqual(len(self.sim.shots)+len(self.sim.zones)+bool(p.get("blade") or p.get("veil_action")),1)
            hud=heroes.public(p,self.now)
            self.assertEqual(hud["cds"][0],hud["m1Max"])
            self.assertEqual(hud["sniper"],0)
            self.advance(41)
            self.assertLess(p["cd"]["a"],self.now)

    def test_tempest_forms_and_shared_lockout(self):
        for practice in (False,True):
            with self.subTest(practice=practice):
                sim=heroes.Arena(server,self.room,practice)
                p=self.wick
                p.update(look="jarl",dodge=False)
                heroes.reset(p,practice)
                start=sim.now=self.now
                self.assertEqual(heroes.public(p,start)["tempestForm"],1)
                self.assertEqual(heroes.spec(p,"a"),(10,.6,850))
                sim.cast(p,"form1",0)
                sim.cast(p,"form4",0)
                sim.cast(self.rook,"form3",0)
                self.assertNotIn("tempestForm",heroes.public(self.rook,start))
                self.assertEqual(p["cd"],{})
                sim.cast(p,"a",0)
                sim.cast(p,"form2",0)
                sim.cast(p,"a",0)
                self.assertEqual(len(sim.shots),1)
                self.assertEqual(p["cd"]["a"],start+.6)
                self.assertEqual(heroes.public(p,start)["formCd"],2)
                self.assertEqual(heroes.public(p,start)["m1Max"],.7)
                sim.now=start+1.999
                for slot in ("form3","form1","form2"):sim.cast(p,slot,0)
                self.assertEqual(p["tempest_form"],2)
                sim.now=start+2
                sim.cast(p,"form3",0)
                self.assertEqual(heroes.public(p,sim.now)["move"],1.1)
                self.assertEqual(heroes.spec(p,"s"),(39,2.8,1275))
                sim.now+=2
                sim.cast(p,"form1",0)
                self.assertEqual(heroes.movement(p,sim.now),1)
                self.assertEqual(heroes.public(p,sim.now)["m1Max"],.6)

    def test_tempest_regen_only_after_five_continuous_blue_seconds(self):
        p=self.wick
        p.update(look="jarl",dodge=False)
        heroes.reset(p)
        p["hp"]=106
        self.sim.cast(p,"form2",0)
        self.advance(99)
        self.assertEqual(p["hp"],106)
        self.sim.cast(p,"form3",0)
        self.advance(41)
        self.sim.cast(p,"form2",0)
        self.advance(99)
        self.assertEqual(p["hp"],106)
        self.advance()
        self.assertEqual(p["hp"],111)
        p["hp"]=114
        self.advance(100)
        self.assertEqual(p["hp"],heroes.cap(p))
        p.update(alive=False,hp=0)
        self.advance(100)
        self.assertEqual(p["hp"],0)
        p.update(alive=True,hp=70)
        self.advance()
        self.assertEqual(p["hp"],70)
        heroes.reset(p)
        self.assertEqual(heroes.public(p,self.now)["tempestForm"],1)
        self.assertNotIn("blue_heal_at",p)

    def test_tempest_can_move_immediately_during_q(self):
        p=self.wick
        p.update(look="jarl",last_state=0)
        heroes.reset(p)
        self.sim.cast(p,"q",0)
        self.assertGreater(p["cd"]["q"],self.now)
        self.assertNotIn("plant",heroes.public(p,self.now))
        self.assertFalse(heroes.stationary(p,self.now))
        asyncio.run(server.on_state(self.room,p,dict(x=1130,y=1220,a=.4)))
        self.assertGreater(p["x"],1100)

    def test_tempest_stands_for_one_second_on_thunder_only(self):
        p=self.wick
        p.update(look="jarl",last_state=0)
        heroes.reset(p)
        slot="thunder"
        start=heroes.pos(p)
        self.sim.cast(p,slot,0)
        self.assertTrue(heroes.public(p,self.now)["plant"])
        self.advance(19)
        self.assertTrue(heroes.stationary(p,self.now))
        self.sim.cast(p,slot,0)  # On cooldown, cannot prolong the stop.
        self.sim.cast(p,"move",0)
        self.sim.cast(p,"dash",0)
        self.assertFalse(p["dodge"] or p["flight_end"])
        asyncio.run(server.on_state(self.room,p,dict(x=1130,y=1220,a=.4)))
        self.assertEqual(heroes.pos(p),start)
        self.assertAlmostEqual(p["a"],.4)
        self.advance()
        self.assertNotIn("plant",heroes.public(p,self.now))
        self.assertFalse(heroes.stationary(p,self.now))
        self.sim.cast(p,slot,0)
        self.assertFalse(heroes.stationary(p,self.now))

    def test_tempest_channel_and_steering(self):
        p=self.wick
        p.update(look="jarl",last_state=0)
        heroes.reset(p)
        self.sim.cast(p,"move",0)
        self.sim.cast(p,"hook",math.pi)
        self.assertNotIn("hook",p["cd"])
        self.assertEqual(heroes.public(p,self.now)["hook"],8)
        start=heroes.pos(p)
        self.sim.cast(p,"r",math.pi-.04)
        self.assertEqual(p["cd"]["r"],self.now+50)
        self.assertFalse(p["flight_end"])
        for slot in ("a","s","thunder","q","dash","move","bolt","hook","form2"):
            self.sim.cast(p,slot,0)
        self.assertEqual(p["tempest_form"],1)
        self.assertFalse(self.sim.shots or self.sim.zones or p["dodge"])
        asyncio.run(server.on_state(self.room,p,dict(x=1500,y=1200,a=-math.pi+.12)))
        self.advance()
        self.assertEqual(heroes.pos(p),start)
        angle=heroes.public(p,self.now)["beamAim"]
        self.assertTrue(-math.pi<angle<-math.pi+.12)
        p["beam_goal"]=0
        self.advance()
        self.assertAlmostEqual(p["a"]-angle,heroes.BEAM_TURN*.05,places=3)
        self.advance(55)
        self.assertNotIn("wrath",heroes.public(p,self.now))
        self.sim.cast(p,"r",0)
        self.assertFalse(heroes.channeling(p,self.now))
        self.sim.cast(p,"a",0)
        self.assertEqual(len(self.sim.shots),1)

    def test_tempest_beam_damage_cover_and_interrupt(self):
        p,v=self.wick,self.rook
        p.update(look="jarl")
        heroes.reset(p)
        v.update(x=1290)
        self.hex.update(x=1500)
        self.pearl.update(y=940)
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x>=1400):
            self.sim.cast(p,"r",0)
            self.assertAlmostEqual(p["beam_length"],300,delta=1)
            hp=v["hp"]
            self.advance(7)
            self.assertEqual(v["hp"],hp)
            self.advance()
            self.assertEqual(v["hp"],hp-15)
            self.advance(3)
            self.assertEqual(v["hp"],hp-15)
            self.advance()
            self.assertEqual(v["hp"],hp-30)
            self.assertEqual(self.hex["hp"],heroes.cap(self.hex))
            self.assertEqual(self.pearl["hp"],heroes.cap(self.pearl))
        v["dodge"]=True
        self.advance()
        self.assertEqual(self.hex["hp"],heroes.cap(self.hex)-15)
        p["stun_end"]=self.now+.75
        self.advance(10)
        self.assertFalse(heroes.stationary(p,self.now))
        self.assertEqual(v["hp"],hp-30)

    def test_tempest_practice_beam(self):
        sim=heroes.Arena(server,self.room,True)
        p=self.wick
        p.update(look="jarl",x=sim.units[0]["x"]-310,y=sim.units[0]["y"])
        heroes.reset(p,True)
        sim.now=self.now
        p["dodge"]=True
        sim.cast(p,"r",0)
        self.assertFalse(heroes.channeling(p,self.now))
        p["dodge"]=False
        sim.cast(p,"q",0)
        self.assertEqual(sim.shots.pop()["r"],54)
        sim.cast(p,"r",0)
        v=sim.units[0]
        v.update(hp=300,cap=300)
        for i in range(1,60):sim.tick(.05,self.now+.05*i)
        self.assertEqual(v["hp"],120)  # Twelve ticks, no extra hit at expiry.
        self.assertFalse(heroes.stationary(p,sim.now))

    def test_storm_flight_and_single_dash(self):
        p=self.wick
        p.update(look="jarl")
        heroes.reset(p)
        now=self.sim.now
        self.sim.cast(p,"move",0)
        self.assertEqual(heroes.movement(p,now+1.99),1.8)
        self.assertEqual(heroes.movement(p,now+2),1)
        self.sim.cast(p,"dash",0)
        self.sim.now+=9.9
        self.sim.cast(p,"dash",0)
        self.assertEqual(p["dashes"],[now+10])
        self.sim.now=now+10
        self.sim.cast(p,"dash",0)
        self.assertEqual(p["dashes"],[now+20])

    def test_basic_is_a_straight_skillshot(self):
        p,v=self.wick,self.rook
        v.update(x=p["x"]+220)
        self.hex.update(y=p["y"]+120)
        self.pearl.update(y=p["y"]+180)
        self.sim.cast(p,"a",0)
        shot=self.sim.shots[0]
        self.assertTrue(self.sim.advance(shot,.08))
        v["y"]+=100
        self.assertTrue(self.sim.advance(shot,.25))
        self.assertEqual(shot["a"],0)
        self.assertEqual(v["hp"],heroes.cap(v))
        with patch.object(self.sim,"blocked",return_value=True):
            self.assertFalse(self.sim.advance(shot,.2))

    def test_secondary_faster_and_stronger(self):
        for key in server.LOOKS:
            if key=="wraith":continue
            p=self.wick
            p.update(look=key)
            heroes.reset(p)
            self.sim.cast(p,"s",0)
            shot=self.sim.shots[-1]
            self.assertGreater(shot["speed"],heroes.BASIC_SPEED)
            self.assertGreater(shot["damage"],heroes.spec(p,"a")[0])

    def test_thunder(self):
        sim=heroes.Arena(server,self.room,True)
        p=self.wick
        p.update(look="jarl",x=sim.units[0]["x"]-310,y=sim.units[0]["y"])
        heroes.reset(p,True)
        sim.now=self.now
        sim.cast(p,"thunder",0,310)
        v=sim.units[0]
        hp=v["hp"]
        zone=sim.zones[0]
        sim.now+=.99
        self.assertTrue(sim.update_zone(zone,.05))
        self.assertEqual(v["hp"],hp)
        sim.now=self.now+1
        self.assertFalse(sim.update_zone(zone,.05))
        self.assertEqual(v["hp"],hp-44)
        self.assertAlmostEqual(v["stun_end"]-sim.now,.8)
        self.assertEqual(v["root"],v["stun_end"])
        self.assertLessEqual(sim.units[1].get("stun_end",0),sim.now)

    def test_shatter(self):
        p=self.wick
        p.update(look="brine")
        heroes.reset(p)
        for v in (self.rook,self.hex,self.pearl):v["y"]=990
        self.sim.cast(p,"q",0,280)
        self.assertTrue(self.sim.blocked(1380,1220))
        self.sim.cast(p,"e",0)
        self.advance(6)
        self.assertFalse(self.sim.magic.walls)
        self.assertTrue(any(b["slot"]=="hail" for b in self.sim.shots))

    def test_sniper_pierces_cover(self):
        self.wick.update(x=1190,y=server.DM_TIMBER[0][1]+9,level=1)
        self.rook.update(x=1430,y=server.DM_TIMBER[0][1]+9,shield=25)
        self.assertFalse(server.clear_shot(self.room,heroes.pos(self.wick),heroes.pos(self.rook)))
        self.sim.cast(self.wick,"s",0)
        self.assertEqual(self.wick["cd"]["s"],self.now+2.8)
        self.assertTrue(self.rook["alive"])
        self.advance(5)
        self.assertEqual(self.rook["hp"],122)
        self.assertFalse(self.sim.shots)

    def test_hook_and_stun(self):
        self.wick.update(x=869)
        self.sim.cast(self.wick,"e",0)
        self.advance(7)
        self.assertTrue(self.rook["caught"])
        self.assertEqual(self.rook["x"],1180)
        self.advance(5)
        self.assertAlmostEqual(self.rook["x"],1042,places=1)
        self.assertLessEqual(self.rook.get("stun_end",0),self.now)
        self.advance(1)
        self.assertAlmostEqual(self.rook["x"],1042,places=1)
        self.advance(6)
        self.assertIsNone(self.rook["caught"])
        self.assertAlmostEqual(self.rook["x"],904,places=1)
        self.assertGreater(self.rook["stun_end"],self.now+.7)

    def test_crate_break(self):
        self.sim.coins=[]
        self.wick.update(x=server.CARGO[0][0]+165,y=server.CARGO[0][1]+30)
        with patch.object(server.random,"random",return_value=.5):
            for hp in (60,30,0):
                self.sim.cast(self.wick,"a",3.14159)
                self.advance(15)
                self.assertEqual(self.room["cargo"][0],hp)
        self.assertEqual(self.wick["xp"],0)
        self.assertEqual(len(self.sim.coins),1)
        self.rook.update(x=self.sim.coins[0]["x"],y=self.sim.coins[0]["y"])
        self.advance(2)
        self.assertEqual(self.rook["xp"],20)
        self.assertFalse(self.sim.coins)

    def test_scatter_stopped_by_cargo(self):
        for i,level in enumerate((1,11)):
            x,y,w,h=server.CARGO[i]
            self.wick.update(x=x+w+65,y=y+h/2,level=level,cd={})
            self.sim.cast(self.wick,"q",3.14159)
            self.advance(6)
            self.assertEqual(self.room["cargo"][i],server.CARGO_HP-30)

    def test_crate_xp_and_drain(self):
        self.sim.coins=[]
        for i,roll in enumerate((.099,.10)):
            with patch.object(server.random,"random",return_value=roll):
                server.break_cover(self.room,i,90,self.now)
                server.break_cover(self.room,i,90,self.now)
        drain,xp=self.sim.snapshot()["coins"]
        self.assertEqual([drain[2],xp[2]],[2,0])
        self.rook.update(x=drain[0],y=drain[1])
        self.advance()
        end=self.now+10
        self.assertEqual(self.rook["drain_end"],end)
        self.sim.cast(self.rook,"e",0)
        self.assertEqual(self.rook["drain_end"],end)
        self.assertEqual(self.sim.snapshot()["coins"],[xp[:3]+[14.95]])
        self.advance(202)
        self.assertFalse(heroes.public(self.rook,self.now)["drain"])
        self.advance(100)
        self.assertFalse(self.sim.coins)

    def test_bomb_timer(self):
        self.wick.update(look="dredge")
        heroes.reset(self.wick)
        self.sim.cast(self.wick,"e",0,40)
        self.advance(58)
        self.assertEqual(self.rook["hp"],136)
        self.advance(4)
        self.assertEqual(self.rook["hp"],82)

    def test_shoot_bomb(self):
        self.wick.update(look="dredge")
        heroes.reset(self.wick)
        self.sim.cast(self.wick,"e",0,40)
        self.sim.cast(self.wick,"a",0)
        self.advance(2)
        self.assertEqual(self.rook["hp"],82)

    def test_heal_and_respawn(self):
        self.hex.update(x=server.DM_HEALS[0][0],y=server.DM_HEALS[0][1],hp=50)
        self.advance()
        self.assertEqual(self.hex["hp"],95)
        self.assertEqual(self.sim.coins[5]["at"],self.now+15)

    def test_lifesteal(self):
        self.rook.update(hp=60)
        self.rook.update(drain_end=self.now+5)
        self.sim.cast(self.rook,"a",0)
        self.assertAlmostEqual(self.rook["cd"]["a"]-self.now,.7)
        self.advance(3)
        self.assertGreater(self.rook["hp"],60)

    def test_progression_and_passives(self):
        p=self.wick
        for level,threshold in enumerate(heroes.XP,1):
            heroes.award(self.room,p,threshold-p["xp"])
            self.assertEqual(p["level"],level)
            self.assertEqual(p["weapon"],1)
            h=heroes.public(p,self.now)
            self.assertEqual((h["move"],h["hookMax"],h["hookRange"],h["hookSpeed"],h["dashMax"]),(1,7.5,780,1120,10))
            self.assertEqual(heroes.spec(p,"s"),(39,2.8,1275))
            self.assertEqual(heroes.spec(p,"q")[1],7)
            self.assertEqual(heroes.spec(dict(p,weapon=1),"a")[:2],(10,.7))
            self.assertEqual(heroes.spec(dict(p,weapon=2),"a")[:2],(10,.7))

    def test_weapon_switch_cannot_skip_reload(self):
        for slot in ("a","2","a","s","s"):self.sim.cast(self.wick,slot,0)
        self.assertEqual([b["slot"] for b in self.sim.shots],["a","r"])
        self.assertEqual(self.wick["weapon"],1)

    def test_drop_expires_or_awards_xp(self):
        self.sim.coins=[]
        self.rook.update(level=3,xp=120)
        self.sim.hit(self.wick,self.rook,200,"a",0)
        self.assertEqual(len(self.sim.coins),1)
        item=self.sim.coins[0]
        self.assertEqual(item["expires"],self.now+8)
        self.hex.update(x=item["x"],y=item["y"])
        self.advance(2)
        self.assertFalse(self.sim.coins)
        self.assertGreaterEqual(self.hex["xp"],25)
        self.assertLess(self.hex["xp"],55)
        self.sim.coins=[dict(item,expires=self.now+.04)]
        self.advance()
        self.assertFalse(self.sim.coins)

    def test_reset_and_partial_training_xp(self):
        p=self.wick
        sim=heroes.Arena(server,self.room,True)
        p.update(xp=49,x=3466,y=202)
        sim.tick(.05,self.now)
        self.assertEqual((p["level"],p["xp"]),(1,49))
        sim.cast(p,"reset",0)
        self.assertEqual(p["level"],1)
        p.update(level=13,x=4120,y=315)
        sim.hit(p,dict(npc="dummy",hp=1,x=3950,y=315),15,"a",0)
        self.assertEqual(p["shield"],0)
        p.update(level=14)
        sim.hit(p,dict(npc="dummy",hp=1,x=3950,y=315),15,"a",0)
        self.assertEqual(p["shield"],0)
        sim.cast(p,"reset",0)
        self.assertNotIn("reset",sim.snapshot())
        self.assertEqual((p["level"],p["shield"]),(14,0))

    def test_singularity(self):
        self.sim.cast(self.hex,"q",math.pi)
        self.advance(3)
        before=self.rook["x"]
        self.sim.cast(self.hex,"q",0)
        self.assertGreater(self.rook["x"],before)
        self.assertFalse(heroes.public(self.hex,self.now)["recast"])

    def test_tick_chrono_echo(self):
        p=self.wick
        p.update(look="tick")
        heroes.reset(p)
        self.sim.cast(p,"r",0)
        self.advance(12)
        self.assertGreater(self.rook["frozen"],self.now)
        self.sim.hit(p,self.rook,13,"a",0)
        self.advance(41)
        self.assertEqual(self.rook["hp"],136-13-42-13)

    def test_needle_and_rift(self):
        self.sim.cast(self.hex,"e",math.pi)
        self.assertEqual(self.rook["hp"],136-28)
        self.assertEqual(self.wick["hp"],112-42)
        self.sim.cast(self.hex,"r",math.pi,65,math.pi/2)
        self.advance(13)
        self.assertLess(abs(self.wick["x"]-1195),14)
        self.advance(6)
        self.assertEqual(self.wick["hp"],112-42-64)

    def test_ricochet_and_prism(self):
        self.sim.cast(self.rook,"e",math.pi/2)
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r=5:y>1290):
            self.advance(3)
            b=self.sim.shots[0]
            self.assertEqual(b["bounces"],1)
            self.assertGreater(b["speed"],705)
            self.assertGreater(b["damage"],26)
            self.sim.cast(self.pearl,"e",math.pi/2)
            rays=[z for z in self.sim.magic.effects if z["kind"]=="ray"]
            self.assertEqual(len(rays),3)
            self.assertAlmostEqual(rays[1]["a"]-rays[0]["a"],math.pi/4)

    def test_ring_closes_and_explodes(self):
        p=self.wick
        p.update(look="brine")
        heroes.reset(p)
        self.sim.cast(p,"r",0,160)
        self.advance(9)
        self.assertTrue(self.sim.magic.crossed((1260,1220),(1480,1220),19))
        self.advance(25)
        self.assertEqual(self.hex["hp"],110-63)
        self.assertFalse(self.sim.magic.walls)

    def test_comet_carries_and_stops(self):
        p=self.wick
        p.update(look="riptide")
        heroes.reset(p)
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r=5:x>1500):
            self.sim.cast(p,"r",0)
            self.advance(7)
            self.assertEqual(p["x"],1100)
            self.advance(6)
            self.assertAlmostEqual(self.rook["x"],p["x"])
            self.assertLessEqual(p["x"],1500)
            self.assertEqual(self.rook["hp"],136-65)

    def test_mirror(self):
        self.sim.cast(self.pearl,"r",0,100)
        self.sim.cast(self.pearl,"a",0)
        self.advance(3)
        self.assertEqual(len(self.sim.shots),3)
        self.assertTrue(all(b["speed"]>heroes.BASIC_SPEED for b in self.sim.shots))

    def test_placements(self):
        self.assertTrue(all(server.walkable(*spot) for spot in server.DM_SPAWNS))
        self.assertTrue(all(server.walkable(*spot) for spot in server.DM_CENTERS))
        self.assertEqual(len(server.CARGO),6)
        self.assertTrue(set(server.LOOKS) <= heroes.KITS.keys())

    def test_higher_level_bonus(self):
        self.rook.update(level=4)
        self.sim.hit(self.wick,self.rook,200,"a",0)
        self.assertGreater(self.wick["xp"],70)

    def test_mobility_replaces_hook(self):
        with patch.object(self.sim,"blocked",return_value=True):
            for key in heroes.KITS:
                p=self.wick
                p.update(look=key)
                heroes.reset(p)
                self.sim.cast(p,"hook",0)
                self.assertEqual(bool(p["hook_until"]),not heroes.arcana.skill(key,"move"))

    def test_hero_health_snapshot(self):
        for p in self.room["players"].values():
            self.assertEqual(heroes.public(p,self.now)["cap"],p["hp"])

    def test_solo_can_walk_to_both_rails_without_legacy_pickups(self):
        room=server.fresh_room()
        room["bot_limit"]=0
        p=server.new_player(room,"one","One",(0,0))
        p.update(look="hex")
        room["players"]["one"]=p
        server._setup_match(room,"dm",self.now)
        self.now+=server.READY+.1
        server.update_match(room,.05,self.now)
        self.assertEqual(server.snap_of(room)["match"]["items"],[])
        self.assertEqual(room["battle"].units,[])
        self.assertTrue(room["battle"].coins)

        async def walk():
            edge=server.WALL+server.RADIUS
            p.update(x=1220,y=1220)
            for tx,ty in [(2200,1220),(2200,1070),(2860,1070),(2860,1220),
                          (server.DM_X+server.DM_W-edge,1220),(2860,1220),(2860,1070),(2200,1070),
                          (2200,1220),(500,1220),(500,1040),(80,1040),(80,1220),(server.DM_X+edge,1220)]:
                for _ in range(190):
                    if (p["x"],p["y"])==(tx,ty):break
                    self.now+=.05
                    x=p["x"]+max(-16,min(16,tx-p["x"]))
                    y=p["y"]+max(-16,min(16,ty-p["y"]))
                    await server.on_state(room,p,dict(x=x,y=y))
                self.assertEqual((p["x"],p["y"]),(tx,ty))
        asyncio.run(walk())

    def test_deathmatch_cast_messages_for_all_heroes(self):
        async def send(p,slot):
            await server.handle_message(dict(room="test",id=p["id"]),None,"localhost",
                                        json.dumps(dict(t="cast",slot=slot,a=0,d=250)))

        async def play():
            for p in self.room["players"].values():
                p.update(bot=False,y=200+300*list(heroes.KITS).index(p["look"]))
                await send(p,"a")
                self.assertGreater(p["cd"]["a"],self.now)
                for slot in ("s","q","e","r"):
                    p.update(level=1)
                    await send(p,slot)
                    self.assertGreater(p["cd"][slot],self.now)
                    self.now+=.5
        with patch.dict(server.rooms,{"test":self.room}):
            asyncio.run(play())
