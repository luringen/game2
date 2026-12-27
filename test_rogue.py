"""Shadowstep Rogue integration tests against the live Arena and map geometry."""
import asyncio
import json
from math import pi
from unittest import TestCase
from unittest.mock import patch

import heroes
import server


class Shadowstep(TestCase):
    def setUp(self):
        self.now=2000.
        self.enterContext(patch.object(server.time,"monotonic",lambda:self.now))
        self.room=server.fresh_room()
        self.room["bot_limit"]=3
        for key in ("rogue","jarl","king"):
            p=server.new_player(self.room,key,key,(0,0))
            p.update(look=key,bot=True)
            self.room["players"][key]=p
        server._setup_match(self.room,"dm",self.now)
        self.now+=server.READY+.1
        server.update_match(self.room,.05,self.now)
        self.sim=self.room["battle"]
        self.sim.now=self.now
        self.p,self.target,self.other=self.room["players"].values()
        for i,p in enumerate(self.room["players"].values()):
            p.update(x=1100+120*i,y=1220,safe=0,dodge=False,shield=0,hp=heroes.cap(p))
        self.messages=[]
        self.enterContext(patch.object(server,"broadcast",lambda room,msg:self.messages.append(msg)))

    def advance(self,seconds):
        while seconds>1e-8:
            dt=min(.025,seconds)
            self.now+=dt
            self.sim.tick(dt,self.now)
            seconds-=dt

    def test_mobile_release_and_cooldown(self):
        p=self.p
        self.sim.cast(p,"a",0)
        self.advance(.07)
        self.assertFalse(self.sim.shots)
        p["x"]+=20
        self.advance(.01)
        self.assertEqual(len(self.sim.shots),1)
        self.assertAlmostEqual(self.sim.shots[0]["x"],1120+.005*1550)
        self.sim.cast(p,"a",0)
        self.advance(.2)
        self.assertEqual(self.target["hp"],heroes.cap(self.target)-15)
        self.assertFalse(p.get("veil_action"))
        self.assertFalse(self.sim.shots)

    def test_double_converges_on_aim_and_recasts(self):
        p=self.p
        self.sim.cast(p,"e",0)
        p["x"]=1500
        self.sim.cast(p,"s",pi)
        self.advance(.17)
        self.assertFalse(self.sim.shots)
        self.advance(.02)
        self.assertEqual(len(self.sim.shots),2)
        main,echo=self.sim.shots
        self.assertAlmostEqual(main["a"],pi)
        self.assertAlmostEqual(echo["a"],0)
        self.assertIsNot(main,echo)
        self.advance(.2)
        for v,damage in ((self.target,22),(self.other,30)):self.assertEqual(v["hp"],heroes.cap(v)-damage)
        self.sim.cast(p,"e",0)
        self.assertEqual((p["x"],p["y"]),(1100,1220))
        self.assertNotIn("double",p)
        self.assertEqual(heroes.public(p,self.now)["veilStep"],1)
        self.sim.cast(p,"e",0)
        self.assertNotIn("double",p)

    def test_double_does_not_snap_to_nearest_enemy_on_windup_or_release(self):
        p=self.p
        self.sim.cast(p,"e",0)
        p["y"]+=200
        self.sim.cast(p,"s",0,200)
        self.assertAlmostEqual(p["veil_action"]["cue"]["echo"],pi/4)
        self.target["y"]-=50
        self.advance(.19)
        self.assertEqual(len(self.sim.shots),2)
        main,echo=self.sim.shots
        self.assertEqual(main["a"],0)
        self.assertAlmostEqual(echo["a"],pi/4)
        self.assertEqual(echo["damage"],round(.75*main["damage"]))

    def test_double_uses_world_click_between_movement_packets(self):
        p=self.p
        self.sim.cast(p,"e",0)
        # Client clicked due east from (1100,1420). Its last movement
        # packet placed the player slightly short of that position.
        p["y"]=1410
        self.enterContext(patch.dict(server.rooms,{"test":self.room}))
        packet=json.dumps(dict(t="cast",slot="s",a=0,d=200,aimX=1300,aimY=1420))
        asyncio.run(server.handle_message(dict(room="test",id=p["id"]),None,None,packet))
        self.assertAlmostEqual(p["veil_action"]["cue"]["echo"],pi/4)
        self.advance(.19)
        self.assertAlmostEqual(self.sim.shots[1]["a"],pi/4)

    def test_double_expires_and_cannot_cross_rounds(self):
        self.sim.cast(self.p,"e",0)
        self.advance(8.01)
        self.assertNotIn("double",self.p)
        self.assertEqual(sum(m.get("kind")=="veilFade" for m in self.messages),1)
        self.p["cd"].clear()
        self.sim.cast(self.p,"e",0)
        self.sim.cast(self.p,"s",0)
        self.sim.break_travel()
        self.advance(.55)
        self.assertNotIn("double",self.p)
        self.assertFalse(self.sim.shots)

    def test_repulsion(self):
        self.sim.cast(self.p,"q",0)
        self.advance(.08)
        self.assertEqual(self.p["x"],1100)
        self.advance(.1)
        self.assertLess(self.p["x"],1100)
        self.assertGreater(self.target["x"],1220)
        self.assertGreater(self.target["stun_end"],self.now+.4)
        self.assertEqual(self.other["hp"],heroes.cap(self.other))
        self.advance(.45)
        self.assertAlmostEqual(self.p["x"],915)
        self.assertEqual(self.target["hp"],heroes.cap(self.target)-16)
        self.assertFalse(self.target.get("repelled"))

    def test_ambush_lands_once_on_selected_target(self):
        v=self.other
        v["hp"]-=5
        self.sim.cast(self.p,"r",0,240)
        self.advance(.4)
        self.assertEqual(v["hp"],heroes.cap(v)-5)
        self.advance(.15)
        self.assertEqual(v["hp"],heroes.cap(v)-5-39)
        self.assertEqual(self.target["hp"],heroes.cap(self.target))
        self.assertAlmostEqual(self.p["x"],v["x"]-43)
        self.assertGreater(heroes.public(self.p,self.now)["cds"][3],31)
        self.assertEqual(sum(m.get("kind")=="veilHit" for m in self.messages),1)

    def test_ambush_miss_and_dodge(self):
        self.sim.cast(self.p,"r",pi,390)
        self.assertNotIn("r",self.p["cd"])
        self.sim.cast(self.p,"r",0,120)
        self.advance(.2)
        self.target["dodge"]=True
        self.advance(.3)
        self.assertEqual(self.target["hp"],heroes.cap(self.target))

    def test_blink_stops_at_cover_and_rejects_stale_input(self):
        with patch.object(self.sim,"blocked",lambda x,y,r:x>=1180):
            self.sim.cast(self.p,"move",0)
        self.assertEqual(self.p["x"],1175)
        self.assertFalse(self.p["dodge"])
        self.assertEqual(self.p["cd"]["move"],self.now+7)
        self.advance(.1)
        asyncio.run(server.on_state(self.room,self.p,dict(x=1100,y=1220,veilStep=0)))
        self.assertEqual(self.p["x"],1175)
        self.advance(.1)
        asyncio.run(server.on_state(self.room,self.p,dict(x=1180,y=1220,veilStep=1)))
        self.assertEqual(self.p["x"],1180)

    def test_flash_interrupts_charge_without_a_delayed_projectile(self):
        self.sim.cast(self.p,"s",0)
        self.advance(.1)
        self.sim.cast(self.p,"move",pi)
        self.advance(.3)
        self.assertAlmostEqual(self.p["x"],880)
        self.assertFalse(self.sim.shots)
        self.assertEqual(self.target["hp"],heroes.cap(self.target))

    def test_allies_and_obstructed_enemies_are_not_candidates(self):
        self.p["team"]=self.target["team"]="port"
        self.sim.cast(self.p,"e",0)
        with patch.object(server,"clear_shot",return_value=False):
            self.sim.cast(self.p,"r",0,240)
            self.assertNotIn("veil_action",self.p)
        self.sim.cast(self.p,"s",pi)
        self.assertAlmostEqual(self.p["veil_action"]["cue"]["echo"],pi)
        self.advance(.5)
        self.assertEqual(self.target["hp"],heroes.cap(self.target))
        self.assertEqual(self.other["hp"],heroes.cap(self.other))

    def test_interrupt_prevents_release(self):
        self.sim.cast(self.p,"s",0)
        self.p["stun_end"]=self.now+.5
        self.advance(.4)
        self.assertFalse(self.sim.shots)
        self.assertNotIn("veil_action",self.p)
        self.assertEqual(self.target["hp"],heroes.cap(self.target))
