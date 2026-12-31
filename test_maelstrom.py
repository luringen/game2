"""Shared challenge rules and cross-stage regression checks on both islands."""
import asyncio
from collections import Counter
from math import dist
import unittest
from unittest.mock import patch

import combat
import harbor
import heroes
import server
from locomotion import advance, CREW, Neighbours


class ChallengeChecks:
    def setUp(self):
        self.now=2000.
        clock=patch.object(server.time,"monotonic",lambda:self.now)
        clock.start()
        self.addCleanup(clock.stop)
        room=self.room=server.fresh_room()
        for key in ("jarl","rift","wick","ember"):
            p=server.new_player(room,key,key,(0,0))
            p.update(look=key)
            room["players"][key]=p
        if self.mode=="maelstrom":
            self.assertNotIn(self.mode,server.MODES)
            server.begin_match(room,self.mode,self.now)
            self.assertNotEqual(room["mode"],self.mode)
            server._setup_match(room,self.mode,self.now)
        else:
            server.begin_match(room,self.mode,self.now)
        self.game=room["portgame"]
        self.a,self.b,self.c,self.d=room["players"].values()
        self.now=self.game.until+.01
        self.game.tick(self.now)


class LegacyGeometry:
    def test_inset_portals_match_their_arch_and_allow_through_traffic(self):
        g,p=self.game,self.a
        chart=g.chart
        world=g.layout()[7]
        self.assertEqual(world["runes"],[harbor.point(x,y) for x,y in
                         self.portal_positions])
        self.assertEqual(world["portalZones"],harbor.portal_zones(chart.runes))
        for i,((x,y),(nx,ny)) in enumerate(zip(chart.runes,harbor.PORTAL_AXES)):
            with self.subTest(portal=i):
                def at(depth,side=0):
                    return x+nx*depth+ny*side,y+ny*depth-nx*side
                # The sill and approach stay open. Past the arch the staggered
                # rock courses meet both walls all the way to the coast.
                self.assertTrue(chart.nav.clear(at(-250),at(96)))
                for side in (-151,151):
                    self.assertFalse(chart.nav.walk(*at(108,side)))
                for depth in range(34,107,6):
                    for side in range(-54,55,6):
                        self.assertFalse(chart.nav.walk(*at(round(depth*harbor.SCALE),round(side*harbor.SCALE))))
                a,b=at(-250,-360),at(-250,360)
                self.assertTrue(chart.nav.clear(a,b))
                self.assertIsNone(harbor.portal_crossing(a,b,chart.runes))
                # Walk through the actual server movement handler in short steps.
                g.move(p,at(-120))
                p.update(last_state=self.now,travel=0)
                for seq,depth in enumerate(range(-100,81,20),1):
                    self.now+=.08
                    u,v=at(depth)
                    msg=dict(x=u,y=v,life=p.get("life",0),voyage=g.revision,seq=seq)
                    asyncio.run(server.on_state(self.room,p,msg))
                    if depth>=harbor.PORTAL_FRONT[i]:
                        self.assertEqual(server.position(p),chart.runes[harbor.LINKS[i]])
                        break
                    self.assertEqual(server.position(p),(u,v))
                else:self.fail("No crossing on the portal approach")

    def test_each_watch_has_two_gates_across_clear_ground(self):
        m=self.game.chart
        self.assertEqual(len(m.gates),2*len(m.ports))
        for a,b in m.gates:
            for post in (a,b):
                # Socket sits beside the masonry or rock, never buried inside
                # it and never more than one player's radius away.
                self.assertFalse(m.nav.blocked(*post,1,coast=True),post)
                self.assertFalse(m.nav.walk(*post),post)
            for fraction in (.35,.5,.65):
                point=tuple(x+(y-x)*fraction for x,y in zip(a,b))
                self.assertTrue(m.nav.walk(*point),(a,b,point))
                self.assertFalse(m.gate_nav.walk(*point),(a,b,point))

    def test_island(self):
        g=self.game
        m=g.chart
        self.assertIs(m,self.chart)
        self.assertEqual(g.layout()[7]["island"],self.mode)
        self.assertEqual(server.arena_width(self.room),m.size)
        self.assertEqual(len(self.room["battle"].units),self.packs*self.pack_size)
        self.assertEqual(len(m.camps),self.packs)
        for camp in m.camps:
            crew=[v for v in self.room["battle"].units if v["camp"] is camp]
            self.assertEqual(len(camp["groups"]),1)
            for group in camp["groups"]:
                self.assertEqual(group["count"],self.pack_size)
                self.assertTrue(m.nav.route(m.center,group["center"],connected=True))
            self.assertEqual(Counter(v["npc"] for v in crew),
                             {"swabbie":(self.pack_size-2)*len(camp["groups"]),"gunner":2*len(camp["groups"])})
            self.assertTrue(all(m.nav.walk(*heroes.pos(v)) for v in crew))
            self.assertTrue(m.nav.route(m.center,camp["center"],connected=True))
        for pt in m.ports:
            self.assertFalse(m.gate_nav.route(pt,m.center,connected=True))
            self.assertTrue(m.nav.route(pt,m.center,connected=True))
        for pt in m.heals:
            self.assertTrue(m.nav.walk(*pt))
        for i,pt in enumerate(m.runes):
            g.move(self.a,pt)
            g.cross_portal(self.a,self.now)
            self.assertTrue(g.walk(*heroes.pos(self.a)))
            self.assertNotEqual(pt,heroes.pos(self.a))
            self.assertEqual(harbor.LINKS[i],min(range(4),key=lambda j:harbor.dist(m.runes[j],heroes.pos(self.a))))


