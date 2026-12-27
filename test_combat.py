"""Integration checks with the live match, ability and reward paths."""
import asyncio
from collections import Counter
import json
import unittest
from unittest.mock import patch

import combat
import harbor
import heroes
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
        asyncio.run(server.handle_message(session,None,"",json.dumps(dict(t="train",**msg))))

    def test_gate_and_stale_voyage(self):
        p=self.a
        self.assertEqual(self.port.phase,"gate")
        self.assertEqual(combat.points(p),1)
        self.assertFalse(heroes.rank(p,"thunder"))
        self.send(slot="e",rank=0,voyage=self.port.revision)
        self.assertEqual(heroes.rank(p,"thunder"),1)
        for msg in [dict(slot="e",rank=0),dict(slot="q",rank=0),
                    dict(slot="r",rank=0),dict(slot="e",rank=1,step=-1)]:
            self.send(**msg,voyage=self.port.revision)
        self.assertEqual(p["ranks"],dict(a=1,s=1,e=1,q=0,r=0))
        old=self.port.revision
        self.play()
        heroes.award(self.room,p,35)
        self.send(slot="q",rank=0,voyage=old)
        self.assertEqual(combat.points(p),1)
        self.send(slot="q",rank=0,voyage=self.port.revision)
        self.assertEqual(combat.points(p),0)

    def test_kits_progression_and_modes(self):
        self.assertEqual(set(combat.KITS),set(server.LOOKS))
        for key in server.LOOKS:
            with self.subTest(key=key):
                p=dict(look=key,level=1,bot=True)
                combat.reset(p,True)
                for level in range(1,16):
                    p["level"]=level
                    combat.auto_train(p)
                    self.assertEqual(combat.points(p),0)
                    self.assertEqual(p["ranks"]["r"],sum(level>=gate for gate in combat.GATES["r"]))
                    for slot,gates in combat.GATES.items():
                        power,delay,_=combat.KITS[key][slot]
                        self.assertEqual(len(gates),len(delay))
                        self.assertEqual(len(gates),len(power))
                        self.assertLessEqual(combat.rank(p,slot),sum(level>=gate for gate in gates))
                combat.reset(p)
                self.assertTrue(all(n==1 for n in p["ranks"].values()))
                self.assertFalse(combat.train(p,"q",1))
                p["practice"]=True
                for slot,gates in combat.GATES.items():
                    for rank in range(1,len(gates)):self.assertTrue(combat.train(p,slot,rank))
                    self.assertFalse(combat.train(p,slot,len(gates)))
                    for rank in range(len(gates),combat.RULES["start"][slot],-1):
                        self.assertTrue(combat.train(p,slot,rank,-1))
                self.assertEqual(p["ranks"],combat.RULES["start"])

    def test_reject_invalid_spends_and_restore_build(self):
        self.play()
        p=self.a
        for intent in [("r",0),("a",1),("q",True),("q",0,2),([],0),("q",0,-1),("thunder",0)]:
            self.assertFalse(combat.train(p,*intent))
        heroes.award(self.room,p,215)
        self.assertTrue(combat.train(p,"r",0))
        self.assertTrue(combat.train(p,"a",1))
        self.assertFalse(combat.train(p,"a",2))
        ranks=p["ranks"].copy()
        self.port.lift(self.now)
        self.port.summon(self.now+10)
        self.assertFalse(p["learning"])
        self.assertEqual(set(p["ranks"].values()),{1})
        self.assertFalse(combat.train(p,"a",1))
        self.port.restore(self.now+100)
        self.port.land(self.now+105)
        self.assertEqual(p["ranks"],ranks)
        self.assertEqual(combat.points(p),3)

    def test_enemy_tiers_and_recovery_budget(self):
        self.play()
        p=self.a
        self.assertEqual(len(self.sim.units),96)
        leaders=harbor.layout()[7]["leaders"]
        self.assertEqual(Counter(leaders.values()),{"boss":4,"elite":8})
        boss=next(u for u in self.sim.units if u["tier"]=="boss")
        self.assertEqual(harbor.crew_stats(boss)["attack"],"salvo")
        self.assertEqual(boss["npc"],"gunner")
        p["hp"]=10
        self.sim.hit(p,boss,500,"a",0)
        receipt=p["hp"],p["wallet"],p["xp"]
        self.assertEqual(receipt[0],26)
        self.port.reward(p,boss,self.now)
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
        self.assertEqual(harbor.recovery(p,harbor.crew_stats(boss),self.now+6),0)

    def test_cc_death_and_repeat_kills(self):
        self.play()
        a,b=self.a,self.b
        self.assertTrue(combat.control(b,self.now,.5))
        self.assertFalse(combat.control(b,self.now+.9,3))
        self.assertTrue(combat.control(b,self.now+1.06,.4))
        b.update(wallet=1000,objective=500,level=7,peak=7,xp=390)
        self.sim.hit(a,b,500,"a",0)
        self.assertEqual((b["wallet"],b["objective"],b["level"]),(450,500,7))
        self.assertEqual(b["respawn_at"],self.now+3)
        receipt=a["wallet"],a["xp"]
        self.assertEqual(receipt[0],160)
        self.assertGreater(a["xp"],35)
        self.now+=3.05
        self.port.tick(self.now)
        self.sim.now=self.now
        self.assertTrue(b["alive"])
        self.assertFalse(self.sim.hit(a,b,500,"a",0))
        self.sim.cast(b,"r",0)  # locked
        self.assertGreater(b["safe"],self.now)
        self.sim.cast(b,"a",0)
        self.assertEqual(b["safe"],0)
        self.sim.hit(a,b,500,"s",0)
        self.assertFalse(b["alive"])
        self.assertEqual((a["wallet"],a["xp"]),receipt)

    def test_m1_splash_requires_impact_and_clear_line(self):
        self.play()
        a,b=self.a,self.b
        x,y=harbor.CENTER
        first,other=self.sim.units[:2]
        self.sim.units=[first,other]
        for q,dx in [(a,-100),(b,25),(first,0),(other,50)]:q.update(x=x+dx,y=y)
        hp=other["hp"]
        self.sim.hit(a,first,1,"a",0)
        self.assertEqual(other["hp"],hp)
        heroes.award(self.room,a,85)
        self.assertTrue(combat.train(a,"a",1))
        with patch.object(server,"clear_shot",return_value=False):
            self.sim.hit(a,first,9,"a",0)
            self.assertEqual(other["hp"],hp)
        self.sim.hit(a,first,9,"a",0)
        self.assertLess(other["hp"],hp)
        self.assertEqual(b["hp"],heroes.cap(b))

    def test_retired_pirate_cannot_join_or_spawn(self):
        self.assertNotIn("wraith",heroes.KITS)
        self.assertNotIn("wraith",combat.KITS)
        self.assertNotIn("wraith",server.LOOKS)
        self.assertTrue(all(p["look"] in server.LOOKS for p in self.room["players"].values()))
        session={"id":None,"account":"Returning"}
        message=dict(look="wraith",special=next(iter(server.SPECIALS)),heroProtocol=server.HERO_PROTOCOL)
        with patch.object(server,"below_deck") as join:
            asyncio.run(server.on_hello(session,None,message,None))
            join.assert_not_called()
        self.assertIsNone(session["id"])
