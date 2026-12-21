"""Run with python -B -m unittest test_heroes. No accounts or sockets."""
from unittest import TestCase
from unittest.mock import patch
import asyncio
import json
import math
import heroes
import server


class BelowDeck(TestCase):
    def test_cabin_seats_and_hook_lane(self):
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
                    else:p.update(x=x,y=y-80)
                    self.assertFalse(any(server.circle_hits(p["x"],p["y"],20,box)
                                         for box in server.range_cover(room)))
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
            self.assertEqual(len(server.HUB_SEATS),8)
            for x,y in server.HUB_SPAWNS:
                self.assertFalse(any(server.circle_hits(x,y,21,box) for box in server.range_cover(room)))
            sim=heroes.Arena(server,room,True)
            wall=server.RANGE_COVER[-1]
            self.assertTrue(sim.blocked(wall[0],202,7))
            self.assertLess(wall[0]-heroes.TRAINING_ORBS[0][0]+80,heroes.HOOK_RANGE)
        asyncio.run(run())

    def test_shared_lobby_and_private_matches(self):
        async def run():
            async def join(i):
                session=dict(id=None,account=f"guest{i}")
                await server.on_hello(session,None,dict(look="hex",special="hand",
                    heroProtocol=server.HERO_PROTOCOL),"localhost")
                self.assertEqual(session["room"],server.HUB_CODE)
                return session["id"]

            ids=[await join(i) for i in range(14)]
            hub=server.below_deck()
            now=server.time.monotonic()
            server.update_match(hub,.05,now)
            hub.update(invite=now+20,ready=set(ids[:3]),proposal="dm")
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
        for x,y,vertical in server.DM_PLATS:
            for dx,dy in [(145,0),(-145,0),(0,158),(0,-158)]:
                with self.subTest(center=(x,y),direction=(dx,dy)):
                    entry=(x+dx,y+dy)
                    self.assertTrue(vertical)
                    open_side=bool(dy)
                    self.assertEqual(server.deck_clear(self.room,entry,(x,y),server.RADIUS),open_side)
                    self.assertEqual(server.navigation.clear(entry,(x,y)),open_side)
                    self.assertEqual(server.clear_shot(self.room,entry,(x,y)),open_side)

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
        self.now=2000.
        clock=patch.object(server.time,"monotonic",lambda:self.now)
        clock.start()
        self.addCleanup(clock.stop)
        self.room=server.fresh_room()
        self.room["bot_limit"]=4
        for i,key in enumerate(list(heroes.KITS)[:4]):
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
            p.update(x=1100+80*i,y=1220,safe=0)

    def advance(self,n=1):
        for _ in range(n):
            self.now+=.05
            self.sim.tick(.05,self.now)

    def test_storm_crew(self):
        p=self.wick
        for key,duration,move,loss in [("jarl",6,1,26),("jet",1,2.35,40),("astra",2,1.55,0)]:
            p.update(look=key)
            heroes.reset(p)
            self.sim.cast(p,"e",0)
            self.assertEqual(heroes.public(p,self.now)["storm"],duration)
            self.assertEqual(heroes.movement(p,self.now),move)
            server.hurt_player(self.room,p,self.rook,40)
            self.assertEqual(p["hp"],116-loss)
            self.now+=duration
            self.sim.now=self.now
            self.assertEqual(heroes.movement(p,self.now),1)
            server.hurt_player(self.room,p,self.rook,40)
            self.assertEqual(p["hp"],76-loss)

    def test_claws(self):
        p=self.wick
        p.update(look="echo")
        heroes.reset(p)
        p.update(level=12,weapon=3)
        self.sim.cast(p,"a",0)
        self.sim.cast(p,"e",0)
        self.assertEqual(heroes.public(p,self.now)["storm"],10)
        before=self.rook["hp"]
        for slot in ("a","q","r","2"):self.sim.cast(p,slot,0)
        self.assertEqual(self.rook["hp"],before-20)
        self.assertEqual(p["weapon"],3)
        self.assertFalse(self.sim.shots or self.sim.blades)
        for slot in ("q","blade"):
            self.assertFalse(self.sim.hit(self.rook,p,12,slot,0))
        self.assertEqual(p["hp"],heroes.cap(p))
        self.sim.hit(self.rook,p,13,"a",0)
        self.assertEqual(p["hp"],heroes.cap(p)-13)
        self.sim.now+=10
        self.sim.cast(p,"a",0)
        self.assertEqual(self.sim.shots[0]["slot"],"arc")
        self.assertTrue(self.sim.hit(self.rook,p,12,"blade",0))

    def test_flight_and_landing(self):
        p=self.wick
        p.update(look="astra",x=135,y=1220)
        heroes.reset(p)
        self.sim.cast(p,"e",0)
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
        self.sim.cast(p,"e",0)
        self.advance(6)
        asyncio.run(server.on_state(self.room,p,dict(x=1400,y=200)))
        self.assertFalse(server.outside_hull(*heroes.pos(p),20))

    def test_volley_animation_ids(self):
        p=self.wick
        p.update(level=8,weapon=2)
        with patch.object(self.sim,"emit") as emit:
            self.sim.cast(p,"a",0)
            event=emit.call_args.kwargs
        ids=[shot["id"] for shot in self.sim.shots if shot["p"] is p]
        self.assertEqual(len(ids),len(heroes.SHELL_SPREAD))
        self.assertEqual(ids,list(range(event["firstShot"],event["firstShot"]+event["pellets"])))

    def test_playable_roster(self):
        expected={"wick","rook","hex","pearl","brine","dredge","jarl","jet","astra","echo","riptide","tick"}
        self.assertEqual(set(server.LOOKS),{"hex","jet","riptide","brine"})
        self.assertEqual(set(heroes.KITS),expected)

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
            self.sim.cast(p,"e",math.pi/2)
            for i in (45,30,15,0):
                self.assertEqual(heroes.pos(p),(1100+i*4,1210+i%30))
                self.sim.cast(p,"e",math.pi)
                self.advance(2)
            self.advance(4)
            self.sim.cast(p,"e",0)
            hops=[call.kwargs["n"] for call in send.call_args_list if call.args[0]=="rewind"]
            self.assertEqual(hops,[0,1,2,3])
            self.assertIsNone(p["rewind"])
            self.assertEqual((p["hp"],p["shield"],p["level"],p["weapon"]),(96,7,8,2))

    def test_tick_lower_hp_and_repaired_cover(self):
        p=self.record_tick()
        p["hp"]=116
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x<1120):
            self.sim.cast(p,"e",0)
            self.advance(8)
        self.assertEqual(heroes.pos(p),(1120,1215))
        self.assertEqual(p["hp"],96)

    def test_tick_new_life_and_interrupt(self):
        p=self.record_tick()
        self.sim.cast(p,"e",0)
        p.update(alive=False,hp=0)
        self.advance(4)
        self.assertIsNone(p["rewind"])
        self.assertFalse(p["timeline"])
        p.update(alive=True,hp=116,cd={},root=0,x=900)
        self.advance(12)
        self.sim.cast(p,"e",0)
        self.assertNotIn("e",p["cd"])
        self.assertGreater(heroes.public(p,self.now)["cds"][2],2)
        self.assertEqual(p["x"],900)

    def shark_duel(self):
        p,v=self.hex,self.wick
        p.update(look="riptide",x=1100,y=1220)
        heroes.reset(p)
        v.update(x=1300,y=1220)
        self.rook.update(y=850)
        self.pearl.update(y=1600)
        return p,v

    def test_fang_and_saltbite(self):
        p,v=self.shark_duel()
        p["level"]=15
        self.sim.cast(p,"3",0)
        self.sim.cast(p,"a",0)
        self.advance(6)
        self.assertEqual(v["hp"],112-23)
        self.sim.cast(p,"a",0)
        self.assertEqual(len(self.sim.shots),0)
        self.assertEqual(p["weapon"],1)
        self.sim.cast(p,"e",0)
        self.advance(7)
        self.assertEqual(v["hp"],112-23-6-8)
        self.assertGreater(v["air"],self.now)
        self.assertFalse(self.sim.salt)

    def test_fang_expires_without_tracking(self):
        p,v=self.shark_duel()
        v["y"]+=60
        self.sim.cast(p,"a",0)
        self.advance(19)
        self.assertFalse(self.sim.shots)
        self.assertEqual(v["hp"],112)

    def test_saltbite_needs_a_different_hit_before_expiry(self):
        p,v=self.shark_duel()
        self.sim.cast(p,"a",0)
        self.advance(31)
        self.sim.cast(p,"a",0)
        self.advance(7)
        self.assertEqual(v["hp"],112-46)
        self.advance(61)
        self.assertFalse(self.sim.salt)
        self.sim.cast(p,"e",0)
        self.advance(7)
        self.assertEqual(v["hp"],112-46-6)

    def test_body_overlap_at_spell_edge(self):
        p,v=self.shark_duel()
        self.sim.cast(p,"r",0,200)
        zone=self.sim.zones[-1]
        v.update(x=zone["x"]+zone["r"]+23)
        self.rook.update(x=zone["x"],y=zone["y"]+zone["r"]+25)
        before=self.rook["hp"]
        self.advance(24)
        self.assertEqual(v["hp"],112-46)
        self.assertEqual(self.rook["hp"],before)

    def test_lane_and_fan_edges(self):
        self.assertTrue(heroes.duels.touches_lane(100,80,540,57))
        self.assertFalse(heroes.duels.touches_lane(560,77,540,57))
        self.assertTrue(heroes.duels.touches_fan(50,90,145))
        self.assertFalse(heroes.duels.touches_fan(-10,0,145))

    def test_undertow_arm_and_auto_release(self):
        p,v=self.shark_duel()
        self.sim.cast(p,"m",0,200)
        self.advance(5)
        self.assertFalse(heroes.public(p,self.now)["pull"])
        self.sim.cast(p,"m",0,200)
        self.advance(5)
        self.assertGreater(heroes.public(p,self.now)["pull"],0)
        self.advance(20)
        self.assertEqual(v["hp"],112)
        self.advance(3)
        self.assertEqual(v["hp"],103)
        self.assertFalse(heroes.public(p,self.now)["pull"])

    def test_maw_can_be_dodged(self):
        p,v=self.shark_duel()
        self.sim.cast(p,"r",0,200)
        self.advance(19)
        self.assertEqual(v["hp"],112)
        v["dodge"]=True
        self.advance(4)
        self.assertEqual(v["hp"],112)
        self.sim.cast(p,"r",0,200)
        self.assertFalse(self.sim.zones)

    def test_pull_recast_and_bite(self):
        p,v=self.shark_duel()
        self.sim.cast(p,"m",0,280)
        self.advance(5)
        self.sim.cast(p,"r",0,280)
        self.advance(10)
        self.sim.cast(p,"m",math.pi,15)
        self.advance(6)
        self.assertAlmostEqual(v["x"],1374)
        self.assertEqual(v["hp"],103)
        self.advance(6)
        self.assertEqual(v["hp"],49)
        self.assertFalse(self.sim.zones)

    def test_breakwater_front_and_back(self):
        p,v=self.shark_duel()
        v["x"]=1210
        self.sim.cast(p,"q",0)
        self.sim.projectile(v,math.pi,"a",20,500,700,5)
        self.advance(4)
        self.assertTrue(self.sim.zones[0]["charged"])
        self.assertEqual(p["hp"],110)
        self.advance(7)
        self.assertEqual(v["hp"],80)
        self.assertAlmostEqual(v["x"],1288)
        self.sim.projectile(self.pearl,0,"a",20,500,700,5)
        self.sim.shots[-1].update(x=1010,y=1220)
        p["cd"].clear()
        self.sim.cast(p,"q",0)
        self.advance(4)
        self.assertEqual(p["hp"],90)

    def test_maw_respects_cover(self):
        p,v=self.shark_duel()
        v["x"]=1250
        with patch.object(self.sim,"blocked",lambda x,y,r:1190<x<1210):
            self.sim.cast(p,"r",0,155)
            self.assertLessEqual(self.sim.zones[0]["x"],1190)
            self.advance(23)
            self.assertEqual(v["hp"],112)

    def test_tidal_wall(self):
        self.hex.update(look="riptide",x=1100)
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
        self.hex.update(look="riptide",x=2750,y=500)
        self.wick.update(x=2970,y=500)
        self.rook.update(x=2970,y=400)
        self.pearl.update(x=2970,y=600,a=math.pi,wall_end=self.now+2)
        sim=heroes.Arena(server,self.room,True)
        sim.now=self.now
        sim.units=[self.wick,self.rook,self.pearl]
        sim.cast(self.hex,"e",0)
        z=sim.zones[0]
        sim.now+=.4
        sim.update_zone(z,.4)
        self.assertFalse(self.wick["air"])  # behind the range post
        self.assertGreater(self.rook["air"],sim.now)
        self.assertFalse(self.pearl["air"])  # facing the wave with shield raised
        self.assertNotEqual(z["lanes"],(1<<heroes.WAVE_LANES)-1)

    def test_knife(self):
        self.sim.cast(self.wick,"q",0)
        self.assertEqual(self.rook["hp"],0)
        self.assertEqual(self.wick["cd"]["q"],self.now+1)

    def test_saber(self):
        heroes.award(self.room,self.wick,heroes.XP[10])
        for p,a in zip((self.rook,self.hex,self.pearl),(-.24,0,.24)):
            p.update(x=1100+230*heroes.cos(a),y=1220+230*heroes.sin(a))
        self.sim.cast(self.wick,"q",0)
        self.assertEqual(self.wick["cd"]["q"],self.now+1.5)
        self.advance(3)
        self.assertFalse(self.sim.shots)
        self.advance()
        self.assertEqual(len(self.sim.shots),3)
        self.advance(7)
        for p in (self.rook,self.hex,self.pearl):
            self.assertEqual(p["hp"],heroes.cap(p)-12)
        self.sim.cast(self.wick,"q",0)
        self.assertFalse(self.sim.shots)

    def test_saber_matches_knife_reach(self):
        heroes.award(self.room,self.wick,heroes.XP[10])
        self.hex.update(x=self.wick["x"]+105)
        self.sim.cast(self.wick,"q",0)
        self.assertFalse(self.rook["alive"])
        self.assertEqual(self.hex["hp"],heroes.cap(self.hex))

    def test_training(self):
        sim=heroes.Arena(server,self.room,True)
        p=self.wick
        self.assertEqual(p["level"],1)
        self.assertTrue(all(v["npc"] in heroes.KITS for v in sim.units))
        for i,(x,y) in enumerate(heroes.TRAINING_ORBS,1):
            n=1+i*2
            p.update(x=x,y=y)
            sim.tick(.05,self.now)
            sim.tick(.05,self.now+.05)
            self.assertEqual(p["level"],n)
            self.assertEqual(p["xp"],heroes.XP[n-1])
        self.assertFalse(sim.snapshot()["orbs"])
        self.now+=4
        sim.tick(.05,self.now)
        self.assertEqual(sim.snapshot()["orbs"],heroes.TRAINING_ORBS)
        self.assertEqual(p["level"],15)
        for level in [*range(14,0,-1),1]:
            p.update(x=heroes.TRAP[0],y=heroes.TRAP[1])
            self.now+=.4
            sim.tick(.05,self.now)
            self.assertEqual(p["level"],level)
            self.assertGreater(heroes.dist(heroes.pos(p),heroes.TRAP),43)
            self.assertEqual(p["weapon"],heroes.best(p))

    def test_refit_range(self):
        self.room["refit"]=True
        sim=heroes.Arena(server,self.room,True)
        p=self.wick
        p.update(x=4120,y=315,level=3)
        sim.cast(p,"reset",0)
        self.assertEqual(p["level"],3)
        p.update(level=1)
        self.assertNotIn("reset",sim.snapshot())
        wall=server.REFIT_COVER[-1]
        self.assertTrue(sim.blocked(wall[0],202,7))
        self.assertLess(wall[0]-heroes.REFIT_ORBS[0][0]+80,heroes.HOOK_RANGE)
        for i,(x,y) in enumerate(heroes.REFIT_ORBS,1):
            p.update(x=x,y=y)
            sim.train(p)
            self.assertEqual(p["level"],1+2*i)
        self.assertEqual(p["level"],15)
        for expected in [13,11,9,7,5,3,1,1]:
            sim.now+=.4
            x,y=heroes.REFIT_TRAP
            p.update(x=x,y=y,hp=1)
            sim.train(p)
            self.assertEqual((p["x"],p["y"],p["level"],p["hp"]),(x,y+105,expected,heroes.cap(p)))
            self.assertEqual(p["xp"],heroes.XP[expected-1])
            self.assertEqual(p["weapon"],heroes.best(p))

    def test_hook_escape(self):
        self.sim.cast(self.hex,"e",0,0)
        self.advance()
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
        self.sim.cast(self.pearl,"e",0)
        self.assertGreater(self.pearl["hidden"],self.now)
        self.sim.cast(self.pearl,"a",0)
        self.assertEqual(len(self.sim.shots),2)
        self.assertFalse(self.pearl["hidden"])
        self.sim.cast(self.pearl,"e",0)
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

    def test_shotgun(self):
        for level in (8,9,10):
            self.wick.update(level=level,weapon=2,cd={})
            self.sim.shots=[]
            self.sim.cast(self.wick,"a",0)
            self.sim.cast(self.wick,"a",0)
            self.assertEqual(self.wick["cd"]["a"],self.now+(.49 if level==10 else .7))
            self.assertEqual([b["a"] for b in self.sim.shots],[-.17,-.085,0,.085,.17])
            for b in self.sim.shots:
                self.assertEqual((b["speed"],b["left"],b["damage"],b["r"]),(850,850,16,5))

    def test_shell_distance(self):
        sim=heroes.Arena(server,self.room,True)
        p=self.wick
        p.update(level=8,weapon=2,x=3000,y=320)
        for distance,damage in [(70,80),(850,16),(930,0)]:
            target=sim.units[0]
            target.update(x=p["x"]+distance,y=p["y"],hp=100)
            p["cd"].clear()
            sim.shots.clear()
            sim.cast(p,"a",0)
            for b in sim.shots:self.assertFalse(sim.advance(b,1))
            self.assertEqual(target["hp"],100-damage)

    def test_training_combat(self):
        sim=heroes.Arena(server,self.room,True)
        sim.now=self.now
        p=self.wick
        bot,other,*_=sim.units
        self.assertTrue(bot["bot"])
        p.update(x=bot["x"]-90,y=bot["y"],level=14,shield=0)
        with patch.object(server,"broadcast") as send:
            sim.cast(p,"q",0)
            self.assertFalse(bot["alive"])
            self.assertEqual(p["shield"],8)
            sim.hit(p,other,200,"a",0)
            events=[call.args[1] for call in send.call_args_list if call.args[1].get("kind")=="trainingKill"]
            self.assertEqual([(m["streak"],m["combo"]) for m in events],[(1,1),(2,2)])
        self.assertEqual(p["frags"],0)
        bot.update(root=self.now+8,stun_end=self.now+8,brine=self.now+8)
        sim.tick(.05,self.now+3.1)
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
        self.assertAlmostEqual(heroes.dist(after,heroes.pos(bot)),118*.05*.63)

    def test_saber_unlock_survives_loss_and_later_upgrades(self):
        p=self.wick
        p.update(level=10,peak=10,xp=heroes.XP[10]-1)
        heroes.award(self.room,p,1)
        heroes.lose(p)
        self.assertEqual(p["level"],10)
        self.assertTrue(heroes.public(p,self.now)["saber"])
        self.sim.cast(p,"q",0)
        self.assertEqual(len(self.sim.blades),1)
        heroes.award(self.room,p,4000)
        self.assertTrue(heroes.has_saber(p))
        heroes.reset(p)
        self.assertFalse(heroes.has_saber(p))

    def duel(self,key):
        p,v=self.shark_duel()
        p.update(look=key)
        heroes.reset(p)
        return p,v

    def test_jet_single_star(self):
        p,v=self.duel("jet")
        p.update(level=8)
        self.sim.cast(p,"dash",0)
        self.advance(4)
        self.sim.cast(p,"2",0)
        self.sim.cast(p,"a",0)
        self.sim.cast(p,"a",0)
        self.assertEqual(len(self.sim.shots),1)
        self.assertEqual(self.sim.shots[0]["damage"],30)
        self.assertFalse(p["wind_end"])
        self.assertEqual(p["weapon"],1)

    def test_crosswind_and_tempest(self):
        p,v=self.duel("jet")
        self.sim.cast(p,"m",0)
        self.advance(28)
        self.assertEqual(v["hp"],112-26)
        self.sim.cast(p,"r",0)
        self.advance(11)
        self.assertEqual(v["hp"],86)
        self.advance(14)
        self.assertEqual(v["hp"],41)

    def test_seal_combo_and_blink(self):
        p,v=self.duel("hex")
        p["hp"]=70
        self.sim.cast(p,"a",0)
        self.advance(7)
        self.sim.cast(p,"m",0,200)
        self.advance(10)
        self.sim.cast(p,"m",0,45)
        self.advance(6)
        self.assertEqual(v["hp"],112-22-17-9)
        self.assertEqual(p["hp"],76)
        self.assertGreater(v["root"],self.now)
        with patch.object(self.sim,"rewind_clear",lambda x,y:x<1200):
            self.sim.cast(p,"q",0)
        self.assertTrue(1180<p["x"]<1200)

    def test_eclipse_ring_then_center(self):
        p,v=self.duel("hex")
        self.sim.cast(p,"r",0,60)
        self.advance(17)
        self.assertEqual(v["hp"],94)
        v["x"]=1160
        self.advance(11)
        self.assertEqual(v["hp"],52)

    def test_shiver_combo_and_armor(self):
        p,v=self.duel("brine")
        self.sim.cast(p,"m",0)
        self.advance(12)
        self.assertGreater(v["brine"],self.now)
        self.sim.cast(p,"a",0)
        self.advance(6)
        self.assertEqual(v["hp"],112-15-23-10)
        self.assertGreater(v["stun_end"],self.now)
        self.sim.cast(p,"q",0)
        server.hurt_player(self.room,p,v,14)
        self.assertEqual((p["hp"],p["ice_guard"]),(110,4))
        self.advance(24)
        server.hurt_player(self.room,p,v,10)
        self.assertEqual(p["hp"],100)

    def test_roster_lock(self):
        room=server.fresh_room()
        session=dict(id=None,account="guest")
        asyncio.run(server.on_hello(session,None,dict(look="wick",special="hand",
                    heroProtocol=server.HERO_PROTOCOL),"localhost"))
        self.assertIsNone(session["id"])
        for i in range(10):
            p=server.new_player(room,str(i),"Bot",(0,0))
            room["players"][str(i)]=p
            self.assertIn(p["look"],server.LOOKS)
        sim=heroes.Arena(server,room,True)
        for _ in range(6):
            for bot in sim.units:
                self.assertIn(bot["look"],server.LOOKS)
                bot.update(hp=0,return_at=0)
            sim.npcs(.05)

    def test_training_patrol(self):
        sim=heroes.Arena(server,self.room,True)
        self.assertEqual(len(sim.units),5)
        for x,y,w,h in server.RANGE_COVER:
            self.assertTrue(sim.blocked(x+w/2,y+h/2,7))
        for dx in (0,-105):
            self.assertFalse(sim.blocked(heroes.TRAP[0]+dx,heroes.TRAP[1],20))
        paths=[[] for v in sim.units]
        for i in range(540):
            sim.tick(.05,self.now+i*.05)
            for path,v in zip(paths,sim.units):
                if path:self.assertLessEqual(heroes.dist(path[-1],heroes.pos(v)),.05*(118+17*v["lane"])+.01)
                path.append(heroes.pos(v))
        for i,path in enumerate(paths):
            x,y=zip(*path)
            self.assertGreater(max(x)-min(x),350 if i==1 else 650)
            self.assertGreater(max(y)-min(y),50)

    def test_new_classes(self):
        for key in ("brine","dredge"):
            self.wick.update(look=key)
            heroes.reset(self.wick)
            self.sim.cast(self.wick,"e",0,80)
            if key=="brine":self.assertTrue(self.sim.zones)
            else:self.assertLess(self.rook["hp"],136)

    def test_sniper_pierces_cover(self):
        self.wick.update(x=1190,y=server.DM_TIMBER[0][1]+9,level=1)
        self.rook.update(x=1430,y=server.DM_TIMBER[0][1]+9,shield=25)
        self.assertFalse(server.clear_shot(self.room,heroes.pos(self.wick),heroes.pos(self.rook)))
        self.sim.cast(self.wick,"r",0)
        self.assertEqual(self.wick["cd"]["r"],self.now+1.55)
        self.assertTrue(self.rook["alive"])
        self.advance(5)
        self.assertEqual(self.rook["hp"],11)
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
                self.advance(8)
                self.assertEqual(self.room["cargo"][0],hp)
        self.assertEqual(self.wick["xp"],0)
        self.assertEqual(len(self.sim.coins),1)
        self.rook.update(x=self.sim.coins[0]["x"],y=self.sim.coins[0]["y"])
        self.advance(2)
        self.assertEqual(self.rook["xp"],20)
        self.assertFalse(self.sim.coins)

    def test_melee_breaks_cargo(self):
        for i,level in enumerate((1,11)):
            x,y,w,h=server.CARGO[i]
            self.wick.update(x=x+w+65,y=y+h/2,level=level,cd={})
            self.sim.cast(self.wick,"q",3.14159)
            self.assertEqual(self.room["cargo"][i],0)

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
        self.sim.cast(self.rook,"e",0)
        self.sim.cast(self.rook,"a",0)
        self.assertLess(self.rook["cd"]["a"]-self.now,.2)
        self.advance(3)
        self.assertGreater(self.rook["hp"],60)

    def test_progression_and_passives(self):
        p=self.wick
        for level,threshold in enumerate(heroes.XP,1):
            heroes.award(self.room,p,threshold-p["xp"])
            self.assertEqual(p["level"],level)
            self.assertEqual(p["weapon"],3 if level>=12 else 2 if level>=8 else 1)
            h=heroes.public(p,self.now)
            self.assertAlmostEqual(h["move"],1.2 if level>=13 else 1.16 if level>=7 else 1.13 if level>=5 else 1.08 if level>=4 else 1)
            self.assertEqual(h["hookMax"],7.5)
            self.assertEqual(h["hookRange"],780)
            self.assertEqual(h["hookSpeed"],1400 if level==15 else 1120)
            self.assertEqual(h["saber"],level>=11)
            if level<3:
                self.assertEqual(heroes.spec(p,"a")[:2],(20,.23 if level==2 else .34))
            self.assertEqual(h["dashMax"],1.25 if level>=9 else 2)
            self.assertEqual(heroes.spec(p,"r"),(150,1.55,1275))
            self.assertEqual(heroes.spec(p,"q")[1],1.5 if level>=11 else 1)
            if level>=3:
                self.assertEqual(heroes.spec(dict(p,weapon=1),"a")[:2],(15,.09 if level>=6 else .11))
                self.assertEqual(heroes.spec(dict(p,weapon=2),"a")[:2],(16,.49 if level>=10 else .7))
        self.sim.cast(p,"q",0)
        self.assertEqual(p["shield"],8)
        self.sim.cast(p,"dash",0)
        self.assertAlmostEqual(p["dashes"][0]-self.now,1.25)

    def test_arc_chain(self):
        p=self.wick
        p.update(level=12,weapon=3)
        self.sim.cast(p,"a",0)
        self.assertEqual(p["cd"]["a"],self.now+.59)
        shot=self.sim.shots[0]
        self.assertEqual(shot["speed"],690)
        self.assertGreater(shot["left"],690*1.32)
        self.advance(3)
        self.assertEqual(self.rook["hp"],136-58)
        self.assertEqual(self.hex["hp"],110-26)
        self.assertEqual(self.pearl["hp"],122)

    def test_drop_expires_or_awards_xp(self):
        self.sim.coins=[]
        self.rook.update(level=3,xp=120)
        self.sim.cast(self.wick,"q",0)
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
        self.assertEqual((p["level"],p["xp"]),(3,120))
        sim.cast(p,"reset",0)
        self.assertEqual(p["level"],3)
        p.update(level=13,x=4120,y=315)
        sim.hit(p,dict(npc="dummy",hp=1,x=3950,y=315),15,"a",0)
        self.assertEqual(p["shield"],0)
        p.update(level=14)
        sim.hit(p,dict(npc="dummy",hp=1,x=3950,y=315),15,"a",0)
        self.assertEqual(p["shield"],8)
        sim.cast(p,"reset",0)
        self.assertNotIn("reset",sim.snapshot())
        self.assertEqual((p["level"],p["shield"]),(14,8))

    def test_vortex(self):
        self.sim.cast(self.hex,"e",0,0)
        self.advance(4)
        self.assertGreater(self.rook["x"],1180)
        self.assertLess(self.pearl["x"],1340)

    def test_placements(self):
        self.assertTrue(all(server.walkable(*spot) for spot in server.DM_SPAWNS))
        self.assertTrue(all(server.walkable(*spot) for spot in server.DM_CENTERS))
        self.assertEqual(len(server.CARGO),6)
        self.assertTrue(set(server.LOOKS)<=set(heroes.KITS))

    def test_higher_level_bonus(self):
        self.rook.update(level=4)
        self.sim.cast(self.wick,"q",0)
        self.assertGreater(self.wick["xp"],70)

    def test_weapon_selection(self):
        self.sim.cast(self.wick,"3",0)
        self.assertEqual(self.wick["weapon"],1)
        heroes.award(self.room,self.wick,heroes.XP[7]-1)
        self.sim.cast(self.wick,"2",0)
        self.assertEqual(self.wick["weapon"],1)
        heroes.award(self.room,self.wick,1)
        self.assertEqual(self.wick["weapon"],2)
        self.sim.cast(self.wick,"1",0)
        heroes.award(self.room,self.wick,heroes.XP[11]-1-self.wick["xp"])
        self.sim.cast(self.wick,"3",0)
        self.assertEqual(self.wick["weapon"],1)
        heroes.award(self.room,self.wick,1)
        self.sim.cast(self.wick,"3",0)
        self.assertEqual(self.wick["weapon"],3)
        for group in (1,2,3):
            self.sim.cast(self.wick,str(group),0)
            self.assertEqual(self.wick["weapon"],group)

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
                for slot in "aqer":
                    p.update(level=1)
                    await send(p,slot)
                    self.assertGreater(p["cd"][slot],self.now)
                    self.now+=.5
        with patch.dict(server.rooms,{"test":self.room}):
            asyncio.run(play())
