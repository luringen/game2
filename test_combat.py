"""Integration checks with the live match, ability and reward paths."""
import asyncio
from collections import Counter
import json
import math
import random
import unittest
from unittest.mock import patch

import combat
import harbor
import heroes
import hitboxes
from locomotion import BOT, PLAYER
import server


class Combat(unittest.TestCase):
    def setUp(self):
        self.now=2000.
        self.enterContext(patch.object(server.time,"monotonic",lambda:self.now))
        self.room=server.fresh_room()
        self.enterContext(patch.dict(server.rooms,{"lab":self.room}))
        for key in ("jarl","rift","rogue"):
            self.room["players"][key]=server.new_player(self.room,key,key,(0,0),look=key)
        server.begin_match(self.room,"harbor",self.now)
        self.port=self.room["portgame"]
        self.sim=self.room["battle"]
        self.a,self.b,self.c,self.d=self.room["players"].values()

    def play(self):
        self.now=self.room["started"]+.1
        server.update_match(self.room,.05,self.now)
        self.sim.now=self.now
        for p in self.room["players"].values():p["safe"]=0

    def send(self,**msg):
        session={"room":"lab","id":self.a["id"]}
        asyncio.run(server.handle_message(session,None,"",json.dumps({"t":"train",**msg})))

    def test_gate_and_stale_voyage(self):
        p=self.a
        self.assertEqual(self.port.phase,"gate")
        self.assertEqual(combat.points(p),0)
        self.assertFalse(heroes.rank(p,"thunder"))
        self.send(slot="e",rank=0,voyage=self.port.revision)
        self.assertEqual(p["ranks"],dict(a=0,s=1,e=0,q=0,r=0))
        old=self.port.revision
        self.play()
        for level in range(2,7):
            heroes.award(self.room,p,heroes.CAMPAIGN["levels"][level-1]-p["xp"])
            self.assertEqual(p["level"],level)
            self.assertTrue(heroes.rank(p,"q"))
            self.assertEqual(bool(heroes.rank(p,"thunder")),level>=3)
            self.assertEqual(bool(heroes.rank(p,"move")),level>=4)
            self.assertEqual(bool(heroes.rank(p,"r")),level>=5)
        self.send(slot="q",rank=1,voyage=old)
        self.assertEqual(combat.points(p),1)
        self.send(slot="q",rank=1,voyage=self.port.revision)
        self.assertEqual(combat.points(p),0)
        self.assertEqual(combat.rank(p,"q"),2)

    def test_kits_progression_and_modes(self):
        # Amora retains her kit while she is out of rotation.
        self.assertEqual(set(combat.KITS),set(server.LOOKS)|{"amora"})
        for key in server.LOOKS:
            with self.subTest(key=key):
                p=dict(look=key,level=1,bot=True)
                combat.reset(p,True)
                for level in range(1,16):
                    p["level"]=level
                    combat.auto_train(p)
                    self.assertEqual(heroes.cap(p),118)
                    self.assertEqual(heroes.spec(p,combat.basic_attack(key))[1],2 if key!="monk" else combat.spec(p,"a")[1])
                    self.assertEqual(bool(heroes.rank(p,"hook")),level>=(5 if key=="rogue" else 4))
                    for slot,gate in zip("asqer",(1,1,4,2,3) if key=="rogue" else (1,1,2,3,5)):
                        wire="thunder" if key in combat.STORM_MAGES and slot=="e" else slot
                        self.assertEqual(bool(heroes.rank(p,wire)),level>=gate and (slot!="a" or key=="monk"))
                    self.assertEqual(combat.points(p),0)
                    self.assertEqual(p["ranks"]["r"],sum(level>=gate for gate in ([3,9,13] if key=="rogue" else combat.GATES["r"])))
                    for slot,gates in combat.GATES.items():
                        gates=[combat.unlock_level(key,slot),*gates[1:]]
                        power,delay,_=combat.KITS[key][slot]
                        self.assertEqual(len(gates),len(delay))
                        self.assertEqual(len(gates),len(power))
                        self.assertLessEqual(combat.rank(p,slot),sum(level>=gate for gate in gates))
                combat.reset(p)
                self.assertEqual(p["ranks"],{s:int(s!="a" or key=="monk") for s in combat.GATES})
                self.assertFalse(combat.train(p,"q",1))
                p["practice"]=True
                for slot,gates in combat.GATES.items():
                    if slot=="a" and key!="monk":
                        self.assertFalse(combat.train(p,slot,0))
                        continue
                    for rank in range(1,len(gates)):self.assertTrue(combat.train(p,slot,rank))
                    self.assertFalse(combat.train(p,slot,len(gates)))
                    for rank in range(len(gates),combat.RULES["start"][slot],-1):
                        self.assertTrue(combat.train(p,slot,rank,-1))
                self.assertEqual(p["ranks"],dict(combat.RULES["start"],a=int(key=="monk")))

    def test_match_cooldowns_across_spell_ranks(self):
        expected = {
            "jarl": {"q":7, "e":6, "r":30},
            "rift": {"q":7, "e":6},
            "ember": {"q":6, "e":6, "r":30},
            "king": {"q":6, "e":8},
            "rogue": {"q":7, "r":7},
            "monk": {"q":7, "e":6},
        }
        for key,slots in expected.items():
            for slot,delay in slots.items():
                with self.subTest(key=key,slot=slot):
                    self.assertEqual(heroes.arcana.skill(key,slot)[2],delay)
                    wire="thunder" if key=="jarl" and slot=="e" else slot
                    for rank in range(1,len(combat.GATES[slot])+1):
                        p=dict(look=key,ranks={slot:rank})
                        self.assertEqual(heroes.spec(p,wire)[1],delay)
        self.assertEqual(heroes.spec(dict(look="jarl"),"move")[1],15)
        self.assertEqual(heroes.dash_cd(15,"jarl"),4)

    def test_reject_invalid_spends_and_restore_build(self):
        self.play()
        p=self.a
        for intent in [("r",0),("a",1),("q",True),("q",0,2),([],0),("q",0,-1),("thunder",0)]:
            self.assertFalse(combat.train(p,*intent))
        heroes.award(self.room,p,heroes.CAMPAIGN["levels"][5])
        self.assertFalse(combat.train(p,"r",0))
        self.assertFalse(combat.train(p,"a",0))
        self.assertTrue(combat.train(p,"s",1))
        self.assertFalse(combat.train(p,"s",2))
        ranks=p["ranks"].copy()
        self.port.lift(self.now)
        self.port.summon(self.now+10)
        self.assertFalse(p["learning"])
        self.assertEqual(p["ranks"],dict(a=0,s=1,e=1,q=1,r=1))
        self.assertFalse(combat.train(p,"s",1))
        self.port.restore(self.now+100)
        self.port.land(self.now+105)
        self.assertEqual(p["ranks"],ranks)
        self.assertEqual(combat.points(p),0)

    def test_regular_crews_and_recovery_budget(self):
        self.play()
        p=self.a
        self.assertEqual(len(self.sim.units),96)
        self.assertEqual(Counter(u["npc"] for u in self.sim.units),{"gunner":48,"swabbie":48})
        self.assertTrue(all(u["tier"] is None for u in self.sim.units))
        gunner=next(u for u in self.sim.units if u["npc"]=="gunner")
        self.assertEqual(harbor.crew_stats(gunner)["attack"],"seeker")
        p["hp"]=10
        self.sim.hit(p,gunner,500,"a",0)
        receipt=p["hp"],p["wallet"],p["xp"]
        self.assertEqual(receipt[0],17)
        self.port.reward(p,gunner,self.now)
        self.assertEqual(receipt,(p["hp"],p["wallet"],p["xp"]))
        for u in self.sim.units[:12]:self.sim.hit(p,u,500,"s",0)
        self.assertEqual(p["hp"],10+round(heroes.cap(p)*.22))
        self.now+=2.1
        self.sim.now=self.now
        self.sim.hit(self.b,p,1,"a",0)
        self.assertEqual(p["pvp_until"],self.b["pvp_until"])
        before=p["hp"]
        for u in self.sim.units[12:22]:self.sim.hit(p,u,500,"s",0)
        self.assertEqual(p["hp"]-before,round(heroes.cap(p)*.04))
        p.update(alive=False,hp=0)
        self.assertEqual(harbor.recovery(p,harbor.crew_stats(gunner),self.now+6),0)

    def test_cc_death_and_repeat_kills(self):
        self.play()
        a,b=self.a,self.b
        self.assertTrue(combat.control(b,self.now,.5))
        self.assertFalse(combat.control(b,self.now+.9,3))
        self.assertTrue(combat.control(b,self.now+1.76,.4))
        b.update(wallet=1000,objective=500,level=7,peak=7,xp=heroes.CAMPAIGN["levels"][6])
        self.sim.hit(a,b,3000,"a",0)
        self.assertEqual((b["wallet"],b["objective"],b["level"]),(0,500,7))
        self.assertEqual(b["respawn_at"],self.now+.5)
        receipt=a["wallet"],a["xp"]
        self.assertEqual(receipt[0],1000+harbor.RULES["killGold"])
        self.assertGreater(a["xp"],35)
        self.now+=.55
        self.port.tick(self.now)
        self.sim.now=self.now
        self.assertTrue(b["alive"])
        self.assertFalse(self.sim.hit(a,b,500,"a",0))
        self.sim.cast(b,"r",0)  # locked
        self.assertGreater(b["safe"],self.now)
        self.sim.cast(b,"s",0)
        self.assertEqual(b["safe"],0)
        self.sim.hit(a,b,3000,"a",0)
        self.assertFalse(b["alive"])
        self.assertEqual((a["wallet"],a["xp"]),receipt)

    def ranged_lane(self,key="wick",level=2,extended=False):
        x,y=harbor.CENTER
        p=self.a
        p["look"]=key
        heroes.reset(p)
        self.port.move(p,(x-220,y))
        heroes.award(self.room,p,heroes.CAMPAIGN["levels"][level-1])
        # A player and a bot stand closer than the next monster, directly
        # on the second leg. The third monster is also within bounce range.
        for pirate in (self.b,self.d):
            pirate["look"]="jarl"
            heroes.reset(pirate)
        self.port.move(self.b,(x,y-60))
        self.port.move(self.d,(x,y-115))
        positions=[(0,0),(0,-170),(200,0),(200,-170)]
        if extended:positions.extend([(200,150),(0,195)])
        self.sim.units=self.sim.units[:len(positions)]
        for u,(dx,dy) in zip(self.sim.units,positions):
            u.update(x=x+dx,y=y+dy,hp=120,cap=120)
        return self.sim.units

    def fire_once(self,slot="s"):
        # Freeze NPC decisions but exercise the real cast and projectile ticks.
        with patch.object(self.sim,"npcs"),patch.object(self.sim,"emit",wraps=self.sim.emit) as events:
            self.sim.cast(self.a,slot,0,220)
            for _ in range(40):
                self.now+=.025
                self.sim.tick(.025,self.now)
            return [e.kwargs for e in events.call_args_list if e.args[0]=="fork"]

    def test_elemental_cast_parity(self):
        self.assertIn("amora",combat.STORM_MAGES)
        self.assertIs(combat.KITS["amora"],combat.KITS["jarl"])
        self.play()
        def trace(key, slot):
            self.ranged_lane(key,5)
            self.sim.shots.clear()
            self.sim.zones.clear()
            self.sim.cast(self.a,slot,0,220)
            p=self.a
            shots=[tuple(b[k] for k in ("slot","x","y","r","damage")) for b in self.sim.shots]
            zones=[tuple(z[k] for k in ("slot","x","y","r","end","damage")) for z in self.sim.zones]
            info=[p.get(k) for k in ("beam_length","wrath_end","flight_end","tempest_form")]
            if slot in ("s","q"):self.assertEqual(len(shots),1)
            if slot=="thunder":self.assertEqual(len(zones),1)
            if slot=="move":self.assertEqual(p["flight_end"],self.now+2)
            if slot=="r":self.assertTrue(heroes.channeling(p,self.now))
            if slot=="form3":self.assertEqual(p["tempest_form"],heroes.TEMPEST_GOLD)
            return shots,zones,info,p["cd"].copy()
        for key in combat.STORM_MAGES-{"jarl"}:
            for slot in ("s","q","thunder","move","r","form3"):
                with self.subTest(key=key,slot=slot):
                    self.assertEqual(trace(key,slot),trace("jarl",slot))

    def test_every_shot_bounces_twice_with_half_damage_on_third(self):
        self.play()
        for key in server.LOOKS:
            for level in (1,5,6,15):
                with self.subTest(key=key,level=level):
                    pack=self.ranged_lane(key,level,extended=True)
                    self.assertEqual(self.a["level"],level)
                    self.assertFalse(combat.train(self.a,"a",0))
                    if key!="monk":
                        self.assertFalse(self.fire_once("a"))
                        self.assertNotIn("a",self.a["cd"])
                    self.assertEqual(len(self.fire_once(combat.basic_attack(key))),2)
                    self.assertEqual([u["hp"] for u in pack],[80,80,120,100,120,120])
                    for pirate in (self.b,self.d):self.assertEqual(pirate["hp"],heroes.cap(pirate))

    def test_phantom_ambush_cleaves_two_monsters_and_ignores_nearby_players(self):
        self.play()
        pack=self.ranged_lane("rogue",3)
        self.sim.cast(self.a,"e",0)
        self.sim.cast(self.a,"r",0,220)
        with patch.object(self.sim,"npcs"):
            for _ in range(20):
                self.now+=.025
                self.sim.tick(.025,self.now)
        self.assertEqual([u["hp"] for u in pack],[95,95,95,120])
        for pirate in (self.b,self.d):self.assertEqual(pirate["hp"],heroes.cap(pirate))

    def test_impact_geometry_is_attached_to_the_three_existing_damage_events(self):
        self.play()
        for key in server.LOOKS:
            with self.subTest(key=key):
                pack=self.ranged_lane(key,6)
                with patch.object(server,"broadcast") as wire:
                    self.fire_once(combat.basic_attack(key))
                hits=[c.args[1] for c in wire.call_args_list if c.args[1].get("kind")=="impact"]
                self.assertEqual([m["target"] for m in hits],[pack[i]["id"] for i in (0,1,3)])
                for m,amount in zip(hits,(40,40,20)):
                    self.assertEqual((m["n"],m["cap"]),(amount,120))
                    self.assertGreaterEqual(m["fx"],512)
                    self.assertFalse(m["fx"]&256)
                self.assertLess((hits[0]["fx"]>>9)&255,128)
                self.assertEqual(hits[0]["fx"]&255,0)

    def test_impact_only_on_confirmed_unshielded_damage(self):
        self.play()
        a,b=self.a,self.b
        with patch.object(server,"broadcast") as wire:
            b["safe"]=self.now+1
            self.assertFalse(self.sim.hit(a,b,10,"magic",0))
            b.update(safe=0,god=True)
            self.sim.hit(a,b,10,"magic",0)
            b.update(god=False,shield=15)
            for _ in range(2):self.sim.hit(a,b,10,"magic",0)
            self.sim.hit(a,b,10,"magic",1.57,critical=True,contact=(-7,-32))
        hits=[c.args[1] for c in wire.call_args_list if c.args[1].get("t")=="hurt"]
        self.assertEqual(len(hits),3)
        for m in hits[:2]:self.assertNotIn("fx",m)
        fx=hits[2]["fx"]
        self.assertEqual((fx&255,fx&256,((fx>>9)&255)-128,(fx>>17)-128),(64,256,-7,-32))
        self.assertEqual(hits[2]["dealt"],10)

    def test_body_contact_stays_on_model_in_air(self):
        for key in server.LOOKS:
            for stance in range(5):
                shape=hitboxes.frame(dict(look=key,stance=stance),0)
                x,y=hitboxes.surface_point((shape[0],60),-80,-94)
                self.assertEqual((x,y),hitboxes.surface_point(shape,-80,-34))
                self.assertTrue(any((x-u)**2+(y-v)**2<=r*r for u,v,r in shape[0][-1]))

    def test_bounce_chooses_nearest_live_visible_crew_and_respects_range(self):
        self.play()
        first,near,far,last=self.ranged_lane(level=6)
        clear=server.clear_shot
        def cover(room,start,end):
            if start==heroes.pos(first) and end==heroes.pos(near):return False
            return clear(room,start,end)
        with patch.object(server,"clear_shot",cover):
            self.assertEqual(len(self.fire_once()),2)
        self.assertEqual([u["hp"] for u in (near,far,last)],[120,80,100])
        first,near,far,last=self.ranged_lane()
        near.update(hp=0)
        far["x"]=last["x"]=first["x"]+combat.FARM["bounceReach"]+1
        self.assertFalse(self.fire_once())
        self.assertEqual(first["hp"],80)

    def test_m2_bounces_after_kill_but_never_revisits(self):
        self.play()
        first,near,far,last=self.ranged_lane(level=6)
        first["hp"]=1
        self.assertEqual(len(self.fire_once()),2)
        self.assertEqual(near["hp"],80)
        first,near,far,last=self.ranged_lane("jarl",1)
        far["hp"]=last["hp"]=0
        self.assertEqual(len(self.fire_once()),1)
        self.assertEqual([first["hp"],near["hp"]],[80,80])

    def test_tempest_gale_hits_for_five_lifts_and_stuns(self):
        self.play()
        p,v=self.a,self.b
        x,y=harbor.CENTER
        self.sim.units=[]
        self.port.move(p,(x-220,y))
        self.port.move(v,(x,y))
        heroes.award(self.room,p,heroes.CAMPAIGN["levels"][1])
        self.sim.cast(p,"q",0)
        gale=next(b for b in self.sim.shots if b["slot"]=="gale")
        self.assertEqual((gale["speed"],gale["r"],gale["left"]),(820,53,710))
        view=next(b for b in self.sim.snapshot()["shots"] if b[3]=="gale")
        self.assertEqual(view[7:9],[53,820])
        for _ in range(10):
            self.now+=.05
            self.sim.tick(.05,self.now)
            if v.get("air"):break
        self.assertEqual(v["hp"],heroes.cap(v)-5)
        self.assertAlmostEqual(v["air"],self.now+1.5)
        self.assertEqual(v["stun_end"],v["air"])
        self.assertGreater(heroes.public(v,self.now)["buff"][1],0)
        self.sim.now=v["air"]-.01
        self.sim.cast(v,"s",0)
        self.assertNotIn("s",v["cd"])
        self.sim.now=v["air"]+.01
        self.sim.cast(v,"s",0)
        self.assertIn("s",v["cd"])

    def test_q_lift_keeps_target_hittable_at_the_ground_position(self):
        self.play()
        self.sim.units=[]
        x,y=harbor.CENTER
        for p,v,offset,aim,follow,damage in (
                (self.a,self.b,(-220,0),0,"s",40),
                (self.b,self.a,(0,155),-heroes.pi/2,"s",40)):
            with self.subTest(pirate=p["look"]):
                for actor in (p,v):
                    heroes.reset(actor)
                    actor.update(safe=0,stun_end=0,root=0)
                self.port.move(p,(x+offset[0],y+offset[1]))
                self.port.move(v,(x,y))
                heroes.award(self.room,p,heroes.CAMPAIGN["levels"][1])
                ground=hitboxes.frame(v,self.now)
                self.sim.cast(p,"q",aim)
                for _ in range(10):
                    self.now+=.05
                    self.sim.tick(.05,self.now)
                    if v["air"]>self.now:break
                self.assertGreater(v["air"],self.now)
                hp=v["hp"]
                # Place the follow-up impact near the peak of the visible lift.
                for _ in range(17 if p is self.a else 3):
                    self.now+=.05
                    self.sim.tick(.05,self.now)
                self.sim.cast(p,follow,aim)
                for _ in range(4):
                    self.now+=.05
                    self.sim.tick(.05,self.now)
                self.assertGreater(v["air"],self.now)
                self.assertEqual(v["hp"],hp-damage)
                for fraction in (.1,.5,.9):
                    at=v["air"]-v["air_duration"]*fraction
                    self.assertEqual(hitboxes.frame(v,at),ground)

    def test_m2_does_not_chain_from_pvp(self):
        self.play()
        for key in server.LOOKS:
            with self.subTest(key=key):
                first,*_=self.ranged_lane(key,1)
                self.b.update(hp=heroes.cap(self.b))
                self.port.move(self.a,(first["x"]-400,first["y"]))
                self.port.move(self.b,(first["x"]-100,first["y"]))
                self.assertFalse(self.fire_once(combat.basic_attack(key)))
                self.assertEqual(self.b["hp"],heroes.cap(self.b)-40)
                self.assertTrue(all(u["hp"]==u["cap"] for u in self.sim.units))

    def test_monster_sides_and_torso_hit_but_ground_and_players_stay_unchanged(self):
        self.play()
        for offset,loss in ((-45,40),(75,40),(-56,0),(88,0)):
            with self.subTest(offset=offset):
                first,*_=self.ranged_lane("jarl",1)
                self.sim.units=[first]
                first["y"]+=offset
                self.assertFalse(self.fire_once())
                self.assertEqual(first["hp"],120-loss)
        for v in (self.b,dict(self.b,npc="rift"),first):
            self.assertEqual(hitboxes.frame(v,self.now,ground=True)[0][:4],(-24,24,-24,24))
        self.assertEqual(hitboxes.frame(self.b,self.now),hitboxes.frame(dict(self.b,npc="rift"),self.now))

    def test_area_attacks_clip_monster_edges_but_not_players_outside(self):
        self.play()
        for key,slot,width in (("jarl","thunder",128),("amora","thunder",128),("ember","q",128),("king","q",100)):
            with self.subTest(key=key):
                group=self.ranged_lane(key,5)
                for i,v in enumerate(group):
                    v.update(x=harbor.CENTER[0],y=harbor.CENTER[1]+(1 if i%2 else -1)*(width+(40 if i<2 else 52)))
                self.port.move(self.b,(harbor.CENTER[0],harbor.CENTER[1]+width+30))
                self.port.move(self.d,harbor.PORTS[3])
                with patch.object(self.sim,"npcs"):
                    self.sim.cast(self.a,slot,0,220)
                    for _ in range(24):
                        self.now+=.05
                        self.sim.tick(.05,self.now)
                self.assertEqual([u["hp"] for u in group],[95,95,120,120])
                self.assertEqual(self.b["hp"],heroes.cap(self.b))

    def test_hellrush_hits_each_monster_once_and_kills_ignore_refund_lock(self):
        self.play()
        first,near,far,last=self.ranged_lane("rift",5)
        p=self.a
        x,y=harbor.CENTER
        self.port.move(p,(x-140,y))
        first.update(x=x-60,y=y)
        near.update(x=x,y=y)
        far.update(x=x,y=y+210)
        last.update(x=x,y=y-220)
        self.sim.cast(p,"move",0)
        self.assertIn("move",p["cd"])
        with patch.object(self.sim,"npcs"):
            for _ in range(8):
                self.now+=.05
                self.sim.tick(.05,self.now)
        self.assertEqual([u["hp"] for u in (first,near,far,last)],[110,110,120,120])
        self.assertNotIn("move",p["cd"])
        self.assertAlmostEqual(p["rush_refund_at"]-self.now,4.65)
        p["cd"]["move"]=self.now+15
        self.sim.hit(p,first,200,"rift_q",0)
        self.assertNotIn("move",p["cd"])

    def test_bloodfang_camp_flurry_does_not_scale_with_levels(self):
        self.play()
        first,near,far,last=self.ranged_lane("rift",15)
        p=self.a
        x,y=harbor.CENTER
        self.port.move(p,(x-75,y))
        p["a"]=0
        p["cd"]["s"]=self.now+2
        self.sim.hit(p,first,2,"rift_q",0)
        hp=first["hp"]
        with patch.object(self.sim,"npcs"):
            self.sim.request_cast(p,"s",0,75,0)
            for i in range(50):
                self.now+=.05
                self.sim.tick(.05,self.now)
        self.assertEqual(first["hp"],hp-9)
        self.assertEqual([v["hp"] for v in (near,far,last)],[120]*3)

    def test_bloodfang_walks_into_a_camp_without_attacking(self):
        self.play()
        first,near,far,last=self.ranged_lane("rift",1)
        p=self.a
        x,y=harbor.CENTER
        self.port.move(p,(x-380,y))
        p["a"]=heroes.pi
        first.update(x=x,y=y)
        near.update(x=x+15,y=y+60)
        far.update(x=x+180,y=y)
        last.update(x=x+200,y=y+75)
        with patch.object(self.sim,"npcs"):
            self.sim.tick(.05,self.now)
            self.assertFalse(self.sim.zones)
            for i in range(1,21):
                self.now+=.05
                p["x"]=min(x-135,p["x"]+16)
                self.sim.tick(.05,self.now)
        self.assertNotIn("a",p["cd"])
        self.assertFalse(self.sim.zones)
        self.assertEqual([u["hp"] for u in self.sim.units],[120]*4)
        self.assertFalse(self.sim.shots)
        self.assertNotIn("s",p["cd"])

    def test_full_rotation_against_idle_hero(self):
        from tools.combat_lab import run
        self.addCleanup(random.setstate,random.getstate())
        for key in server.LOOKS:
            # Exercise each complete kit and two late builds against a stationary target.
            for level,order,trial in ((5,"rqesa",False),(15,"asqer",False),(15,"asqer",True)):
                with self.subTest(key=key,level=level,trial=trial):
                    result=run(key,"jarl",level,order,duration=7,trial=trial)
                    self.assertTrue(result["clear"])
                    self.assertGreaterEqual(result["time"],1)
                    self.assertLessEqual(result["time"],6)

    def test_siren_keeps_water_spell_timing(self):
        self.play()
        sim,p=self.sim,self.a
        for slot,shape,delay,count in (("q","seal",.38,1),("e","line",.27,1),
                                       ("r","stars",.46,3),("move","dash",.58,1)):
            p.update(look="siren",stun_end=0,root=0)
            heroes.reset(p)
            p["level"]=5
            combat.auto_train(p)
            self.port.move(p,harbor.CENTER)
            sim.cast(p,slot,.48,220)
            z=sim.zones.pop()
            self.assertEqual((z["key"],z["shape"],z["delay"],z["count"]),("siren",shape,delay,count))

    def test_mouse_attacks_use_reduced_range_at_all_ranks(self):
        for key in combat.KITS:
            reach=990 if key=="rogue" else 1035
            for rank in range(1,5):
                self.assertEqual(combat.stats(key,combat.basic_attack(key),rank)[2],reach,key)

    def test_monk_spirits_follow_the_hit_mob_in_a_crowd(self):
        self.play()
        pack=self.ranged_lane("monk",5)
        with patch.object(self.sim,"npcs"):
            self.sim.cast(self.a,"r",0,0)
            self.sim.hit(self.a,pack[0],8,"monk_q",0)
            for _ in range(7):
                self.now+=.05
                self.sim.tick(.05,self.now)
            spirits=heroes.public(self.a,self.now)["monkSpirits"]
            self.assertEqual(spirits["target"],pack[0]["id"])
            self.assertEqual([v["hp"] for v in pack],[106,120,120,120])

    def test_monk_cyclone_at_max_level_hits_nearby_crew_once(self):
        self.play()
        pack=self.ranged_lane("monk",15)
        x,y=harbor.CENTER
        self.port.move(self.a,(x-150,y))
        self.a["a"]=0
        with patch.object(self.sim,"npcs"):
            self.sim.cast(self.a,"q",0,0)
            for _ in range(60):
                self.now+=.05
                self.sim.tick(.05,self.now)
                self.assertTrue(all(v.get("stun_end",0)<=self.now for v in pack))
        self.assertEqual([120-v["hp"] for v in pack],[25,0,0,0])

    def test_monk_cyclone_no_longer_returns_crew_damage(self):
        self.play()
        pack=self.ranged_lane("monk",5)
        self.sim.cast(self.a,"q",0,0)
        self.assertTrue(self.sim.hit(pack[0],self.a,7,"npc",0))
        self.assertEqual((self.a["hp"],pack[0]["hp"]),(111,120))
        self.assertEqual(self.a.get("damageTaken",0),7)

    def test_monk_kicks_on_arena_stairs(self):
        self.a["look"]="monk"
        server.begin_match(self.room,"hero",self.now)
        self.port=self.room["portgame"]
        self.sim=self.room["battle"]
        self.play()
        self.a["level"]=5
        combat.unlock(self.a)
        chart=self.port.chart
        for slot,index in zip(("e","move"),chart.model["arena"]["entries"].values()):
            with self.subTest(slot=slot):
                ring=chart.nav.planes[index][0]
                x,y=((a+b)/2 for a,b in zip(ring[0],ring[2]))
                self.port.move(self.a,(x,y-50))
                reach=100 if slot=="e" else heroes.spec(self.a,slot)[2]
                target=heroes.monk.path(self.sim,self.a,math.pi/2,reach)
                self.assertGreater(target[1],y)
                self.sim.cast(self.a,slot,math.pi/2,100)
                self.assertTrue(heroes.public(self.a,self.now)["legendTravel"])
                for _ in range(12):
                    self.now+=.05
                    self.sim.tick(.05,self.now)
                self.assertAlmostEqual(self.a["y"],target[1],places=3)
                self.assertFalse(heroes.public(self.a,self.now)["legendTravel"])

    def test_standard_shift_and_monk_kick_cooldowns(self):
        self.play()
        for key in combat.PROFILES.keys() | heroes.arcana.KITS.keys():
            with self.subTest(key=key):
                p=self.a
                p["look"]=key
                heroes.reset(p)
                p["level"]=5
                expected=9 if key=="monk" else 15
                self.assertEqual(heroes.public(p,self.now)["hookMax"],expected)
                if heroes.arcana.skill(key,"move"):
                    self.assertEqual(heroes.spec(p,"move")[1],expected)
                if "move" in combat.KITS.get(key,{}):
                    self.assertEqual(set(combat.KITS[key]["move"][1]),{expected})

    def test_siren_one_surf_per_cooldown(self):
        self.play()
        sim,p=self.sim,self.a
        p["look"]="siren"
        heroes.reset(p)
        p["level"]=5
        combat.auto_train(p)
        x,y=harbor.CENTER
        self.port.move(p,(x,y))
        start=sim.now
        with patch("legends.clip",side_effect=lambda b,o,a,d:d):
            sim.cast(p,"move",0,35)
        zone=sim.zones.pop()
        self.assertEqual(zone["reach"],800)
        sim.cast(p,"move",0)
        self.assertFalse(sim.zones)
        with patch.object(sim,"port",None), patch.object(sim,"blocked",return_value=False), patch.object(sim,"water",return_value=False):
            for tick in range(1,59):
                sim.now=start+tick*.01
                self.assertEqual(sim.update_zone(zone,.01),tick<58)
        self.assertAlmostEqual(p["x"],x+800)
        self.assertAlmostEqual(p["y"],y)
        self.assertEqual(p["cd"]["move"],start+15)
        for offset in (.59,1.99,14.99):
            sim.now=start+offset
            sim.cast(p,"move",math.pi)
            self.assertFalse(sim.zones)
            state=heroes.public(p,sim.now)
            self.assertNotIn("surfLeft",state)
            self.assertAlmostEqual(state["hook"],15-offset)
        sim.now=start+15
        sim.cast(p,"move",math.pi)
        self.assertEqual(len(sim.zones),1)

    def test_shadowgem_two_blinks_in_movement_direction(self):
        self.play()
        sim,p=self.sim,self.a
        p["look"]="shadowgem"
        x,y=harbor.CENTER
        stride=1.2*BOT["dodge"]*PLAYER["dodgeTime"]
        for i in range(8):
            a=i*math.pi/4
            heroes.reset(p)
            p["level"]=5
            combat.auto_train(p)
            self.port.move(p,(x,y))
            with patch("legends.clip",side_effect=lambda b,o,a,d:d), \
                    patch.object(sim,"port",None), patch.object(sim,"blocked",return_value=False), \
                    patch.object(sim,"water",return_value=False), patch.object(sim,"emit") as send:
                sim.cast(p,"move",a,30 if i%2 else 900)
                zone=sim.zones.pop()
                self.assertAlmostEqual(zone["reach"],2*stride)
                self.assertEqual(zone["shape"],"blink")
                self.assertEqual(zone["count"],2)
                self.assertTrue(0<zone["delay"]<zone["gap"]<.25)
                for hop in range(2):
                    t=zone["start"]+zone["delay"]+hop*zone["gap"]
                    sim.now=t-.001
                    self.assertTrue(sim.update_zone(zone,.01))
                    self.assertEqual(send.call_count,hop)
                    self.assertAlmostEqual(math.hypot(p["x"]-x,p["y"]-y),hop*stride)
                    sim.now=t
                    self.assertEqual(sim.update_zone(zone,.001),hop==0)
                    self.assertEqual(send.call_count,hop+1)
                    event=send.call_args.kwargs
                    self.assertEqual((event["shape"],event["hop"]),("blink",hop))
                    self.assertEqual((event["tx"],event["ty"]),(p["x"],p["y"]))
                    self.assertAlmostEqual(event["reach"],stride)
                    self.assertAlmostEqual(p["x"],x+(hop+1)*stride*math.cos(a))
                    self.assertAlmostEqual(p["y"],y+(hop+1)*stride*math.sin(a))
            self.assertNotIn("legend_until",p)
            self.assertAlmostEqual(p["cd"]["move"],zone["start"]+15)

    def test_shadowgem_blinks_stop_at_blocker_or_stun(self):
        self.play()
        sim,p=self.sim,self.a
        x,y=harbor.CENTER
        for stun,wall in ((False,140),(True,140),(False,440),(True,440)):
            p.update(look="shadowgem")
            heroes.reset(p)
            p["level"]=5
            combat.auto_train(p)
            self.port.move(p,(x-140,y))
            sim.cast(p,"move",0,200)
            zone=sim.zones.pop()
            with patch.object(sim,"blocked",side_effect=lambda u,v,r: x-140+wall<=u<=x-126+wall), \
                    patch.object(sim,"emit") as send:
                if wall>350:
                    sim.now+=.10
                    self.assertTrue(sim.update_zone(zone,.1))
                before=p["x"]
                sim.now+=1
                if stun:p["stun_end"]=sim.now+1
                self.assertFalse(sim.update_zone(zone,1))
                self.assertEqual(send.call_count,int(wall>350)+int(not stun))
            self.assertNotIn("legend_until",p)
            if stun:self.assertEqual(p["x"],before)
            else:self.assertTrue(x-148+wall<=p["x"]<x-140+wall)

    def test_legend_strikes_and_control(self):
        self.play()
        sim,p,v=self.sim,self.a,self.b
        x,y=harbor.CENTER
        sim.units=[]
        self.c["alive"]=self.d["alive"]=False
        for key,q,ultimate in (("siren",31,108),("shadowgem",31,72)):
            for slot,damage in (("q",q),("e",5),("r",ultimate)):
                with self.subTest(key=key,slot=slot):
                    for body,look,dx in ((p,key,-140),(v,"jarl",0)):
                        body.update(look=look,safe=0,shield=0,root=0,stun_end=0)
                        heroes.reset(body)
                        self.port.move(body,(x+dx,y))
                    p["level"]=5
                    combat.auto_train(p)
                    sim.cast(p,slot,0,140)
                    zone=sim.zones.pop()
                    self.assertTrue(sim.update_zone(zone,.01))
                    self.assertEqual(v["hp"],118)
                    # A late frame must resolve every due hit exactly once.
                    sim.now+=2.1
                    self.assertFalse(sim.update_zone(zone,2.1))
                    self.assertEqual(118-v["hp"],damage)
                    self.assertEqual(v["stun_end"]>sim.now,slot=="e")
                    if slot=="e":
                        self.assertAlmostEqual(v["stun_end"]-sim.now,1.5)
                        self.assertEqual(v["root"],v["stun_end"])

    def test_stun_limit_includes_chained_hits_and_resets_after_recovery(self):
        for victim in ({},{"npc":"gunner"}):
            self.assertEqual(combat.stun(victim,10,.5),10.5)
            self.assertEqual(combat.stun(victim,10.4,2),11.5)
            self.assertEqual(combat.stun(victim,11.4,1),11.5)
            self.assertEqual(victim["root"],11.5)
            self.assertEqual(combat.stun(victim,12,4),13.5)

    def test_m2_cast_uses_fixed_damage(self):
        self.play()
        sim,p,v=self.sim,self.a,self.b
        x,y=harbor.CENTER
        sim.units=[]
        self.c["alive"]=self.d["alive"]=False
        for key in server.LOOKS:
            for target in ("jarl","rift","wick"):
                with self.subTest(key=key,target=target):
                    for body,look,dx in ((p,key,-310),(v,target,0)):
                        body.update(look=look,safe=0,shield=0)
                        heroes.reset(body)
                        self.port.move(body,(x+dx,y))
                    sim.cast(p,combat.basic_attack(key),0,310)
                    for i in range(10):
                        self.now+=.05
                        sim.tick(.05,self.now)
                    maximum=heroes.cap(v)
                    self.assertEqual(maximum,118)
                    self.assertEqual(maximum-v["hp"],40)
                    hud=heroes.public(p,self.now)
                    self.assertEqual(hud["cds"][0] if key=="monk" else hud["sniper"],1.5)

    def test_m2_rank_and_damage_under_pressure(self):
        self.play()
        p,v=self.c,self.b
        for arena in (False,True):
            for rank in range(1,5):
                p["ranks"]["s"]=rank
                combat.clear_life(v)
                combat.player_hit(self.a,v,500,"a",self.now,arena)
                hit,_=combat.player_hit(p,v,combat.spec(p,"s")[0],"r",self.now,arena)
                self.assertEqual(hit,40)
        p["ranks"]["s"]=1
        self.sim.hit(p,v,combat.spec(p,"s")[0],"phantom",0)
        self.assertEqual(heroes.cap(v)-v["hp"],40)

    def test_fixed_damage_survives_pressure_and_farming_levels(self):
        for key in ("rift","jarl","king","wick","ember"):
            a,b=self.a,self.b
            a.update(look=key,level=15)
            for slot,amount in [("a",0),("s",40),("q",5 if key=="jarl" else 25)]:
                self.assertEqual(combat.spec(a,slot)[0],amount)
                self.assertEqual(combat.monster_hit(a,{"tier":"boss"},amount,slot,.8),amount)
                for i in range(6):
                    self.assertEqual(combat.player_hit(a,b,amount,slot,self.now,True)[0],amount)

    def test_burst_budget_shared_and_recharged(self):
        self.play()
        a,b,c=self.a,self.b,self.c
        for p in (a,c):p["look"]="rogue"
        def take(p):
            return combat.player_hit(p,b,65,"q",self.now,False)[0]
        self.assertEqual(take(a),26)
        self.assertLess(take(c),26)
        self.assertLess(take(a),16)
        self.now+=8
        self.assertEqual(take(a),26)
        self.port.revive(b,harbor.CENTER,self.now)
        self.assertEqual(b["pressure"],0)
        self.assertFalse(b["attackers"])

    def test_marks_are_personal_single_use_and_expire(self):
        self.play()
        for key,kit in combat.PROFILES.items():
            if "chain" not in kit:continue
            a,b,c=self.a,self.b,self.c
            a["look"]=c["look"]=key
            combat.clear_life(b)
            first,second,_,_=kit["chain"]
            def mark(p,s,dt=0):
                return combat.player_hit(p,b,12,"rift_"+s,self.now+dt,False)[1]
            self.assertEqual(mark(a,first),"prime")
            self.assertIsNone(mark(c,second))
            self.assertEqual(mark(a,second),"finish")
            self.assertIsNone(mark(a,second))
            mark(a,first)
            self.assertIsNone(mark(a,second,3.01))

    def test_hit_budget_carries_fractions_and_ignores_crews(self):
        self.play()
        a,b=self.c,self.b
        opening=[combat.player_hit(a,b,1,"q",self.now,False)[0] for _ in range(10)]
        self.assertEqual(sum(opening),round(10*combat.PROFILES["rogue"]["player"]["q"]))
        self.assertGreater(combat.monster_hit(a,{},10,"q",0),sum(opening))
        self.assertEqual(combat.player_hit(a,b,10,"q",self.now,True)[0],5)

    def test_instant_secondary_and_single_tap_buffer(self):
        self.play()
        sim,p=self.sim,self.a
        port=self.port
        port.move(p,harbor.CENTER)
        sim.units=[]
        heroes.award(self.room,p,heroes.CAMPAIGN["levels"][1])
        sim.cast(p,"s",0)
        self.assertEqual([shot["slot"] for shot in sim.shots],["r"])
        self.assertEqual(p["cd"]["s"],sim.now+2)
        self.assertFalse(heroes.stationary(p,self.now))
        sim.now+=.19
        sim.request_cast(p,"q",0,250,0)
        self.assertIn("tap",p)
        sim.request_cast(p,"a",1,100,1)
        self.assertNotIn("a",p["cd"])
        sim.tick(.05,sim.now+.05)
        self.assertEqual(sim.shots[0]["slot"],"r")
        sim.tick(.05,sim.now+.18)
        self.assertIn("q",p["cd"])
        self.assertNotIn("tap",p)
        sim.now+=5
        p["stun_end"]=sim.now+.6
        count=len(sim.shots)
        sim.cast(p,"s",0)
        self.assertEqual(len(sim.shots),count)
        self.assertLess(p["cd"]["s"],sim.now)

    def test_m2_uses_mouse_down_during_recovery(self):
        self.play()
        p=self.a
        self.port.move(p,harbor.CENTER)
        p.update(last_attack="q",recover_at=self.now+.21)
        self.send(t="cast",voyage=self.port.revision,slot="s",a=0,d=200,aimX=p["x"],aimY=p["y"]+185)
        self.assertAlmostEqual(self.sim.shots[-1]["a"],1.57079633)
        self.assertNotIn("tap",p)

    def test_last_hit_gets_bag_once_even_with_assist(self):
        self.play()
        a,b,c=self.a,self.b,self.c
        b.update(hp=12,wallet=720,objective=500,gems=1)
        self.sim.hit(a,b,10,"a",0)
        with patch.object(self.sim,"emit") as event:
            self.sim.hit(c,b,500,"a",0)
            self.assertFalse(b["alive"])
            server.kill_player(self.room,b,a)
            receipts=[m.kwargs for m in event.call_args_list if m.args==("plunder",)]
        self.assertEqual(len(receipts),1)
        self.assertEqual((receipts[0]["id"],receipts[0]["gold"]),(c["id"],720+harbor.RULES["killGold"]))
        self.assertEqual((a["wallet"],b["wallet"],c["wallet"]),(0,0,720+harbor.RULES["killGold"]))
        self.assertEqual(b["objective"],500)
        self.assertEqual(next(iter(self.port.loot.values()))[2][-2:],[0,1])

    def test_mid_deposit_death_only_transfers_remainder(self):
        self.play()
        a,b=self.a,self.b
        x,y=harbor.BASES[b["port"]]["chest"]
        b.update(x=x-250,y=y,wallet=700)
        a["prey"][b["id"]]=self.now+20
        self.port.tick(self.now)
        self.now+=1
        self.port.tick(self.now)
        self.sim.now=self.now
        self.sim.hit(a,b,500,"a",0)
        self.assertNotIn(b["id"],self.port.banking)
        self.assertEqual((a["wallet"],b["wallet"],b["objective"]),(200,0,500))
        self.assertFalse(self.port.loot)

    def test_all_pirates_share_dash_reach_and_cooldown(self):
        self.play()
        p=self.a
        for key in server.LOOKS:
            p.update(look=key,dodge=False)
            heroes.reset(p)
            self.sim.cast(p,"dash",0)
            self.assertAlmostEqual((p["dash_end"]-self.now)*server.BOT["dodge"],289.34)
            self.assertEqual(heroes.public(p,self.now)["dash"],[4])
            self.assertEqual(heroes.public(p,self.now)["dashMax"],4)

    def test_perfect_dodge_preserves_full_four_second_cooldown(self):
        self.play()
        sim,p,v=self.sim,self.a,self.b
        x,y=harbor.CENTER
        sim.units=[]
        self.port.move(p,(x-85,y))
        self.port.move(v,(x,y))
        sim.cast(v,"dash",0)
        end=v["dashes"][0]
        hp=v["hp"]
        for angle in (3.14,0,0):
            shot=sim.projectile(p,angle,"a",9,500,950,9)
            sim.advance(shot,.14)
            if angle:self.assertEqual(v["dashes"][0],end)
        self.assertEqual(v["hp"],hp)
        self.assertEqual(v["dashes"][0],self.now+4)

    def test_bot_reacts_to_visible_aim_with_real_dodge(self):
        self.play()
        sim,p,v=self.sim,self.a,self.b
        x,y=harbor.CENTER
        self.port.move(p,(x-170,y))
        self.port.move(v,(x,y))
        v.update(bot=True,think=0,path=[],target=None,strafe=1)
        sim.cast(p,"s",0)
        self.port.plan(v,self.now)
        self.assertTrue(v["dodge"])
        self.assertEqual(v["dashes"],[self.now+combat.TEMPO["dodge"]])
        server.move_bot(self.room,v,.05,self.now)
        self.assertNotEqual(v["y"],y)
        sim.tick(.05,self.now+.21)
        self.assertFalse(v["dodge"])

    def test_projectile_consumed_before_dodger_does_not_refund(self):
        self.play()
        sim,p,v,shield=self.sim,self.a,self.b,self.c
        x,y=harbor.CENTER
        sim.units=[]
        self.port.move(p,(x-85,y))
        self.port.move(v,(x,y))
        self.d['safe']=sim.now+2
        self.port.move(shield,(x-2,y))
        sim.cast(v,"dash",0)
        end=v["dashes"][0]
        shot=sim.projectile(p,0,"a",9,500,950,9)
        # Both contacts fall in the same 8-unit substep. Test the farther one first.
        with patch("hitboxes.sweep",side_effect=[.8,.25]),patch.object(sim,"hit") as hit:
            sim.advance(shot,.005)
        self.assertIs(hit.call_args.args[1],shield)
        self.assertEqual(v["dashes"][0],end)

    def test_retired_pirate_cannot_join_or_spawn(self):
        self.assertTrue(all(p["look"] in server.LOOKS for p in self.room["players"].values()))
        for key in ("wraith","magma","drake"):
            with self.subTest(key=key):
                self.assertNotIn(key,heroes.KITS)
                self.assertNotIn(key,combat.KITS)
                self.assertNotIn(key,server.LOOKS)
                session={"id":None,"account":"Returning"}
                message=dict(look=key,special=next(iter(server.SPECIALS)),heroProtocol=server.HERO_PROTOCOL)
                with patch.object(server,"below_deck") as join:
                    asyncio.run(server.on_hello(session,None,message,None))
                    join.assert_not_called()
                self.assertIsNone(session["id"])
