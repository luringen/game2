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
        # These probes exercise the base mesh at multiple sizes, before the
        # authored walkability overrides used in live matches.
        with patch.object(harbor.model_zones, "load", return_value=[]):
            server.begin_match(self.room, "model", self.now)
        self.game = self.room["portgame"]
        self.chart = self.game.chart

    def send(self, xy, seq):
        self.now += .08
        msg = dict(x=xy[0], y=xy[1], seq=seq, voyage=self.game.revision,
                   life=self.actor.get("life",0))
        asyncio.run(server.on_state(self.room, self.actor, msg))

    def test_six_stairs_in_both_directions(self):
        self.assertEqual(self.chart.size, round(harbor.HERO_CHART.size*.8))
        # Extend only the four berths. Do not rescale the rest of the map.
        for axis,(actual, expected) in enumerate(zip(zip(*self.chart.rim),zip(*harbor.HERO_CHART.rim))):
            extension = 160*self.chart.model["sy"] if axis else 0
            self.assertAlmostEqual(max(actual)-min(actual),(max(expected)-min(expected))*.8+extension, places=2)
            self.assertAlmostEqual(min(actual)+max(actual),self.chart.size)
            self.assertTrue(0 < min(actual) < max(actual) < self.chart.size)
        nav = self.chart.nav
        count = 0
        for index in self.chart.model["stairs"]:
            ring,a,b,c = nav.planes[index]
            centre = tuple((v+w)/2 for v,w in zip(ring[0],ring[2]))
            gate = index in self.chart.model["arena"]["entries"].values()
            self.assertEqual(nav.walk_factor(*centre),.85 if gate else 1)
            self.assertEqual(b == 0,gate)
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
        self.assertEqual(count,6)

    def traverse(self, side):
        # Follow a real network player along the full axis beside the chest.
        # Sample each exact endpoint as well as both flat approach roads.
        c = self.game.chart
        indices = c.model["arena"]["entries"]
        south, north = (c.nav.planes[indices[name]][0] for name in ("south","north"))
        margin = c.nav.radius + .05 + 2.6*c.model["k"]
        x = c.center[0] + side*(south[2][0]-c.center[0]-margin)
        joints = [point(c,642,836)[1],south[1][1],south[0][1],
                  north[0][1],north[1][1],point(c,642,377)[1]]
        self.game.move(self.actor,(x,joints[0]))
        self.actor.update(last_state=self.now,travel=0)
        seq = 0
        traces = {}
        for direction in ("motNorr","motSoder"):
            legs = []
            for a,b in zip(joints,joints[1:]):
                samples = []
                n = math.ceil(abs(b-a)/12)
                for j in range(n+1):
                    seq += 1
                    dest = x,a+(b-a)*j/n
                    self.send(dest,seq)
                    foot = server.position(self.actor)
                    self.assertLess(math.dist(foot,dest),.001)
                    z = self.game.snapshot(self.now)["ships"][0]["z"]
                    samples.append((*foot,z))
                legs.append(samples)
            traces[direction] = legs
            joints.reverse()
        return traces

    def test_flat_arena_and_step_speed(self):
        for side in (-1,-.5,0,.5,1):
            for legs in self.traverse(side).values():
                for i,leg in enumerate(legs):
                    self.assertTrue(all(z == 0 for x,y,z in leg))
                    # The exact boundary belongs to one of the two regions.
                    for x,y,z in leg[1:-1]:
                        self.assertEqual(self.chart.nav.walk_factor(x,y),.85 if i in (1,3) else 1)

    def test_stair_travel_budget(self):
        c = self.chart
        def distance(row):
            x,y = point(c,642,row)
            self.game.move(self.actor,(x,y))
            self.actor.update(last_state=self.now,travel=0)
            self.send((x,y-100),int(self.now*100))
            return math.dist((x,y),server.position(self.actor))
        normal = distance(606)
        self.assertGreater(normal,0)
        for row in (460,770):
            self.assertAlmostEqual(distance(row),normal*.85)


    def test_arena_wings_block_the_visible_masonry(self):
        c = self.chart
        arena = c.model["arena"]
        self.assertEqual(len(arena["wings"]), 4)
        for edge, outside, inner, landing in arena["wings"]:
            x = (edge+outside)/2
            back = min(inner, landing)
            top = back - arena["wingHeight"]
            with self.subTest(x=x, y=back):
                # Entering sideways from the path used to put the player
                # under the brazier, just behind the base of the wall.
                target = x, back-24
                self.assertFalse(c.nav.walk(*target))
                for start in ((c.center[0], target[1]), (x, top-c.nav.radius-1)):
                    self.assertTrue(c.nav.walk(*start))
                    self.assertFalse(c.nav.clear(start, target))
                    stop = c.nav.slide(start, target)
                    self.assertTrue(c.nav.walk(*stop))
                    gap = top-stop[1] if start[0] == x else abs(edge-stop[0])
                    self.assertAlmostEqual(gap, c.nav.radius, delta=.01)

    def test_both_side_walls(self):
        c = self.chart
        battle = self.room["battle"]
        for side in (-1,1):
            # Include both corners of the former lateral runs, and the
            # stretches of wall up to the chamfered sections.
            for row in range(536,702):
                inner,outer = (point(c,642+side*dx,row) for dx in (187,245))
                for start,end in ((inner,outer),(outer,inner)):
                    self.assertTrue(c.nav.walk(*start) and c.nav.walk(*end))
                    self.assertFalse(server.clear_shot(self.room,start,end))
                    self.assertTrue(self.game.crosses_cliff(start,end))
                    self.assertNotEqual(c.nav.slide(start,end),end)
                    if row in (560,571,600,629,640):
                        self.game.move(self.actor,start)
                        angle = math.atan2(end[1]-start[1],end[0]-start[0])
                        bolt = battle.projectile(self.actor,angle,"a",1,500,900,5)
                        self.assertFalse(battle.advance(bolt,.34))
                        self.assertLess(abs(bolt["x"]-start[0]),abs(end[0]-start[0])*.5)
            # Routing from the outer portal has to go around the wall.
            origin = point(c,642+side*262,600)
            path = c.nav.route(origin,c.center,connected=True)
            self.assertTrue(path)
            self.assertTrue(any(abs(y-c.center[1])>115*c.model["sy"] for x,y in path))
            self.assertTrue(c.nav.clear(point(c,613,613),point(c,671,613)))

    def test_displaced_monsters_return_via_stairs(self):
        battle = self.room["battle"]
        c = self.chart
        for unit in battle.units:
            if not unit["camp"]["id"].startswith("ring-") or not unit["id"].endswith("-0"):
                continue
            # Displace a real member of each pack outside the closed wall.
            left = unit["home"][0] < c.center[0]
            unit["x"],unit["y"] = point(c,380 if left else 904,606)
            crew = server.heroes.Neighbours([unit])
            visited = []
            for frame in range(900):
                battle.now = self.now+frame*.05
                old = server.position(unit)
                battle.island_enemy(unit,.05,crew)
                xy = server.position(unit)
                self.assertTrue(c.nav.clear(old,xy))
                self.assertEqual(c.nav.height(*xy),0)
                visited.append(c.nav.walk_factor(*xy))
                if math.dist(xy,unit["home"]) < 20:
                    break
            self.assertLess(math.dist(xy,unit["home"]),20)
            self.assertIn(.85,visited)

    def test_treasure_schedule(self):
        start = self.game.start + 180
        self.assertEqual(self.game.snapshot(start-30)["huntIn"],30)
        self.game.tick(start-.01)
        self.assertIsNone(self.game.hunt_start)
        self.game.tick(start)
        self.assertEqual(self.game.hunt_start,start)
        self.game.move(self.actor,self.chart.center)
        wallet, xp = self.actor["wallet"], self.actor["xp"]
        self.game.tick(start+1)
        end = start+1+harbor.RULES["huntHold"]
        self.game.tick(end-.01)
        self.assertEqual(self.actor["wallet"],wallet)
        self.game.tick(end)
        self.game.tick(end+1)
        self.assertIsNone(self.game.hunt_start)
        self.assertEqual(self.game.taken[0],self.actor["id"])
        self.assertEqual(self.actor["wallet"]-wallet,harbor.RULES["huntGold"])
        self.assertGreater(self.actor["xp"],xp)
        self.game.tick(end+600)
        self.assertIsNone(self.game.hunt_start)
        self.game.credit(self.actor,8000-self.actor["wallet"],0,end+601)
        self.game.tick(end+601)
        self.assertEqual(self.game.snapshot(end+601)["huntIn"],15)
        self.game.tick(end+616)
        self.assertEqual(self.game.hunt_start,end+616)
        self.game.tick(end+624)
        self.assertEqual(self.game.hunts_claimed,2)
        self.game.tick(end+2400)
        self.assertIsNone(self.game.hunt_start)
        self.assertIsNone(self.game.snapshot(end+2400)["huntIn"])

    def test_return_from_base_and_walk_to_objective(self):
        c = self.chart
        seq = 0
        decks = [(227,29),(1057,29),(1054,1190),(230,1190)]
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
                self.assertEqual(c.nav.height(*server.position(self.actor)),0)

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

    def test_open_ridge_camps_with_saved_zones(self):
        # Saved blocks used to close the southern approaches even after
        # removing the short walls. Exercise the chart used by live matches.
        zones = harbor.model_zones.load()
        for ffa in (False, True):
            c = harbor.model_chart({}, zones, ffa=ffa)
            for right in (False, True):
                def at(x, y):
                    return point(c, 1284-x if right else x, y)

                for old, row, rear, lane, tip in ((522,180,149,260,192),(515,1021,1096,950,1042)):
                    with self.subTest(ffa=ffa, right=right, row=row):
                        self.assertTrue(c.nav.clear(at(old,lane), at(old,row)))
                        self.assertTrue(c.nav.clear(at(420,row), at(540,row)))
                        for y in (row,tip):
                            outside,inside = at(355,y),at(420,y)
                            for a,b in ((outside,inside),(inside,outside)):
                                self.assertTrue(c.nav.clear(a,b))
                                self.assertEqual(c.nav.slide(a,b),b)
                        self.assertFalse(c.nav.walk(*at(386,rear)))
                        self.assertFalse(c.nav.clear(at(540,row), at(575,row)))
                        self.assertFalse(c.nav.clear(at(540,row), at(540,rear)))
            for index, row in ((0,202),(2,1012)):
                self.assertEqual(c.runes[index], tuple(round(v,3) for v in point(c,642,row)))
            self.assertTrue(c.nav.clear(c.runes[0], c.runes[2]))

    def test_southern_camp_back_walls(self):
        c = self.chart
        for column in (452, 832):
            with self.subTest(column=column):
                front = point(c,column,1013)
                former_wall = point(c,column,1078)
                back = point(c,column,1096)
                self.assertTrue(c.nav.clear(front,former_wall))
                self.assertTrue(c.nav.walk(*former_wall))
                self.assertFalse(c.nav.walk(*back))
                self.assertFalse(c.nav.clear(former_wall,back))

    def test_portal_to_portal_through_arena(self):
        for values in ({}, {"run":75, "width":75}, {"run":145, "width":135}):
            with self.subTest(values=values):
                self.game.change_model(values)
                c = self.game.chart
                north, _, south, _ = c.runes
                self.assertTrue(c.nav.clear(north,south))
                self.assertTrue(c.nav.clear(south,north))
                self.assertTrue(server.clear_shot(self.room,north,south))
                self.assertEqual(c.nav.height(*c.center),0)
                for row in (475,752):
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
            for index in c.model["stairs"]:
                ring,a,b,_ = c.nav.planes[index]
                p,q,r,s = ring
                near = tuple((x+y)/2 for x,y in zip(p,s))
                far = tuple((x+y)/2 for x,y in zip(q,r))
                self.assertTrue(c.nav.clear(near,far))
        self.assertEqual(harbor.ISLANDS["model"].model["settings"]["scale"],80)
        self.assertEqual(len(self.room["battle"].units),112)
        self.assertEqual(self.chart.nav.height(*self.chart.model["rings"][0]),0)
        for v in (float("nan"),None,False,{},-1,1e100):
            with self.assertRaises(ValueError):
                self.game.change_model({"scale":v})

    def test_walls_stop_motion_blink_and_shots(self):
        c = self.chart
        for start,end in [((506,320),(506,384)),((280,36),(280,84)),
                          ((552,375),(552,505)),((732,820),(732,720)),((460,685),(408,763))]:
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

    def test_side_camp_passages(self):
        # Walk through the portions formerly occupied by the long divider.
        # Include the two end posts of the old wall and the new flush end.
        seq = 0
        for sign in (-1,1):
            for top in (350,680):
                for row in (top+61,top+135):
                    def spot(t):
                        return point(self.chart,642+sign*(642-(145+96*t)),row)
                    with self.subTest(sign=sign,row=row):
                        self.game.move(self.actor,spot(0))
                        self.actor.update(last_state=self.now,travel=0)
                        for i in [*range(1,31),*range(29,-1,-1)]:
                            seq += 1
                            goal = spot(i/30)
                            self.send(goal,seq)
                            self.assertLess(math.dist(server.position(self.actor),goal),.001)
                        self.assertTrue(server.clear_shot(self.room,spot(0),spot(1)))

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
            for top in (350,680):
                # Full player radius at all map scales, including the edges
                # of the widened openings and both halves of the short pier.
                for dy in (*range(16,72),*range(121,184)):
                    a, b = at(145,top+dy), at(241,top+dy)
                    self.assertTrue(c.nav.clear(a,b) and c.nav.clear(b,a),dy)
                for dy in range(77,116):
                    a, b = at(145,top+dy), at(241,top+dy)
                    self.assertFalse(c.nav.clear(a,b),dy)
                    self.assertFalse(server.clear_shot(self.room,a,b),dy)
                self.assertTrue(c.nav.walk(*at(202,top+196)))
                self.assertFalse(c.nav.walk(*at(193,top+196)))
            for old, new in ((518,546), (708,680)):
                with self.subTest(right=right, wall=new):
                    center = at(145,old)
                    self.assertTrue(c.nav.clear(at(110,old), at(235,old)))
                    self.assertTrue(c.nav.walk(*center))
                    self.assertFalse(c.nav.walk(*at(190,new)))
                    self.assertEqual(c.nav.walk(*at(202,new)),new == 546)
                    self.assertFalse(c.nav.walk(*at(84,(old+new)/2)))
                    # The moved wall still blocks shots and movement. A monster
                    # can reach the same spot by going around the open end.
                    goal = at(145,608)
                    self.assertFalse(server.clear_shot(self.room,center,goal))
                    self.assertTrue(c.nav.sweep(center,goal))
                    route = c.nav.route(center,goal,connected=True)
                    self.assertTrue(route)
                    self.assertLess(math.dist(route[-1],goal),80)

    def test_eastern_portal_tracks_raised_pad(self):
        zones = harbor.model_zones.load()
        for ffa in (False, True):
            c = harbor.model_chart({}, zones, ffa=ffa)
            for index,col,row in ((1,1086,595),(3,198,608)):
                self.assertEqual(c.runes[index], tuple(round(v,3) for v in point(c,col,row)))
                self.assertTrue(c.nav.walk(*c.runes[index]))
            x,y = c.runes[1]
            width = harbor.PORTAL_HALF_WIDTH[1]
            self.assertAlmostEqual(c.zones[1][0][1], y-width)
            # The north edge now triggers while the old south edge is clear.
            for offset,expected in ((-width+1,1),(width+1,None)):
                a,b = (x-20,y+offset),(x+20,y+offset)
                self.assertTrue(c.nav.clear(a,b))
                self.assertEqual(harbor.portal_crossing(a,b,c.runes,c.portal_front),expected)

    def test_portals_and_routes(self):
        c = self.chart
        for i,((x,y),(nx,ny)) in enumerate(zip(c.runes,harbor.PORTAL_AXES)):
            self.game.move(self.actor,(x-nx*120,y-ny*120))
            self.actor.update(last_state=self.now,travel=0)
            for seq,d in enumerate(range(-100,81,20),1):
                self.send((x+nx*d,y+ny*d),seq)
                if d>=c.portal_front[i]:
                    destination=harbor.LINKS[i]
                    tx,ty=c.runes[destination]
                    if destination==2:
                        ty-=18*c.model["sy"]
                    self.assertEqual(server.position(self.actor),(tx,ty))
                    self.assertTrue(c.nav.walk(tx,ty))
                    break
        for start,end in zip(c.ports,c.model["rings"]):
            route = c.nav.route(start,end,connected=True)
            self.assertTrue(route)
            self.assertLess(math.dist(end,route[-1]),80)

    def test_south_pool_is_active_at_rest_but_not_on_arrival(self):
        c=self.chart
        x,y=c.runes[2]
        sy=c.model["sy"]
        self.assertAlmostEqual(c.zones[2][0][1],y-3*sy)
        for offset in (-18,-4):
            pos=x,y+offset*sy
            self.game.move(self.actor,pos)
            self.send(pos,1)
            self.assertEqual(server.position(self.actor),pos)
        self.game.move(self.actor,(x,y))
        self.actor["dash_end"]=self.now+.12
        self.send((x,y),2)
        self.assertFalse(self.actor["dodge"])
        self.assertEqual(self.actor["dash_end"],0)
        self.assertEqual(server.position(self.actor),c.runes[0])
        self.send(c.runes[0],4)
        self.assertEqual(server.position(self.actor),c.runes[0])

    def test_fast_movement_triggers_each_portal_once(self):
        sim,p=self.room["battle"],self.actor
        for key in ("jarl","wick","siren","shadowgem","rift","rogue","king"):
            for i,(dx,dy) in enumerate(harbor.PORTAL_AXES):
                with self.subTest(key=key,portal=i):
                    x,y=self.chart.runes[i]
                    origin=x-dx*155,y-dy*155
                    p["look"]=key
                    server.heroes.reset(p)
                    p.update(level=5,safe=0,last_state=self.now)
                    self.game.move(p,origin)
                    life=p.get("life",0)
                    sim.now=self.now
                    a=math.atan2(dy,dx)
                    slot={"jarl":"dash","wick":"hook"}.get(key,"move")
                    sim.cast(p,slot,a,220)
                    if key=="king":
                        sim.now+=.55
                        sim.cast(p,"move",a,220)
                    if slot in ("hook","dash"):
                        # Send through the ordinary movement budget while the hook/roll is active.
                        for seq in range(1,4 if slot=="hook" else 3):
                            self.now+=.08
                            msg=dict(x=origin[0]+dx*seq*110,y=origin[1]+dy*seq*110,life=life,
                                     voyage=self.game.revision,seq=seq)
                            if slot=="hook":msg["rope"]=[x+dx*115,y+dy*115]
                            asyncio.run(server.on_state(self.room,p,msg))
                            if p.get("life",0)!=life:break
                        self.assertEqual(p.get("life"),life+1)
                    for _ in range(16):
                        sim.tick(.05,sim.now+.05)
                    self.now=sim.now
                    dest=harbor.LINKS[i]
                    tx,ty=self.chart.runes[dest]
                    if dest==2:ty-=18*self.chart.model["sy"]
                    self.assertEqual(server.position(p),(tx,ty))
                    self.assertEqual(p["portal_life"],life+1)
                    self.assertFalse(p["dodge"] or p["hook_until"] or p.get("legend_until"))
                    if slot!="dash":
                        self.assertAlmostEqual(p["cd"][slot],self.now-.8-(.55 if key=="king" else 0)+15)

    def test_base_camps_with_saved_zones(self):
        zones = harbor.model_zones.load()
        for scale in (80,100,125):
            chart = harbor.model_chart({"scale":scale},zones,ffa=True)
            for i,camp in enumerate(chart.camps[-4:]):
                with self.subTest(scale=scale,camp=camp["id"]):
                    east, south = i%2, i>=2
                    def at(x,y):
                        return point(chart,1284-x if east else x,y)
                    start = chart.ports[(0,1,3,2)[i]]
                    self.assertLess(math.dist(start,at(230,1046 if south else 166)),.001)
                    self.assertGreater(math.dist(start,camp["center"]),camp["aggro"])
                    deck = at(230,1190) if south else at(227,29)
                    self.assertFalse(chart.gate_nav.clear(start,deck))
                    self.assertTrue(chart.nav.clear(start,deck))
                    for spawn in camp["spawns"]:
                        self.assertTrue(chart.gate_nav.clear(start,spawn))
                    for x,y in [(83,995 if south else 212),(118,949 if south else 166),
                                (118,1071 if south else 288)]:
                        self.assertFalse(chart.nav.walk(*at(x,y)))
                        self.assertFalse(chart.nav.clear(camp["center"],at(x,y)))
                    # The former stair walls must not leave invisible obstacles.
                    row = 1003 if south else 166
                    self.assertTrue(chart.nav.clear(at(166,row),at(296,row)))

    def test_ship_gates_follow_the_ffa_stair_openings(self):
        zones = harbor.model_zones.load()
        for values in ({}, {"width":75,"run":75}, {"width":135,"run":145}):
            c = harbor.model_chart(values,zones,ffa=True)
            free = harbor.model_chart(values,zones)
            self.assertEqual(free.starts,free.ports)
            self.assertEqual(free.gates,[])
            self.assertIs(free.gate_nav,free.nav)
            self.assertEqual(len(c.gates),4)
            for deck,diamond in zip(c.starts,c.ports):
                with self.subTest(settings=values,deck=deck):
                    a,b = min(c.gates,key=lambda gate: math.dist(deck,gate[0]))
                    self.assertAlmostEqual((a[0]+b[0])/2,deck[0],places=2)
                    self.assertEqual(a[1],b[1])
                    self.assertTrue(c.nav.clear(deck,diamond))
                    self.assertFalse(c.gate_nav.clear(deck,diamond))
                    self.assertTrue(free.nav.clear(deck,diamond))
                    for t in (.35,.5,.65):
                        x = a[0]+(b[0]-a[0])*t
                        before,after = (x,a[1]-30),(x,a[1]+30)
                        self.assertTrue(c.nav.clear(before,after))
                        self.assertFalse(c.gate_nav.clear(before,after))
                        self.assertFalse(c.gate_nav.clear(after,before))

    def test_watch_formations(self):
        for scale in (80,100,125):
            chart = harbor.model_chart({"scale":scale})
            self.assertEqual([len(c["groups"]) for c in chart.camps], [1]*4+[2]*8+[1]*4)
            self.assertEqual([c["center"] for c in chart.camps[:4]], chart.model["rings"])
            guards = {}
            homes = set()
            for u in harbor.inhabitants(chart.camps):
                p = u["home"]
                self.assertNotIn(p,homes)
                homes.add(p)
                x,y = u["guard"]
                clan = ("jade","frost","ember","amethyst")[2*(y>chart.size/2)+(x>chart.size/2)]
                self.assertEqual(u["camp"]["clan"],clan)
                guards.setdefault(u["guard"],[]).append(u["npc"])
                self.assertTrue(chart.nav.walk(*p))
                self.assertTrue(chart.nav.clear(p,u["guard"]))
                a = u["rest_angle"]
                if u["camp"]["id"].endswith("-coast"):
                    self.assertAlmostEqual(math.cos(a),1 if x<chart.size/2 else -1)
                if u["camp"]["id"].endswith("-ridge"):
                    self.assertAlmostEqual(y,point(chart,642,179 if y<chart.size/2 else 1019)[1],places=3)
                depth = (p[0]-x)*math.cos(a)+(p[1]-y)*math.sin(a)
                self.assertEqual(depth>0,u["npc"]=="swabbie")
            self.assertEqual(len(guards),24)
            for camp in chart.camps[:12]:
                for group in camp["groups"]:
                    self.assertEqual(guards[group["center"]],["swabbie"]*2+["gunner"]*3)
            for camp in chart.camps[12:]:
                self.assertEqual(guards[camp["center"]],["gunner","swabbie","gunner"])
            for camp in chart.camps[4:12]:
                a,b = camp["groups"]
                self.assertGreater(math.dist(a["center"],b["center"]),camp["aggro"])
                for start in (0,5):
                    pack = camp["spawns"][start:start+5]
                    gaps = [math.dist(p,q)/chart.model["k"]
                            for i,p in enumerate(pack) for q in pack[i+1:]]
                    self.assertGreater(min(gaps),18)
                    self.assertLess(max(gaps),50)

    def test_monster_assist_on_ranged_hit(self):
        sim,p=self.room["battle"],self.actor
        sim.now=self.now
        victim=sim.units[0]
        pack=[v for v in sim.units if v["guard"]==victim["guard"]]
        other=[v for v in sim.units if v["guard"]!=victim["guard"]]
        x,y=victim["guard"]
        self.game.move(p,(x+550,y))
        p.update(safe=0)
        # One unrelated neighbour can hear the hit, another only the
        # neighbour. Assistance must not chain through the whole camp.
        other[0].update(x=victim["x"]+50,y=victim["y"])
        other[1].update(x=victim["x"]+210,y=victim["y"])
        with patch.object(server,"clear_shot",return_value=True):
            sim.hit(p,victim,1,"s",0)
        for v in pack+[other[0]]:
            self.assertEqual(v["quarry"],p["id"])
            self.assertGreater(v["alert"],self.now)
        self.assertFalse(any(v.get("alert",0)>self.now for v in other[1:]))
        sim.npcs(.05)
        for v in pack:self.assertNotEqual(v["state"],"idle")

    def test_two_players_at_one_potion(self):
        sim,p=self.room["battle"],self.actor
        other=server.new_player(self.room,"other","Other",(0,0),look="siren")
        self.game.add_player(other)
        self.room["players"][other["id"]]=other
        self.game.move(other,server.position(p))
        sim.coins.append(dict(x=p["x"],y=p["y"],at=self.now,potion=True,expires=self.now+7))
        sim.tick(.05,self.now)
        self.assertEqual(sum(player["potion"] for player in (p,other)),1)
        self.assertFalse(any(c.get("potion") for c in sim.coins))

    def test_only_ground_potions_expire_after_seven_seconds(self):
        g,p,sim=self.game,self.actor,self.room["battle"]
        first,second=sim.units[:2]
        with patch.object(harbor,"random",return_value=0):
            g.reward(p,first,self.now)
            g.reward(p,second,self.now)
        g.move(p,server.position(first))
        with patch.object(sim,"npcs"):
            sim.tick(.05,self.now)
            self.assertTrue(p["potion"])
            sim.tick(.05,self.now+6.99)
            self.assertEqual(len([s for s in sim.snapshot()["coins"] if s[2]==3]),1)
            sim.tick(.01,self.now+7)
        self.assertFalse(any(c.get("potion") for c in sim.coins))
        self.assertTrue(g.ship(p,self.now+7)["potion"])

    def test_monster_potion_is_stored_once_and_consumed_manually(self):
        g,p,sim=self.game,self.actor,self.room["battle"]
        sim.now=self.now
        first,second,third=sim.units[:3]
        with patch.object(harbor,"random",return_value=1/13):
            g.reward(p,first,self.now)
        self.assertFalse(any(c.get("potion") for c in sim.coins))
        with patch.object(harbor,"random",return_value=1/13-.00001):
            g.reward(p,second,self.now)
            g.reward(p,second,self.now)
            g.reward(p,third,self.now)
        drops=[c for c in sim.coins if c.get("potion")]
        self.assertEqual(len(drops),2)
        self.assertEqual(len([s for s in sim.snapshot()["coins"] if s[2]==3]),2)
        p["hp"]=cap=server.heroes.cap(p)
        use=dict(action="potion",voyage=g.revision,life=p.get("life",0))
        with patch.object(sim,"npcs"),patch.object(sim,"emit",wraps=sim.emit) as sound:
            for drop in drops:
                g.move(p,server.position(drop))
                sim.tick(.05,self.now)
            self.assertTrue(g.ship(p,self.now)["potion"])
            self.assertEqual(p["hp"],cap)
            self.assertEqual(sum(call.kwargs.get("stored",False) for call in sound.call_args_list),1)
            self.assertEqual(len([s for s in sim.snapshot()["coins"] if s[2]==3]),1)
            g.interact(p,use,self.now)
            self.assertTrue(p["potion"])
            p["hp"]=cap-70
            g.interact(p,dict(use,life=use["life"]+1),self.now)
            self.assertEqual(p["hp"],cap-70)
            g.interact(p,use,self.now)
            g.interact(p,use,self.now)
            self.assertFalse(p["potion"])
            self.assertEqual(p["hp"],cap-20)
            sim.tick(.05,self.now+.05)
            self.assertTrue(p["potion"])
            g.interact(p,use,self.now+.05)
            self.assertEqual(p["hp"],cap)
            self.assertFalse(p["potion"])

    def test_monster_combat(self):
        self.game.change_model({"monsters":True})
        battle = self.room["battle"]
        self.assertEqual(len(battle.units),112)
        u = max(battle.units[:5],key=lambda actor:actor["x"])
        self.game.move(self.actor,(u["x"]+180,u["y"]))
        self.actor.update(safe=0)
        initial = u["hp"]
        battle.cast(self.actor,"s",math.pi)
        for _ in range(40):
            self.now += .016
            server.update_match(self.room,.016,self.now)
        self.assertLess(u["hp"],initial)
        self.assertTrue(self.chart.nav.walk(u["x"],u["y"]))
        self.game.change_model({"monsters":False})
        self.assertEqual(battle.units,[])
