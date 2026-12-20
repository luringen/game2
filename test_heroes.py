"""Run with python -B -m unittest test_heroes. No accounts or sockets."""
from unittest import TestCase
from unittest.mock import patch
import asyncio
import json
import heroes
import server


class Deathmatch(TestCase):
    def setUp(self):
        self.now=2000.
        clock=patch.object(server.time,"monotonic",lambda:self.now)
        clock.start()
        self.addCleanup(clock.stop)
        self.room=server.fresh_room()
        self.room["bot_limit"]=4
        for i,key in enumerate(heroes.KITS):
            p=server.new_player(self.room,key,key,(0,0))
            p.update(look=key,bot=True)
            self.room["players"][key]=p
        server.begin_match(self.room,"dm",self.now)
        self.now+=server.READY+.1
        server.update_match(self.room,.05,self.now)
        self.sim=self.room["battle"]
        self.sim.now=self.now
        self.wick,self.rook,self.hex,self.pearl=self.room["players"].values()
        for i,p in enumerate(self.room["players"].values()):
            p.update(x=1100+80*i,y=1139,safe=0)

    def advance(self,n=1):
        for _ in range(n):
            self.now+=.05
            self.sim.tick(.05,self.now)

    def test_server_gates_and_reset(self):
        for p in self.room["players"].values():
            self.assertEqual(p["level"],1)
            for s in ("e","r"):self.sim.cast(p,s,0)
            self.assertFalse(p["cd"])
            for i,level in enumerate((2,3,4,5,6,7,8,9,10,11,12),1):
                heroes.award(self.room,p,heroes.XP[i])
                self.assertGreaterEqual(p["level"],level)
            self.assertEqual(heroes.rank(p,"r"),3)
        self.sim.cast(self.wick,"q",0)
        self.sim.cast(self.wick,"q",0)
        self.assertEqual(len(self.sim.shots),1)
        self.advance(4)
        self.assertLess(self.rook["hp"],heroes.cap(self.rook))
        self.assertEqual(self.hex["hp"],heroes.cap(self.hex))
        self.assertEqual(self.pearl["hp"],heroes.cap(self.pearl))
        server.begin_match(self.room,"dm",self.now)
        self.assertEqual((self.wick["level"],self.wick["xp"],self.wick["wallet"]),(1,0,0))

    def test_farming_and_credit(self):
        for _ in range(24):
            self.sim.hit(self.wick,self.pearl,10,"a",0)
            self.pearl["hp"]=heroes.cap(self.pearl)
        self.assertLessEqual(self.wick["xp"],heroes.cap(self.pearl)*.16+.001)
        self.assertEqual(self.wick["heat"],5)
        self.pearl.update(streak=4,level=8,xp=heroes.XP[7],frags=6)
        self.sim.hit(self.hex,self.pearl,200,"a",0)
        self.assertEqual(self.pearl["level"],8)
        self.assertEqual(self.wick["assists"],1)
        self.assertGreater(self.hex["wallet"],self.wick["wallet"])
        self.assertEqual(self.hex["bounties"],1)
        self.assertFalse(self.room["items"])

    def test_status_and_passives(self):
        for _ in range(3):self.sim.hit(self.hex,self.wick,4,"a",0)
        self.assertEqual(self.wick["hp"],heroes.cap(self.wick)-23)
        self.rook.update(hp=40)
        self.sim.hit(self.pearl,self.rook,10,"q",0)
        self.assertEqual(self.rook["hp"],27)
        self.assertGreater(self.rook["iron"],0)
        self.sim.cast(self.rook,"q",0)
        self.advance(4)
        self.assertAlmostEqual(self.hex["x"]-self.rook["x"],48)

    def test_ultimates(self):
        for p in (self.rook,self.wick):
            p.update(level=12)
            self.sim.cast(p,"r",0)
        self.advance(9)
        self.assertGreater(self.hex["air"],self.now)
        self.assertGreater(self.wick["barrage"],self.now)
        self.advance(20)
        self.hex.update(level=12)
        self.sim.cast(self.hex,"r",0)
        self.assertEqual(self.sim.zones[0]["slot"],"r")
        self.advance(36)
        self.assertFalse(self.sim.zones)
        json.dumps(server.snap_of(self.room))

    def test_shadow_and_three_manual_dashes(self):
        p=self.pearl
        p.update(level=5)
        start=heroes.pos(p)
        self.sim.cast(p,"e",3.14159)
        self.advance(6)
        self.assertLess(p["x"],start[0])
        self.sim.cast(p,"e",0)
        self.assertEqual(heroes.pos(p),start)
        self.advance(4)
        for a in (3.14159,0,3.14159):
            self.sim.cast(p,"r",a)
            self.advance(6)
        self.assertEqual(self.hex["hp"],110-3*16)
        self.assertEqual(p["steps"],0)
        self.sim.cast(p,"r",0)
        self.assertFalse(p["ram"])

    def test_twin_daggers(self):
        self.sim.cast(self.pearl,"q",3.14159)
        self.advance(6)
        self.assertEqual(self.wick["hp"],112-34)

    def test_bounce(self):
        self.wick.update(x=110,y=800)
        self.sim.cast(self.wick,"q",3.14159)
        self.advance(3)
        self.assertAlmostEqual(self.sim.shots[0]["a"],0,places=4)

    def test_creeps_and_coins(self):
        v=self.sim.units[0]
        self.sim.hit(self.hex,v,500,"a",0)
        self.assertEqual(self.hex["frags"],0)
        self.assertGreater(self.hex["wallet"],0)
        self.now=v["return_at"]
        self.advance()
        self.assertGreater(v["hp"],0)
        spot=self.sim.coins[0]
        self.pearl.update(x=spot["x"],y=spot["y"])
        self.advance(3)
        self.assertEqual(self.pearl["wallet"],4)

    def test_map(self):
        self.assertTrue(all(server.walkable(*spot) for spot in server.DM_SPAWNS))
        self.assertTrue(all(server.walkable(*v["home"]) for v in self.sim.units))
        self.assertEqual(server.MODES,("harbor","dm"))
        self.assertEqual(set(server.LOOKS),set(heroes.KITS))
        self.assertTrue(1.5<(server.DM_H-96)/(1478-96)<1.8)

    def test_barrel_and_dash_charges(self):
        p=self.wick
        p.update(level=2)
        self.sim.cast(p,"e",0,56)
        self.advance(6)
        self.assertEqual(len(self.sim.snapshot()["barrels"]),1)
        self.sim.cast(p,"a",0)
        self.advance(2)
        self.assertFalse(self.sim.barrels)
        self.assertEqual(self.rook["hp"],136-30)
        for _ in range(3):
            self.sim.cast(p,"dash",0)
            self.advance(4)
        self.assertEqual(len(p["dashes"]),2)

    def test_hero_health_snapshot(self):
        for p in self.room["players"].values():
            self.assertEqual(heroes.public(p,self.now)["cap"],p["hp"])

    def test_solo_can_walk_to_both_rails_without_legacy_pickups(self):
        room=server.fresh_room()
        room["bot_limit"]=0
        p=server.new_player(room,"one","One",(0,0))
        p.update(look="hex")
        room["players"]["one"]=p
        server.begin_match(room,"dm",self.now)
        self.now+=server.READY+.1
        server.update_match(room,.05,self.now)
        self.assertEqual(server.snap_of(room)["match"]["items"],[])
        self.assertEqual(len(room["battle"].units),len(self.sim.units))
        self.assertTrue(room["battle"].coins)

        async def walk():
            edge=server.WALL+server.RADIUS
            for target in (server.DM_H-edge,edge):
                for _ in range(150):
                    if p["y"]==target:break
                    self.now+=.05
                    y=p["y"]+max(-16,min(16,target-p["y"]))
                    await server.on_state(room,p,dict(x=186,y=y))
                self.assertEqual(p["y"],target)
        asyncio.run(walk())

    def test_deathmatch_cast_messages_for_all_heroes(self):
        async def send(p,slot):
            await server.handle_message(dict(room="test",id=p["id"]),None,"localhost",
                                        json.dumps(dict(t="cast",slot=slot,a=0,d=250)))

        async def play():
            for p in self.room["players"].values():
                p.update(bot=False)
                for slot in "er":
                    await send(p,slot)
                    self.assertNotIn(slot,p["cd"])
                for slot,level in zip("aqer",(1,1,2,5)):
                    p.update(level=level)
                    await send(p,slot)
                    self.assertGreater(p["cd"][slot],self.now)
                    self.now+=.5
        with patch.dict(server.rooms,{"test":self.room}):
            asyncio.run(play())
