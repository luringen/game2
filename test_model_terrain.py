"""Exercise the same movement, collision and portal code as network players."""
import asyncio
import math
import unittest
from unittest.mock import patch

import harbor
import model_terrain
import server


def point(chart, x, y):
    return chart.size/2+(x-642)*chart.model["k"], chart.size/2+(y-606.5)*chart.model["sy"]


class TestModelMap(unittest.TestCase):
    def setUp(self):
        self.now = 2000.
        clock = patch.object(server.time, "monotonic", lambda: self.now)
        clock.start()
        self.addCleanup(clock.stop)
        self.room = server.fresh_room()
        self.actor = server.new_player(self.room, "p", "Tempest", (0,0))
        self.actor.update(look="jarl")
        self.room["players"]["p"] = self.actor
        server.begin_match(self.room, "model", self.now)
        self.game = self.room["portgame"]
        self.chart = self.game.chart

    def send(self, xy, seq):
        self.now += .08
        msg = dict(x=xy[0], y=xy[1], seq=seq, voyage=self.game.revision,
                   life=self.actor.get("life",0))
        asyncio.run(server.on_state(self.room, self.actor, msg))

    def test_eight_ramps_in_both_directions(self):
        self.assertEqual(self.chart.size, harbor.HERO_CHART.size)
        for actual, expected in zip(zip(*self.chart.rim),zip(*harbor.HERO_CHART.rim)):
            self.assertEqual((min(actual),max(actual)),(min(expected),max(expected)))
        nav = self.chart.nav
        count = 0
        for ring,a,b,c in nav.planes:
            if not (a or b):
                continue
            count += 1
            p,q,r,s = ring
            near = tuple((x+y)/2 for x,y in zip(p,s))
            far = tuple((x+y)/2 for x,y in zip(q,r))
            for start,end in ((near,far),(far,near)):
                with self.subTest(start=start):
                    def spot(t):
                        return tuple(x+(y-x)*t for x,y in zip(start,end))
                    self.game.move(self.actor,spot(-.1))
                    self.actor.update(last_state=self.now,travel=0)
                    self.assertTrue(nav.clear(spot(-.1),spot(1.1)))
                    for i in range(-1,23):
                        xy = spot(i/20)
                        self.send(xy,i+2)
                        self.assertLess(math.dist(xy,server.position(self.actor)),.001)
                        x,y = spot(min(1,max(0,i/20)))
                        z = self.game.snapshot(self.now)["ships"][0]["z"]
                        self.assertAlmostEqual(z,a*x+b*y+c,places=1)
        self.assertEqual(count,8)

    def test_return_from_base_and_walk_to_objective(self):
        c = self.chart
        seq = 0
        decks = [(227,109),(1057,109),(1054,1110),(230,1110)]
        for start,(column,row) in zip(c.ports,decks):
            with self.subTest(base=start):
                deck = point(c,column,row)
                self.assertTrue(server.clear_shot(self.room,start,deck))
                self.assertTrue(server.clear_shot(self.room,deck,start))
                route = c.nav.route(start,c.center,connected=True)
                self.assertTrue(route)
                self.game.move(self.actor,start)
                self.actor.update(last_state=self.now,travel=0)
                for dest in [deck,start,*route,c.center]:
                    src = server.position(self.actor)
                    self.assertTrue(c.nav.clear(src,dest))
                    steps = max(1,math.ceil(math.dist(src,dest)/18))
                    for i in range(1,steps+1):
                        seq += 1
                        xy = tuple(a+(b-a)*i/steps for a,b in zip(src,dest))
                        self.send(xy,seq)
                        self.assertLess(math.dist(xy,server.position(self.actor)),.001)
                self.assertEqual(c.nav.height(*server.position(self.actor)),-105)

    def test_openings_beside_every_camp(self):
        c = self.chart
        for side in (-1,1):
            def at(x,y):
                return point(c,642+side*(642-x),y)
            for x,y,u,v in [(154,380,242,380),(154,515,242,515),
                            (154,710,242,710),(154,845,242,845),
                            (457,214,457,284),(457,1013,457,946)]:
                start, end = at(x,y), at(u,v)
                with self.subTest(start=start):
                    for a,b in ((start,end),(end,start)):
                        self.assertTrue(c.nav.clear(a,b))
                        self.assertTrue(server.clear_shot(self.room,a,b))
                    self.assertTrue(c.nav.route(start,c.center,connected=True))
            for y in (437,786):
                a, b = at(154,y), at(242,y)
                self.assertFalse(c.nav.clear(a,b))
                self.assertFalse(server.clear_shot(self.room,a,b))

    def test_portal_to_portal_through_arena(self):
        for values in ({}, {"depth":205, "run":75, "width":75}, {"run":145, "width":135}):
            with self.subTest(values=values):
                self.game.change_model(values)
                c = self.game.chart
                north, _, south, _ = c.runes
                self.assertTrue(c.nav.clear(north,south))
                self.assertTrue(c.nav.clear(south,north))
                self.assertTrue(server.clear_shot(self.room,north,south))
                self.assertEqual(c.nav.height(*c.center),-c.model["settings"]["depth"])
                for row in (470,754):
                    self.assertTrue(c.nav.walk(*point(c,642,row)))
                    for dx in (-90,90):
                        self.assertFalse(c.nav.walk(*point(c,642+dx,row)))

    def test_stair_tuning_and_connectivity(self):
        for extreme in (1,2):
            settings = {k:v[extreme] for k,v in model_terrain.CONTROLS.items()}
            self.game.change_model(settings)
            c = self.game.chart
            self.assertEqual(server.arena_width(self.room),c.size)
            self.assertEqual(server.arena_height(self.room),c.size)
            for xy in [*c.ports,*c.runes,*c.model["rings"]]:
                self.assertTrue(c.nav.walk(*xy))
            for ring,a,b,_ in c.nav.planes:
                if not (a or b):
                    continue
                p,q,r,s = ring
                near = tuple((x+y)/2 for x,y in zip(p,s))
                far = tuple((x+y)/2 for x,y in zip(q,r))
                self.assertTrue(c.nav.clear(near,far))
        self.assertEqual(harbor.ISLANDS["model"].model["settings"]["scale"],100)
        self.assertEqual(len(self.room["battle"].units),0)
        self.assertLess(self.chart.nav.height(*self.chart.model["rings"][0]),0)
        for v in (float("nan"),None,False,{},-1,1e100):
            with self.assertRaises(ValueError):
                self.game.change_model({"scale":v})

    def test_walls_stop_motion_blink_and_shots(self):
        c = self.chart
        for start,end in [((506,320),(506,384)),((280,116),(280,164)),
                          ((552,435),(552,505)),((732,790),(732,720)),((460,695),(408,763))]:
            x,y = point(c,*start)
            u,v = point(c,*end)
            with self.subTest(start=start):
                self.assertTrue(c.nav.walk(x,y))
                self.assertFalse(server.clear_shot(self.room,(x,y),(u,v)))
                for flight in (False,True):
                    self.assertTrue(c.nav.sweep((x,y),(u,v),20,flying=flight))
                    self.assertNotEqual(c.nav.slide((x,y),(u,v),flying=flight),(u,v))
                self.game.move(self.actor,(x,y))
                angle = math.atan2(v-y,u-x)
                result = self.room["battle"].shadow_destination(self.actor,angle,math.hypot(u-x,v-y))
                if result:
                    self.assertFalse(self.game.crosses_cliff((x,y),result))

    def test_expanded_camps_and_stair_piers(self):
        for scale in (80,100,125):
            with self.subTest(scale=scale):
                self.game.change_model({"scale":scale})
                self.check_camp_access(self.game.chart)

    def check_camp_access(self, c):
        for right in (False, True):
            def at(x, y):
                return point(c, 1284-x if right else x, y)

            # Walk straight through the former shelf, next to the retained pier.
            self.assertTrue(c.nav.clear(at(350,218), at(350,272)))
            self.assertFalse(c.nav.walk(*at(326,248)))
            self.assertTrue(c.nav.clear(at(119,568), at(229,568)))
            for old, new in ((518,546), (708,680)):
                with self.subTest(right=right, wall=new):
                    center = at(145,old)
                    self.assertTrue(c.nav.clear(at(110,old), at(235,old)))
                    self.assertTrue(c.nav.walk(*center))
                    self.assertFalse(c.nav.walk(*at(202,new)))
                    self.assertFalse(c.nav.walk(*at(84,(old+new)/2)))
                    # The moved wall still blocks shots and movement. A monster
                    # can reach the same spot by going around the open end.
                    goal = at(145,608)
                    self.assertFalse(server.clear_shot(self.room,center,goal))
                    self.assertTrue(c.nav.sweep(center,goal))
                    route = c.nav.route(center,goal,connected=True)
                    self.assertTrue(route)
                    self.assertLess(math.dist(route[-1],goal),80)

    def test_portals_and_routes(self):
        c = self.chart
        for i,((x,y),(nx,ny)) in enumerate(zip(c.runes,harbor.PORTAL_AXES)):
            self.game.move(self.actor,(x-nx*120,y-ny*120))
            self.actor.update(last_state=self.now,travel=0)
            for seq,d in enumerate(range(-100,81,20),1):
                self.send((x+nx*d,y+ny*d),seq)
                if d>=harbor.PORTAL_FRONT[i]:
                    self.assertEqual(server.position(self.actor),c.runes[harbor.LINKS[i]])
                    break
        for start,end in zip(c.ports,c.model["rings"]):
            route = c.nav.route(start,end,connected=True)
            self.assertTrue(route)
            self.assertLess(math.dist(end,route[-1]),80)

    def test_monster_combat(self):
        self.game.change_model({"monsters":True})
        battle = self.room["battle"]
        self.assertEqual(len(battle.units),4)
        u = battle.units[0]
        self.game.move(self.actor,(u["x"]+180,u["y"]))
        self.actor.update(safe=0)
        initial = u["hp"]
        battle.cast(self.actor,"s",math.pi)
        for _ in range(40):
            self.now += .016
            server.update_match(self.room,.016,self.now)
        self.assertLess(u["hp"],initial)
        self.assertTrue(self.chart.nav.walk(u["x"],u["y"]))
        self.game.change_model({})
        self.assertEqual(battle.units,[])