class ChallengeRules(ChallengeChecks):
    def test_level_six_grants_speed_then_only_xp_up_to_fifteen(self):
        for p in self.game.players.values():
            p.update(xp=775,level=4)
            heroes.award(self.room,p,1)
            self.assertEqual(p["level"],5)
            ranks=dict(p["ranks"])
            speed=heroes.movement(p,self.now)
            for level in range(6,16):
                p["xp"]=heroes.CAMPAIGN["levels"][level-1]-1
                heroes.award(self.room,p,1)
                self.assertEqual(p["level"],level)
                self.assertEqual(p["ranks"],ranks)
                self.assertAlmostEqual(heroes.movement(p,self.now),speed*1.05)
            heroes.award(self.room,p,10000)
            self.assertEqual((p["level"],p["peak"],p["xp"]),(15,15,3836))
            self.assertEqual(p["ranks"],ranks)
            self.assertEqual(combat.points(p),0)
            self.assertAlmostEqual(heroes.public(p,self.now)["move"],speed*1.05)
        server.begin_match(self.room,"harbor",self.now)
        heroes.award(self.room,self.a,10000)
        self.assertEqual(self.a["level"],15)
        self.assertFalse(self.room["portgame"].carried)

    def balance(self,p,amount):
        self.assertEqual((p["objective"],p["wallet"],p["gems"]),(amount,amount,0))

    def test_immediate_credit_and_no_deposit(self):
        g,p=self.game,self.a
        self.assertTrue(g.snapshot(self.now)["carriedBank"])
        v=self.room["battle"].units[0]
        g.reward(p,v,self.now)
        amount=p["wallet"]
        self.assertGreater(amount,0)
        g.reward(p,v,self.now)
        self.balance(p,amount)
        g.credit(p,12,1,self.now)
        g.move(p,g.chart.bases[0]["chest"])
        for t in (1,5,10):g.settle_banks(self.now+t)
        self.balance(p,amount+12+harbor.GEM_VALUE)
        self.assertFalse(g.banking)

    def test_all_packs_return_together_without_a_public_countdown(self):
        sim=self.room["battle"]
        for mob in sim.units:
            mob["hp"]=0
            self.game.crew_fallen(mob,self.now)
        camps=self.game.snapshot(self.now)["camps"]
        self.assertEqual(len(camps),self.packs)
        self.assertTrue(all(len(camp)==2 for camp in camps))
        sim.tick(.05,self.now+59.99)
        self.assertFalse(any(mob["hp"] for mob in sim.units))
        sim.tick(.05,self.now+60)
        self.assertTrue(all(mob["hp"]==mob["cap"] and mob["spawn"]==1 for mob in sim.units))
        self.assertFalse(self.game.pack_timers)

    def test_full_pack_timer_and_treasure_win(self):
        g,a=self.game,self.a
        pack=self.room["battle"].units[:self.pack_size]
        for mob in pack:
            self.assertFalse(g.pack_timers)
            mob["hp"]=0
            g.crew_fallen(mob,self.now)
        self.assertEqual(g.snapshot(self.now)["camps"],[list(pack[0]["guard"])])
        self.assertAlmostEqual(g.pack_timers[pack[0]["guard"]],self.now+60)
        g.tried=True  # Simulate the final hunt after returning from the Trial.
        g.credit(a,harbor.GOAL-harbor.RULES["huntGold"],0,self.now)
        g.move(a,g.chart.center)
        g.warn_chest(self.now)
        arrive=self.now+harbor.RULES["huntWarning"]
        g.tick(arrive)
        g.tick(arrive+harbor.RULES["huntHold"]+.01)
        self.balance(a,harbor.GOAL)
        self.assertEqual(g.phase,"victory")
        self.assertEqual(g.winner,a["id"])

    def test_plunder_once_per_life(self):
        g,a,b=self.game,self.a,self.b
        g.tried=True
        g.credit(a,5000,0,self.now)
        a["helpers"][self.c["id"]]=self.now
        with patch.object(self.room["battle"],"emit") as emit:
            server.kill_player(self.room,a,b)
            server.kill_player(self.room,a,self.c)
            transfers=[m for m in emit.call_args_list if m.args[0]=="plunder"]
            self.assertEqual(len(transfers),1)
            self.assertEqual(transfers[0].kwargs["gold"],500)
        self.balance(a,4500)
        self.balance(b,500)
        self.balance(self.c,0)
        self.now+=.55
        g.tick(self.now)
        self.assertTrue(a["alive"])
        server.kill_player(self.room,a,b)
        self.balance(a,4050)
        self.balance(b,950)
        self.assertFalse(g.loot)

    def trial(self):
        g=self.game
        for phase in ("dusk","lift","stun","seal","slam","extract","muster","scatter","battle"):
            self.now=g.until+.01
            g.tick(self.now)
            self.assertEqual(g.phase,phase)

    def test_match_report_counts_actual_hits_and_only_pirate_kills(self):
        room,g,a,b,c,d=self.room,self.game,self.a,self.b,self.c,self.d
        self.now=g.start+75
        b["shield"]=5
        hp=b["hp"]
        server.hurt_player(room,b,c,15)
        server.hurt_player(room,b,a,999)
        server.hurt_player(room,b,a,999)
        server.hurt_player(room,d,None,999)
        self.assertNotIn("killFeed",server.match_blob(room))
        server.end_match(room,self.now)
        report=room["locked"]
        rows={r["id"]:r for r in report["rows"]}
        self.assertEqual(report["killFeed"],[[75,a["id"],b["id"]]])
        self.assertEqual(rows[a["id"]]["killsByVictim"],{b["id"]:1})
        self.assertEqual(rows[b["id"]]["damageTaken"],hp+5)
        self.assertEqual(rows[a["id"]]["damage"],hp-10)
        self.assertEqual(rows[c["id"]]["assists"],1)
        self.assertEqual(rows[d["id"]]["deaths"],1)

    def test_trial_transfers_survive_return(self):
        g,a,b=self.game,self.a,self.b
        g.credit(a,5000,0,self.now)
        self.trial()
        self.assertEqual(a["level"],15)
        self.balance(a,5000)
        server.kill_player(self.room,a,b)
        self.balance(a,4500)
        self.balance(b,500)
        self.now=g.until+.01
        g.tick(self.now)
        self.assertEqual(g.phase,"last")
        server.kill_player(self.room,a,b)
        self.balance(a,4050)
        self.balance(b,950)
        for p in [self.c,self.d]:server.kill_player(self.room,p,b)
        g.tick(self.now)
        self.assertEqual(g.champion,b["id"])
        g.tick(self.now+1.5)
        self.balance(b,1950)
        for phase in ("recall","return","islands"):
            self.now=g.until+.01
            g.tick(self.now)
            self.assertEqual(g.phase,phase)
        self.balance(a,4050)
        self.balance(b,950+harbor.RULES["bonus"])
        self.assertEqual(a["level"],1)
        server.end_match(self.room,self.now)
        result=self.room["locked"]
        self.assertEqual(result["rows"][0]["id"],a["id"])
        row=next(r for r in result["rows"] if r["id"]==b["id"])
        self.assertEqual(row["frags"],4)
        self.assertEqual(row["killsByVictim"][a["id"]],2)
        self.assertEqual(len(result["killFeed"]),4)

    def test_champion_crosses_goal_but_everyone_finishes_recall(self):
        g,b=self.game,self.b
        g.credit(b,9000,0,self.now)
        places={k:server.position(p) for k,p in g.players.items()}
        self.trial()
        self.now=g.until+.01
        g.tick(self.now)
        for p in (self.a,self.c,self.d):server.kill_player(self.room,p,b)
        g.tick(self.now)
        self.assertEqual(g.phase,"prize")
        for _ in range(2):g.tick(self.now+1.5)
        self.balance(b,10000)
        self.assertIsNone(g.winner)
        for phase in ("recall","return","victory"):
            self.now=g.until+.01
            g.tick(self.now)
            self.assertEqual(g.phase,phase)
            self.assertTrue(all(p["alive"] for p in g.players.values()))
            self.balance(b,11000)
        self.assertEqual(g.winner,b["id"])
        self.assertEqual({k:server.position(p) for k,p in g.players.items()},places)

    def test_no_killer_no_payout(self):
        self.game.credit(self.a,1235,0,self.now)
        server.kill_player(self.room,self.a,None)
        self.balance(self.a,1111)
        self.balance(self.b,0)
        self.assertFalse(self.game.loot)

    def test_victory_from_trial_last_hit(self):
        g,a,b=self.game,self.a,self.b
        g.credit(a,5000,0,self.now)
        g.credit(b,9500,0,self.now)
        server.kill_player(self.room,self.c,b)
        self.trial()
        server.kill_player(self.room,a,b)
        self.balance(b,10000)
        self.assertEqual(g.winner,b["id"])
        self.assertTrue(g.locked and g.boarded)
        g.tick(self.now+1.5)
        self.assertTrue(g.finished)
        server.end_match(self.room,self.now+1.5)
        self.assertEqual(self.room["locked"]["winners"],[b["id"]])
        self.assertEqual(self.room["locked"]["rows"][0]["frags"],2)


