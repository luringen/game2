import asyncio
import unittest
from unittest.mock import patch
import server
import harbor
import heroes


class PortTest(unittest.TestCase):
    def setUp(self):
        self.now=2000.
        clock=patch.object(server.time,"monotonic",lambda:self.now)
        clock.start()
        self.addCleanup(clock.stop)
        room=self.room=server.fresh_room()
        for key in list(heroes.KITS)[:4]:
            p=server.new_player(room,key,key,(0,0))
            p.update(look=key)
            room["players"][key]=p
        server.begin_match(room,"harbor",self.now)
        self.game=room["portgame"]
        self.sim=room["battle"]
        self.a,self.b,*_=room["players"].values()
        self.now=self.game.start+.1
        server.update_match(room,.05,self.now)

    def test_shared_combat_tempo(self):
        for p in self.room["players"].values():
            with self.subTest(hero=p["look"]):
                for heat in (0,3):
                    p["heat"]=heat
                    self.assertEqual(heroes.spec(p,"a")[1],heroes.spec(dict(p,harbor=False),"a")[1])
                self.sim.projectile(p,0,"a",10,650,925,6)
                self.assertEqual(self.sim.shots[-1]["speed"],925)

    def test_exploration(self):
        for i,p in enumerate(self.room["players"].values()):
            self.assertEqual(server.position(p),harbor.PORTS[i])
            self.assertEqual(server.respawn_spot(self.room,p),harbor.PORTS[i])
            self.assertFalse(harbor.walk(*harbor.BASES[i]["chest"]))
        self.assertFalse(self.sim.valid_gate(*harbor.CENTER))
        self.now+=650
        server.update_match(self.room,.05,self.now)
        self.assertEqual(self.room["phase"],"play")
        self.assertFalse(self.sim.coins or self.room["items"])
        self.assertEqual(len(self.sim.units),54)
        self.assertEqual({v["camp"]["id"] for v in self.sim.units},{c["id"] for c in harbor.CAMPS})
        self.assertTrue(all(harbor.walk(v["x"],v["y"]) for v in self.sim.units))
        self.assertFalse(harbor.dry(*harbor.CENTER))
        self.assertFalse(harbor.dry(*harbor.point(715,325)))
        self.assertNotIn("transfer",harbor.layout()[7])

    def encounter(self,role):
        v=next(v for v in self.sim.units if v["npc"]==role)
        self.sim.units=[v]
        self.a.update(x=v["x"]+40,y=v["y"],safe=0,dodge=False)
        self.sim.tick(.05,self.now)
        self.assertGreater(v["wind"],self.now)
        return v

    @patch.object(heroes,"ACTIVE_KITS",{"astra"})
    def test_wave_launches_camp_guards(self):
        v=self.sim.units[0]
        self.a.update(look="astra",x=v["x"]-100,y=v["y"])
        heroes.reset(self.a)
        self.sim.cast(self.a,"e",0)
        self.sim.tick(.15,self.now+.15)
        self.assertGreater(v["air"],self.now+.15)

    def test_melee_tell(self):
        v=self.encounter("crab")
        hp=self.a["hp"]
        self.a["x"]=v["x"]-40
        self.sim.tick(.05,self.now+.45)
        self.assertEqual(self.a["hp"],hp)
        self.sim.tick(.05,self.now+1.4)
        self.sim.tick(.05,self.now+1.85)
        self.assertEqual(self.a["hp"],hp-9)

    def test_boss_salvo(self):
        self.encounter("warden")
        self.a["x"]+=220
        self.sim.tick(.05,self.now+.8)
        self.assertEqual(len(self.sim.shots),5)
        hp=self.a["hp"]
        for n in range(17):self.sim.tick(.05,self.now+.85+n*.05)
        self.assertEqual(self.a["hp"],hp-16)

    def test_camp_reward_and_respawn(self):
        v=self.encounter("gunner")
        wallet=self.a["wallet"]
        self.sim.projectile(self.a,3.14159,"a",64,300,900,6)
        self.sim.tick(.05,self.now+.05)
        self.assertFalse(self.sim.snapshot()["units"])
        self.assertEqual(self.a["wallet"],wallet+6)
        self.assertGreater(self.a["xp"],0)
        self.sim.tick(.05,self.now+24)
        self.assertEqual(v["hp"],v["cap"])
        self.assertEqual(len(self.sim.snapshot()["units"]),1)

    def test_routes(self):
        for path in harbor.ROUTES:
            for a,b in zip(path,path[1:]):
                self.assertTrue(harbor.nav.clear(a,b),(a,b))
        for a,b,width in harbor.BRIDGES:
            self.assertTrue(harbor.nav.clear(a,b),(a,b))
        for start in harbor.PORTS[1:]:
            self.assertTrue(harbor.nav.route(start,harbor.PORTS[0]))
        for gap in [(836,325),(845,533),(616,453),(1060,448),(646,348),(1026,348)]:
            self.assertFalse(harbor.dry(*harbor.point(*gap)))
        self.assertEqual(len(harbor.BRIDGES),17)

    def test_random_boarding_after_pve(self):
        self.assertGreaterEqual(self.game.transfer_at-self.game.start,60)
        with patch.object(harbor,"uniform",side_effect=[60,143.5]) as roll:
            game=harbor.Harbor(self.room)
            self.room["portgame"]=self.sim.port=game
            start=game.start
            self.assertIsNone(game.snapshot(start+54)["left"])
            self.assertEqual(game.snapshot(start+56)["left"],4)
            game.tick(start+59.99)
            self.assertFalse(game.boarded)
            self.assertNotIn(self.b,list(self.sim.targets(self.a)))
            self.assertFalse(self.sim.hit(self.a,self.b,10,"a",0))
            game.tick(start+60)
            self.assertTrue(game.boarded)
            self.assertIn(self.b,list(self.sim.targets(self.a)))
            self.assertNotIn(self.sim.units[0],list(self.sim.targets(self.a)))
            self.assertTrue(self.sim.hit(self.a,self.b,10,"a",0))
            end=start+60+harbor.PVP_DURATION
            game.tick(end)
            self.assertFalse(game.boarded)
            self.assertEqual(game.transfer_at,end+143.5)
            game.tick(end+143)
            self.assertFalse(game.boarded)
            game.tick(end+143.5)
            self.assertTrue(game.boarded)
            self.assertEqual(roll.call_count,2)

    def test_pvp_transfer_and_return(self):
        self.a.update(x=self.a["x"]+80,xp=35,wallet=12,hp=90)
        loc=server.position(self.a)
        self.a.update(shadow=self.now+300,origin=loc,hook_until=self.now+300,rope=loc)
        self.sim.projectile(self.a,0,"a",14,600,925,6)
        self.now=self.game.transfer_at
        server.update_match(self.room,.05,self.now)
        self.assertTrue(self.game.boarded)
        self.assertFalse(self.sim.shots or self.a["shadow"] or self.a["rope"])
        self.assertEqual(self.game.snapshot(self.now)["left"],harbor.PVP_DURATION)
        self.assertEqual(self.game.revision,1)
        self.assertFalse(self.sim.valid_gate(*loc))
        self.assertTrue(self.sim.valid_gate(*harbor.CENTER))
        for p in self.room["players"].values():
            self.assertEqual(server.position(p),server.respawn_spot(self.room,p))
            self.assertTrue(harbor.on_deck(*server.position(p)))
            self.assertFalse(harbor.dry(*server.position(p)))
        self.now+=.2
        x,y=server.position(self.a)
        asyncio.run(server.on_state(self.room,self.a,dict(x=x+45,y=y,voyage=0)))
        self.assertEqual(server.position(self.a),(x,y))
        self.now+=.2
        asyncio.run(server.on_state(self.room,self.a,dict(x=x+45,y=y,voyage=1)))
        self.assertEqual(server.position(self.a),(x+45,y))
        self.now+=harbor.PVP_DURATION
        server.update_match(self.room,.05,self.now)
        self.assertFalse(self.game.boarded)
        self.assertEqual(self.game.revision,2)
        self.assertEqual(server.position(self.a),loc)
        self.assertEqual((self.a["xp"],self.a["wallet"],self.a["hp"]),(35,12,90))
        self.assertFalse(self.sim.valid_gate(x,y))

    def test_last_player_returns_from_ship(self):
        self.a["x"]+=90
        shore=server.position(self.a)
        now=self.game.transfer_at
        self.game.tick(now)
        self.assertTrue(self.game.boarded)
        for key in list(self.room["players"]):
            if key!=self.a["id"]:del self.room["players"][key]
        self.game.tick(now+.1)
        self.assertFalse(self.game.boarded)
        self.assertEqual(server.position(self.a),shore)
        self.assertFalse(self.game.ashore)
        self.game.tick(now+300)
        self.assertFalse(self.game.boarded)
        self.assertIsNone(self.game.snapshot(now+300)["left"])

    def test_flagship_uses_lounge_cover(self):
        x,y=harbor.layout()[7]["ship"]
        for a,b,w,h in server.CABIN_COVER:
            self.assertFalse(harbor.on_deck(x+a+w/2,y+b+h/2))
        self.assertTrue(harbor.on_deck(x+350,y+670))
        self.assertFalse(harbor.dry(x+350,y+670))
        for a,b,r in server.SHIP_BASES:
            self.assertFalse(harbor.on_deck(x+a,y+b))

    def test_clearings(self):
        self.assertEqual(len({c["id"] for c in harbor.CAMPS}),22)
        for camp in harbor.CAMPS:
            area=harbor.prepare(camp["boundary"])
            x,y=camp["center"]
            w,h=camp["size"]
            for point in camp["spawns"]+camp["patrol"]+camp["boundary"]:
                self.assertTrue(harbor.nav.clear((x,y),point),(camp["name"],point))
            for u in range(x-w//2,x+w//2,20):
                for v in range(y-h//2,y+h//2,20):
                    if harbor.inside(u,v,area):
                        self.assertTrue(harbor.walk(u,v),(camp["name"],u,v))

    def test_hook_dash_and_shore(self):
        import math
        for p in self.room["players"].values():
            i=p["port"]
            if not heroes.arcana.skill(p["look"],"move"):
                self.sim.cast(p,"hook",math.pi if i in (0,3) else 0)
                self.assertGreater(p["hook_until"],self.sim.now)
            self.sim.cast(p,"dash",0)
            self.assertGreater(p["dash_end"],self.sim.now)
            # Push towards the outer ocean, past the end of each island.
            self.sim.push(p,-math.pi/2 if i<2 else math.pi/2,3200)
            self.assertTrue(harbor.walk(*server.position(p)))
            self.assertLess(abs(p["y"]-harbor.PORTS[i][1]),2000)

    def test_leave_does_not_end_trip(self):
        session={"room":"trip","id":self.a["id"]}
        self.a.update(session=session,writer=None,queue=None,pump=None,special=False)
        with patch.dict(server.rooms,{"trip":self.room},clear=True):
            asyncio.run(server.handle_message(session,None,None,'{"t":"leave_harbor"}'))
            self.assertEqual(len(self.room["players"]),3)
            self.assertEqual(session["room"],server.HUB_CODE)
            self.assertEqual(len(self.game.snapshot(self.now)["ships"]),3)
            server.update_match(self.room,.05,self.now+.05)
            server.update_match(server.below_deck(),.05,self.now+.05)
            self.assertTrue(self.a["practice"])
            self.assertEqual(self.room["phase"],"play")

    def test_solo_and_deathmatch(self):
        room=server.fresh_room()
        room["players"]["one"]=server.new_player(room,"one","one",(0,0))
        server.begin_match(room,"harbor",self.now)
        self.assertEqual(len(room["players"]),1)
        room["portgame"].tick(room["started"]+harbor.PVE_WINDOW[1])
        self.assertFalse(room["portgame"].boarded)
        server._setup_match(room,"dm",self.now)
        self.assertNotIn("portgame",room)
        self.assertNotEqual(room["deck"],harbor.WALLS)
        self.assertEqual(len(room["battle"].coins),1+len(server.DM_CENTERS)+len(server.DM_HEALS))
