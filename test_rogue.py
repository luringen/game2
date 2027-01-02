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

    def test_suncoil_is_optional_and_only_equips_on_phantom(self):
        self.assertEqual(server.selected_skin({"look":"rogue"}),"")
        self.assertEqual(server.selected_skin({"look":"rogue","skin":"eclipse_fang"}),"")
        self.assertEqual(server.selected_skin({"look":"rift","skin":"suncoil"}),"")
        self.assertEqual(server.selected_skin({"look":"rift","skin":"eclipse_fang"}),"eclipse_fang")
        original=server.public_player(self.room,self.p)
        self.p["skin"]="suncoil"
        solar=server.public_player(self.room,self.p)
        self.assertEqual(solar,{**original,"skin":"suncoil"})

    def test_mobile_release_and_cooldown(self):
        p=self.p
        self.sim.cast(p,"s",0)
        self.assertEqual(len(self.sim.shots),1)
        self.assertEqual(self.sim.shots[0]["x"],p["x"])
        p["x"]+=20
        self.advance(.025)
        self.assertAlmostEqual(self.sim.shots[0]["x"],1100+.025*1510)
        self.sim.cast(p,"s",0)
        self.advance(.2)
        self.assertEqual(self.target["hp"],heroes.cap(self.target)-40)
        self.assertFalse(p.get("veil_action"))
        self.assertFalse(self.sim.shots)

    def test_secondary_fires_immediately_while_holding_primary(self):
        self.sim.cast(self.p,"a",0)
        self.sim.cast(self.p,"s",.6)
        self.assertEqual([b["slot"] for b in self.sim.shots],["phantom"])
        self.assertEqual(self.sim.shots[-1]["a"],.6)
        self.assertNotIn("veil_action",self.p)

    def test_double_converges_on_aim_and_recasts(self):
        p=self.p
        self.sim.cast(p,"e",0)
        p["x"]=1500
        self.sim.cast(p,"s",pi)
        self.assertEqual(len(self.sim.shots),2)
        main,echo=self.sim.shots
        self.assertAlmostEqual(main["a"],pi)
        self.assertAlmostEqual(echo["a"],0)
        self.assertIsNot(main,echo)
        self.advance(.2)
        for v,damage in ((self.target,20),(self.other,40)):self.assertEqual(v["hp"],heroes.cap(v)-damage)
        self.sim.cast(p,"e",0)
        self.assertEqual((p["x"],p["y"]),(1100,1220))
        self.assertEqual(len(p["doubles"]),1)
        self.assertFalse(heroes.public(p,self.now).get("canReturn"))
        self.assertEqual(heroes.public(p,self.now)["veilStep"],1)
        p["x"]+=45
        self.sim.cast(p,"e",0)
        self.assertEqual(p["x"],1145)
        self.assertEqual(p["doubles"][0]["x"],1100)

    def test_ambush_damage_unchanged_with_two_active_clones(self):
        self.sim.cast(self.p,"e",0)
        self.advance(14.1)
        self.p["x"]+=20
        self.sim.cast(self.p,"e",0)
        self.assertEqual(len(self.p["doubles"]),2)
        self.sim.cast(self.p,"r",0,100)
        self.advance(.5)
        self.assertEqual(self.target["hp"],heroes.cap(self.target)-25)
        self.advance(5.5)
        self.assertEqual(len(self.p["doubles"]),1)

    def test_double_does_not_snap_to_nearest_enemy_on_release(self):
        p=self.p
        self.sim.cast(p,"e",0)
        p["y"]+=200
        self.sim.cast(p,"s",0,200)
        self.assertAlmostEqual(self.sim.shots[1]["a"],pi/4)
        self.target["y"]-=50
        self.assertEqual(len(self.sim.shots),2)
        main,echo=self.sim.shots
        self.assertEqual(main["a"],0)
        self.assertAlmostEqual(echo["a"],pi/4)
        self.assertEqual(echo["damage"],round(.5*main["damage"]))

    def test_double_uses_world_click_between_movement_packets(self):
        p=self.p
        self.sim.cast(p,"e",0)
        # Client clicked due east from (1100,1420). Its last movement
        # packet placed the player slightly short of that position.
        p["y"]=1410
        self.enterContext(patch.dict(server.rooms,{"test":self.room}))
        packet=json.dumps(dict(t="cast",slot="s",a=0,d=200,aimX=1300,aimY=1420))
        asyncio.run(server.handle_message(dict(room="test",id=p["id"]),None,None,packet))
        self.assertAlmostEqual(self.sim.shots[1]["a"],pi/4)

    def test_double_expires_and_cannot_cross_rounds(self):
        self.sim.cast(self.p,"e",0)
        self.advance(20.01)
        self.assertNotIn("doubles",self.p)
        self.assertEqual(sum(m.get("kind")=="veilFade" for m in self.messages),1)
        self.p["cd"].clear()
        self.sim.cast(self.p,"e",0)
        self.sim.cast(self.p,"s",0)
        self.sim.break_travel()
        self.advance(.55)
        self.assertNotIn("doubles",self.p)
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
        self.assertEqual(self.target["hp"],heroes.cap(self.target)-6)
        self.assertFalse(self.target.get("repelled"))

    def test_ambush_lands_once_on_selected_target(self):
        v=self.other
        v["hp"]-=5
        self.sim.cast(self.p,"r",0,240)
        self.advance(.4)
        self.assertEqual(v["hp"],heroes.cap(v)-5)
        self.advance(.15)
        self.assertEqual(v["hp"],heroes.cap(v)-5-25)
        self.assertEqual(self.target["hp"],heroes.cap(self.target))
        self.assertAlmostEqual(self.p["x"],v["x"]-43)
        self.assertAlmostEqual(heroes.public(self.p,self.now)["cds"][3],6.45)
        self.assertEqual(sum(m.get("kind")=="veilHit" for m in self.messages),1)

    def test_ambush_miss_and_dodge(self):
        self.sim.cast(self.p,"r",pi,390)
        self.assertNotIn("r",self.p["cd"])
        self.sim.cast(self.p,"r",0,120)
        self.advance(.2)
        self.target["dodge"]=True
        self.advance(.3)
        self.assertEqual(self.target["hp"],heroes.cap(self.target))

    def test_flash_follows_cursor_with_550_limit(self):
        for d in (68,900):
            self.p.update(x=1100,y=1220,cd={})
            with patch.object(self.sim,"valid_gate",return_value=True):
                self.sim.cast(self.p,"move",0,d)
            self.assertAlmostEqual(self.p["x"],1100+min(550,d))

    def test_repulsion_wall_stun_includes_the_knockback(self):
        with patch.object(self.sim,"blocked",lambda x,y,r:x>=1410):
            self.sim.cast(self.p,"q",0)
            self.advance(.35)
        self.assertTrue(1404<self.target["x"]<1410)
        self.assertNotIn("repelled",self.target)
        self.assertAlmostEqual(self.target["stun_end"]-self.target["stun_start"],1.5)
        self.assertGreater(self.target["stun_end"],self.now+1)
        self.assertEqual(self.target["root"],self.target["stun_end"])

    def test_blink_stops_at_cover_and_rejects_stale_input(self):
        with patch.object(self.sim,"blocked",lambda x,y,r:x>=1180):
            self.sim.cast(self.p,"move",0)
        self.assertEqual(self.p["x"],1175)
        self.assertFalse(self.p["dodge"])
        self.assertEqual(self.p["cd"]["move"],self.now+15)
        self.advance(.1)
        asyncio.run(server.on_state(self.room,self.p,dict(x=1100,y=1220,veilStep=0)))
        self.assertEqual(self.p["x"],1175)
        self.advance(.1)
        asyncio.run(server.on_state(self.room,self.p,dict(x=1180,y=1220,veilStep=1)))
        self.assertEqual(self.p["x"],1180)

    def test_flash_does_not_cancel_an_inflight_secondary(self):
        self.sim.cast(self.p,"s",0)
        self.advance(.1)
        self.sim.cast(self.p,"move",pi)
        self.advance(.3)
        self.assertAlmostEqual(self.p["x"],800)
        self.assertFalse(self.sim.shots)
        self.assertEqual(self.target["hp"],heroes.cap(self.target)-40)

    def test_allies_and_obstructed_enemies_are_not_candidates(self):
        self.p["team"]=self.target["team"]="port"
        self.sim.cast(self.p,"e",0)
        with patch.object(server,"clear_shot",return_value=False):
            self.sim.cast(self.p,"r",0,240)
            self.assertNotIn("veil_action",self.p)
        self.sim.cast(self.p,"s",pi)
        self.assertAlmostEqual(self.sim.shots[1]["a"],pi)
        self.advance(.5)
        self.assertEqual(self.target["hp"],heroes.cap(self.target))
        self.assertEqual(self.other["hp"],heroes.cap(self.other))

    def test_stun_blocks_new_secondary_without_recalling_previous_shot(self):
        self.p["stun_end"]=self.now+.1
        self.sim.cast(self.p,"s",0)
        self.assertFalse(self.sim.shots)
        self.advance(.2)
        self.sim.cast(self.p,"s",0)
        self.assertEqual(len(self.sim.shots),1)
        self.p["stun_end"]=self.now+.5
        self.advance(.4)
        self.assertFalse(self.sim.shots)
        self.assertNotIn("veil_action",self.p)
        self.assertEqual(self.target["hp"],heroes.cap(self.target)-40)