class MaelstromTests(ChallengeRules,LegacyGeometry,unittest.TestCase):
    mode="maelstrom"
    chart=harbor.REACH_CHART
    packs,pack_size=12,5
    portal_positions=((500,220),(831,500),(500,780),(169,500))


class HeroChallengeTests(ChallengeRules,unittest.TestCase):
    mode="hero"

    def test_decisions_are_bounded_and_recover_after_a_miss(self):
        bot,target=self.a,self.b
        bot.update(x=0,y=0,target=target,look="jarl",caution=.5,fire_at=0)
        target.update(x=360,y=0,vx=0,vy=0)
        with patch("harbor.random",return_value=0):
            self.game.duel_plan(bot,None,self.now)
            self.assertTrue(.18<=bot["fire_at"]-self.now<=.36)
            self.assertTrue(.19<=abs(bot["aim_error"])<=.32)
            self.assertLess(bot["duel_range"],160)
            first=bot["fire_at"]
            self.game.duel_plan(bot,target,self.now+.4)
            self.assertEqual(first,bot["fire_at"])
            self.assertLess(abs(bot["aim_error"]),.05)
            self.game.duel_plan(bot,target,self.now+1.5)
            self.assertGreater(bot["duel_range"],250)
        bot["target"]=None
        self.game.duel_plan(bot,target,self.now+2)
        self.assertNotIn("duel_range",bot)
        self.assertEqual(bot["aim_error"],0)

    def test_melee_bots_close_and_still_aim_at_mobs(self):
        for key in ("rift","monk"):
            self.a.update(x=0,y=0,look=key,target=dict(x=100,y=0,npc=True))
            self.game.duel_plan(self.a,None,self.now)
            self.assertLess(self.a["duel_range"],110)
            self.assertLess(abs(self.a["aim_error"]),.03)

    def test_trial_requires_5000_gold_and_can_only_start_once(self):
        g=self.game
        g.credit(self.a,4999,0,self.now)
        g.tick(self.now+600)
        self.assertEqual(g.phase,"islands")
        g.credit(self.b,5000,0,self.now+601)
        g.tick(self.now+601)
        self.assertEqual(g.phase,"dusk")
        self.assertTrue(g.tried)
        g.summon(self.now+620)
        g.restore(self.now+680)
        g.land(self.now+681)
        g.credit(self.a,123,0,g.clock(self.now+682))
        g.tick(self.now+682)
        self.assertEqual(g.phase,"islands")
    packs,pack_size=24,5

    def test_ffa_uses_saved_island_without_sandbox_rules(self):
        g=self.game
        zones=harbor.model_zones.load()
        self.assertTrue(zones)
        saved=harbor.model_chart({},zones)
        world=g.layout()[7]
        self.assertEqual(world["island"],"hero")
        self.assertEqual(world["model"],saved.model)
        self.assertEqual(world["collision"],[saved.nav.data,harbor.trial_nav.data])
        self.assertEqual(world["rules"]["muster"],harbor.MUSTER)
        self.assertNotIn("zoneState",world)
        self.assertFalse(g.model or g.tried or self.room.get("edit_model"))
        self.assertEqual(len(self.room["battle"].units),112)
        self.assertCountEqual([server.position(p) for p in g.players.values()],g.chart.starts)
        self.assertEqual(g.layout()[3],saved.ports)
        for p in g.players.values():
            self.assertEqual(p["level"],1)
            self.assertTrue(g.chart.gate_nav.walk(*server.position(p)))
            self.assertFalse(g.chart.gate_nav.route(server.position(p),saved.center,connected=True))
            self.assertTrue(g.nav.route(server.position(p),saved.center,connected=True))
        g.move(self.a,g.chart.runes[0])
        g.cross_portal(self.a,self.now)
        x,y=g.chart.runes[2]
        self.assertEqual(server.position(self.a),(x,y-18*g.chart.model["sy"]))

    def test_ffa_assigns_each_deck_once_independently_of_join_order(self):
        for first in range(4):
            def rotate(ports):
                ports[:]=ports[first:]+ports[:first]
            with patch.object(harbor,"shuffle",rotate):
                g=harbor.Harbor(self.room,server.LOOKS,self.now)
            self.assertEqual(self.a["port"],first)
            self.assertCountEqual([p["port"] for p in g.players.values()],range(4))
            for p in g.players.values():
                self.assertEqual(server.position(p),g.chart.starts[p["port"]])
                self.assertEqual(g.spawn(p),g.chart.ports[p["port"]])

    def test_ship_countdown_then_diamond_respawns(self):
        g=self.game
        g.preparation(self.now)
        self.assertEqual(g.phase,"gate")
        self.assertEqual(g.layout()[7]["gates"],g.chart.gates)
        for p in g.players.values():
            i=p["port"]
            deck,diamond=server.position(p),g.chart.ports[i]
            self.assertEqual(deck,g.chart.starts[i])
            self.assertEqual(g.ship(p,self.now)["z"],192 if i<2 else -192)
            self.assertFalse(g.nav.clear(deck,diamond))
            self.assertFalse(server.clear_shot(self.room,deck,diamond))
        g.tick(g.until-.01)
        self.assertIs(g.nav,g.chart.gate_nav)
        self.now=g.until
        g.tick(self.now)
        self.assertEqual(g.phase,"islands")
        for p in g.players.values():
            i=p["port"]
            self.assertEqual(server.position(p),g.chart.starts[i])
            self.assertTrue(g.nav.clear(server.position(p),g.chart.ports[i]))
            self.assertTrue(server.clear_shot(self.room,server.position(p),g.chart.ports[i]))
            g.move(p,g.chart.center)
            server.kill_player(self.room,p,None)
            self.assertFalse(p["alive"])
        self.now+=harbor.RESPAWN+.01
        g.tick(self.now)
        for p in g.players.values():
            self.assertTrue(p["alive"])
            self.assertEqual(server.position(p),g.chart.bases[p["port"]]["court"])
            self.assertEqual(g.ship(p,self.now)["z"],0)


