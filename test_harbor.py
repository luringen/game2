import asyncio
import json
import unittest
from math import dist, sin, cos, pi
from locomotion import CREW, Neighbours, advance as advance_crew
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
        self.now=room["started"]+.1
        server.update_match(room,.05,self.now)

    def test_campaign_quick_start(self):
        looks=[p["look"] for p in self.room["players"].values()]
        with patch.object(server,"broadcast") as send:
            server.begin_match(self.room,"harbor",self.now)
        self.assertIsNotNone(send.call_args.args[1]["match"]["layout"])
        game=self.room["portgame"]
        self.assertEqual(self.room["phase"],"play")
        self.assertEqual(game.phase,"gate")
        self.assertTrue(game.locked)
        self.advance(20)
        self.assertEqual(game.phase,"islands")
        self.assertFalse(game.locked)
        self.assertEqual(looks,[p["look"] for p in game.players.values()])
        self.assertGreaterEqual(game.until-game.start,60)

    def test_loading_waits_for_current_players_and_resets_clock(self):
        for p in (self.a,self.b):
            p["session"]={"id":p["id"],"room":"test"}
        server.begin_match(self.room,"harbor",self.now)
        game=self.room["portgame"]
        self.assertEqual(game.phase,"loading")
        token=self.room["loading"]
        def loaded(player,key):
            msg=json.dumps(dict(t="assets_ready",token=key))
            asyncio.run(server.handle_message(player["session"],None,None,msg))
        with patch.dict(server.rooms,{"test":self.room}):
            for percent in (44,12,100):
                msg=json.dumps(dict(t="asset_progress",token=token,progress=percent))
                asyncio.run(server.handle_message(self.a["session"],None,None,msg))
            self.assertEqual(self.room["load_progress"][self.a["id"]],99)
            self.assertNotIn(self.a["id"],self.room["loaded"])
            loaded(self.a,token)
            loaded(self.b,"previous")
            self.now+=14
            server.update_match(self.room,.05,self.now)
            self.assertEqual(self.room["loaded"],self.room["players"].keys()-{self.b["id"]})
            self.assertEqual(self.room["loading"],token)
            loaded(self.b,token)
            server.update_match(self.room,.05,self.now)
            self.assertNotIn("loading",self.room)
            self.assertEqual(game.phase,"gate")
            self.assertEqual(game.until-self.now,20)
            self.advance(20)
            self.assertEqual(game.start,self.now)
            self.assertEqual(game.until-self.now,300)

    def test_party_invitation_and_lobby_only_visibility(self):
        hub=dict(self.room,phase="hub")
        invite=dict(action="invite",id=self.b["id"])
        join=dict(action="accept",id=self.a["id"])
        server.party_action(hub,self.b,join,self.now)
        self.assertFalse(self.b.get("party"))
        server.party_action(hub,self.a,invite,self.now)
        server.party_action(hub,self.b,join,self.now+31)
        self.assertFalse(self.b.get("party"))
        server.party_action(hub,self.a,invite,self.now+32)
        server.party_action(hub,self.b,join,self.now+33)
        self.assertIs(self.a["party"],self.b["party"])
        self.assertEqual(set(server.public_player(hub,self.b)["party"]),{self.a["id"],self.b["id"]})
        self.assertNotIn("party",server.public_player(self.room,self.b))
        server.party_action(hub,self.b,dict(action="leave"),self.now+34)
        self.assertFalse(self.a.get("party"))

    def test_server_diagonal_dash_and_bot_at_same_wall(self):
        x,y=harbor.offset(100,49)
        # From behind the raised east pier, aim beyond its front edge.
        start=(x+75,y-192)
        end=(x+90,y+64)
        self.assertTrue(harbor.walk(*start) and harbor.walk(*end))
        self.a.update(x=start[0],y=start[1],dash_end=self.now+1,last_state=self.now-.2,travel=264)
        def move(u,v):
            msg=dict(x=u,y=v,life=self.a.get("life",0),voyage=self.game.revision)
            asyncio.run(server.on_state(self.room,self.a,msg))
        move(*end)
        self.assertAlmostEqual(self.a["x"],x+90,places=2)
        self.assertAlmostEqual(self.a["y"],y-190,places=2)
        # Continued diagonal input should slide off the right end, not stick.
        for i in range(10):
            self.now+=.04
            move(self.a["x"]+9,self.a["y"]+7)
            self.assertTrue(harbor.walk(*server.position(self.a)))
        self.assertGreater(self.a["y"],y-150)
        self.b.update(x=start[0],y=start[1],path=[],dodge_until=self.now+1,strafe=1,
                      target=dict(x=x+100,y=start[1]))
        server.move_bot(self.room,self.b,175/server.BOT["dodge"],self.now)
        self.assertNotEqual(server.position(self.b),start)
        self.assertTrue(self.game.nav.clear(start,server.position(self.b)))
        self.assertLess(self.b["y"],y)

    def test_sliding_past_raised_piers(self):
        # Start on the low run, keep a diagonal held and clear either end.
        # Include the four central walls and all four long camp walls.
        for x,y,w,d,kind in harbor.COVER:
            if kind!="ruin" or round(w/harbor.SCALE) not in (43,85):continue
            start=(x,y-d/2-170)
            self.assertTrue(harbor.walk(*start))
            contact=harbor.nav.slide(start,(x,y))
            for side in (-1,1):
                for stride in (2,7,18):
                    u,v=contact
                    for _ in range(round((w/2+150)/stride)):
                        u,v=harbor.nav.slide((u,v),(u+side*stride,v+stride))
                        self.assertTrue(harbor.walk(u,v))
                    self.assertGreater((u-x)*side,w/2+server.RADIUS)

    def test_chart_passages(self):
        # Centres of the 96 marks on the annotated 1042 x 1065 island.
        # Register against the four vaults, portals and stair landings.
        marks=[
            (292,156),(749,156),(377,160),(669,163),(387,168),(281,169),(746,172),(396,176),
            (662,176),(374,177),(762,178),(774,180),(293,180),(264,181),(641,186),(661,189),
            (738,300),(304,300),(283,300),(758,301),(388,305),(661,306),(651,316),(390,321),
            (794,333),(248,336),(120,344),(923,346),(795,348),(945,349),(96,349),(248,353),
            (936,362),(107,362),(959,362),(84,363),(79,416),(98,420),(941,422),(965,422),
            (931,431),(115,432),(83,434),(955,435),(313,518),(725,529),(314,540),(726,545),
            (728,558),(314,558),(727,569),(315,570),(932,659),(105,660),(951,662),(86,665),
            (937,674),(115,675),(97,676),(957,677),(791,727),(78,728),(100,731),(944,731),
            (959,736),(261,738),(926,741),(82,742),(101,744),(947,745),(792,747),(259,757),
            (652,773),(396,775),(668,778),(380,782),(742,787),(761,788),(290,788),(308,791),
            (268,908),(402,910),(643,911),(384,913),(292,916),(767,917),(748,919),(657,921),
            (638,922),(394,923),(280,925),(650,928),(761,929),(383,929),(748,934),(293,938),
        ]
        self.assertEqual(len(set(marks)),96)
        # Sample the stone faces, raised ends, tree roots and lookout
        # interiors independently of the generated collision data.
        for px,py in [(109,303),(134,324),(222,308),(223,369),(266,262),
                      (286,281),(324,267),(376,280),(367,269),(393,287),
                      (423,154),(430,210),(459,183),(459,217),(147,264),
                      (168,247),(197,253),(190,474),(323,477),(111,448),
                      (150,469),(432,513),(440,583),(599,512),(602,585)]:
            p=harbor.offset((px-519.87)/.8218,(py-553.64)/.74804)
            self.assertFalse(harbor.walk(*p),(px,py))
        for px,py in marks:
            x,y=harbor.offset((px-519.87)/.8218,(py-553.64)/.74804)
            self.assertTrue(harbor.walk(x,y),(px,py))
            # Cross the mark by at least a full body width either side.
            for i in range(32):
                dx,dy=40*cos(i*pi/32),40*sin(i*pi/32)
                a,b=(x-dx,y-dy),(x+dx,y+dy)
                if harbor.nav.clear(a,b):break
            else:self.fail(f"Isolated passage at {px}, {py}")
            for start,end in ((a,b),(b,a)):
                self.assertLess(dist(end,harbor.nav.slide(start,end)),1e-6)

    def test_full_satchel_movement(self):
        for p in self.room["players"].values():
            with self.subTest(hero=p["look"]):
                normal=heroes.movement(p,self.now)
                p.update(gems=3,objective=270)
                for wallet in (500,999,1000,1001,3000,999):
                    p["wallet"]=wallet
                    self.assertAlmostEqual(heroes.public(p,self.now)["move"],normal)
                p.update(wallet=1001,quick_until=self.now+5,quick_speed=harbor.BOOST_SPEED)
                self.assertAlmostEqual(heroes.movement(p,self.now),normal*harbor.BOOST_SPEED)
                self.assertEqual(heroes.movement(dict(p,harbor=False),self.now),normal)

    def test_auto_bank_rate_interrupt_restart_and_leave(self):
        p=self.a
        x,y=harbor.BASES[0]["chest"]
        p.update(x=x+280,y=y,wallet=1001,gems=1,safe=0)
        self.game.tick(self.now)
        self.assertTrue(self.game.snapshot(self.now)["ships"][0]["banking"])
        self.assertEqual(p["objective"],0)
        self.now+=1
        self.game.tick(self.now)
        self.assertEqual((p["wallet"],p["objective"]),(501,500))
        server.hurt_player(self.room,p,self.b,3)
        self.assertNotIn(p["id"],self.game.banking)
        self.assertEqual(self.game.snapshot(self.now)["ships"][0]["bankWait"],2)
        self.now+=1
        server.hurt_player(self.room,p,None,5,source="npc")
        self.now+=1.9
        self.game.tick(self.now)
        self.assertEqual(p["objective"],500)
        self.now+=.1
        self.game.tick(self.now)
        self.now+=.4
        self.game.tick(self.now)
        self.assertEqual(p["objective"],700)
        p["x"]+=500
        self.game.tick(self.now+.5)
        p["x"]-=500
        self.game.tick(self.now+1)
        self.assertEqual(p["objective"],700)
        self.game.tick(self.now+1.61)
        self.assertEqual((p["wallet"],p["gems"],p["objective"]),(0,1,1001))
        self.game.tick(self.now+1.66)
        self.assertEqual((p["wallet"],p["gems"],p["objective"]),(0,0,1026))
        self.assertFalse(self.game.banking)

    def test_watch_vaults_follow_the_recesses(self):
        for p in self.room["players"].values():
            base=harbor.BASES[p["port"]]
            with self.subTest(watch=base["name"]):
                x,y=base["chest"]
                u,v=(512,-530) if base["approach"]>0 else (514,516)
                self.assertEqual((x,y),harbor.offset(-base["side"]*u,v))
                self.assertFalse(harbor.walk(x,y))
                # Bank from the open side of the chest, clear of the posts.
                approach=x+base["side"]*round(22*harbor.SCALE)
                self.assertTrue(harbor.walk(approach,y))
                p.update(x=approach,y=y,wallet=31)
                self.game.tick(self.now)
                self.game.tick(self.now+.15)
                self.assertEqual((p["wallet"],p["objective"]),(0,31))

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
        self.assertTrue(self.sim.valid_gate(*harbor.CENTER))
        self.now+=25
        server.update_match(self.room,.05,self.now)
        self.assertEqual(self.room["phase"],"play")
        self.assertFalse(self.room["items"])
        self.assertEqual([server.position(c) for c in self.sim.coins if c["heal"]],harbor.ISLAND_HEALS)
        self.assertEqual(len(self.sim.units),96)
        self.assertEqual({v["camp"]["id"] for v in self.sim.units},{c["id"] for c in harbor.CAMPS})
        self.assertTrue(all(harbor.walk(v["x"],v["y"]) for v in self.sim.units))
        self.assertTrue(harbor.walk(*harbor.CENTER))
        self.assertTrue(harbor.nav.clear(harbor.CENTER,harbor.RUNES[0]))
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
        v=self.encounter("swabbie")
        hp=self.a["hp"]
        self.a["x"]=v["x"]-40
        self.sim.tick(.05,self.now+.55)
        self.assertEqual(self.a["hp"],hp)
        self.sim.tick(.05,self.now+1.65)
        self.sim.tick(.05,self.now+2.2)
        self.assertEqual(self.a["hp"],hp-6)

    def test_only_melee_and_ranged_guards(self):
        self.assertEqual(len(self.sim.units),96)
        self.assertEqual(sum(v["npc"]=="swabbie" for v in self.sim.units),48)
        self.assertEqual(sum(v["npc"]=="gunner" for v in self.sim.units),48)
        for camp in harbor.CAMPS:
            for group in camp["groups"]:
                crew=[v for v in self.sim.units if v["camp"] is camp and v["guard"]==group["center"]]
                self.assertEqual(len(crew),group["count"])
                self.assertEqual({v["npc"] for v in crew},{"swabbie","gunner"})
                self.assertEqual({heroes.CAMPAIGN["roles"][v["npc"]]["attack"] for v in crew},{"cutlass","seeker"})

    def test_interrupted_crew_windup_has_no_strike(self):
        v=self.encounter("swabbie")
        self.assertEqual(self.sim.snapshot()["units"][0][13:], [500])
        v["stun_end"]=self.now+1
        self.sim.tick(.05,self.now+.45)
        self.assertFalse(v["wind"])
        self.assertEqual(len(self.sim.snapshot()["units"][0]),13)

    def test_camp_reward_and_respawn(self):
        v=self.encounter("gunner")
        self.a["port"]=v["camp"]["biome"]
        wallet=self.a["wallet"]
        self.sim.projectile(self.a,3.14159,"a",90,300,900,6)
        self.sim.tick(.05,self.now+.05)
        self.assertFalse(self.sim.snapshot()["units"])
        self.assertFalse(any(d[3] or d[4] for _,_,d in self.game.loot.values()))
        self.assertEqual(self.a["wallet"],wallet+6*harbor.RULES["mobGoldScale"])
        self.assertGreater(self.a["xp"],0)
        self.sim.tick(.05,self.now+v["respawn"]+.1)
        self.assertEqual(v["hp"],v["cap"])
        self.assertEqual(len(self.sim.snapshot()["units"]),1)

    def test_undertow_advances_in_steps_once_per_crew(self):
        p=self.a
        p.update(look="king",safe=0)
        heroes.reset(p)
        heroes.award(self.room,p,heroes.CAMPAIGN["levels"][1])
        self.sim.units=self.sim.units[:5]
        x,y=harbor.CENTER
        p.update(x=x-140,y=y)
        for i,v in enumerate(self.sim.units):
            v.update(x=x-80+i*50,y=y,hp=50)
        self.sim.cast(p,"q",0)
        wave=self.sim.zones[-1]
        for elapsed in (.04,.075,.15,.23,.31):
            self.sim.now=wave["start"]+elapsed
            self.sim.advance_wave(wave)
            if elapsed<.075:self.assertEqual(wave["x"],x-140)
            if elapsed==.075:self.assertEqual(wave["x"],x-50)
        self.assertEqual([v["hp"] for v in self.sim.units],[25]*5)

    def test_home_and_rival_bounties(self):
        for owner in self.room["players"].values():
            native=[v for v in self.sim.units if v["camp"]["biome"]==owner["port"]]
            for p in self.room["players"].values():p.update(wallet=0,gems=0)
            for v in native:self.game.reward(owner,v,self.now)
            def value():
                return sum(p["wallet"]+p["gems"]*harbor.GEM_VALUE for p in self.room["players"].values())
            total=value()
            self.assertGreater(total,0)
            self.assertLess(total,harbor.GOAL)
            # Every new life pays again. Enemy territory has a premium.
            for v in native:
                v["spawn"]+=1
                self.game.reward(owner,v,self.now)
            self.assertEqual(value(),total*2)
            total=value()
            visitor=self.b if owner is self.a else self.a
            for _ in range(2):
                native[0]["spawn"]+=1
                self.game.reward(visitor,native[0],self.now)
                self.assertGreater(value(),total)
                total=value()

    def test_compact_crews(self):
        centers=[c["center"] for c in harbor.CAMPS]
        self.assertEqual(len(centers),12)
        for camp in harbor.CAMPS:
            pirates=[v for v in self.sim.units if v["camp"] is camp]
            self.assertEqual(len(pirates),8)
            self.assertEqual(len({v["home"] for v in pirates}),len(pirates))
            self.assertEqual([v["npc"] for v in pirates],camp["mechanics"])
            self.assertTrue(all(v["respawn"]==60 and v["cap"]<=64 and not v["tier"] for v in pirates))
            center=camp["center"]
            self.assertGreater(min(dist(center,b) for b in centers if b!=center),camp["aggro"]*2)
            for start in harbor.PORTS:self.assertGreater(dist(center,start),camp["reset"])

    def test_equal_routes_and_economy(self):
        results=[]
        for i,start in enumerate(harbor.PORTS):
            camps=[c for c in harbor.CAMPS if c["biome"]==i]
            self.assertEqual(len(camps),3)
            targets=[c["center"] for c in camps]+[harbor.RUNES[0 if i<2 else 2],
                    harbor.RUNES[1 if i in (1,2) else 3],harbor.CENTER]
            lengths=[]
            for dest in targets:
                path=[start]+harbor.nav.smooth(start,harbor.nav.route(start,dest,connected=True))
                self.assertEqual(path[-1],dest)
                for a,b in zip(path,path[1:]):self.assertTrue(harbor.nav.clear(a,b))
                lengths.append(round(sum(dist(a,b) for a,b in zip(path,path[1:]))))
            totals=[sum(heroes.CAMPAIGN["roles"][role][key] for c in camps for role in c["mechanics"])
                    for key in ("gold","xp","gems")]
            results.append((lengths,totals))
        # Even with raised end piers the routes must agree within one body.
        for _,totals in results:
            self.assertEqual(totals,results[0][1])
        for routes in zip(*(lengths for lengths,_ in results)):
            self.assertLessEqual(max(routes)-min(routes),2*server.RADIUS,results)

    def test_portals_pairing_and_delayed_movement(self):
        p=self.a
        start=server.position(p)
        self.act(p,"portal")
        self.assertEqual(server.position(p),start)
        for i in [0,2,1,3]:
            origin=harbor.RUNES[i]
            p.update(x=origin[0],y=origin[1],wallet=35,hp=73,safe=0,stun_end=self.now+.4)
            self.act(p,"portal")
            self.assertEqual(server.position(p),origin)
            p.update(stun_end=0)
            life=p.get("life",0)
            self.game.interact(p,dict(action="portal",life=life,voyage=self.game.revision),self.now)
            target=harbor.RUNES[(i+2)%4]
            self.assertEqual(server.position(p),target)
            self.assertTrue(self.game.walk(*target))
            self.assertEqual((p["hp"],p["wallet"],p["safe"]),(73,35,0))
            self.game.interact(p,dict(action="portal",life=life,voyage=self.game.revision),self.now)
            self.assertEqual(server.position(p),target)
            self.now+=.1
            asyncio.run(server.on_state(self.room,p,dict(x=origin[0],y=origin[1],life=life,voyage=self.game.revision)))
            self.assertEqual(server.position(p),target)
            self.game.interact(p,dict(action="portal",life=life+1,voyage=self.game.revision),self.now)
            self.assertEqual(server.position(p),origin)
            self.assertEqual(p["life"],life+2)
        self.board()
        origin=server.position(p)
        self.act(p,"portal")
        self.assertEqual(server.position(p),origin)

    def test_walk_through_each_portal(self):
        p=self.a
        for i,(dx,dy) in enumerate(((0,-1),(1,0),(0,1),(-1,0))):
            x,y=harbor.RUNES[i]
            approach=(44,64) if i==0 else (4,15)
            for start,end in (approach,(136,114)):
                self.now+=.1
                p.update(x=x+start*dx,y=y+start*dy,last_state=self.now-.1,travel=66)
                life=p.get("life",0)
                msg=dict(x=x+end*dx,y=y+end*dy,life=life,voyage=self.game.revision,seq=13)
                asyncio.run(server.on_state(self.room,p,msg))
                target=harbor.RUNES[harbor.LINKS[i]]
                self.assertEqual(server.position(p),target)
                self.assertEqual((p["life"],p["state_ack"],p["travel"]),(life+1,0,0))
                self.now+=.1
                asyncio.run(server.on_state(self.room,p,msg))
                self.assertEqual(server.position(p),target)
                asyncio.run(server.on_state(self.room,p,dict(msg,x=target[0],y=target[1],life=life+1)))
                self.assertEqual(p["life"],life+1)

    def test_south_portal_immediate_return(self):
        x,y=harbor.RUNES[2]
        self.assertIsNone(harbor.portal_crossing((x,y-50),(x,y+5)))
        self.assertEqual(harbor.portal_crossing((x,y),(x,y+12)),2)
        self.assertIsNone(harbor.portal_crossing((x+135,y),(x+135,y+12)))
        p=self.a
        p.update(x=harbor.RUNES[0][0],y=harbor.RUNES[0][1])
        self.act(p,"portal")
        self.assertEqual(server.position(p),(x,y))
        p.update(last_state=self.now,travel=0)
        self.now+=.05
        msg=dict(x=x,y=y+12,life=p["life"],voyage=self.game.revision,seq=1)
        asyncio.run(server.on_state(self.room,p,msg))
        self.assertEqual(server.position(p),harbor.RUNES[0])
        ship=next(s for s in self.game.snapshot(self.now)["ships"] if s["id"]==p["id"])
        self.assertEqual(ship["portalLife"],p["life"])
        self.assertNotIn("portal",ship)

    def test_portal_approach_and_limits(self):
        x,y=harbor.RUNES[3]
        self.assertIsNone(harbor.portal_crossing((x+44,y),(x-8,y)))
        self.assertIsNone(harbor.portal_crossing((x-25,y+140),(x-80,y+140)))
        self.assertEqual(harbor.portal_crossing((x,y),(x-165,y)),3)
        p=self.a
        for key in ("stun_end","root"):
            p.update(x=x-67,y=y)
            p[key]=self.now+1
            self.game.cross_portal(p,self.now,previous=(x,y))
            self.assertEqual(server.position(p),(x-67,y),key)
            p[key]=0

    def test_wide_portal_entry(self):
        x,y=harbor.RUNES[0]
        self.assertIsNone(harbor.portal_crossing((x,y),(x,y-50)))
        self.assertIsNone(harbor.portal_crossing((x+120,y),(x+120,y-70)))
        for i in (1,2,3):
            x,y=harbor.RUNES[i]
            nx,ny=harbor.PORTAL_AXES[i]
            def at(depth,side):
                return x+depth*nx+side*ny,y+depth*ny-side*nx
            for sign in (-1,1):
                with self.subTest(portal=i,side=sign):
                    self.assertEqual(harbor.portal_crossing(at(0,120*sign),at(12,120*sign)),i)
                    self.assertEqual(harbor.portal_crossing(at(0,148*sign),at(35,118*sign)),i)
                    self.assertIsNone(harbor.portal_crossing(at(0,140*sign),at(80,140*sign)))
                    self.assertIsNone(harbor.portal_crossing(at(0,0),at(-80,0)))

    def test_simultaneous_portal_landings(self):
        landings=[]
        for player in self.game.players.values():
            player.update(x=harbor.RUNES[0][0],y=harbor.RUNES[0][1])
            self.act(player,"portal")
            point=server.position(player)
            self.assertLess(dist(point,harbor.RUNES[2]),harbor.PORTAL_REACH)
            self.assertLessEqual(point[1],harbor.RUNES[2][1])
            self.assertIsNone(harbor.portal_crossing(point,(point[0],point[1]-100)))
            self.assertTrue(all(dist(point,other)>=2*server.RADIUS for other in landings))
            landings.append(point)

    def test_cliffs_and_player_skillshots(self):
        self.sim.units=[]
        for side in (-1,1):
            start=harbor.offset(side*264,0)
            dest=harbor.offset(side*163,0)
            self.assertTrue(harbor.walk(*start) and harbor.walk(*dest))
            self.assertTrue(self.game.crosses_cliff(start,dest))
            self.assertFalse(server.clear_shot(self.room,start,dest))
            contact=harbor.nav.slide(start,dest)
            self.assertTrue(harbor.walk(*contact))
            self.assertFalse(harbor.crosses_cliff(start,contact))
            self.assertTrue(harbor.crosses_cliff(contact,dest))
            self.a.update(x=start[0],y=start[1])
            blink=self.sim.shadow_destination(self.a,3.14159265 if side>0 else 0,dist(start,dest))
            self.assertFalse(self.game.crosses_cliff(start,blink))
        # Two simultaneous pairs, one using low cover and one in the open.
        def duel(x,p,v):
            a,b=harbor.offset(x,10),harbor.offset(x,117)
            p.update(x=a[0],y=a[1],safe=0)
            v.update(x=b[0],y=b[1],safe=0)
            self.sim.projectile(p,1.57079633,"a",12,650,925,6)
            return v["hp"]
        first,second,third,fourth=self.game.players.values()
        blocked=duel(111,first,second)
        open_hp=duel(0,third,fourth)
        self.assertFalse(server.clear_shot(self.room,heroes.pos(first),heroes.pos(second)))
        self.assertTrue(server.clear_shot(self.room,heroes.pos(third),heroes.pos(fourth)))
        for _ in range(12):
            self.now+=.05
            self.sim.tick(.05,self.now)
        self.assertEqual(second["hp"],blocked)
        self.assertLess(fourth["hp"],open_hp)

    def test_pirates_surround_target_without_alerting_adjacent_camp(self):
        camp=next(c for c in harbor.CAMPS if c["kind"]=="boss")
        inner,flank=camp["groups"]
        self.a.update(safe=0,hp=1000)
        for i in range(70):
            x,y=inner["center"]
            self.assertTrue(harbor.walk(x,y))
            self.a.update(x=x,y=y)
            self.now+=.05
            self.sim.tick(.05,self.now)
        crew=[v for v in self.sim.units if v.get("alert",0)>self.now]
        self.assertEqual(len(crew),4)
        self.assertTrue(all(v["guard"]!=flank["center"] for v in crew))
        self.assertTrue(all(v["camp"] is camp for v in crew))
        self.assertLess(self.a["hp"],1000)
        for a in crew:
            for b in crew:
                if a is not b:self.assertGreaterEqual(dist(server.position(a),server.position(b)),52)

    def test_pursuit_crowd_settles_and_returns(self):
        camp=next(c for c in harbor.CAMPS if c["kind"]=="boss")
        inner,flank=camp["groups"]
        x,y=inner["center"]
        crew=[v for v in self.sim.units if v["camp"] is camp and v["guard"]!=flank["center"]]
        self.assertEqual(len(crew),4)
        self.a.update(x=x,y=y,safe=0,hp=10000)
        for i in range(260):
            if i<100:
                self.a.update(x=x+155*cos(i*.065),y=y+145*sin(i*.065))
            old=[heroes.pos(v) for v in crew]
            self.now+=.05
            self.sim.tick(.05,self.now)
            for n,v in enumerate(crew):
                here=heroes.pos(v)
                self.assertTrue(harbor.nav.clear(old[n],here))
                self.assertLessEqual(dist(old[n],here),.05*CREW["speed"][v["npc"]]+1e-6)
                for other in crew[:n]:
                    self.assertGreaterEqual(dist(here,heroes.pos(other)),52)
            if i==230:rest=[heroes.pos(v) for v in crew]
            if i>230:self.assertEqual(rest,[heroes.pos(v) for v in crew])
        # The nearest port is now inside the extended pursuit radius.
        self.a.update(x=4900,y=1045)
        for _ in range(100):
            self.now+=.05
            self.sim.tick(.05,self.now)
        for v in crew:
            self.assertLess(dist(heroes.pos(v),v["home"]),CREW["arrival"])
            self.assertEqual(v["state"],"idle")
            self.assertEqual(v["a"],v["rest_angle"])

    def test_long_pursuit_keeps_spawn_and_neighbours_quiet(self):
        camp=harbor.CAMPS[1]
        v=next(v for v in self.sim.units if v["camp"] is camp and v["npc"]=="swabbie")
        x,y=v["guard"]
        self.sim.units=[v]
        v.update(x=x,y=y)
        self.a.update(x=x+750,y=y,safe=0)
        self.sim.tick(.05,self.now)
        self.assertNotEqual(v["state"],"chase")
        self.a.update(x=x+250)
        self.sim.tick(.05,self.now+.05)
        self.assertEqual(v["state"],"chase")
        self.a.update(x=x+camp["reset"]*3-1)
        self.b.update(x=x+690,y=y,safe=0)
        for i in range(150):
            radius=dist(heroes.pos(v),v["guard"])
            self.sim.tick(.05,self.now+.1+.05*i)
            if v.get("leash"):break
            self.assertEqual(v["quarry"],self.a["id"])
        self.assertEqual(v["state"],"return")
        self.assertGreater(radius,3*camp["leash"])
        self.assertLessEqual(radius,3*camp["leash"]+.05*CREW["speed"]["swabbie"])

    def launched_shot(self):
        # Fire down an open lane, away from the newly solid parapets.
        v=next(v for v in self.sim.units if v["npc"]=="gunner"
               and harbor.nav.clear(v["guard"],(v["guard"][0]+260,v["guard"][1])))
        self.sim.units=[v]
        x,y=v["guard"]
        v.update(x=x,y=y)
        self.a.update(x=x+260,y=y,safe=0,dodge=False)
        self.sim.tick(.05,self.now)
        self.assertEqual(v["state"],"windup")
        self.sim.tick(.05,self.now+.5)
        self.assertEqual(v["state"],"attack")
        self.assertEqual(len(self.sim.shots),1)
        return v,self.sim.shots[0]

    def test_seeker_chases_only_locked_target_and_resumes(self):
        v,shot=self.launched_shot()
        self.assertEqual(self.sim.snapshot()["shots"][0][3],"seeker")
        self.b.update(x=v["x"]+95,y=v["y"],safe=0)
        hp,other=self.a["hp"],self.b["hp"]
        for i in range(21):
            self.a["y"]+=19
            self.sim.tick(.05,self.now+.55+i*.05)
            if i==0:self.assertEqual(v["state"],"recovery")
        self.assertNotIn(shot,self.sim.shots)
        self.assertEqual(self.b["hp"],other)
        self.assertEqual(self.a["hp"],hp-6)
        self.b["safe"]=self.now+10
        self.sim.tick(.05,self.now+1.6)
        self.assertEqual(v["state"],"chase")

    def test_seeker_respects_immunity_shields_and_new_lives(self):
        v,shot=self.launched_shot()
        hp=self.a["hp"]
        for key,value in (("safe",self.now+10),("dodge",True),("hidden",self.now+10),
                          ("wall_end",self.now+2),("life",self.a.get("life",0)+1)):
            with self.subTest(key=key),patch.dict(self.a,{key:value,"a":3.14159}):
                self.assertFalse(self.sim.advance(shot.copy(),1))
                self.assertEqual(self.a["hp"],hp)

    def test_killing_hit_pays_exact_xp_once_per_life(self):
        v=next(v for v in self.sim.units if v["npc"]=="swabbie")
        self.sim.units=[v]
        self.a.update(port=v["camp"]["biome"],xp=36)
        v["hp"]=3
        with patch.object(self.sim,"emit") as events:
            self.assertTrue(self.sim.hit(self.a,v,35,"e",.6))
            self.assertFalse(self.sim.hit(self.b,v,9,"a",0))
            self.game.reward(self.b,v,self.now)
        earned=[call.kwargs for call in events.call_args_list if call.args==("bounty",)]
        self.assertEqual([(e["xp"],e["gold"]) for e in earned],[(10,40)])
        self.assertEqual((self.a["xp"],self.a["level"],self.a["wallet"]),(46,1,40))
        self.assertEqual((self.b["xp"],self.b["wallet"]),(0,0))
        self.assertEqual(v["state"],"death")
        self.assertEqual(events.call_args.kwargs["n"],3)
        self.sim.tick(.05,self.now+v["respawn"]+.1)
        self.assertEqual(v["spawn"],1)
        self.sim.hit(self.a,v,100,"a",0)
        self.assertEqual((self.a["xp"],self.a["wallet"]),(56,80))

    def test_projectile_sweep_keeps_moving_crew_and_progression(self):
        v=next(v for v in self.sim.units if v["npc"]=="swabbie")
        x,y=v["camp"]["center"]
        self.sim.units=[v]
        self.a.update(x=x,y=y,safe=0,xp=heroes.CAMPAIGN["levels"][-1]-3,level=14)
        # Current centre is outside the shot's padded bounds, but the
        # previous position intersects the path during this step.
        v.update(x=x+18,y=y+49,hp=60,cap=60)
        bullet=self.sim.projectile(self.a,0,"a",20,650,925,6)
        self.assertFalse(self.sim.advance(bullet,.05,{v["id"]:(0,58)}))
        self.assertEqual(v["hp"],40)
        with patch.object(self.sim,"emit") as events:
            self.sim.hit(self.a,v,50,"magic",0,critical=True)
        self.assertTrue(events.call_args.kwargs["crit"])
        self.assertEqual(events.call_args_list[0].kwargs["xp"],3)
        self.assertEqual(self.a["level"],15)

    def test_crew_routes_cover_both_ways(self):
        # Circumnavigate a courtyard wall and the outer-lane grove both ways.
        for a,b in [(harbor.offset(100,10),harbor.offset(100,82)),
                    (harbor.offset(378,113),harbor.offset(437,113))]:
            self.assertFalse(harbor.nav.clear(a,b))
            for start,end in [(a,b),(b,a)]:
                v=dict(x=start[0],y=start[1],phase=1,hp=1)
                for i in range(120):
                    prev=heroes.pos(v)
                    advance_crew(harbor.nav,self.sim.magic,v,end,Neighbours([v]),
                                 CREW["speed"]["raider"],.05,i*.05)
                    self.assertTrue(harbor.nav.clear(prev,heroes.pos(v)))
                    if dist(heroes.pos(v),end)<7:break
                self.assertLess(dist(heroes.pos(v),end),7)

    def chart_position(self,x,y):
        cx,cy=harbor.CENTER
        scale=harbor.layout()[7]["deckScale"]
        return cx+(x-cx)*scale,cy+(y-cy)*scale

    def test_wall_posts_and_respawns(self):
        guards=self.sim.units
        self.assertEqual(len(guards),96)
        self.assertEqual(len({v["home"] for v in guards}),96)
        for i,v in enumerate(guards):
            # Keep space for the whole model to turn, not just its collision disc.
            self.assertFalse(harbor.nav.blocked(*v["home"],60,coast=True),v["id"])
            for other in guards[:i]:
                self.assertGreater(dist(v["home"],other["home"]),100)
        for camp in harbor.CAMPS:
            groups=camp["groups"]
            self.assertEqual([g["count"] for g in groups],[4,4])
            for i,group in enumerate(groups):
                for other in groups[:i]:
                    self.assertGreater(dist(group["center"],other["center"]),30*harbor.SCALE)
            for group in groups:
                crew=[v for v in guards if v["camp"] is camp and v["guard"]==group["center"]]
                self.assertEqual(len(crew),group["count"])
                self.assertEqual(sum(v["npc"]=="gunner" for v in crew),len(crew)//2)
                xs,ys=zip(*(v["home"] for v in crew))
                self.assertEqual(max(xs)-min(xs)>max(ys)-min(ys),abs(sin(group["facing"]))>.5)
        # Two distinct mixed fours on each side of the centre arena.
        cx,cy=harbor.CENTER
        for side in (-1,1):
            flank=[v for v in guards if abs(v["guard"][1]-cy)<50*harbor.SCALE and (v["guard"][0]-cx)*side>0]
            self.assertEqual(len(flank),8)
            self.assertEqual(len({v["guard"] for v in flank}),2)
        for i in range(200):
            self.now+=.05
            self.sim.tick(.05,self.now)
            for v in guards:
                self.assertTrue(harbor.walk(*heroes.pos(v)),v["id"])
                self.assertEqual(heroes.pos(v),v["home"],v["id"])
                self.assertEqual(v["a"],v["rest_angle"],v["id"])
                self.assertEqual(v["state"],"idle",v["id"])
        for v in guards:
            v.update(hp=0,return_at=self.now,x=0,y=0,a=.5)
        self.sim.tick(.05,self.now+.05)
        for v in guards:
            self.assertEqual(v["spawn"],1)
            self.assertEqual(heroes.pos(v),v["home"])
            self.assertEqual(v["a"],v["rest_angle"])
            self.assertTrue(harbor.walk(*heroes.pos(v)))

    def test_full_pack_timer_and_simultaneous_respawn(self):
        a,b=self.sim.units[:4],self.sim.units[4:8]
        for u in a[:3]:self.sim.hit(self.a,u,500,"a",0)
        self.sim.tick(.05,self.now+125)
        self.assertTrue(all(not v["hp"] for v in a[:3]))
        self.assertFalse(self.game.snapshot(self.now+125)["camps"])
        self.sim.hit(self.b,a[3],500,"a",0)
        self.assertEqual(self.game.snapshot(self.now+125)["camps"],[list(a[0]["guard"])])
        self.sim.tick(.05,self.now+132)
        for u in b:self.sim.hit(self.a,u,500,"a",0)
        self.assertEqual(self.game.snapshot(self.now+132)["camps"],[list(a[0]["guard"]),list(b[0]["guard"])])
        self.sim.tick(.05,self.now+184.99)
        self.assertTrue(all(not v["hp"] for v in a+b))
        self.sim.tick(.05,self.now+185)
        self.assertTrue(all(v["hp"]==v["cap"] and v["spawn"]==1 for v in a))
        self.assertTrue(all(not v["hp"] for v in b))
        self.assertEqual(self.game.snapshot(self.now+185)["camps"],[list(b[0]["guard"])])
        self.sim.tick(.05,self.now+192)
        self.assertFalse(self.game.pack_timers)
    def test_compass_ruins_are_freestanding(self):
        self.assertEqual(len(harbor.ARENA_COVER),4)
        for index in harbor.ARENA_COVER:
            x,y,w,h=harbor.WALLS[index]
            u,v=x+w,y+h
            self.assertFalse(harbor.walk(x+w/2,y+h/2))
            self.assertFalse(server.clear_shot(self.room,(x-50,y+h/2),(u+50,y+h/2)))
            for a,b,r,d in harbor.CLIFFS:
                gap=dist((0,0),(max(0,a-u,x-a-r),max(0,b-v,y-b-d)))
                self.assertGreater(gap,10*server.RADIUS)
            # The rear of the two projecting piers sits 24 chart units
            # behind the footing. Leave three tracks clear around both.
            rear=y-round(24*harbor.SCALE)
            self.assertFalse(harbor.walk(x+32,rear+10))
            for margin in (50,90,125):
                ring=[(x-margin,rear-margin),(u+margin,rear-margin),
                      (u+margin,v+margin),(x-margin,v+margin)]
                for start,end in zip(ring,ring[1:]+ring[:1]):
                    self.assertTrue(server.clear_shot(self.room,start,end))
                    self.assertEqual(harbor.nav.slide(start,end),end)
                    self.assertEqual(harbor.nav.slide(end,start),start)
            # Exercise the actual crew steering for melee and ranged guards
            # around a blocked line without changing their combat leashes.
            ends=[(x+w/2,rear-90),(x+w/2,v+90)]
            for role in ("swabbie","gunner"):
                for start,end in (ends,ends[::-1]):
                    unit=dict(x=start[0],y=start[1],phase=1,hp=1)
                    for step in range(160):
                        prev=heroes.pos(unit)
                        advance_crew(harbor.nav,self.sim.magic,unit,end,Neighbours([unit]),
                                     CREW["speed"][role],.05,step*.05)
                        self.assertTrue(harbor.nav.clear(prev,heroes.pos(unit)))
                        if dist(heroes.pos(unit),end)<7:break
                    self.assertLess(dist(heroes.pos(unit),end),7,(role,index))

    def test_routes(self):
        for path in harbor.ROUTES:
            for a,b in zip(path,path[1:]):
                if harbor.nav.clear(a,b):continue
                # The northern pier shoulders touch the painted centre line.
                self.assertIn((a[1],b[1]),[(harbor.offset(0,u)[1],harbor.offset(0,v)[1])
                                           for u,v in [(-389,-400),(-400,-395),(-395,-381)]])
                bypass=harbor.nav.smooth(a,harbor.nav.route(a,b,connected=True))
                self.assertTrue(bypass and bypass[-1]==b,(a,b))
                for u,v in zip([a]+bypass,bypass):self.assertTrue(harbor.nav.clear(u,v))
                self.assertLess(sum(map(dist,[a]+bypass,bypass)),dist(a,b)+server.RADIUS)
        for start in harbor.PORTS[1:]:
            self.assertTrue(harbor.nav.route(start,harbor.PORTS[0]))
        for marker in harbor.RUNES+[camp["center"] for camp in harbor.CAMPS]:
            self.assertTrue(harbor.nav.route(harbor.PORTS[0],marker),marker)
        self.assertEqual(len(harbor.FLOOR),1)
        self.assertTrue(harbor.nav.clear(harbor.RUNES[0],harbor.RUNES[2]))
        for base,start in zip(harbor.BASES,harbor.PORTS):
            self.assertNotIn("boat",base)
            self.assertTrue(harbor.nav.clear(start,(start[0]-base["side"]*150,start[1])))
            for x,y,width in base["walls"]:
                if width==36*harbor.SCALE and base["approach"]<0:y+=10*harbor.SCALE
                self.assertFalse(harbor.walk(x,y))

    def act(self,p,action,item=None):
        self.game.interact(p,dict(action=action,item=item,voyage=self.game.revision),self.now)

    def advance(self,seconds=0):
        self.now+=seconds
        server.update_match(self.room,.05,self.now)

    def next_phase(self,expected):
        self.advance(self.game.until-self.now+.01)
        self.assertEqual(self.game.phase,expected)

    def board(self):
        for phase in ("dusk","lift","stun","seal","slam","extract","muster","hush","ritual","scatter","battle"):
            self.next_phase(phase)

    def test_gate_encloses_only_the_four_bases(self):
        g=self.game
        g.preparation(self.now)
        self.assertEqual(len(harbor.GATES),8)
        self.assertEqual(g.until-self.now,20)
        for spawn in harbor.PORTS:
            self.assertTrue(g.walk(*spawn))
            self.assertFalse(g.nav.route(spawn,harbor.CENTER,connected=True))
            self.assertTrue(harbor.nav.route(spawn,harbor.CENTER,connected=True))
        self.assertFalse(self.sim.hit(self.a,self.b,12,"a",0))
        self.a["wallet"]=100
        g.tick(self.now)
        self.assertFalse(self.a["objective"])
        self.next_phase("islands")
        self.assertIs(g.nav,harbor.nav)
        self.assertEqual(g.start,self.now-.01)

    def test_campaign_experience_thresholds_doubled(self):
        old=[0,85,178,279,388,505,630,763,904,1053,1210,1375,1548,1729,1918]
        self.assertEqual(heroes.thresholds(self.a),[xp*2 for xp in old])
        heroes.award(self.room,self.a,169)
        self.assertEqual(self.a["level"],1)
        heroes.award(self.room,self.a,1)
        self.assertEqual((self.a["level"],heroes.rank(self.a,"q")),(2,1))

    def test_public_commands_have_no_effect(self):
        with patch.object(server,"LOCAL_ONLY",False), patch.object(server,"enqueue") as reply:
            for name in ("bot0","bot1","bot2","bot3","god","demon","chest","lobby","end"):
                server.console_message(self.room,self.a,dict(command=name))
                self.assertIn("localhost",reply.call_args.args[1]["text"])
        self.assertNotIn("god",self.a)
        self.assertEqual(self.game.phase,"islands")
        self.assertEqual(self.game.next_hunt,600)
        self.assertEqual(self.room["bot_limit"],3)

    @patch.object(server,"LOCAL_ONLY",True)
    def test_end_requires_active_match(self):
        room=server.fresh_room()
        p=server.new_player(room,"one","Pirate",harbor.PORTS[0])
        room["players"][p["id"]]=p
        server.console_message(room,p,dict(command="end"))
        self.assertEqual(room["phase"],"hub")
        p["session"]={"user":"one"}
        server._setup_match(room,"hero",self.now)
        self.assertTrue(room["loading"])
        server.console_message(room,p,dict(command="end"))
        self.assertEqual(room["phase"],"play")
        self.assertIsNone(room["locked"])

    @patch.object(server,"LOCAL_ONLY",True)
    def test_end_previews_unranked_victory_and_locks_real_stats(self):
        for mode in ("hero","trial"):
            with self.subTest(mode=mode),patch.dict(server.rooms,{"test":self.room}):
                room=self.room
                server._setup_match(room,mode,self.now)
                g=self.game=room["portgame"]
                if mode=="hero":
                    g.start_forest(self.now)
                    g.credit(self.b,5000,0,self.now)
                    self.board()
                self.a.update(damage=123,frags=1,hp=50)
                self.b.update(objective=700,damage=456,frags=4,hp=118)
                self.assertNotEqual(server.ranking(room)[0]["id"],self.a["id"])
                def end(p):
                    session=dict(room="test",id=p["id"])
                    asyncio.run(server.handle_message(session,None,None,json.dumps(dict(t="console_command",command="end"))))
                end(self.a)
                self.assertEqual(room["phase"],"score")
                self.assertEqual(server.match_blob(room)["port"]["phase"],"victory")
                end(self.b)
                self.now=room["deadline"]+.01
                server.update_match(room,.05,self.now)
                self.assertEqual(room["phase"],"result")
                result=room["result"]
                self.assertEqual(result["winners"],[self.a["id"]])
                self.assertFalse(result["ranked"])
                self.assertEqual(result["rows"][0]["id"],self.a["id"])
                self.assertEqual(result["rows"][0]["damage"],123)
                self.assertEqual(result["rows"][1]["frags"],4)
                self.assertEqual(result["rows"][1]["objective"],700)
                self.assertIn(self.a["id"],room["pending"])

    @patch.object(server,"LOCAL_ONLY",True)
    def test_local_commands_during_match_and_return(self):
        room=server.fresh_room()
        p=server.new_player(room,"one","Pirate",harbor.PORTS[0])
        room["players"]["one"]=p
        def command(name):
            server.console_message(room,p,dict(command=name))
        command("demon")
        self.assertFalse(room.get("portgame"))
        command("bot0")
        command("god")
        server.begin_match(room,"harbor",self.now)
        g=room["portgame"]
        self.assertEqual(len(g.players),1)
        self.assertEqual(g.phase,"gate")
        command("chest")
        self.assertEqual(g.snapshot(self.now)["huntIn"],30)
        command("bot2")
        self.assertEqual(len(g.players),3)
        self.assertEqual({q["name"] for q in g.players.values() if q.get("bot")},{"Koko","Fenris"})
        self.assertEqual({q["port"] for q in g.players.values()},{0,1,2})
        server.hurt_player(room,p,room["players"]["bot0"],200)
        self.assertEqual(p["hp"],118)
        self.now+=5
        command("demon")
        self.assertEqual(g.phase,"dusk")
        command("bot1")
        self.assertEqual(set(g.saved),set(g.players))
        while g.phase!="battle":
            self.now=g.until+.01
            server.update_match(room,.05,self.now)
        command("bot3")
        self.assertEqual(len(g.players),4)
        self.assertEqual({q["level"] for q in g.players.values()},{15})
        self.assertTrue(p["god"])
        command("chest")
        self.assertEqual(g.next_hunt,30)
        self.now=g.until+.01
        server.update_match(room,.05,self.now)
        self.assertEqual(g.phase,"last")
        command("bot0")
        self.assertEqual(len(g.players),1)
        g.tick(self.now)
        self.assertEqual(g.phase,"prize")
        command("bot1")
        for phase in ("recall","return","islands"):
            self.now=g.until+.01
            server.update_match(room,.05,self.now)
            self.assertEqual(g.phase,phase)
        self.assertAlmostEqual(g.snapshot(self.now)["huntIn"],24.99)
        self.assertEqual(p["wallet"],2000)
        self.assertEqual(g.players["bot0"]["level"],1)
        self.assertTrue(p["god"])
        command("god")
        self.assertFalse(p["god"])
        self.now+=26
        g.tick(self.now)
        self.assertIsNotNone(g.hunt_start)

    @patch.object(server,"LOCAL_ONLY",True)
    def test_storm_locks_positions_from_first_dark_frame(self):
        g=self.game
        g.move(self.a,harbor.CENTER)
        positions={pid:server.position(p) for pid,p in g.players.items()}
        server.console_message(self.room,self.a,dict(command="demon"))
        session=dict(room="test",id=self.a["id"])
        self.assertEqual(g.phase,"dusk")
        with patch.dict(server.rooms,{"test":self.room}):
            for kind in ("drift","state"):
                raw=json.dumps(dict(t=kind,voyage=g.revision,x=self.a["x"]+50,y=self.a["y"],dodge=1))
                asyncio.run(server.handle_message(session,None,None,raw))
                self.advance(.5)
                self.assertEqual({pid:server.position(p) for pid,p in g.players.items()},positions)
        self.assertFalse(self.sim.hit(self.b,self.a,10,"a",0))
        for phase in ("lift","stun","seal","slam","extract"):
            self.next_phase(phase)
            self.assertEqual({pid:server.position(p) for pid,p in g.players.items()},positions)
            self.assertEqual(g.ashore,positions)
            self.assertEqual(server.position(g.saved[self.a["id"]]),positions[self.a["id"]])

    def test_warning_tracks_active_island_seconds(self):
        g=self.game
        start=g.start
        self.assertIsNone(g.snapshot(start+569.999)["huntIn"])
        self.assertEqual(g.snapshot(start+570)["huntIn"],30)
        self.assertEqual(g.snapshot(start+599.75)["huntIn"],.25)
        g.treasure(start+599.99)
        self.assertIsNone(g.hunt_start)
        g.treasure(start+600.02)
        self.assertEqual(g.hunt_start,start+600)
        self.assertIsNone(g.snapshot(start+600.02)["huntIn"])
        g.move(self.a,harbor.CENTER)
        g.treasure(start+600.5)
        g.treasure(start+608.5)
        self.assertEqual(g.snapshot(start+1178.5)["huntIn"],30)
        g.set_phase("lift",start+1178.5,2.2)
        self.assertIsNone(g.snapshot(start+1179)["huntIn"])
        g.paused=120
        g.set_phase("islands",start+1298.5,0)
        self.assertEqual(g.snapshot(start+1298.5)["huntIn"],30)

    def test_treasure_continuous_hold_and_single_payment(self):
        g=self.game
        g.tried=True
        self.advance(600)
        self.assertIsNotNone(g.hunt_start)
        g.move(self.a,harbor.CENTER)
        self.advance(.1)
        self.advance(7.7)
        g.move(self.a,harbor.PORTS[0])
        self.advance(.1)
        self.assertNotIn(self.a["id"],g.hunt)
        for p in (self.a,self.b):g.move(p,harbor.CENTER)
        self.advance(.1)
        self.advance(7.99)
        self.assertFalse(self.a["wallet"]+self.b["wallet"])
        self.advance(.02)
        self.assertIsNone(g.hunt_start)
        self.advance(1)
        self.assertEqual(sorted([self.a["wallet"],self.b["wallet"]]),[0,1000])
        self.assertFalse(self.a["objective"]+self.b["objective"])

    def test_trial_launches_on_the_end_of_the_judge_line(self):
        g=self.game
        g.lift(self.now)
        for phase in ("lift","stun","seal","slam","extract","muster","hush"):
            self.next_phase(phase)
        self.assertTrue(g.locked and g.boarded)
        self.assertIs(g.nav,harbor.trial_nav)
        self.assertFalse(self.room["battle"].hit(self.a,self.b,10,"a",0))
        self.next_phase("ritual")
        # The verdict lasts 2.4 seconds, including after the longer hush.
        launch=g.until-g.duration+2.4
        g.tick(launch-.001)
        self.assertEqual(g.phase,"ritual")
        for p in g.players.values():
            self.assertEqual(server.position(p),harbor.MUSTER[p["port"]])
        g.tick(launch+.001)
        self.assertEqual(g.phase,"scatter")
        self.assertTrue(g.locked)
        for p in g.players.values():
            self.assertEqual(server.position(p),harbor.TRIAL_SPAWNS[p["port"]])
        g.tick(launch+.551)
        self.assertEqual(g.phase,"battle")
        self.assertFalse(g.locked)

    def test_awaken_once_and_pause_island_time(self):
        g=self.game
        self.assertEqual(g.until-g.start,300)
        self.advance(299)
        for v in self.sim.units[:4]:self.sim.hit(self.a,v,500,"a",0)
        self.assertEqual(g.snapshot(self.now)["camps"],[list(self.sim.units[0]["guard"])])
        g.drop(*harbor.CENTER,self.now,111,0)
        self.assertIn(self.b,list(self.sim.targets(self.a)))
        self.assertTrue(self.sim.hit(self.a,self.b,10,"a",0))
        self.next_phase("dusk")
        frozen=g.clock(self.now)
        self.assertEqual(frozen,g.start+300)
        self.assertFalse(self.sim.hit(self.a,self.b,10,"a",0))
        for phase,seconds in [("dusk",4),("lift",2.65),("stun",6.56),("seal",.46),("slam",5.37),
                              ("extract",3.04),("muster",3.05),("hush",2.95),("ritual",2.4),("scatter",.55)]:
            self.assertEqual(g.phase,phase)
            self.assertTrue(g.locked)
            self.assertEqual(g.duration,seconds)
            if phase=="lift":
                cue=g.until-g.duration
                self.assertAlmostEqual(3.35-(g.until-cue),.7)
            if phase=="stun":self.assertAlmostEqual((g.until-cue)-9.01,.2)
            if phase=="slam":
                impact=g.until-g.duration
                self.assertAlmostEqual(impact-cue,9.67)
                self.assertAlmostEqual(11.47-(impact-cue),1.8)
                self.assertAlmostEqual(g.until-cue,15.04)
            if phase=="muster":self.assertAlmostEqual(g.until-impact,11.46)
            if phase=="hush":self.assertAlmostEqual(g.until-cue,24.08)
            self.advance(g.until-self.now+.01)
        trial=self.room["battle"]
        self.assertIsNot(trial,self.sim)
        self.assertFalse(trial.snapshot()["units"])
        self.assertNotIn(self.sim.units[0],list(trial.targets(self.a)))
        self.assertTrue(trial.hit(self.a,self.b,10,"a",0))
        self.assertEqual(g.duration,60)
        self.next_phase("last")
        self.assertEqual(g.duration,30)
        self.next_phase("sudden")
        self.next_phase("prize")
        self.next_phase("recall")
        self.next_phase("return")
        self.assertEqual(g.clock(self.now),frozen)
        self.next_phase("islands")
        self.assertIs(self.room["battle"],self.sim)
        self.assertTrue(g.loot)
        self.assertTrue(self.sim.snapshot()["units"])
        self.assertEqual(g.snapshot(self.now)["elapsed"],300.01)
        self.assertEqual(g.snapshot(self.now)["camps"],[list(self.sim.units[0]["guard"])])
        self.advance(180)
        self.assertFalse(g.loot)
        self.assertEqual(g.phase,"islands")

    @patch.object(server,"MODES",(*server.MODES,"trial"))
    def test_trial_menu_launch_with_bots_and_loading_when_enabled(self):
        room=server.fresh_room()
        room["bot_limit"]=3
        player=server.new_player(room,"one","Pirate",server.MAP_BUTTONS["riviera"],look="jarl")
        room["players"]["one"]=player
        player["session"]={"id":"one","room":"test"}
        asyncio.run(server.on_mode(room,player,dict(mode="trial",map="riviera")))
        self.assertEqual(room["proposal"],"trial")
        with patch.object(server,"broadcast") as send:
            server.resolve_invite(room,self.now)
        layout=send.call_args.args[1]["match"]["layout"]
        self.assertIsNone(layout[7]["collision"][0])
        self.assertEqual(layout[7]["collision"][1],harbor.trial_nav.data)
        game=room["portgame"]
        self.assertEqual(room["mode"],"trial")
        self.assertEqual(game.phase,"loading")
        self.assertTrue(game.standalone and game.boarded and game.locked)
        self.assertEqual(len(room["loaded"]),3)
        self.assertEqual(len(game.players),4)
        self.assertTrue(all(p["level"]==15 for p in game.players.values()))
        self.assertEqual(len(room["battle"].coins),4)
        self.assertFalse(room["battle"].units)
        server.update_match(room,.03,self.now+5)
        self.assertEqual(game.phase,"loading")
        with patch.dict(server.rooms,{"test":room}):
            msg=json.dumps(dict(t="assets_ready",token=room["loading"]))
            asyncio.run(server.handle_message(player["session"],None,None,msg))
        server.update_match(room,.03,self.now+6)
        self.assertEqual(game.phase,"muster")
        self.assertEqual(game.duration,.45)
        for phase in ("ritual","scatter","battle"):
            server.update_match(room,.03,game.until+.01)
            self.assertEqual(game.phase,phase)
        self.assertEqual(game.duration,60)
        self.assertEqual({server.position(p) for p in game.players.values() if not p.get("bot")},
                         {harbor.TRIAL_SPAWNS[0]})

    def test_standalone_champion_wins_without_island_or_gold(self):
        server._setup_match(self.room,"trial",self.now)
        self.game=self.room["portgame"]
        self.assertEqual(self.game.phase,"muster")
        for phase in ("ritual","scatter","battle"):
            self.next_phase(phase)
        server.kill_player(self.room,self.b,self.a)
        self.advance(harbor.RESPAWN+.1)
        self.assertTrue(self.b["alive"])
        self.next_phase("last")
        self.assertEqual(self.game.duration,30)
        self.a["frags"]=15
        for p in self.game.players.values():
            if p is not self.b:server.kill_player(self.room,p,self.b)
        self.advance(.05)
        self.assertEqual(self.game.phase,"prize")
        self.assertEqual(self.game.champion,self.b["id"])
        self.advance(self.game.until-self.now+.01)
        self.assertEqual(self.room["phase"],"score")
        score=self.room["locked"]
        self.assertEqual(score["mode"],"trial")
        self.assertEqual(score["winners"],[self.b["id"]])
        self.assertFalse(any(row["powerups"] for row in score["rows"]))
        self.advance(4.1)
        self.assertEqual(self.room["place"],"hub")
        self.assertNotIn("portgame",self.room)
        self.assertEqual(self.b["level"],1)

    def test_trial_routes_and_solid_cover(self):
        self.board()
        field=self.game.nav
        self.assertEqual(len(set(harbor.TRIAL_SPAWNS)),4)
        for spawn in harbor.TRIAL_SPAWNS:
            self.assertTrue(field.walk(*spawn))
            for goal in harbor.TRIAL_HEALS+harbor.MUSTER:
                self.assertTrue(field.walk(*goal))
                path=field.route(spawn,goal,connected=True)
                self.assertTrue(path)
                self.assertEqual(path[-1],goal)
                for a,b in zip([spawn]+path,path):
                    self.assertTrue(field.clear(a,b))
        for x,y,_,u,v,_ in harbor.TRIAL["walls"]:
            a,b=(x+u)/2,(y+v)/2
            dx,dy=(v-y)*.34,(x-u)*.34
            start=harbor.trial_point(a+dx,b+dy)
            end=harbor.trial_point(a-dx,b-dy)
            self.assertTrue(field.walk(*start) and field.walk(*end))
            self.assertFalse(field.clear(start,end))
            self.assertTrue(field.clear(start,field.slide(start,end)))
        for x,y,_,_ in harbor.TRIAL["pillars"]:
            self.assertFalse(field.walk(*harbor.trial_point(x,y)))
        for start in harbor.TRIAL_SPAWNS:
            edge=tuple(2*a-b for a,b in zip(start,(harbor.cx,harbor.cy)))
            self.assertFalse(field.walk(*edge))
            self.assertTrue(field.walk(*field.slide(start,edge)))

    def test_island_potions_are_accessible_and_restore_thirty_percent(self):
        self.assertEqual(len(set(harbor.ISLAND_HEALS)),16)
        self.assertEqual(len(self.sim.snapshot()["coins"]),16)
        for pot in self.sim.coins:
            xy=server.position(pot)
            with self.subTest(position=xy):
                self.assertTrue(harbor.walk(*xy))
                self.assertFalse(harbor.nav.blocked(*xy,90,coast=True))
                self.assertTrue(harbor.nav.route(harbor.CENTER,xy,connected=True))
                self.assertGreater(min(dist(xy,v["home"]) for v in self.sim.units),300)
                self.game.move(self.a,xy)
                self.a["hp"]=heroes.cap(self.a)
                self.advance(.05)
                self.assertEqual(pot["at"],0)
                self.a["hp"]=40
                self.advance(.05)
                self.assertEqual(self.a["hp"],75)
                self.assertAlmostEqual(pot["at"],self.now+20)
        self.assertEqual(self.sim.snapshot()["coins"],[])
        self.a["hp"]=heroes.cap(self.a)-3
        self.advance(19.9)
        self.assertEqual(self.a["hp"],heroes.cap(self.a)-3)
        self.advance(.11)
        self.assertEqual(self.a["hp"],heroes.cap(self.a))

    def test_half_second_respawn_on_island_and_in_trial(self):
        for phase in ("islands","battle"):
            if phase=="battle":self.board()
            self.assertEqual(self.game.phase,phase)
            normal=heroes.movement(self.b,self.game.clock(self.now))
            server.kill_player(self.room,self.b,self.a)
            self.advance(.49)
            self.assertFalse(self.b["alive"])
            self.assertNotIn("respawn_boost",self.b)
            self.advance(.01)
            self.assertTrue(self.b["alive"])
            self.assertEqual(self.b["hp"],heroes.cap(self.b))
            at=self.game.clock(self.now)
            self.assertAlmostEqual(heroes.public(self.b,at)["move"],normal*1.4)
            self.assertAlmostEqual(heroes.movement(self.b,at+2.999),normal*1.4)
            self.assertAlmostEqual(heroes.movement(self.b,at+3),normal)

    def test_trial_potions_are_shared_capped_and_regrow(self):
        self.board()
        arena=self.room["battle"]
        self.assertFalse(arena.units)
        self.assertEqual(len(arena.coins),4)
        self.assertEqual([server.position(c) for c in arena.coins if c["heal"]],harbor.TRIAL_HEALS)
        pot=arena.coins[0]
        self.game.move(self.a,server.position(pot))
        self.advance(.05)
        self.assertEqual(pot["at"],0)
        self.game.move(self.b,server.position(pot))
        self.a["hp"]=self.b["hp"]=30
        self.advance(.05)
        self.assertEqual((self.a["hp"],self.b["hp"]),(60,30))
        self.game.move(self.a,harbor.TRIAL_SPAWNS[0])
        self.b["hp"]=heroes.cap(self.b)-5
        self.advance(19.9)
        self.assertEqual(self.b["hp"],heroes.cap(self.b)-5)
        self.advance(.2)
        self.assertEqual(self.b["hp"],heroes.cap(self.b))
        self.assertEqual([server.position(c) for c in self.sim.coins],harbor.ISLAND_HEALS)

    def test_pvp_transfer_and_return(self):
        self.a.update(x=self.a["x"]+80,xp=35,wallet=12,hp=90,objective=220)
        loc=server.position(self.a)
        self.a.update(shadow=self.now+300,origin=loc,hook_until=self.now+300,rope=loc)
        self.board()
        self.assertFalse(self.a.get("rope"))
        for p in self.room["players"].values():
            self.assertEqual(server.position(p),server.respawn_spot(self.room,p))
            self.assertTrue(self.game.walk(p["x"],p["y"]))
            self.assertIs(self.game.nav,harbor.trial_nav)
        x,y=server.position(self.a)
        for offset in (-1,0):
            self.now+=.2
            asyncio.run(server.on_state(self.room,self.a,dict(x=x+45,y=y,life=self.a["life"],voyage=self.game.revision+offset)))
            self.assertEqual(server.position(self.a),(x if offset else x+45,y))
        self.next_phase("last")
        for p in list(self.room["players"].values())[1:]:server.kill_player(self.room,p,self.a)
        self.advance(.1)
        self.assertEqual(self.game.phase,"prize")
        self.next_phase("recall")
        self.next_phase("return")
        self.next_phase("islands")
        self.assertEqual(server.position(self.a),loc)
        self.assertEqual((self.a["xp"],self.a["wallet"],self.a["hp"],self.a["objective"]),(35,2012,90,220))
        self.assertIs(self.game.nav,harbor.nav)
        self.assertTrue(self.sim.valid_gate(*harbor.CENTER))
        self.assertGreater(self.a["safe"],self.game.clock(self.now))

    def test_bank_loot_and_win(self):
        g=self.game
        g.drop(*server.position(self.a),self.now,18,1)
        self.act(self.b,"pickup",1)
        self.assertEqual(self.b["wallet"],0)
        self.b.update(x=self.a["x"],y=self.a["y"])
        self.act(self.a,"pickup",1)
        self.act(self.b,"pickup",1)
        self.assertEqual((self.a["wallet"],self.a["gems"],self.b["wallet"]),(18,1,0))
        g.tick(self.now)
        self.assertEqual(self.a["objective"],0)
        x,y=harbor.BASES[0]["chest"]
        self.a.update(x=x+280,y=y)
        g.tick(self.now)
        self.advance(.2)
        secured=18+harbor.GEM_VALUE
        self.assertEqual(self.a["objective"],secured)
        self.a.update(wallet=41,gems=2)
        server.kill_player(self.room,self.a,self.b)
        self.assertEqual((self.a["wallet"],self.a["gems"],self.a["objective"]),(0,0,secured))
        self.b.update(x=x+280,y=y)
        self.act(self.b,"pickup",2)
        self.assertEqual((self.b["wallet"],self.b["gems"]),(41+harbor.RULES["killGold"],2))
        g.tick(self.now)
        self.assertEqual(self.b["objective"],0)
        self.advance(5.1)
        self.a.update(x=x+280,y=y,wallet=harbor.GOAL-secured)
        self.advance(.05)
        self.advance(40)
        self.assertEqual(self.room["phase"],"score")
        self.assertEqual(self.room["locked"]["winners"],[self.a["id"]])
        self.advance(4.1)
        self.assertEqual(self.room["phase"],"result")
        self.assertFalse(self.room["result"]["ranked"])

    def test_last_stand_prize_and_coin_conservation(self):
        self.a.update(wallet=15,gems=3)
        self.board()
        server.kill_player(self.room,self.a,self.b)
        self.assertFalse(self.game.loot)
        self.assertEqual(self.game.saved[self.a["id"]]["wallet"],15)
        self.advance(5.1)
        self.assertTrue(self.a["alive"])
        self.assertTrue(self.game.walk(*server.position(self.a)))
        self.next_phase("last")
        server.kill_player(self.room,self.b,self.a)
        self.advance(6)
        asyncio.run(server.on_spawn(self.room,self.b,{}))
        self.assertFalse(self.b["alive"])
        for p in list(self.room["players"].values())[2:]:server.kill_player(self.room,p,self.a)
        self.advance(.05)
        self.assertEqual(self.game.phase,"prize")
        self.act(self.a,"claim")
        self.act(self.a,"claim")
        self.assertEqual(self.game.duration,3)
        self.advance(1.5)
        self.assertEqual(self.game.prize_paid,1000)
        self.assertEqual(self.game.saved[self.a["id"]]["wallet"],1015)
        self.game.tick(self.now)
        self.assertEqual(self.game.prize_paid,1000)
        self.next_phase("recall")
        self.assertTrue(all(p["alive"] for p in self.game.players.values()))
        self.next_phase("return")
        self.assertEqual(self.a["wallet"],2015)
        self.next_phase("islands")
        self.advance(.5)
        self.assertEqual(self.a["wallet"],2015)
        self.assertEqual(self.a["gems"],3)
        self.assertEqual(self.a["objective"],0)
        self.assertTrue(all(p["alive"] for p in self.room["players"].values()))
        self.assertFalse(self.game.loot)

    def test_mutual_elimination_awards_one_prize(self):
        self.board()
        self.next_phase("last")
        self.b["damage"]=41
        for p in self.game.players.values():
            p["hp"]=0
            server.kill_player(self.room,p,None)
        self.advance(.05)
        self.assertEqual(self.game.champion,self.b["id"])
        for phase in ("recall","return","islands"):self.next_phase(phase)
        self.assertEqual(sum(p["wallet"] for p in self.game.players.values()),2000)

    @patch("harbor.random",return_value=0)
    def test_hook_refund_and_last_hit_speed(self,roll):
        p=self.a
        p.update(look="wick")
        heroes.reset(p)
        target=self.sim.units[0]
        p["cd"]["e"]=self.now+10
        self.sim.hit(p,target,1,"e",0)
        self.sim.now+=1.99
        with patch.object(self.sim,"emit") as events:
            self.sim.hit(self.b,target,target["hp"],"a",0)
        self.assertTrue(any(event.args==("bounty",) and event.kwargs["bonus"]=="speed"
                            and event.kwargs["id"]==self.b["id"] for event in events.call_args_list))
        self.assertEqual(p["wallet"],0)
        self.assertGreater(self.b["wallet"],0)
        self.assertNotIn("e",p["cd"])
        self.assertFalse(self.game.loot)
        self.assertEqual(heroes.movement(p,self.sim.now),1.02)
        self.assertEqual(heroes.movement(self.b,self.sim.now),harbor.BOOST_SPEED)
        self.assertEqual(heroes.movement(self.b,self.sim.now+harbor.BOOST_DURATION),1)

    def test_heal_goes_to_killer_once_and_caps_at_max(self):
        for p in (self.a,self.b):p["hp"]=40
        with patch("harbor.random",return_value=0):
            target=self.sim.units[0]
            self.sim.hit(self.b,target,10,"a",0)
            self.sim.hit(self.a,target,500,"a",0)
            self.sim.hit(self.b,target,10,"a",0)
            self.assertEqual((self.a["hp"],self.b["hp"]),(40+round(.055*heroes.cap(self.a)),40))
            self.a["hp"]=heroes.cap(self.a)-1
            self.sim.hit(self.a,self.sim.units[1],500,"a",0)
            self.assertEqual(self.a["hp"],heroes.cap(self.a))
            self.a.update(alive=False,hp=0)
            self.sim.hit(self.a,self.sim.units[2],500,"a",0)
            self.assertEqual(self.a["hp"],0)
            self.assertFalse(self.game.loot)

    def test_flagship_uses_lounge_cover(self):
        x,y=harbor.layout()[7]["ship"]
        for a,b,w,h in server.CABIN_COVER:
            self.assertFalse(harbor.on_deck(x+a+w/2,y+b+h/2))
        self.assertTrue(harbor.on_deck(x+350,y+670))
        self.assertTrue(harbor.dry(*self.chart_position(x+350,y+670)))
        for a,b,r in server.SHIP_BASES:
            self.assertFalse(harbor.on_deck(x+a,y+b))

    def test_side_lane_into_each_base(self):
        for sx in (-1,1):
            for sy in (-1,1):
                def at(x,y):
                    return harbor.offset(sx*x,sy*y)
                self.assertFalse(harbor.walk(*at(475,304)))
                # Sweep the widened turn past the wall, then the outer
                # lane on both sides of the route marker up to spawn.
                first,last=(343,375) if sy<0 else (319,369)
                for v in range(first,last+1):
                    a,b=at(398,v),at(496,v)
                    self.assertEqual(harbor.nav.slide(a,b),b,(sx,sy,v))
                    self.assertEqual(harbor.nav.slide(b,a),a,(sx,sy,v))
                for u in range(465,500,2):
                    self.assertTrue(harbor.nav.clear(at(u,first),at(u,456)),(sx,sy,u))

    def test_side_portal_passages(self):
        for side in (-1,1):
            def at(x,y):
                return harbor.offset(side*x,y)
            for y in (-112,112):
                self.assertFalse(harbor.walk(*at(474,y)))
                self.assertFalse(harbor.nav.clear(at(474,y-20),at(474,y+20)))
            # Loose salvage along the north wall no longer catches feet.
            for y in range(-97,74):
                self.assertTrue(harbor.nav.clear(at(425,y),at(505,y)),(side,y))
            for y in (-98,74):
                self.assertFalse(harbor.nav.clear(at(425,y),at(505,y)))

    def test_north_landing_crossing(self):
        # Leave both exits from the stair apron open all the way to the
        # captains' courts, including the space for passing other players.
        world=harbor.layout()[7]
        x,y=world["objective"]
        s=world["scale"]
        for offset in range(195,271,5):
            v=y-offset*s
            for side in (-1,1):
                end=x+side*280*s
                self.assertTrue(harbor.nav.clear((x,v),(end,v)))
                self.assertFalse(harbor.crosses_cliff((x,v),(end,v)))
                for u in range(0,281,2):
                    self.assertTrue(harbor.walk(x+side*u*s,v))

    def test_clearings(self):
        self.assertEqual(len({c["id"] for c in harbor.CAMPS}),12)
        for camp in harbor.CAMPS:
            area=harbor.prepare(camp["boundary"])
            x,y=camp["center"]
            w,h=camp["size"]
            # The grass masks extend under the masonry. Measure clear floor
            # up to the visible rear shoulder of each bordering wall.
            limit={"small":520,"elite":265 if y>harbor.CENTER[1] else -151,
                   "boss":313 if y>harbor.CENTER[1] else -200}[camp["kind"]]
            edge=harbor.offset(0,limit)[1]
            for point in camp["boundary"]:
                inner=tuple(.1*a+.9*b for a,b in zip((x,y),point))
                inner=inner[0],min(edge,inner[1])
                self.assertTrue(harbor.nav.clear((x,y),inner),(camp["name"],point))
            for v in self.sim.units:
                if v["camp"] is not camp:continue
                self.assertIn(v["home"],camp["spawns"])
                self.assertTrue(harbor.nav.clear(v["guard"],v["home"]))
                a,b=v["home"]
                # Check clearance along and across the rank at each post.
                rx,ry=(11,5) if abs(sin(v["rest_angle"]))>.5 else (5,11)
                for dx in (-rx,rx):
                    for dy in (-ry,ry):
                        self.assertTrue(harbor.nav.clear(v["home"],(a+dx,b+dy)),v["id"])
            total=free=0
            for u in range(x-w//2,x+w//2,20):
                for v in range(y-h//2,y+h//2,20):
                    if v<=edge and harbor.inside(u,v,area):
                        total+=1
                        free+=harbor.walk(u,v)
            self.assertGreater(free/total,.96,camp["name"])

    def test_soulkeeper_shift_takes_cover_first_and_stays_on_land_on_miss(self):
        p=self.a
        p.update(look="wick")
        heroes.reset(p)
        p.update(level=4,x=0,y=0)
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x>=700), \
                patch.object(self.game,"dry",return_value=True) as dry:
            self.sim.cast(p,"hook",0)
            self.assertAlmostEqual(p["hook_until"],self.sim.now+704/1120+.14)
            self.assertAlmostEqual(p["cd"]["hook"],self.sim.now+15)
            p["cd"].clear()
            dry.side_effect=lambda x,y:x<350
            with patch.object(self.game,"walk",side_effect=lambda x,y:x<=320):
                self.sim.cast(p,"hook",0)
                self.assertAlmostEqual(p["hook_until"],self.sim.now+320/1120+.14)

    def test_hook_dash_and_shore(self):
        import math
        for p in self.room["players"].values():
            i=p["port"]
            if not heroes.arcana.skill(p["look"],"move"):
                x,y=harbor.BASES[i]["chest"]
                self.sim.cast(p,"hook",math.atan2(y-p["y"],x-p["x"]))
                self.assertGreater(p["hook_until"],self.sim.now)
            self.sim.cast(p,"dash",0)
            self.assertGreater(p["dash_end"],self.sim.now)
            # Push against the boundary of each forest camp.
            self.sim.push(p,-math.pi/2 if i<2 else math.pi/2,3200)
            self.assertTrue(harbor.walk(*server.position(p)))
            self.assertLess(abs(p["y"]-harbor.PORTS[i][1]),2000)

    def test_reconnect_during_trial_keeps_one_body_and_original_bag(self):
        pid=self.a["id"]
        session=dict(id=pid,room="trip")
        self.a.update(session=session,resume="test-session-secret",wallet=398,objective=730,writer=None)
        async def run():
            self.a["pump"]=asyncio.create_task(asyncio.sleep(100))
            await server.remove_player("trip",pid)
            self.assertTrue(self.a["bot"])
            self.board()
            self.assertEqual(self.a["wallet"],0)
            rejoined=dict(id=None,room=None)
            msg=dict(t="resume",token=self.a["resume"],heroProtocol=server.HERO_PROTOCOL)
            with patch.object(server,"send_json") as reply,patch.object(server,"enqueue") as enqueue:
                await server.handle_message(rejoined,None,None,json.dumps(dict(msg,token="wrong")))
                reply.assert_awaited_once_with(None,{"t":"no_resume"})
                self.assertIsNone(rejoined["id"])
                await server.handle_message(rejoined,None,None,json.dumps(msg))
                snap=enqueue.call_args.args[1]
                self.assertTrue(snap["match"]["layout"])
                self.assertNotIn(msg["token"],json.dumps(snap))
            self.assertEqual(rejoined,session)
            self.assertFalse(self.a["bot"])
            self.assertNotIn("absent",self.a)
            self.a["pump"].cancel()
        with patch.dict(server.rooms,{"trip":self.room},clear=True):
            asyncio.run(run())
            self.next_phase("last")
            for p in list(self.game.players.values()):
                if p is not self.b:server.kill_player(self.room,p,self.b)
            self.advance(.05)
            for phase in ("recall","return","islands"):self.next_phase(phase)
            self.assertIs(self.game.players[pid],self.a)
            self.assertEqual(len(self.game.players),4)
            self.assertFalse(self.a["bot"])
            self.assertEqual((self.a["wallet"],self.a["objective"]),(398,730))

    def test_leave_does_not_end_trip(self):
        session={"room":"trip","id":self.a["id"]}
        self.a.update(session=session,writer=None,queue=None,pump=None,special=False)
        with patch.dict(server.rooms,{"trip":self.room},clear=True):
            asyncio.run(server.handle_message(session,None,None,'{"t":"leave_harbor"}'))
            self.assertEqual(len(self.room["players"]),4)
            self.assertTrue(self.room["players"][self.a["id"]]["bot"])
            self.assertEqual(session["room"],server.HUB_CODE)
            self.assertEqual(len(self.game.snapshot(self.now)["ships"]),4)
            server.update_match(self.room,.05,self.now+.05)
            server.update_match(server.below_deck(),.05,self.now+.05)
            self.assertTrue(self.a["practice"])
            self.assertEqual(self.room["phase"],"play")

    def test_solo_and_deathmatch(self):
        room=server.fresh_room()
        room["players"]["one"]=server.new_player(room,"one","one",(0,0))
        server.begin_match(room,"harbor",self.now)
        self.assertEqual(len(room["players"]),4)
        self.assertEqual(sum(bool(p.get("bot")) for p in room["players"].values()),3)
        solo=room["portgame"]
        solo.tick(solo.until+10)
        self.assertFalse(room["portgame"].boarded)
        server._setup_match(room,"dm",self.now)
        self.assertNotIn("portgame",room)
        self.assertNotEqual(room["deck"],harbor.WALLS)
        self.assertEqual(len(room["battle"].coins),1+len(server.DM_CENTERS)+len(server.DM_HEALS))
