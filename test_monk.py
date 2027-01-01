"""Exercise the server arena, not the reference simulation."""
import asyncio
from math import pi
from unittest import TestCase
from unittest.mock import patch

import combat
import heroes
import monk
import server
import test_heroes


class Monk(TestCase):
    advance=test_heroes.Deathmatch.advance

    def setUp(self):
        test_heroes.Deathmatch.setUp(self)
        self.p=self.wick
        self.v=self.rook
        self.p.update(look="monk")
        heroes.reset(self.p)
        self.v.update(x=1150,hp=100)
        self.hex.update(x=2000)
        self.pearl.update(x=2100)
        self.events=self.enterContext(patch.object(self.sim,"emit",wraps=self.sim.emit))

    def hits(self,kind="monkHit"):
        return [c.kwargs for c in self.events.call_args_list if c.args[0]==kind]

    def cast(self,slot,d=50):
        self.sim.cast(self.p,slot,0,d)

    def test_base_cooldowns(self):
        for key,slots in dict(king=dict(q=6,e=10,r=34),siren=dict(e=7),ember=dict(r=30),rogue=dict(r=8)).items():
            for slot,delay in slots.items():
                with self.subTest(key=key,slot=slot):
                    self.p.update(look=key)
                    heroes.reset(self.p)
                    self.assertEqual(heroes.spec(self.p,slot)[1],delay)
                    self.assertTrue(all(cd<=delay for cd in combat.KITS[key][slot][1]))
                    self.sim.cast(self.p,slot,0,50)
                    self.assertEqual(heroes.public(self.p,self.now)["cds"]["aqer".index(slot)],delay)

    def test_24_punches_in_three_seconds_without_control(self):
        for rank in range(1,5):
            self.assertEqual(combat.stats("monk","q",rank)[::2],(4,160))
        self.v.update(x=1260)
        self.cast("q")
        for i in range(24):
            self.assertLessEqual(self.v.get("stun_end",0),self.now)
            self.assertLessEqual(self.v.get("root",0),self.now)
            self.assertTrue(monk.guarding(self.p,self.now))
            self.assertEqual(self.v["hp"],100-4*(i+1))
            self.assertFalse(heroes.stationary(self.p,self.now))
            # The 125 ms punch interval alternates between 3 and 2 server ticks.
            self.advance(3 if i%2==0 else 2)
        self.assertEqual([m["i"] for m in self.hits()],list(range(24)))
        self.assertFalse(monk.active(self.p,self.now))
        self.assertEqual(self.v["hp"],4)
        self.assertFalse(monk.guarding(self.p,self.now))

    def test_barrage_hits_wide_angles_but_not_behind_or_beyond_reach(self):
        self.v.update(x=1261)
        self.hex.update(x=1090,hp=100)
        self.pearl.update(x=1120,y=1375,hp=100)
        self.cast("q")
        self.advance(5)
        self.assertEqual((self.v["hp"],self.hex["hp"],self.pearl["hp"]),(100,100,88))
        self.assertLessEqual(self.pearl.get("stun_end",0),self.now)

    def test_empty_barrage_reflects_from_every_side_until_last_frame(self):
        self.v.update(x=870)
        self.cast("q",0)
        self.assertEqual(monk.active(self.p,self.now),"q")
        self.assertFalse(self.hits())
        self.assertFalse(self.sim.hit(self.v,self.p,17,"beam",0))
        self.assertEqual((self.p["hp"],self.v["hp"]),(118,83))
        self.advance(59)
        self.v.update(x=1590)
        self.assertFalse(self.sim.hit(self.v,self.p,9,"rift_a",pi))
        self.assertEqual((self.p["hp"],self.v["hp"]),(118,74))
        self.assertEqual(len(self.hits("monkDeflect")),2)
        self.advance()
        self.assertTrue(self.sim.hit(self.v,self.p,10,"s",pi))
        self.assertEqual((self.p["hp"],self.v["hp"]),(108,74))
        self.assertFalse(self.hits())

    def test_preexisting_projectile_returns_to_shooter_not_bystander(self):
        self.v.update(x=1340)
        self.sim.projectile(self.v,pi,"r",40,450,1100,6)
        self.advance(2)
        self.cast("q",0)
        self.advance(6)
        self.assertFalse(self.sim.shots)
        self.assertEqual((self.p["hp"],self.v["hp"]),(118,60))
        self.assertEqual(self.hits("monkDeflect")[0]["target"],self.v["id"])

    def test_splash_returns_but_environment_damage_is_not_an_attack(self):
        self.v.update(x=950)
        self.cast("q",0)
        server.hurt_player(self.room,self.p,self.v,12,source="grenade")
        self.assertEqual((self.p["hp"],self.v["hp"]),(118,88))
        server.hurt_player(self.room,self.p,None,7,source="kraken")
        self.assertEqual((self.p["hp"],self.v["hp"]),(111,88))

    def test_vortex_returns_its_control_instead_of_grabbing_monk(self):
        self.v.update(x=1250,look="king")
        heroes.reset(self.v)
        self.cast("q",0)
        self.sim.cast(self.v,"e",pi,150)
        self.advance(21)
        self.assertLessEqual(self.p.get("stun_end",0),self.now)
        self.assertGreater(self.v["stun_end"],self.now)
        self.assertEqual(monk.active(self.p,self.now),"q")

    def test_melee_return_and_two_guards_never_ping_pong(self):
        self.v.update(x=1050,look="monk")
        heroes.reset(self.v)
        self.cast("q")
        self.sim.cast(self.v,"q",0)
        self.advance(8)
        self.assertEqual((self.p["hp"],self.v["hp"]),(118,118))
        self.assertEqual(len(self.hits("monkDeflect")),4)
        monk.interrupt(self.sim,self.v)
        self.assertFalse(self.sim.hit(self.v,self.p,8,"monk_q",0))
        self.assertEqual(self.v["hp"],110)
        self.assertEqual(self.p["hp"],118)
        self.assertLessEqual(self.p.get("stun_end",0),self.now)

    def test_hook_reels_attacker_and_interrupt_ends_guard(self):
        self.v.update(x=1350,look="wick")
        heroes.reset(self.v)
        self.cast("q")
        self.assertFalse(self.sim.hit(self.v,self.p,0,"e",pi))
        self.assertIs(self.v["caught"][0],self.p)
        self.assertFalse(self.p.get("caught"))
        monk.interrupt(self.sim,self.p)
        self.assertTrue(self.sim.hit(self.v,self.p,8,"s",pi))
        self.assertEqual(self.p["hp"],110)

    def test_move_turn_and_retarget_without_restarting(self):
        self.hex.update(x=1065,hp=100)
        self.cast("q")
        self.advance(2)
        self.cast("q")
        asyncio.run(server.on_state(self.room,self.p,dict(x=1110,y=1220,a=pi,monkMove=True)))
        self.assertAlmostEqual(self.p["x"],1110)
        self.advance(3)
        self.assertLessEqual(self.v.get("stun_end",0),self.now)
        self.assertEqual((self.v["hp"],self.hex["hp"]),(96,92))
        self.assertEqual(len(self.hits("monkCast")),1)
        self.assertAlmostEqual(self.hits()[-1]["a"],pi)
        combat.stun(self.p,self.now,.5)
        self.advance(15)
        self.assertFalse(monk.active(self.p,self.now))
        self.assertLessEqual(self.hex.get("stun_end",0),self.now)

    def test_misses_are_spent_and_kill_does_not_cancel(self):
        self.v.update(x=1261,hp=4)
        self.cast("q")
        self.advance(9)
        self.assertFalse(self.hits())
        self.v["x"]=1150
        self.advance()
        self.assertEqual(self.v["hp"],0)
        self.hex.update(x=1145,hp=80)
        self.advance(5)
        self.assertEqual(self.hex["hp"],72)
        self.assertEqual([m["i"] for m in self.hits()],[4,5,6])

    def test_melee_flurry_and_wave_share_bloodfang_cadence(self):
        self.v.update(hp=118)
        self.p.update(fang_hold=self.now+3,a=0)
        self.cast("a")
        shot=self.sim.shots[0]
        self.assertEqual((shot["slot"],shot["damage"],shot["r"],shot["speed"]),
                         ("jadePalm",40,heroes.SHOTS["tempest"][1],heroes.VOID[0]))
        self.assertNotIn("fang_combo",self.p)
        self.advance(3)
        self.assertTrue(heroes.public(self.p,self.now)["fangReady"])
        self.advance(18)
        self.assertEqual(self.v["hp"],118-40-3*3)
        self.assertEqual([m["swing"] for m in self.hits() if "swing" in m],[0,1,2])
        self.assertNotIn("s",self.p["cd"])
        self.advance(23)
        self.assertEqual(len([m for m in self.hits("monkCast") if "swing" not in m]),2)
        self.assertEqual(self.v["hp"],118-80-7*3)

    def test_held_flurries_restart_on_the_finisher_for_both_heroes(self):
        for key in ("rift","monk"):
            with self.subTest(key=key):
                self.p.update(look=key)
                heroes.reset(self.p)
                self.p.update(fang_hold=self.now+5,fang_until=self.now+5,a=0)
                self.p["cd"][combat.basic_attack(key)]=self.now+6
                self.v.update(hp=100)
                self.events.reset_mock()
                self.advance()
                for n in range(1,5):
                    self.advance(18)
                    self.assertEqual(self.v["hp"],100-n*9)
                    self.assertEqual(self.p["fang_combo"]["event"],1)
                    self.assertAlmostEqual(self.p["fang_combo"]["start"],self.now)
                self.p["fang_hold"]=0
                self.advance(38)
                self.assertEqual(self.v["hp"],55)
                self.assertNotIn("fang_combo",self.p)

    def test_other_stun_survives_death(self):
        self.cast("q")
        end=self.now+2.1
        self.v.update(stun_end=end,root=end)
        self.p["alive"]=False
        self.advance(5)
        self.assertEqual(self.v["stun_end"],end)
        self.assertEqual(len(self.hits()),1)

    def test_m2_cancels_on_move_and_q_stays_mobile(self):
        self.p["hp"]=70
        self.cast("s",0)
        self.assertTrue(heroes.stationary(self.p,self.now))
        self.assertFalse(monk.guarding(self.p,self.now))
        self.assertAlmostEqual(self.p["cd"]["s"]-self.now,20)
        asyncio.run(server.on_state(self.room,self.p,dict(x=1110,y=1220,a=0,monkMove=True)))
        self.assertFalse(monk.active(self.p,self.now))
        self.advance(9)
        self.cast("q",0)
        self.assertAlmostEqual(self.p["cd"]["q"]-self.now,14)
        self.assertTrue(monk.guarding(self.p,self.now))
        self.assertFalse(heroes.stationary(self.p,self.now))
        self.assertEqual(self.hits()[0]["slot"],"q")

    def test_tranquility_six_pulses(self):
        with patch.object(server,"max_hp",return_value=118):
            self.p["hp"]=10
            self.cast("s")
            for i in range(1,7):
                self.advance(10)
                self.assertEqual(self.p["hp"],10+round(118*.6*i/6))
            self.assertNotIn("cast",self.p["monk"])

    def test_tranquility_cancellation_and_protection(self):
        with patch.object(server,"max_hp",return_value=100):
            self.p["hp"]=50
            self.cast("s")
            self.advance(24)
            self.assertEqual(self.p["hp"],70)
            server.hurt_player(self.room,self.p,self.v,10)
            self.assertEqual(self.p["hp"],68)
            self.cast("cancel")
            server.hurt_player(self.room,self.p,self.v,10)
            self.advance(50)
            self.assertEqual(self.p["hp"],58)

    def test_hard_cc_cancels(self):
        self.p["hp"]=50
        self.cast("s")
        combat.stun(self.p,self.now,.7)
        self.advance(70)
        self.assertEqual(self.p["hp"],50)

    def test_tranquility_reduces_small_hits_and_caps_healing(self):
        self.p["hp"]=118
        self.cast("s")
        for _ in range(10):server.hurt_player(self.room,self.p,self.v,1)
        self.assertEqual(self.p["hp"],116)
        self.advance(60)
        self.assertEqual(self.p["hp"],118)

    def test_spirits_wait_for_actual_contact_then_attack_for_ten_seconds(self):
        self.v.update(hidden=self.now+1,hp=200)
        self.cast("r",0)
        self.assertIn("r",self.p["cd"])
        self.assertFalse(monk.active(self.p,self.now))
        self.assertFalse(heroes.stationary(self.p,self.now))
        self.advance(210)
        self.assertEqual(self.v["hp"],200)
        self.assertNotIn("target",monk.public(self.p,self.now)["monkSpirits"])
        self.sim.hit(self.p,self.v,4,"monk_a",0)
        self.v.update(x=1650)
        self.advance(6)
        self.assertEqual(self.v["hp"],196)
        self.advance()
        self.assertEqual(self.v["hp"],190)
        self.advance(193)
        self.assertEqual(self.v["hp"],196-17*3*2)
        self.assertNotIn("monkSpirits",monk.public(self.p,self.now))

    def test_spirits_change_target_on_kill_without_extending_duration(self):
        self.hex.update(x=1200,hp=100)
        self.pearl.update(x=1270,hp=100)
        self.v.update(hp=5)
        self.cast("r")
        self.sim.hit(self.p,self.v,3,"monk_a",0)
        self.sim.hit(self.p,self.pearl,2,"monk_a",0)
        self.advance(15)
        self.assertEqual((self.v["hp"],self.hex["hp"],self.pearl["hp"]),(0,94,98))
        info=monk.public(self.p,self.now)["monkSpirits"]
        self.assertEqual(info["target"],self.hex["id"])
        self.assertEqual(info["left"],9.25)
        self.advance(185)
        self.assertNotIn("spirits",self.p["monk"])

    def test_spirits_can_join_barrage_and_stop_on_owner_death(self):
        self.cast("q")
        self.sim.request_cast(self.p,"r",0,0,None)
        self.assertEqual(monk.active(self.p,self.now),"q")
        self.advance(5)
        self.assertEqual(monk.public(self.p,self.now)["monkSpirits"]["target"],self.v["id"])
        self.assertEqual(self.v["hp"],88)
        self.p["alive"]=False
        self.advance(20)
        self.assertEqual(self.v["hp"],88)
        self.assertNotIn("monkSpirits",monk.public(self.p,self.now))

    def test_thunderkick_reaches_as_far_as_bloodfang(self):
        with patch.object(self.sim,"blocked",return_value=False),patch.object(self.sim,"water",return_value=False):
            self.cast("e",900)
            self.advance(9)
        self.assertAlmostEqual(self.p["x"]-1100,combat.stats("rift","e")[2])

    def test_thunderkick_radius_and_followup(self):
        self.v.update(hp=118)
        self.hex.update(x=1112+156,hp=100)
        self.pearl.update(x=1112+157,hp=100)
        self.cast("e",12)
        self.assertEqual(self.hits("monkCast")[0]["r"],130*1.2)
        self.assertTrue(monk.public(self.p,self.now)["legendTravel"])
        self.advance(9)
        self.assertAlmostEqual(self.p["x"],1112)
        self.assertEqual(self.v["hp"],78)
        self.assertEqual((self.hex["hp"],self.pearl["hp"]),(60,100))
        self.assertAlmostEqual(self.v["stun_end"]-self.now,1.5)
        self.advance(30)
        self.cast("q")
        self.assertLessEqual(self.v["stun_end"],self.now+1e-6)
        self.assertEqual(self.v["hp"],74)

    def test_breaker_kick_stops_before_wall_and_stuns_only_in_front(self):
        self.hex.update(x=1130,hp=100)
        self.v["x"]=1200
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x>=1180):
            self.cast("move",1)
            self.advance(7)
        self.assertTrue(1176<=self.p["x"]<1180)
        self.assertEqual(self.v["hp"],92)
        self.assertEqual(self.hex["hp"],100)
        self.assertGreater(self.v["stun_end"],self.now)
        self.assertLessEqual(self.hex.get("stun_end",0),self.now)
        self.assertFalse(self.p["dashes"])
        self.assertFalse(self.p["dodge"])
        self.assertEqual(monk.public(self.p,self.now)["legendStep"],1)
        self.cast("dash")
        self.assertTrue(self.p["dodge"])
        self.advance(15)
        self.assertLessEqual(self.v["stun_end"],self.now)

    def test_shift_uses_full_range_even_at_zero_cursor_distance(self):
        self.p["dashes"]=[self.now+3]
        with patch.object(self.sim,"blocked",return_value=False),patch.object(self.sim,"water",return_value=False):
            self.cast("move",0)
            self.advance(6)
        self.assertAlmostEqual(self.p["x"],1100+heroes.RIFT["move"][2])

    def test_wall_flip_follows_space_direction_and_evades_only_until_landing(self):
        self.p.update(a=pi,bot=False)
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x>=1250),patch.object(self.sim,"water",return_value=False):
            self.cast("dash")
            h=monk.public(self.p,self.now)
            self.assertEqual(h["monkAction"],"flip")
            self.assertTrue(h["legendTravel"])
            x,y,tx,ty,duration,lx,ly=h["monkTravel"]
            self.assertTrue(1246<=tx<1250)
            self.assertEqual(ty,y)
            self.assertAlmostEqual(tx-lx,monk.RULES["flipRebound"])
            self.assertAlmostEqual(duration,monk.PLAYER["dodgeTime"]+monk.RULES["flipAir"])
            self.assertEqual(len(self.p["dashes"]),1)
            self.advance(4)
            self.assertAlmostEqual(self.p["x"],tx)
            self.assertTrue(self.p["dodge"])
            self.assertFalse(self.sim.hit(self.v,self.p,17,"beam",pi))
            server.hurt_player(self.room,self.p,self.v,8,source="grenade")
            self.assertEqual(self.p["hp"],118)
            self.advance(5)
            self.assertTrue(lx<self.p["x"]<tx)
            self.assertNotIn(self.p,self.sim.targets(self.v))
            self.cast("dash")
            self.assertEqual(len(self.hits("monkCast")),1)
            self.advance(4)
            self.assertFalse(self.p["dodge"])
            self.assertAlmostEqual(self.p["x"],lx)
            self.assertAlmostEqual(self.p["y"],ly)
            self.assertFalse(monk.active(self.p,self.now))
            self.assertEqual(self.p["monk_step"],1)
            self.assertTrue(self.sim.hit(self.v,self.p,17,"beam",pi))
            self.assertEqual(self.p["hp"],101)
            self.cast("dash")
            self.assertFalse(monk.active(self.p,self.now))

    def test_flip_respects_both_walls_and_interruption(self):
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:not 1080<x<1102),patch.object(self.sim,"water",return_value=False):
            self.cast("dash")
            self.advance(10)
            self.assertTrue(1080<self.p["x"]<=1100)
            self.p["stun_end"]=self.now+.2
            self.advance()
            self.assertFalse(monk.active(self.p,self.now))
            self.assertFalse(self.p["dodge"])
            self.assertEqual(len(self.hits("monkStop")),1)

    def test_open_floor_water_and_barrage_keep_normal_dodge(self):
        for water,barrage in [(False,False),(True,False),(False,True)]:
            heroes.reset(self.p)
            self.p.update(bot=False,dodge=False)
            with patch.object(self.sim,"blocked",return_value=barrage),patch.object(self.sim,"water",return_value=water):
                if barrage:self.cast("q")
                self.cast("dash")
                self.assertEqual(monk.active(self.p,self.now),"q" if barrage else "")
                self.assertAlmostEqual(self.p["dash_end"]-self.now,monk.PLAYER["dodgeTime"])
                self.assertTrue(self.p["dodge"])
                self.advance(4)
                self.assertFalse(self.p["dodge"])

    def test_wall_blocks_punches(self):
        with patch.object(server,"clear_shot",return_value=False):
            self.cast("r")
            self.assertIn("r",self.p["cd"])
            self.cast("q")
            self.advance(60)
            self.assertIn("q",self.p["cd"])
            self.assertEqual(self.v["hp"],100)
            self.assertFalse(self.hits())
            self.assertNotIn("target",monk.public(self.p,self.now)["monkSpirits"])