class LegacyHeroIslandTests(ChallengeRules,LegacyGeometry,unittest.TestCase):
    def setUp(self):
        # Keep coverage of the archived bridges and farming routes.
        self.enterContext(patch.dict(harbor.ISLANDS,hero=self.chart))
        super().setUp()

    mode="hero"
    chart=harbor.HERO_CHART
    packs,pack_size=20,5
    portal_positions=((580,214),(954,580),(580,946),(206,580))

    def test_equal_farming_routes_and_southern_bridges(self):
        m=self.chart
        distances={}
        for camp in m.camps:
            start=m.ports[camp["biome"]]
            end=camp["groups"][0]["center"]
            path=m.nav.smooth(start,m.nav.route(start,end,connected=True))
            self.assertEqual(path[-1],end)
            length=sum(dist(a,b) for a,b in zip([start]+path,path))
            distances.setdefault(camp["id"].split("-")[-1],[]).append(length)
        for lane,lengths in distances.items():
            self.assertEqual(len(lengths),4)
            self.assertLess(max(lengths)/min(lengths),1.04,lane)
        self.assertEqual(len(m.bridges),2)
        for bridge in m.bridges:
            x,y=bridge["center"]
            w,h=bridge["size"]
            for dx in (-w/3,0,w/3):
                a,b=(x+dx,y-h/2-55),(x+dx,y+h/2+55)
                self.assertTrue(m.nav.clear(a,b))
                self.assertEqual(m.nav.slide(b,a),a)
            for side in (-1,1):
                self.assertFalse(m.nav.walk(x+side*w/2,y))
                self.assertFalse(m.nav.walk(x+side*(w/2+42),y))
                self.assertLess(dist((x,y),m.nav.slide((x,y),(x+side*w,y))),w/2)

    def test_idle_packs_ignore_passing_pirates_but_defend_their_post(self):
        sim=self.room["battle"]
        sim.now=self.now
        self.a.update(safe=0,dodge=False)
        m=self.chart
        # Walk the old pull points at the mouths of all twenty camps.
        for camp in m.camps:
            base=m.bases[camp["biome"]]
            lane=camp["id"].split("-")[-1]
            x,y={"watch":(246,362),"crossing":(136,362),"shoal":(400,215),
                 "narrows":(400,156),"crown":(88,65)}[lane]
            at=harbor.point(580-base["side"]*x,580-base["approach"]*y)
            self.assertTrue(m.nav.walk(*at),camp["id"])
            self.game.move(self.a,at)
            sim.npcs(.05)
            self.assertTrue(all(v["state"]=="idle" for v in sim.units),camp["id"])
        for camp in m.camps:
            post=camp["groups"][0]["center"]
            sim.now+=5  # Let the previous group's alert expire.
            self.game.move(self.a,post)
            sim.npcs(.05)
            engaged=[v for v in sim.units if v.get("alert",0)>sim.now]
            self.assertEqual(len(engaged),5,camp["id"])
            for v in engaged:
                self.assertEqual(v["guard"],post)
                self.assertEqual(v["quarry"],self.a["id"])

    def test_all_guards_can_leave_and_return(self):
        m=self.chart
        sim=self.room["battle"]
        self.assertEqual(len({v["home"] for v in sim.units}),100)
        for v in sim.units:
            camp=v["camp"]
            x,y=m.bases[camp["biome"]]["side"],m.bases[camp["biome"]]["approach"]
            lane=camp["id"].split("-")[-1]
            dx,dy={"watch":(194,319),"crossing":(194,319),"shoal":(370,286),
                   "narrows":(305,125),"crown":(35,99)}[lane]
            goal=harbor.point(580-x*dx,580-y*dy)
            self.assertTrue(m.nav.clear(v["home"],v["guard"]),v["id"])
            self.assertTrue(m.nav.clear(v["home"],camp["center"]),v["id"])
            for leg,dest in enumerate((goal,v["home"])):
                for tick in range(160):
                    start=heroes.pos(v)
                    advance(m.nav,sim.magic,v,dest,Neighbours([v]),CREW["speed"][v["npc"]],.05,leg*8+tick*.05)
                    self.assertTrue(m.nav.clear(start,heroes.pos(v)),v["id"])
                    if dist(heroes.pos(v),dest)<7:break
                self.assertLess(dist(heroes.pos(v),dest),7,(camp["id"],v["id"],dest,heroes.pos(v)))

    def test_all_five_return_together_for_every_pack(self):
        sim=self.room["battle"]
        for camp in self.chart.camps:
            pack=[v for v in sim.units if v["camp"] is camp]
            for v in pack[:4]:sim.hit(self.a,v,500,"a",0)
            self.assertNotIn(pack[0]["guard"],self.game.pack_timers)
            sim.hit(self.a,pack[-1],500,"a",0)
        self.assertEqual(len(self.game.pack_timers),20)
        sim.tick(.05,self.now+59.95)
        self.assertTrue(all(not v["hp"] for v in sim.units))
        sim.tick(.05,self.now+60)
        self.assertFalse(self.game.pack_timers)
        for v in sim.units:
            self.assertEqual(v["spawn"],1)
            self.assertEqual(heroes.pos(v),v["home"])

    def test_middle_ground_and_all_marked_lanes(self):
        chart=self.game.chart
        self.assertEqual(2*chart.size,harbor.PACIFIC.size+harbor.REACH_CHART.size)
        for road in chart.routes:
            for a,b in zip(road,road[1:]):
                self.assertTrue(chart.nav.clear(a,b),(a,b))
        for portal in chart.runes:
            self.assertTrue(any(portal in road for road in chart.routes))
        for i in range(4):
            camps=[c for c in chart.camps if c["biome"]==i]
            self.assertEqual(len(camps),5)
            self.assertEqual(sum(bool(c.get("goldBonus")) for c in camps),1)

    def test_neutral_crowns_offer_equal_gold_and_draw_bots(self):
        g=self.game
        crown=[v for v in self.room["battle"].units if v["camp"].get("goldBonus")]
        self.assertEqual(len(crown),20)
        for bot,v in zip(self.room["players"].values(),crown[::5]):
            bot.update(xp=88,path=[],bot=True)
            g.plan(bot,self.now)
            self.assertIn(bot["path"][-1],[heroes.pos(q) for q in crown])
            g.reward(bot,v,self.now)
            self.balance(bot,60)
        for bot,v in zip(self.room["players"].values(),crown[3::5]):
            g.reward(bot,v,self.now)
            self.balance(bot,132)
