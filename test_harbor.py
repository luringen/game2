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

    def at(self,t):
        self.now=self.game.start+t
        self.sim.now=self.now
        self.game.tick(self.now,self.sim)

    def test_shared_combat_tempo(self):
        for p in self.room["players"].values():
            with self.subTest(hero=p["look"]):
                for heat in (0,3):
                    p["heat"]=heat
                    self.assertEqual(heroes.spec(p,"a")[1],heroes.spec(dict(p,harbor=False),"a")[1])
                self.sim.projectile(p,0,"a",10,650,925,6)
                self.assertEqual(self.sim.shots[-1]["speed"],925)

    def test_ports_and_progression(self):
        self.assertEqual([heroes.pos(p) for p in self.room["players"].values()],list(harbor.PORTS))
        for goal in [*harbor.PORTS,*harbor.LOOT,*(v["home"] for v in self.sim.units)]:
            self.assertTrue(harbor.nav.route(harbor.CENTER,goal),goal)
        heroes.award(self.room,self.a,210)
        self.assertEqual(heroes.rank(self.a,"r"),1)
        heroes.award(self.room,self.a,heroes.XP[-1])
        self.assertEqual((self.a["level"],heroes.rank(self.a,"r")),(15,1))
        self.assertEqual(self.a["wallet"],0)

    def test_curse_interrupted(self):
        self.a.update(x=harbor.CENTER[0],y=harbor.CENTER[1])
        self.at(60)
        self.at(62)
        server.hurt_player(self.room,self.a,self.b,5)
        self.at(63)
        self.assertTrue(self.game.open)
        self.at(66)
        self.assertFalse(self.game.open)
        self.assertEqual(self.a["wallet"],150)
        self.assertEqual(self.a["reveal"],self.now+12)
        self.at(120)
        self.assertTrue(self.game.open)

    def test_escape_failure(self):
        self.a.update(wallet=1000)
        self.at(20)
        self.a.update(wallet=80)
        server.hurt_player(self.room,self.a,self.b,500)
        self.assertEqual(self.a["objective"],850)
        self.assertEqual(self.a["wallet"],40)
        self.assertEqual(self.b["wallet"],40)
        self.assertEqual(sum(v[2] for v in self.game.drops),190)
        self.assertFalse(self.a["escape"])
        self.assertEqual(self.a["respawn_at"],self.now+5)

    def test_last_second(self):
        self.a.update(wallet=1000)
        self.at(599)
        self.at(600)
        self.assertFalse(self.game.done)
        self.at(619)
        self.assertEqual(self.game.winner,"wick")

    def test_timeout_uses_bank(self):
        self.b.update(wallet=75)
        self.at(10)
        self.a.update(wallet=900,frags=14,x=1800,y=1200)
        self.at(600)
        self.assertTrue(self.game.done)
        self.assertEqual(server.ranking(self.room)[0]["id"],"rook")

    def test_boss(self):
        self.at(300)
        boss=self.sim.units[-1]
        self.assertEqual(boss["npc"],"kraken")
        self.sim.hit(self.a,boss,500,"a",0)
        self.assertEqual(sum(v[2] for v in self.game.drops),200)
        self.assertEqual(len(self.game.drops),10)

    def test_replacement(self):
        del self.room["players"]["rook"]
        server.fill_bots(self.room,self.now)
        self.assertEqual({s["port"] for s in self.game.snapshot(self.now)["ships"]},set(range(4)))

        server.tick_bots(self.room,.05,self.now+.1)

    def test_deck_routes(self):
        for cx in (417,1119):
            self.assertTrue(harbor.nav.clear(harbor.point(cx,330),harbor.point(cx,625)))
            self.assertFalse(harbor.nav.clear(harbor.point(cx-130,480),harbor.point(cx,480)))
        for dock in harbor.PORTS:
            self.assertTrue(harbor.nav.route(dock,harbor.CENTER))

    def test_crossing(self):
        self.a.update(x=harbor.point(130,430)[0],y=harbor.point(130,430)[1])
        self.sim.cast(self.a,"hook",0)
        self.assertGreaterEqual(self.a["x"],harbor.point(159,430)[0])
        self.assertEqual(self.a["cd"]["hook"],self.sim.now+7)

    def test_wall_stops_hook(self):
        x,y=harbor.point(510,130)
        self.a.update(x=x,y=y)
        self.sim.cast(self.a,"hook",1.5708)
        self.assertEqual(heroes.pos(self.a),(x,y))
