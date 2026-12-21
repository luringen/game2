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
        self.now+=650
        server.update_match(self.room,.05,self.now)
        self.assertEqual(self.room["phase"],"play")
        self.assertFalse(self.sim.units or self.sim.coins or self.room["items"])
        self.assertFalse(harbor.dry(*harbor.CENTER))
        self.assertEqual(harbor.layout(server)[7]["transfer"]["landings"],server.DM_CENTERS)

    def test_routes(self):
        for path in harbor.ROUTES:
            for a,b in zip(path,path[1:]):
                self.assertTrue(harbor.nav.clear(a,b),(a,b))
        for i,start in enumerate(harbor.PORTS):
            self.assertTrue(harbor.nav.clear(start,harbor.local(i,1480,560)))
            self.assertTrue(harbor.nav.route(start,harbor.PORTS[i-1]))

    def test_clearings(self):
        self.assertEqual(len({c["id"] for c in harbor.CAMPS}),20)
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
            self.sim.cast(p,"hook",math.pi if i in (0,3) else 0)
            self.assertGreater(p["hook_until"],self.sim.now)
            self.sim.cast(p,"dash",0)
            self.assertGreater(p["dash_end"],self.sim.now)
            self.sim.push(p,math.pi/2,1200)
            self.assertTrue(harbor.walk(*server.position(p)))
            self.assertLessEqual(abs(p["y"]-harbor.PORTS[i][1]),300)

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
        server.begin_match(room,"dm",self.now)
        self.assertNotIn("portgame",room)
        self.assertNotEqual(room["deck"],harbor.WALLS)
        self.assertEqual(len(room["battle"].coins),1+len(server.DM_CENTERS)+len(server.DM_HEALS))
