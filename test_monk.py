"""Exercise the server arena, not the reference simulation."""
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

    def test_eight_hits_and_two_second_hold(self):
        self.cast("s")
        self.assertAlmostEqual(self.v["stun_end"]-self.now,2)
        self.advance(35)
        self.assertGreater(self.v["stun_end"],self.now)
        self.advance(6)
        self.assertEqual([m["i"] for m in self.hits()],list(range(8)))
        self.assertEqual(self.v["hp"],80)
        self.assertLess(self.v["stun_end"],self.now)
        self.assertFalse(monk.active(self.p,self.now))
        self.assertAlmostEqual(combat.stun(self.hex,self.now,9)-self.now,1.5)

    def test_cancel_only_own_control_at_900ms(self):
        self.cast("s")
        self.advance(18)
        self.cast("cancel")
        self.assertLessEqual(self.v["stun_end"],self.now)
        self.advance(30)
        self.assertEqual((len(self.hits()),self.v["hp"]),(4,90))

    def test_cleanse_and_loss_of_target(self):
        self.cast("s")
        self.v.update(stun_end=0,root=0)
        self.advance(10)
        self.assertEqual(len(self.hits()),1)
        self.assertFalse(monk.active(self.p,self.now))
        self.v.update(x=1180)
        self.p["cd"].clear()
        self.cast("s")
        self.assertFalse(self.p["cd"])

    def test_other_stun_survives_death(self):
        self.cast("s")
        end=self.now+2.1
        self.v.update(stun_end=end,root=end)
        self.p["alive"]=False
        self.advance(5)
        self.assertEqual(self.v["stun_end"],end)
        self.assertEqual(len(self.hits()),1)

    def test_tranquility_six_pulses(self):
        with patch.object(server,"max_hp",return_value=118):
            self.p["hp"]=10
            self.cast("q")
            for i in range(1,7):
                self.advance(10)
                self.assertEqual(self.p["hp"],10+round(118*.6*i/6))
            self.assertNotIn("cast",self.p["monk"])

    def test_tranquility_cancellation_and_protection(self):
        with patch.object(server,"max_hp",return_value=100):
            self.p["hp"]=50
            self.cast("q")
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
        self.cast("q")
        combat.stun(self.p,self.now,.7)
        self.advance(70)
        self.assertEqual(self.p["hp"],50)

    def test_tranquility_reduces_small_hits_and_caps_healing(self):
        self.p["hp"]=118
        self.cast("q")
        for _ in range(10):server.hurt_player(self.room,self.p,self.v,1)
        self.assertEqual(self.p["hp"],116)
        self.advance(60)
        self.assertEqual(self.p["hp"],118)

    def test_stun_during_summon_stops_both_copies(self):
        self.cast("r")
        combat.stun(self.p,self.now,.7)
        self.advance(40)
        self.assertFalse(self.hits("monkWave"))
        self.assertEqual(self.v["hp"],100)

    def test_spirits_require_targets_and_cap_at_thirty(self):
        self.v["hidden"]=self.now+3
        self.cast("r")
        self.assertNotIn("r",self.p["cd"])
        self.v["hidden"]=0
        self.cast("r")
        self.advance(6)
        self.assertFalse(monk.active(self.p,self.now))
        self.advance(32)
        self.assertEqual([len(x["points"]) for x in self.hits("monkWave")],[2,2])
        self.assertEqual(self.v["hp"],70)
        self.assertNotIn("spirits",self.p["monk"])

    def test_spirits_reserve_two_then_reacquire(self):
        self.hex.update(x=1200,hp=100)
        self.pearl.update(x=1270,hp=100)
        self.cast("r")
        self.advance(7)
        self.v.update(x=1370)
        self.advance(25)
        self.assertEqual([t["hp"] for t in (self.v,self.hex,self.pearl)],[100,80,90])

    def test_spirits_no_splash_and_stop_on_death(self):
        self.cast("r")
        self.advance(8)
        self.hex.update(x=1150,hp=100)
        self.v.update(x=1240)
        self.advance(7)
        self.assertEqual((self.v["hp"],self.hex["hp"]),(100,100))
        self.p["alive"]=False
        self.advance(20)
        self.assertEqual(len(self.hits("monkWave")),1)

    def test_thunderkick_and_barrage_leave_a_single_normal_poke(self):
        self.v.update(hp=118)
        self.cast("e",12)
        self.assertTrue(monk.public(self.p,self.now)["legendTravel"])
        self.advance(9)
        self.assertAlmostEqual(self.p["x"],1112)
        self.assertEqual(self.v["hp"],78)
        self.assertAlmostEqual(self.v["stun_end"]-self.now,.6)
        self.advance(12)
        self.cast("s")
        self.assertLessEqual(self.v["stun_end"]-self.now,1.4+1e-6)
        self.advance(41)
        self.cast("a")
        self.assertAlmostEqual(self.p["cd"]["a"]-self.now,2)
        self.advance(8)
        self.assertEqual(self.v["hp"],118-40-20-40)
        self.assertFalse(self.sim.shots)

    def test_breaker_stops_before_wall_and_stuns_only_in_front(self):
        self.hex.update(x=1130,hp=100)
        self.v["x"]=1200
        with patch.object(self.sim,"blocked",side_effect=lambda x,y,r:x>=1180):
            self.cast("move",260)
            self.advance(7)
        self.assertAlmostEqual(self.p["x"],1176)
        self.assertEqual(self.v["hp"],92)
        self.assertEqual(self.hex["hp"],100)
        self.assertGreater(self.v["stun_end"],self.now)
        self.assertLessEqual(self.hex.get("stun_end",0),self.now)
        self.assertGreater(self.p["dashes"][0],self.now)
        self.assertFalse(self.p["dodge"])
        self.assertEqual(monk.public(self.p,self.now)["legendStep"],1)
        self.advance(15)
        self.assertLessEqual(self.v["stun_end"],self.now)

    def test_wall_blocks_selection(self):
        with patch.object(server,"clear_shot",return_value=False):
            self.cast("s")
            self.cast("r")
            self.assertFalse(self.p["cd"])
