"""Server-owned combat simulation. Positions are in deck units, clocks in seconds."""
import json
import random
import spells, arcana, hitboxes, rogue, combat, legends, monk
from combat import TEMPO, CC, FARM, SHOTS, auto_train
from locomotion import CREW, PLAYER, Neighbours, advance, turn
from collections import deque
from pathlib import Path
from math import pi, sin, cos, atan2, hypot, ceil, dist, exp

# Base HP, weapon sprite, class ability cooldown.
KITS = {
    "king": (116,"pistol",8),
    "corsair": (116,"pistol",8),
    "ember": (116,"pistol",8),
    "rogue": (110,"pistol",14),
    "wick": (112,"pistol",8),
    "rook": (136,"shell",13),
    "hex": (110,"arc",10),
    "pearl": (122,"ak",11),
    "brine": (110,"arc",9),
    "dredge": (126,"grenade",8),
}
# The roster is shared with the browser. Only parse its JSON array.
_catalog=Path(__file__).with_name("js").joinpath("fleet.js").read_text(encoding="utf-8-sig")
STORM={name.lower():(form,effect,cd) for name,gun,spell,color,form,effect,cd,profile in
       json.loads(_catalog.split("=",1)[1].strip().rstrip(";"))}
KITS.update({key:(118,"pistol",9) for key in legends.HEROES})
KITS.update({key:(116,"pistol",cd) for key,(_,_,cd) in STORM.items()})
KITS["monk"] = (118,"pistol",11)
KITS["rift"] = (148,"axe",8)
for variant, base in combat.RULES["variants"].items():KITS[variant] = KITS[base]
# Damage, cooldown, reach. The landing radius is independent of leap distance.
for key,kit in combat.KITS.items():
    KITS[key]=(kit["hp"],KITS[key][1],kit["e"][1][0])
M2_COOLDOWN = combat.stats("jarl","s")[1]
CAGE_RADIUS, CAGE_HEIGHT = 360, 232  # Horizontal radius and vertical half-span on the floor
CAGE_DURATION, CAGE_INTERVAL = 5, 1
BEAM_CASTERS = combat.STORM_MAGES | {"ember"}
BEAM_CHARGE, BEAM_DURATION = .4, 2.4
BEAM_RANGE, BEAM_RADIUS = combat.stats("jarl","r")[2], 19
BEAM_DAMAGE, BEAM_INTERVAL = combat.stats("jarl","r")[0], combat.RULES["beamInterval"]
BEAM_TURN = 4.6  # radians/s before easing into the last few degrees
TEMPEST_WHITE, TEMPEST_BLUE, TEMPEST_GOLD = 1, 2, 3
TEMPEST_FORMS = {"form1":TEMPEST_WHITE, "form2":TEMPEST_BLUE, "form3":TEMPEST_GOLD}
FORM_COOLDOWN, BLUE_INTERVAL, BLUE_HEAL = 2, 5, 5
SCOPE_WINDOW, SCOPE_DELAY, SCOPE_RANGE = 6, 1, 1800
RIFT={s:combat.stats("rift",s) for s in ("s","q","e","r","move")}
RIFT_DELAY = {"move":.27,"q":.35,"e":.5,"r":.65}
FANG = combat.RULES["fangCombo"]
KITS["riptide"] = (110,"pistol",10)
WAVE_SPEED, WAVE_RANGE, WAVE_WIDTH = 660, 594, 240
WAVE_LANES = 15
LIFT_TIME = .75
XP=(0,55,120,185,255,325,400,480,565,655,750,850,1030,1270,1580)
CAMPAIGN=json.loads(Path(__file__).with_name("js").joinpath("campaign-rules.js")
                    .read_text(encoding="utf-8-sig").split("=",1)[1].strip().rstrip(";"))

def thresholds(p):
    if not p.get("harbor"):return XP
    if p.get("maelstrom"):return CAMPAIGN["levels"][:CAMPAIGN["maelstrom"]["maxLevel"]]
    return CAMPAIGN["levels"]
# Original projectile speed, lifetime, radius, damage and reload.
VOID=(SHOTS["precision"][0],.85,SHOTS["precision"][1],39,M2_COOLDOWN)
ARC=(690,1.65,8,58,.59)  # Only flight time extends the original 1.32s.
def dash_cd(level,look=None):return TEMPO["dodge"]

HOOK_RANGE=780

def hook_speed(level):
    return 1120

def hook_cd(p):
    return combat.RULES["shiftCooldown"]

def best(p):
    return 1

# Ground areas keep their original radius. Directed attacks use the visible body.
BODY_RADIUS = hitboxes.GROUND_RADIUS

def pos(p):
    return p["x"],p["y"]


REWIND_SECONDS=3.0

def rewind_wait(p,now):
    history=p.get("timeline")
    return max(0,history[0][0]+REWIND_SECONDS-now) if history else REWIND_SECONDS

def clear_darkness(p):
    monk.clear(p)
    rogue.clear(p)
    combat.clear_fangs(p)
    p.pop("repelled",None)
    p.pop("disorient",None)
    dive=p.pop("dive",None)
    if dive and p.get("root")==dive["end"]:p["root"]=0
    p.pop("step_end",None)
    p.pop("salvo",None)
    for name in ("wick_hook","soul_push","hook_combo","scorched","exit_slow"):p.pop(name,None)
    p.pop("ember_hand",None)
    p.pop("pistol_at",None)
    p.pop("primary_burst",None)
    p.pop("legend_until",None)
    p.pop("surf_until",None)
    p.update(shade_end=0,jump_until=0,breaker_until=0)

def reset(p, practice=False):
    if practice or not p.get("harbor"):p.pop("maelstrom",None)
    combat.reset(p, p.get("harbor",False) and not practice)
    clear_darkness(p)
    p.update(scope_end=0,rounds=0)
    key=p["look"]
    p.pop("blue_heal_at",None)
    p.pop("rush_refund_at",None)
    if key in combat.STORM_MAGES:p["tempest_form"]=TEMPEST_WHITE
    else:p.pop("tempest_form",None)
    p["timeline"]=deque() if key=="tick" else None
    if practice:p.update(training_streak=0,training_combo=0,training_until=0,drain_credit=0)
    p.update(stance=0,jump_until=0,caged=False,rift_slow=0,rift_busy=0,wrath_end=0,flight_end=0,recasts=[],extended=False,pin=0,frozen=0,air_duration=.75,rewind=None,flight_origin=None,storm_end=0,xp=0,level=1,peak=1,vortex_end=0,weapon=1,hidden=0,caught=None,
             wallet=0,kit={},armed=KITS[key][1],hp=KITS[key][0],cd={},heat=0,
             iron=0,curse={},last_pos=pos(p),xp_budget=KITS[key][0],
             shadow=0,steps=0,combo_end=0,barrage=0,air=0,dance=0,dashes=[],dash_end=0,
             iron_end=0,heat_end=0,hero_key=key,practice=practice,ram=0,hook_until=0,travel=66)


def cap(p):
    return KITS[p["look"]][0]


# Add pirate keys here as their Q/E/R kits are approved again.
ACTIVE_KITS = legends.HEROES | {"rift","wick","king","rogue","ember","monk"}

def rank(p,slot):
    if p["look"] in combat.KITS:
        if p.get("learning") and slot in ("hook","move"):
            return int(p["level"]>=combat.unlock_level(p["look"],"move"))
        if p["look"] in combat.STORM_MAGES and slot=="e":return 0  # cast only through thunder
        if slot in combat.GATES or slot=="thunder":return combat.rank(p,slot)
    if p["look"]=="corsair" and slot in ("q","e","r"):return int(slot=="r")
    if slot in ("q","r") and p["look"] in combat.STORM_MAGES:return 1
    return int(slot not in ("q","e","r") or p["look"] in ACTIVE_KITS)

BREATH_HALF_ANGLE, BREATH_HEIGHT = 50*pi/180, 42
SCATTER_RANGE, SCATTER_HALF_ANGLE, SCATTER_RADIUS = combat.stats("wick","q")[2], 27*pi/180, SHOTS["scatter"][1]
DISORIENT_DURATION, STAGGER_STEP = CC["breath"], .4
BASIC_SPEED = SHOTS["burst"][0]
BURST_PIRATES = frozenset(("king","wick","ember"))
PRIMARY_BURST = (0, .075, .15)
THUNDER_RADIUS = 128
HOMING=frozenset(combat.RULES["homing"])
VORTEX_RADIUS, PULL_DURATION, VORTEX_STUN = CC["vortexRadius"], CC["pull"], CC["vortex"]
SHADE=combat.RULES["shade"]
UNDERTOW=combat.RULES["undertow"]

STEP_WINDOW, STEP_LOCK, DIVE_LEG = 2, .5, .2

def spec(p,slot):
    key=p["look"]
    if key in combat.KITS and slot in combat.GATES:
        return combat.spec(p,slot)
    if key in legends.HEROES and slot=="move":
        return 0,arcana.skill(key,slot)[2],combat.KITS[key]["move"][2]
    if key=="rogue" and slot=="move":return rogue.KIT[slot]
    if key=="king" and slot=="move":return 0,arcana.skill(key,slot)[2],720
    if p["look"]=="corsair":
        if slot in ("q","e"):return 0,0,0
        if slot=="r":return 0,arcana.skill("corsair","r")[2],SCOPE_RANGE
        if slot=="round":return 0,SCOPE_DELAY,SCOPE_RANGE
    if key=="monk" and slot=="move":return combat.spec(p,slot)
    if key=="rift" and slot=="move":return RIFT["move"]
    if slot=="thunder":return combat.spec(p,"e")
    skill=arcana.skill(p["look"],slot)
    if skill:return 0,skill[2],700
    if slot=="q":
        skill=spells.SPELLS[p["look"]]
        return skill[2],skill[3],skill[6]
    if slot=="s":return VOID[3],VOID[4],VOID[0]*VOID[1]
    if slot=="e":return 0,KITS[p["look"]][2],650
    return 10,.7,850

def in_vortex(p,now):
    return p.get("root",0)>now and p["root"]==p.get("vortex_end") and not p.get("caught")

def flying(p,now):
    # The first 0.2s of the wing animation are take-off.
    return active(p,"astra",now) and p["storm_end"]-now<=1.8

def active(p,look,now):
    return p.get("look")==look and p.get("storm_end",0)>now

def scoped(p,now):
    return p.get("look")=="corsair" and p.get("scope_end",0)>now and p.get("rounds",0)>0

def channeling(p,now):
    return p.get("look") in BEAM_CASTERS and p.get("wrath_end",0)>now+1e-6

def disoriented(p,now):
    return "disorient" in p and now+1e-8<p["disorient"]["start"]+DISORIENT_DURATION

def in_shadowform(p,now):
    return now<p.get("shade_end",0)

def shadowstep(p,now):
    return now+1e-8<p.get("step_end",0)

def draining(p,now):
    return now<p.get("drain_end",0)

def stationary(p,now):
    if monk.active(p,now) in ("s","e","move","flip"):return True
    jump=p.get("veil_action")
    return bool(p.get("dive") or (jump and jump["cue"]["travel"]) or scoped(p,now)
                or channeling(p,now) or in_shadowform(p,now))

def slow_factor(p,now):
    if p.get("rift_slow",0)>now:return TEMPO["shockSlow"]
    return TEMPO["exitSpeed"] if p.get("exit_slow",0)>now else 1

def boost_respawn(p,now):
    p["respawn_boost"]=now+combat.RULES["respawnBoost"]["duration"]

def movement(p,now):
    slow=slow_factor(p,now)*combat.PROFILES.get(p["look"],{}).get("speed",1)
    if now<p.get("respawn_boost",0):slow*=combat.RULES["respawnBoost"]["speed"]
    if p.get("harbor"):
        if p.get("maelstrom") and p["level"]>=CAMPAIGN["maelstrom"]["speedLevel"]:
            slow*=CAMPAIGN["maelstrom"]["speed"]
        if now<p.get("quick_until",0):slow*=p["quick_speed"]
    if p.get("flight_end",0)>now or active(p,"ember",now):return TEMPO["stormflight"]*slow
    if p.get("tempest_form")==TEMPEST_GOLD:return TEMPO["gold"]*slow
    boost=2.35 if active(p,"jet",now) else 1.55 if active(p,"astra",now) else 1
    return boost*slow

def public(p,now):
    if p.get("hero_key")!=p["look"]:return {}
    left=lambda end:round(max(0,end-now),2)
    cds=[round(max(0,p["cd"].get(s,0)-now),3) for s in "aqer"]
    steps=p["steps"] if now<p["combo_end"] else 0
    move=arcana.skill(p["look"],"move")
    wait=left(p["cd"].get("move" if move else "hook",0))
    if p["look"]=="tick":wait=max(wait,round(rewind_wait(p,now),2))
    if now<p["shadow"]:wait=0
    beam=dict(wrath=left(p["wrath_end"]),beamAim=round(p["a"],4),
              beamLength=round(p["beam_length"])) if channeling(p,now) else {}
    scope=dict(scope=left(p["scope_end"]),rounds=p["rounds"],roundCd=left(p["cd"].get("round",0)),
               roundMax=SCOPE_DELAY) if scoped(p,now) else {}
    darkness=rogue.public(p,now) if p["look"]=="rogue" else {}
    if p["look"]=="monk":darkness=monk.public(p,now)
    if p["look"] in ("rift","monk"):
        darkness.update(fangReady=bool(p.get("fang_ready")),fangCd=left(p.get("fang_next",0)))
    if p["look"] in legends.HEROES:
        darkness=dict(legendStep=p.get("legend_step",0),legendTravel=p.get("legend_until",0)>now)
    if p["look"] in combat.STORM_MAGES:
        darkness=dict(tempestForm=p["tempest_form"],formCd=left(p["cd"].get("form",0)))
    if p["look"]=="king":
        darkness=dict(shade=left(p["shade_end"]))
        if salvo:=p.get("salvo"):darkness["shadeAim"]=salvo["aim"]
        if shadowstep(p,now) and not p.get("dive"):
            darkness["stepLeft"]=left(p["step_end"])
            wait=left(p["step_end"]-STEP_WINDOW+STEP_LOCK)
        if dive:=p.get("dive"):
            darkness["diveLeft"]=round(max(0,dive["end"]-now),3)
            darkness["surfacing"]=dive["swapped"]
        if now-p.get("pistol_at",-10)<3.35:
            darkness["pistolAge"]=round(now-p["pistol_at"],3)
    dash=[left(t) for t in p["dashes"] if t>now]
    m1_max=spec(p,"a")[1]
    return dict(disoriented=disoriented(p,now),**darkness,m1Max=m1_max,m2Max=spec(p,"s")[1],**scope,**beam,
                ranks=p["ranks"],points=combat.points(p),arena=bool(p.get("harbor") and not p.get("learning")),learning=p["learning"],
                maelstrom=bool(p.get("maelstrom")),
                skillsPaused=not rank(p,"r"),qReady=bool(rank(p,"q")),eReady=bool(rank(p,"thunder" if p["look"] in combat.STORM_MAGES else "e")),harbor=p.get("harbor",False),steps=steps,window=left(p["combo_end"]),wallet=p["wallet"],xp=int(p["xp"]),cap=cap(p),
                recovery=left(p.get("recover_at",0)),move=movement(p,now),storm=left(p.get("storm_end",0)),hookRange=HOOK_RANGE,hookSpeed=hook_speed(p["level"]),hookMax=move[2] if move else hook_cd(p),
                flight=left(p.get("flight_end",0)),dashMax=dash_cd(p["level"],p["look"]),cds=cds,vortex=in_vortex(p,now),
                buff=[left(p["barrage"]),left(p["air"])*.75/p.get("air_duration",.75),left(p["shadow"]),left(p["dance"])],
                stacks=0,weapon=p["weapon"],hidden=left(p["hidden"]),
                drain=left(p.get("drain_end",0)),caught=p["caught"][0]["id"] if p.get("caught") else None,
                dash=dash,hook=wait,thunder=left(p["cd"].get("thunder",0)),sniper=left(p["cd"].get("s",0)),recast=next((b["button"] for b in p.get("recasts",[]) if b["left"]>0),None))


def award(room,p,xp,coins=0):
    if p.get("practice"):return
    levels=thresholds(p)
    gap=max(q["level"] for q in room["players"].values())-p["level"]
    economy=CAMPAIGN["economy"]
    p["xp"]=min(levels[-1],p["xp"]+round(xp*(1+min(economy["cap"],max(0,gap)*economy["comeback"]))))
    p["wallet"]+=coins
    while p["level"]<len(levels) and p["xp"]>=levels[p["level"]]:
        p["level"]+=1
        p["peak"]=max(p["peak"],p["level"])
        if p.get("bot"):auto_train(p)
        else:combat.unlock(p)

def lose(p):
    if p.get("harbor"):return
    levels=thresholds(p)
    p["xp"]=max(levels[max(0,p["peak"]-2)],p["xp"]-35)
    p["level"]=sum(p["xp"]>=n for n in levels)
    p.update(weapon=best(p),hidden=0,caught=None)

def credit(room,p,v,lost,now,bounty):
    if v["hp"]<=0:
        if p.get("learning") and p["prey"].get(v["id"],0)>now:return
        bonus=min(45,max(0,v["level"]-p["level"])*15)+min(4,v["streak"])*6+int(bounty)*12
        award(room,p,35+bonus,0 if p.get("harbor") else 18+bonus)
        if room["mode"]=="dm2":return
        for pid,t in v.get("helpers",{}).items():
            if pid!=p["id"] and now-t<=5 and pid in room["players"]:
                award(room,room["players"][pid],22,0 if p.get("harbor") else 9)


class Arena:
    def __init__(self,api,room,practice=False):
        self.api,self.room,self.practice=api,room,practice
        self.ship=practice or room["mode"]=="deck"
        self.port=room.get("portgame")
        self.magic=arcana.Magic(self)
        self.shots=[]
        self.previous_targets={}
        self.barrels=[]
        self.zones=[]
        self.units=[]
        self.coins=[]
        self.seq=0
        self.now=api.combat_time(room)
        for p in room["players"].values():
            reset(p,practice)
            if self.port and self.port.boarded:combat.reset(p)
        self.populate()

    def emit(self,kind,**data):
        self.api.broadcast(self.room,dict(t="hero",kind=kind,**data))

    def targets(self,p,include_dodge=False):
        if self.port and (self.port.locked or (self.port.boarded and p.get("npc"))):return
        if not self.practice:
            for v in self.room["players"].values():
                if v is p or not v["alive"] or v["safe"]>self.now:continue
                if shadowstep(v,self.now) or active(v,"astra",self.now):continue
                if p.get("npc") and v.get("hidden",0)>self.now:continue
                if include_dodge or not v["dodge"]:yield v
        if not p.get("npc") and not (self.port and self.port.boarded):
            for v in self.units:
                if v["hp"]>0:yield v

    def water(self,x,y,r):
        return not self.port.dry(x,y) if self.port else self.api.in_lagoon(x,y,r,"dm")

    def blocked(self,x,y,r=5):
        if self.magic.wall((x,y),r):return True
        if self.practice:
            return self.api.ship_contact(x,y,r) or any(self.api.circle_hits(x,y,r,b) for b in self.api.CABIN_COVER)
        return self.api.room_blocked(self.room,x,y,r)

    def push(self,v,a,length,patrol=False):
        collided=False
        for _ in range(ceil(length/7)):
            step=min(7,length)
            x,y=v["x"]+step*cos(a),v["y"]+step*sin(a)
            if (self.port and self.port.nav.sweep(pos(v),(x,y))) or self.blocked(x,y,20) or (not self.practice and self.water(x,y,20)):
                collided=True
                break
            v.update(x=x,y=y)
            length-=step
        if not patrol and (not v.get("npc") or self.practice):
            v["root"]=max(v.get("root",0),v.get("stun_end",0),self.now+.12)

        return collided

    def soul_hit(self,p,v,b,contact=None):
        # The whole fan is one cleave. Only its owner can follow their hook
        # through the usual crowd-control immunity, once.
        b["hits"].add(v["id"])
        angle=arcana.angle(b["origin"],pos(v))
        if not self.hit(p,v,b["damage"],"buck",angle,contact=contact) or not v["hp"]:return
        hook=v.get("hook_combo")
        chained=hook and hook[0]==p["id"] and self.now<=hook[1]
        if not combat.control(v,self.now,.2,chained=chained):return
        v.pop("hook_combo",None)
        v.update(caught=None,rope=None,hook_until=0,dash_end=0,soul_push=(self.now,angle,0),
                 root=max(v.get("root",0),self.now+.2))
        if v.get("training_bot"):v["returning"]=True

    def soul_recoil(self,v):
        start,angle,previous=v["soul_push"]
        if not v["hp"]:
            del v["soul_push"]
            return
        t=min(1,(self.now-start)/.2)
        progress=1-(1-t)**2
        if self.push(v,angle,(progress-previous)*CC["knockback"],patrol=True):
            arcana.stop(v,self.now,CC["wallStun"])
            v["resolve_until"]=v["stun_end"]+TEMPO["grace"]
        elif t<1:
            v["soul_push"]=(start,angle,progress)
            return
        del v["soul_push"]

    def refund_hook(self,v,now):
        catch=v.pop("wick_hook",None)
        if not catch:return
        owner=self.room["players"].get(catch[0])
        if owner and owner["look"]=="wick" and now<=catch[1]:
            owner["cd"].pop("e",None)
            self.emit("hookRefund",id=owner["id"],look="wick",x=owner["x"],y=owner["y"])

    def hit(self,p,v,damage,slot,a,*,critical=False,contact=None):
        now=self.now
        if self.port:
            if self.port.locked or (self.port.boarded and (p.get("npc") or v.get("npc"))):return False
        if v["hp"]<=0 or shadowstep(v,now):return False
        if p is not v and v.get("look")=="monk" and monk.active(v,now)=="flip":return False
        if self.api.allies(p,v):return False
        if not v.get("npc") and v.get("safe",0)>now:return False
        if p is not v and monk.guarding(v,now):
            monk.deflect(self,v,p,damage,slot,a)
            return False
        if (not v.get("npc") or v.get("training_bot")) and self.api.blocks_shot(self.room,v,a,damage):return False
        if self.port and p.get("look")=="wick" and slot=="e":v["wick_hook"]=(p["id"],now+2)
        if not damage and (slot=="blackVortex" or
                (slot=="e" and p.get("look") in ("wick","king"))):return True
        hp_before=v["hp"]
        hero=p.get("look")
        if (hero in combat.PROFILES and not p.get("npc") and (not v.get("npc") or v.get("training_bot"))
                and v.get("look") in combat.PROFILES):
            if "attackers" not in v:combat.clear_life(v)
            damage,event=combat.player_hit(p,v,damage,slot,now,self.port and self.port.boarded)
            if event:self.emit(event,id=p["id"],target=v["id"],look=hero,x=v["x"],y=v["y"])
            if not damage:
                if p.get("learning") and v.get("learning"):
                    p["pvp_until"]=v["pvp_until"]=now+CAMPAIGN["recovery"]["combat"]
                return True
        # A radial strike has no swept projectile. Anchor it to the near
        # side of the chest in the current pose, before death resets it.
        if contact is None and hero and v.get("look"):
            contact=hitboxes.torso_point(v,now,a)
        if v.get("npc"):
            if v.get("training_bot"):
                before=v["hp"]
                shield=v.get("shield",0)
                self.api.hurt_player(self.room,v,p,damage,source=hero+slot)
                damage=before-v["hp"]
                if not v["hp"]:
                    v["alive"]=False
                    p["training_streak"]+=1
                    p["training_combo"]=p["training_combo"]+1 if now<p["training_until"] else 1
                    p["training_until"]=now+self.api.COMBO_TIME
                    self.emit("trainingKill",id=p["id"],target=v["id"],look=v["look"],x=v["x"],y=v["y"],
                              a=v["a"],streak=p["training_streak"],combo=p["training_combo"])
            else:
                # Campaign progression only affects damage dealt to crews.
                if self.port and p.get("learning") and hero in combat.PROFILES:
                    # The speed milestone and later levels add no crew damage.
                    steps=p["level"]-1
                    if p.get("maelstrom"):steps=min(steps,CAMPAIGN["maelstrom"]["speedLevel"]-2)
                    damage=combat.monster_hit(p,v,damage,slot,steps*CAMPAIGN["damagePerLevel"])
                if draining(p,now):
                    self.api.apply_lifesteal(self.room,p,min(damage,v["hp"]),now)
                v["hp"]=max(0,v["hp"]-damage)
                if self.port:self.alert_crew(v,p)
            if not v["hp"]:
                if hero=="rift":p["cd"].pop("move",None)
                v.pop("disorient",None)
                if self.port:self.port.crew_fallen(v,now)
                else:v["return_at"]=now+3
                if not self.practice:
                    if self.port:
                        v["state"]="death"
                        self.refund_hook(v,now)
                        self.port.reward(p,v,now)
                    else:
                        xp,gold={"warden":(90,45),"captain":(30,17)}.get(v["npc"],(11,6))
                        award(self.room,p,xp,gold)
        else:
            source=("sniper" if slot=="r" else "arc" if slot=="arc" else hero+slot) if hero else "creep"
            if hero=="king" and slot=="r":source="kings"
            self.api.hurt_player(self.room,v,None if p.get("npc") else p,damage,source=source,
                                 impact=hitboxes.impact_code(a,critical,contact))
        if hp_before>v["hp"]:
            if hero=="monk" and slot!="monk_r":monk.mark(self,p,v)
            for actor in (p,v):
                if actor.get("look") in ("rift","monk") and not actor.get("npc") and actor["hp"]>0:
                    actor["fang_until"]=now+CAMPAIGN["recovery"]["combat"]
            if slot!="monk_deflect":self.magic.echo(p,v,hp_before-v["hp"],a,slot)
        if v.get("npc"):
            info={}
            if self.port:
                info=dict(target=v["id"],a=round(a,3),crit=bool(critical),
                          heavy=bool(critical or damage>=CAMPAIGN["effects"]["heavyDamage"]),
                          hp=v["hp"],cap=v["cap"])
            elif v.get("training_bot"):
                info=dict(target=v["id"],cap=cap(v))
                if shield:info["soaked"]=shield
            if hp_before>v["hp"] and not info.get("soaked") and (contact is not None or not self.port):
                info["fx"]=hitboxes.impact_code(a,critical,contact)
            self.emit("impact",slot=slot,x=round(v["x"]),y=round(v["y"]),id=p["id"],
                      n=hp_before-v["hp"],lethal=not v["hp"],**info)
        return True

    def nearby_crew(self,p,first,reach,skip=()):
        origin=pos(first)
        for v in self.units:
            if v is first or v["id"] in skip or v["hp"]<=0 or v.get("npc") not in CAMPAIGN["roles"]:continue
            if abs(v["x"]-first["x"])>reach or abs(v["y"]-first["y"])>reach:continue
            gap=dist(origin,pos(v))
            if gap>reach or v.get("hidden",0)>self.now or self.api.allies(p,v):continue
            if not self.api.clear_shot(self.room,origin,pos(v)) or self.magic.crossed(origin,pos(v),5):continue
            yield gap,v

    def next_crew(self,p,first,hits):
        return min(self.nearby_crew(p,first,FARM["bounceReach"],hits),key=lambda pair:pair[0],default=(0,None))

    def bounce_pve(self,b,first):
        # Never revisit a previous target. Only the last leg loses power.
        b["hits"].add(first["id"])
        b["bounces"]-=1
        origin=pos(first)
        reach,nearest=self.next_crew(b["p"],first,b["hits"])
        if nearest is None:return False
        if not b["bounces"]:b["damage"]=round(b["damage"]*FARM["lastScale"])
        # A fresh visual ID prevents muzzle interpolation back to the shooter.
        self.seq+=1
        b.update(id=self.seq,x=first["x"],y=first["y"],a=arcana.angle(origin,pos(nearest)),
                 left=reach,flight=reach/b["speed"],guided=(nearest,nearest.get("life")))
        self.emit("fork",id=b["p"]["id"],x=b["x"],y=b["y"],tx=nearest["x"],ty=nearest["y"],
                  shot=b["id"],duration=max(0,reach-hitboxes.MONSTER_RADIUS-b["r"])/b["speed"])
        return True

    def barrage_bounces(self,p,v,power):
        # A moving barrage can have a different primary target on every beat.
        if not self.port or self.port.phase!="islands" or v.get("npc") not in CAMPAIGN["roles"]:return
        hits={v["id"]}
        for leg in range(2,FARM["rangedTargets"]+1):
            _,mob=self.next_crew(p,v,hits)
            if not mob:break
            hits.add(mob["id"])
            damage=round(power*FARM["lastScale"]) if leg==FARM["rangedTargets"] else power
            if not self.hit(p,mob,damage,"monk_q",arcana.angle(pos(v),pos(mob))):break
            self.emit("fork",id=p["id"],x=v["x"],y=v["y"],tx=mob["x"],ty=mob["y"],duration=.10)
            v=mob

    def projectile(self,p,a,slot,damage,length,speed,radius):
        self.seq+=1
        self.shots.append(dict(id=self.seq,p=p,a=a,slot=slot,damage=damage,x=p["x"],y=p["y"],
                               left=length,speed=speed,r=radius,hits=set(),back=False))
        shot=self.shots[-1]
        # Basic shots chain on island crews. The Monk echo is a separate hit.
        if (self.port and self.port.phase=="islands" and p.get("learning")
                and (combat.slot_of(slot)=="s" or slot=="jadePalm") and p["look"] in combat.KITS):
            shot["bounces"]=FARM["rangedTargets"]-1
        return shot

    def clear_attacks(self,p):
        clear_darkness(p)
        combat.clear_life(p)
        p.update(scope_end=0,rounds=0,wrath_end=0)
        p["recasts"]=[]
        for group in (self.magic.effects,self.magic.links,self.magic.walls):
            group[:]=[z for z in group if z["p"] is not p]
        self.shots=[b for b in self.shots if b["p"] is not p]
        self.barrels=[b for b in self.barrels if b["p"] is not p]
        self.zones=[z for z in self.zones if z["p"] is not p]

    def break_travel(self):
        # A forced Harbor transfer invalidates destinations and attacks from
        # the previous play area. Preserve progression, HP and cooldowns.
        for group in (self.shots,self.barrels,self.zones,self.magic.effects,self.magic.links,
                      self.magic.walls,self.previous_targets):
            group.clear()
        for v in self.units:
            v.update(caught=None,wind=0)
            for name in ("scorched","soul_push","hook_combo","exit_slow","wick_hook"):v.pop(name,None)
            v.pop("repelled",None)
        for p in self.room["players"].values():
            for name in ("tap","dive","salvo","soul_push","hook_combo","scorched","exit_slow","primary_burst","disorient","pull","step_end","wick_hook","legend_until","surf_until"):
                p.pop(name,None)
            rogue.clear(p)
            monk.clear(p)
            combat.clear_fangs(p)
            p.pop("repelled",None)
            if p.get("timeline") is not None:p["timeline"].clear()
            p.update(caught=None,rewind=None,flight_origin=None,shadow=0,hidden=0,rope=None,
                     hook_until=0,dash_end=0,dodge=False,jump_until=0,breaker_until=0,rift_busy=0,root=0,
                     stun_end=0,vortex_end=0,wrath_end=0,shade_end=0,air=0,
                     flight_end=0,storm_end=0,scope_end=0,rounds=0,recasts=[],
                     quick_until=0)

    def start_cooldown(self,p,slot,delay):
        # Basic attacks retain the match cadence in the lobby and range.
        if not self.practice or slot in ("a","s"):
            p["cd"][slot]=self.now+delay

    def switch_form(self,p,form):
        # Forms share one timer in matches. A switch never
        # restarts a shot or grants credit for time outside the blue form.
        if form==p["tempest_form"] or self.now<p["cd"].get("form",0):return
        p["tempest_form"]=form
        self.start_cooldown(p,"form",FORM_COOLDOWN)
        if form==TEMPEST_BLUE:p["blue_heal_at"]=self.now+BLUE_INTERVAL
        else:p.pop("blue_heal_at",None)

    def blue_regen(self,p):
        if not p["alive"] or p["hp"]<=0:
            p.pop("blue_heal_at",None)
            return
        due=p.setdefault("blue_heal_at",self.now+BLUE_INTERVAL)
        if self.now+1e-8<due:return
        p["blue_heal_at"]=due+BLUE_INTERVAL
        gain=min(BLUE_HEAL,cap(p)-p["hp"])
        if gain>0:
            p["hp"]+=gain
            self.api.broadcast(self.room,dict(t="healed",id=p["id"],hp=p["hp"],gain=gain,regen=True))

    def valid_gate(self,x,y):
        if self.blocked(x,y,20):return False
        if self.ship:return True
        if self.port:return self.port.walk(x,y)
        lo,hi=self.api.horizontal_limits(self.room["mode"])
        margin=self.api.WALL+20
        return (lo+20<=x<=hi-20 and margin<=y<=self.api.arena_height(self.room)-margin
                and not self.water(x,y,20))

    def shadow_destination(self,p,a,d):
        # A blink can cross cover, but never end inside it or in the sea.
        while d>0:
            point=arcana.point(pos(p),a,d)
            if self.valid_gate(*point) and not (self.port and self.port.crosses_cliff(pos(p),point)):
                return point
            d-=10

    def recast_step(self,p,a,d):
        if self.now+1e-8<p["step_end"]-STEP_WINDOW+STEP_LOCK:return
        # Sample the cursor only on the second press. A blocked landing may
        # be retried during the window without consuming a second cooldown.
        point=self.shadow_destination(p,a,arcana.clamp(d,spec(p,"move")[2]))
        if not point:return
        end=self.now+2*DIVE_LEG
        p.pop("seat",None)
        p.update(root=end,step_end=end,rope=None,hook_until=0,dive=dict(point=point,end=end,swapped=False))

    def king_spell(self,p,slot,a,d,cd,length):
        now=self.now
        if slot=="q":
            duration=length/UNDERTOW["step"]*UNDERTOW["interval"]
            self.zones.append(dict(p=p,slot="undertow",x=p["x"],y=p["y"],a=a,r=UNDERTOW["width"]/2,
                                   lanes=(1<<WAVE_LANES)-1,at=now,end=now+duration,hits=set(),
                                   damage=spec(p,"q")[0],start=now,step=0))
            self.emit("gather",id=p["id"],look="king",slot=slot)
        elif slot=="r":
            p.pop("primary_burst",None)
            p.update(shade_end=now+SHADE["duration"],a=a,salvo=dict(start=now,aim=a,index=0))
        elif slot=="e":
            point=pos(p) if d<=0 else self.shadow_destination(p,a,arcana.clamp(d,length))
            if not point:return
            zone=dict(p=p,slot="blackVortex",x=point[0],y=point[1],r=VORTEX_RADIUS,end=now+1)
            self.zones.append(zone)
            self.black_vortex(zone)
            self.emit("gather",id=p["id"],look="king",slot=slot)
        else:
            p["step_end"]=now+STEP_WINDOW
        if not self.practice and slot!="move":p["safe"]=0
        self.start_cooldown(p,slot,cd)

    def pistol_salvo(self,p,s):
        if not p["alive"] or p.get("caught") or p.get("stun_end",0)>self.now:
            p["shade_end"]=0
            del p["salvo"]
            return
        a=s["aim"]
        while s["index"]<len(SHADE["volleys"]) and self.now+1e-8>=s["start"]+SHADE["volleys"][s["index"]]:
            power,_,reach=spec(p,"r")
            for side in (-1,0,1):
                # Parallel, independent shots. A target can take one hit per pistol.
                x,y=arcana.point(pos(p),a+pi/2,side*SHADE["spacing"])
                shot=self.projectile(p,a,"salvo",power,reach,SHADE["speed"],10)
                shot.update(x=x,y=y)
            self.emit("broadside",id=p["id"],look="king",x=p["x"],y=p["y"],a=a)
            self.push(p,a+pi,SHADE["recoil"],patrol=True)
            s["index"]+=1
        if not in_shadowform(p,self.now):del p["salvo"]

    def heavy_shot(self,p,a,origin,damage,length):
        wave=p["look"] in ("rift","monk")
        radius=SHOTS["tempest"][1] if wave or p["look"] in combat.STORM_MAGES else VOID[2]
        slot="jadePalm" if p["look"]=="monk" else "shockwave" if wave else "r"
        shot=self.projectile(p,a,slot,damage,length,VOID[0],radius)
        shot.update(x=origin[0]+20*cos(a),y=origin[1]+20*sin(a),muzzle=50)
        return shot

    def homing_target(self,p,a,d,reach,view):
        """Use the original click, in screen proportions, for the entire volley."""
        x,y=pos(p)
        mx,my=arcana.point((x,y),a,d)
        pitch=1
        if view:
            x0,y0,x1,y1,mx,my,pitch=view
            if not (0<x1-x0<=6000 and 0<y1-y0<=6000 and .25<=pitch<=1.5
                    and x0<=x<=x1 and y0<=y<=y1):return None
        best=None
        score=float("inf")
        for v in self.targets(p):
            tx,ty=pos(v)
            if view and not (x0<=tx<=x1 and y0<=ty<=y1):continue
            if abs(tx-x)>reach or abs(ty-y)>reach or hypot(tx-x,ty-y)>reach:continue
            if v.get("hidden",0)>self.now or self.api.allies(p,v):continue
            distance=hypot(tx-mx,(ty-my)*pitch)
            if distance>=score:continue
            if not self.api.clear_shot(self.room,(x,y),(tx,ty)) or self.magic.crossed((x,y),(tx,ty),5):continue
            best,score=v,distance
        if best is not None:return best,best.get("life")

    def aimed_cargo(self,p,a,reach):
        # A destructible crate remains a valid M1 target on an empty DM lane.
        if self.practice or self.room["mode"]!="dm":return False
        for hp,(x,y,w,h) in zip(self.room["cargo"],self.api.CARGO):
            if not hp:continue
            u,v=x+w/2-p["x"],y+h/2-p["y"]
            along=u*cos(a)+v*sin(a)
            if 0<along<=reach and abs(u*sin(a)-v*cos(a))<=w/2:return True
        return False

    def primary_burst(self,p):
        # One accepted input owns the aim and cooldown.
        # Fire from the moving pirate's actual position at each muzzle flash.
        burst=p["primary_burst"]
        key=p["look"]
        now=self.now
        if (not p["alive"] or p["dodge"] or p.get("dive") or disoriented(p,now)
            or channeling(p,now) or max(p["wall_end"],p.get("root",0),p.get("stun_end",0))>now):
            del p["primary_burst"]
            return
        damage,_,length=spec(p,"a")
        while now+1e-8>=burst["start"]+PRIMARY_BURST[burst["fired"]]:
            if "guided" in burst:
                target,life=burst["guided"]
                if target["hp"]<=0 or target.get("life")!=life:
                    del p["primary_burst"]
                    return
                burst["aim"]=arcana.angle(pos(p),pos(target))
            if key=="king":p["pistol_at"]=now
            self.emit("cast",firstShot=self.seq+1,pellets=1,id=p["id"],look=key,
                      slot="a",x=p["x"],y=p["y"],a=burst["aim"],n=1,
                      **({"hand":p["ember_hand"],"roundIndex":burst["fired"]} if key=="ember" else {}))
            radius=SHOTS["tempest"][0] if key in HOMING else SHOTS["burst"][1]
            shot=self.projectile(p,burst["aim"],"a",damage,length,BASIC_SPEED,radius)
            if "guided" in burst:
                shot.update(guided=burst["guided"],flight=length/BASIC_SPEED)
            if "cargo_hits" in burst:shot["cargo_hits"]=burst["cargo_hits"]
            burst["fired"]+=1
            if burst["fired"]==len(PRIMARY_BURST):
                del p["primary_burst"]
                break

    def king_tick(self,p):
        if dive:=p.get("dive"):
            if not dive["swapped"] and self.now+1e-8>=dive["end"]-DIVE_LEG:
                point=dive["point"]
                if self.valid_gate(*point):
                    origin=pos(p)
                    p.update(x=point[0],y=point[1],last_pos=point,travel=0)
                    self.previous_targets.pop(p["id"],None)
                    if self.port:self.port.cross_portal(p,self.now,origin,travel_end=dive["end"])
                dive["swapped"]=True
            if self.now+1e-8>=dive["end"]:del p["dive"]
        if salvo:=p.get("salvo"):self.pistol_salvo(p,salvo)

    def request_cast(self,p,slot,a,d,drag,fire_view=None):
        # Legacy M1 inputs use the same shot and cooldown as M2.
        if not isinstance(slot,str):return
        if slot=="a" and (p["look"]=="rift" or p["look"] in legends.HEROES):slot="s"
        wait=p.get("recover_at",0)-self.now
        if slot=="r" and p["look"]=="monk":
            return self.cast(p,slot,a,d,drag,fire_view=fire_view)
        if (not self.practice and slot in ("q","e","thunder","r") and p["alive"]
                and 0<wait<=TEMPO["buffer"] and p.get("last_attack")!="a"
                and p["cd"].get(slot,0)<=self.now and rank(p,slot)
                and max(p.get("stun_end",0),p.get("root",0))<=self.now and not disoriented(p,self.now)):
            p["tap"]=(self.now+TEMPO["buffer"]+.06,slot,a,d,drag,fire_view)
            return
        if slot!="a":p.pop("tap",None)
        elif p.get("tap"):return
        self.cast(p,slot,a,d,drag,fire_view=fire_view)

    def cast(self,p,slot,a,d=300,drag=None,*,fire_view=None):
        # Recovery is an attack gate, never a movement lock. Rejected inputs
        # and reactivations must not spend any additional time or charges.
        attack="e" if slot=="thunder" else slot
        if (p["look"],attack)==("monk","r"):
            return self._cast(p,slot,a,d,drag,fire_view=fire_view)
        if (not self.practice and isinstance(attack,str) and attack in TEMPO["recovery"]
                and p["look"] in combat.PROFILES):
            if p.get("stun_end",0)>self.now or p.get("dodge"):return
            gated=self.now+1e-8<p.get("recover_at",0) and (attack=="a" or p.get("last_attack")!="a")
            if gated and attack!="s" and not (
                    p["look"]=="rogue" and slot=="e" and rogue.return_clone(p,self.now)):return
            before=p["cd"].get(slot,0)
            self._cast(p,slot,a,d,drag,fire_view=fire_view)
            if p["cd"].get(slot,0)>before and (p["look"],attack)!=("rogue","e"):
                p["last_attack"]=attack
                p["recover_at"]=self.now+TEMPO["recovery"][attack]
            return
        # Instant swept steps (including Rogue's Flash) move entirely
        # inside the cast, before the next accepted movement packet.
        sweep=self.port and slot=="move" and p["look"] not in ("tick","pearl")
        origin=pos(p) if sweep else None
        self._cast(p,slot,a,d,drag,fire_view=fire_view)
        if origin and origin!=pos(p):self.port.cross_portal(p,self.now,origin)

    def _cast(self,p,slot,a,d,drag,*,fire_view):
        if self.port and self.port.locked:return
        now=self.now
        if not isinstance(slot,str) or not rank(p,slot):return
        if not p["alive"] or p["wall_end"]>now or disoriented(p,now):return
        if p.get("dive") or in_shadowform(p,now):return
        if p.get("root",0)>now and not (slot=="hook" and in_vortex(p,now)):return
        key=p["look"]
        if p.get("legend_until",0)>now:return
        if key in legends.HEROES and slot=="move":
            if p["dodge"] or p.get("caught") or p.get("stun_end",0)>now:return
        if key=="king" and slot=="move":
            if p["dodge"] or p.get("caught") or p.get("stun_end",0)>now:return
            if shadowstep(p,now):return self.recast_step(p,a,d)
        if key=="rift" and p.get("stun_end",0)>now:return
        if channeling(p,now) or (slot=="thunder" and key not in combat.STORM_MAGES):return
        if key in combat.STORM_MAGES and slot in TEMPEST_FORMS:
            if p.get("stun_end",0)>now:return
            return self.switch_form(p,TEMPEST_FORMS[slot])
        if slot=="a" and (p["dodge"] or p.get("stun_end",0)>now):return
        if key=="monk" and not monk.cast(self,p,slot,a,d):return
        if slot not in ("a","s","thunder","round","q","e","r","dash","hook","move"):return
        if scoped(p,now)!=(slot=="round"):return
        if key in combat.STORM_MAGES and slot=="r" and (p["dodge"] or p.get("caught")):return
        if (key=="corsair" and slot in ("r","round")) or (key in BEAM_CASTERS and slot=="r"):
            if p.get("stun_end",0)>now or p["dash_end"]>now or p["hook_until"]>now:return
        if slot=="hook" and arcana.skill(key,"move"):return
        if slot=="move" and not arcana.skill(key,"move"):return
        if key=="rogue":
            if slot=="dash":
                if p.get("veil_action"):return
            else:return rogue.cast(self,p,slot,a,d)
        again=arcana.cast_again(p,slot)
        if again:
            self.magic.detonate(again)
            return
        if slot=="dash":
            p["dashes"]=[t for t in p["dashes"] if t>now]
            if p["dashes"] or now<p["dash_end"]:return
            if not self.practice:p["dashes"].append(now+dash_cd(p["level"],p["look"]))
            p.update(dash_end=now+PLAYER["dodgeTime"],dodge=True)
            if key=="monk":monk.wall_flip(self,p,a)
            return
        if slot=="move" and now<p["shadow"]:
            if self.magic.wall(p["origin"],20):return
            p.update(x=p["origin"][0],y=p["origin"][1],root=now+.16,shadow=0,hidden=0)
            self.emit("blink",id=p["id"],x=p["x"],y=p["y"])
            return
        if key=="rift" and slot=="s":
            # Either mouse button may start a flurry during Shockwave's reload.
            self.start_flurry(p,a)
        if now<p["cd"].get(slot,0):return
        if key=="rift" and slot=="move":
            if now<p["dash_end"]:return
            return self.rift_cast(p,slot,a,d)
        if slot=="hook":
            escaping=in_vortex(p,now)
            water=False
            anchor=None
            ground=combat.RULES["groundHook"] if key=="wick" else 0
            for length in range(8,HOOK_RANGE+8,8):
                length=min(length,HOOK_RANGE)
                x,y=p["x"]+length*cos(a),p["y"]+length*sin(a)
                if self.blocked(x,y,7) or (self.practice and self.api.circle_hits(x,y,7,self.api.HUB_PORTAL)):
                    # The lounge permits every solid surface. Retain the
                    # competitive deck's original exclusions and water rules.
                    if water:break
                    if self.ship and not self.practice and (self.api.ship_contact(x,y,7) or
                            any(self.api.circle_hits(x,y,7,b) for b in self.api.DECK_NO_HOOK)):return
                    anchor=length
                    break
                if self.port:
                    if not self.port.dry(x,y):
                        water=True
                        ground=min(ground,length-8)
                    elif water and self.port.walk(x,y):
                        p.update(x=x,y=y,root=now+.2)
                        anchor=0  # Shore-to-shore traversal already moved the player.
                        break
            if anchor is None:
                # Land on the near shore if there was no valid crossing.
                if self.port:
                    while ground>=32 and not self.port.walk(*arcana.point(pos(p),a,ground)):
                        ground-=8
                if ground<32:return
                anchor=ground
            if anchor:p["hook_until"]=now+anchor/hook_speed(p["level"])+.14
            if escaping:
                if in_vortex(p,now):p["root"]=0
                if p.get("stun_end")==p["vortex_end"]:p["stun_end"]=0
                p["vortex_end"]=0
            self.start_cooldown(p,"hook",hook_cd(p))
            return
        if key=="tick" and slot=="move" and rewind_wait(p,now)>1e-6:return
        damage,cd,length=spec(p,slot)
        if key in HOMING and slot=="a":
            guided=self.homing_target(p,a,d,length,fire_view)
            if not guided and not self.aimed_cargo(p,a,length):return
        if key=="king" and slot in ("q","e","move","r"):return self.king_spell(p,slot,a,d,cd,length)
        if not self.practice and slot!="move":p["safe"]=0
        self.start_cooldown(p,slot,cd)
        if key in combat.STORM_MAGES and slot=="thunder":
            p.pop("seat",None)
        if slot!="move":p["hidden"]=0
        if key in legends.HEROES and slot in ("q","e","r","move"):
            return legends.cast(self,p,slot,a,d,damage,length)
        if key=="ember" and slot=="a":p["ember_hand"]=1-p.get("ember_hand",1)
        if slot=="a" and key in BURST_PIRATES:
            burst=p["primary_burst"]=dict(start=now,aim=a,fired=0)
            if key in HOMING and guided:burst["guided"]=guided
            # Keep one hit per crate for the formerly single-shot pirates.
            if key!="king":burst["cargo_hits"]=set()
            return self.primary_burst(p)
        if key=="ember" and slot=="e":
            self.dragon_breath(p,a,damage,length)
            return
        if key=="rift" and slot in RIFT:
            self.rift_cast(p,slot,a,d)
            return
        if key=="corsair" and slot=="r":
            p.update(scope_end=now+SCOPE_WINDOW,rounds=3,rope=None)
            self.start_cooldown(p,"round",.35)
            p.pop("seat",None)
            self.emit("scope",id=p["id"],look=key,x=p["x"],y=p["y"])
            return
        if slot=="round":
            p["rounds"]-=1
            self.start_cooldown(p,"a",.7)
            self.emit("cast",firstShot=self.seq+1,pellets=1,id=p["id"],look=key,
                      slot="r",scoped=True,x=p["x"],y=p["y"],a=a,n=1)
            self.projectile(p,a,"round",0,length,1680,12)
            return
        if slot=="r" and key=="wick":
            x,y=arcana.point(pos(p),a,arcana.clamp(d,length))
            cage=dict(p=p,slot="prison",x=x,y=y,r=CAGE_RADIUS,end=now+CAGE_DURATION,
                      damage=damage,inside={},escaped={})
            self.zones.append(cage)
            self.prison(cage)
            self.emit("prison",id=p["id"],look=key,x=x,y=y,a=a)
            return
        if slot=="r" and key in BEAM_CASTERS:
            p.update(wrath_end=now+BEAM_CHARGE+BEAM_DURATION,beam_goal=a,a=a,
                     beam_length=self.beam_length(p,a),beam_hits={},flight_end=0,rope=None)
            p.pop("seat",None)
            return
        if key=="ember" and slot=="q":slot="cinderfall"
        if slot in ("thunder","cinderfall"):
            x,y=arcana.point(pos(p),a,max(0,min(d,length)))
            self.zones.append(dict(p=p,slot=slot,x=x,y=y,r=THUNDER_RADIUS,end=now+1,damage=damage))
            # In matches the cooldown snapshot cues the charge. Practice has no such edge.
            if self.practice and slot=="thunder":self.emit("gather",id=p["id"],look=key)
            return
        # The existing sniper art and audio use the internal "r" shot tag.
        event_slot={"s":"r","r":"ultimate","move":"mobility"}.get(slot,slot)
        scatter=key=="wick" and slot=="q"
        self.emit("cast",firstShot=self.seq+1,pellets=7 if scatter else 1,id=p["id"],look=key,
                  slot=event_slot,x=p["x"],y=p["y"],a=a,n=1)
        if scatter:
            cargo_hits,hits=set(),set()
            for i in range(-3,4):
                self.projectile(p,a+i*SCATTER_HALF_ANGLE/3,"buck",damage,length,*SHOTS["scatter"])
                self.shots[-1].update(cargo_hits=cargo_hits,hits=hits,origin=pos(p))
        elif arcana.skill(key,slot):
            self.magic.cast(p,slot,a,arcana.clamp(d,11000),a if drag is None else drag)
        elif slot=="q":
            spells.cast(self,p,a,d)
        elif slot=="e":
            if key=="wick":self.projectile(p,a,"e",damage,length,*SHOTS["hook"])
            elif key=="dredge":
                x,y=arcana.point(pos(p),a,arcana.clamp(d,650))
                bomb=dict(x=x,y=y,p=p,start=pos(p),land=now,end=now+3)
                self.barrels.append(bomb)
                if any(dist((x,y),pos(v))<=38 for v in self.targets(p)):self.explode(bomb)
        else:
            origins=[pos(p)]
            if slot!="s" and p["shadow"]>now:origins.append(p["origin"])
            for origin in origins:
                if slot=="s":
                    self.heavy_shot(p,a,origin,damage,length)
                else:
                    self.projectile(p,a,"a",damage,length,BASIC_SPEED,8)
                    self.shots[-1].update(x=origin[0],y=origin[1])

    def dragon_breath(self,p,a,damage,reach):
        origin=pos(p)
        # Player silhouettes live in projected space. Check cover on the floor,
        # but intersect their bodies at the height of Emberclaw's mouth.
        mouth=(p["x"],p["y"]-BREATH_HEIGHT)
        def clear(end):
            return self.api.clear_shot(self.room,origin,end) and not self.magic.crossed(origin,end,0)

        # Send a clipped fan once. Resolve hits independently at full precision.
        rays=[]
        for i in range(-12,13):
            angle=a+BREATH_HALF_ANGLE*i/12
            lo,hi=0,reach
            if clear(arcana.point(origin,angle,reach)):
                rays.append(reach)
                continue
            while hi-lo>2:
                mid=(lo+hi)/2
                if clear(arcana.point(origin,angle,mid)):lo=mid
                else:hi=mid
            rays.append(round(lo))
        self.emit("breath",id=p["id"],look=p["look"],x=mouth[0],y=mouth[1],
                  a=a,r=reach,half=BREATH_HALF_ANGLE,rays=rays)
        for v in list(self.targets(p)):
            if dist(origin,pos(v))>reach+210:continue
            anchor=mouth if v.get("look") in self.api.LOOKS else origin
            if not hitboxes.in_swing(v,self.now,anchor,a,reach,BREATH_HALF_ANGLE) or not clear(pos(v)):continue
            if not self.hit(p,v,damage,"e",arcana.angle(origin,pos(v))) or not v["hp"]:continue
            v.setdefault("scorched",set()).add(p["id"])
            self.emit("prime",id=p["id"],target=v["id"],look="ember",x=v["x"],y=v["y"])
            if not combat.control(v,self.now,CC["breath"]):continue
            # Cancel committed movement and wind-ups, not projectiles already in flight.
            if v.get("look")=="rift":
                for z in self.zones:
                    if z["p"] is v and z["slot"] in ("rift_move","rift_e","rift_r") and v.get("root")==z["end"]+.09:
                        v["root"]=v.get("stun_end",0)
                self.zones[:]=[z for z in self.zones if z["p"] is not v or not z["slot"].startswith("rift_")]
            v.update(wrath_end=0,scope_end=0,rounds=0,rift_busy=0,jump_until=0,breaker_until=0,rope=None,
                     hook_until=0,dash_end=0,flight_end=0,storm_end=0,wind=0,rewind=None)
            v.update(dodge=False,disorient=dict(start=self.now,elapsed=0,facing=v.get("a",0)))
            if v.get("training_bot"):v["returning"]=True

    def stagger(self,v):
        # Integrate each slice even when a server frame straddles a turn.
        state=v["disorient"]
        end=min(DISORIENT_DURATION,self.now-state["start"])
        speed=265 if v.get("bot") and not self.practice else 340
        if self.port and v.get("npc"):speed=186 if v["npc"]=="swabbie" else 124
        while state["elapsed"]+1e-8<end:
            step=int((state["elapsed"]+1e-8)/STAGGER_STEP)
            until=min(end,(step+1)*STAGGER_STEP)
            side=1 if step%2==0 else -1
            v["a"]=state["facing"]+side*.24
            heading=state["facing"]+side*(pi/2+.34*sin(2.4*step+.8))
            if not v.get("caught") and max(v.get("root",0),v.get("stun_end",0))<=self.now:
                self.push(v,heading,speed*.4*(until-state["elapsed"]),patrol=True)
            state["elapsed"]=until
        if not disoriented(v,self.now):v.pop("disorient",None)

    def beam_length(self,p,a):
        # The outer glow can brush cover. Clip the conductive core to the
        # first wall, including temporary walls and the curved hull.
        x,y=pos(p)
        dx,dy=cos(a),sin(a)
        def blocked(d):
            bx,by=x+d*dx,y+d*dy
            return self.blocked(bx,by,10)
        for end in range(16,BEAM_RANGE+1,16):
            if not blocked(end):continue
            start=end-16
            for _ in range(4):
                mid=(start+end)/2
                if blocked(mid):end=mid
                else:start=mid
            return start
        return BEAM_RANGE

    def channel_beam(self,p,dt):
        now=self.now
        if (not p["alive"] or p.get("caught") or p.get("root",0)>now or
                p.get("stun_end",0)>now or p.get("air",0)>now):
            p["wrath_end"]=0
            return
        # Shortest arc, speed-limited, then an exponential tail. Only the
        # target comes from the client. The actual heading drives hits and VFX.
        gap=p["beam_goal"]-p["a"]
        gap=atan2(sin(gap),cos(gap))
        step=min(dt,max(0,abs(gap)/BEAM_TURN-1/12))
        remaining=(abs(gap)-BEAM_TURN*step)*exp(-12*(dt-step))
        a=p["a"]=p["beam_goal"]-(remaining if gap>=0 else -remaining)
        length=p["beam_length"]=self.beam_length(p,a)
        if length<=0 or p["wrath_end"]-now>BEAM_DURATION+1e-6:return
        vx,vy=length*cos(a),length*sin(a)
        for v in list(self.targets(p)):
            due=p["beam_hits"].get(v["id"],p["wrath_end"]-BEAM_DURATION)
            if due>now+1e-6:continue
            t=hitboxes.sweep(hitboxes.frame(v,now),p["x"]-v["x"],p["y"]-v["y"],vx,vy,BEAM_RADIUS)
            if t is None or not self.api.clear_shot(self.room,pos(p),pos(v)):continue
            # Keep the cadence through jitter without banking missed ticks behind cover.
            p["beam_hits"][v["id"]]=(due if now-due<dt+1e-6 else now)+BEAM_INTERVAL
            self.hit(p,v,spec(p,"r")[0],"beam",a)

    def fang_targets(self,p,a):
        origin=pos(p)
        for v in self.targets(p):
            if self.api.allies(p,v):continue
            if not hitboxes.in_swing(v,self.now,origin,a,FANG["reach"],combat.RULES["hammerArc"]*pi/360):continue
            if self.api.clear_shot(self.room,origin,pos(v)) and not self.magic.crossed(origin,pos(v),0):
                yield v

    def can_swing(self,p):
        return (p["alive"] and p["hp"]>0 and not p["dodge"] and not p.get("caught")
                and not (p["look"]=="monk" and monk.active(p,self.now))
                and not (self.port and self.port.locked) and not disoriented(p,self.now)
                and max(p.get(k,0) for k in ("stun_end","root","dash_end","wall_end"))<=self.now)

    def in_fang_range(self,p,a):
        return (self.now<p.get("fang_until",0) and self.can_swing(p)
                and any(self.fang_targets(p,a)))

    def start_flurry(self,p,a):
        # A click arriving on the finisher tick must not overwrite its hit.
        if "fang_combo" not in p and self.now+1e-8>=p.get("fang_next",0) and self.in_fang_range(p,a):
            if not self.practice:p["safe"]=0
            p["fang_next"]=self.now+FANG["period"]
            p["fang_combo"]=dict(start=self.now,aim=a,event=0)
            self.advance_fangs(p)

    def advance_fangs(self,p):
        # The six events share one clock. Recheck the hitboxes at contact,
        # so a dodge, a wall or stepping out of reach can avoid later hits.
        combo=p["fang_combo"]
        while combo["event"]<2*FANG["hits"]:
            swing,contact=divmod(combo["event"],2)
            wind=FANG["finishWind"] if swing==FANG["hits"]-1 else FANG["wind"]
            due=combo["start"]+swing*FANG["interval"]+contact*wind
            if self.now+1e-8<due:return
            combo["event"]+=1
            if not contact and swing and self.now<p.get("fang_hold",0):
                combo["aim"]=p["a"]
            a=combo["aim"]
            key=p["look"]
            info=dict(id=p["id"],look=key,slot="a",swing=swing,x=p["x"],y=p["y"],a=a)
            if not contact:
                self.emit(key+"Cast",duration=wind,**info)
            else:
                contacts=[]
                for v in list(self.fang_targets(p,a)):
                    if self.hit(p,v,FANG["damage"],key+"_a",a):contacts.append(pos(v))
                self.emit(key+"Hit",contacts=contacts,r=FANG["reach"],**info)
        p.pop("fang_combo",None)

    def fang_tick(self,p):
        if "fang_combo" in p:
            if self.can_swing(p):self.advance_fangs(p)
            else:p.pop("fang_combo")
        # Releasing finishes only the committed three strikes. Holding never
        # auto-pokes on approach, outside combat or after losing the target.
        p["fang_ready"]=self.in_fang_range(p,p["a"])
        slot=combat.basic_attack(p["look"])
        if (p["fang_ready"] and self.now<p.get("fang_hold",0)
                and self.now+1e-8>=min(p.get("fang_next",0),p["cd"].get(slot,0))):
            self.cast(p,slot,p["a"])

    def rift_cast(self,p,slot,a,d):
        damage,cd,reach=spec(p,slot)
        x,y=pos(p)
        if slot=="s":
            self.heavy_shot(p,a,(x,y),damage,reach)
        else:
            p.pop("fang_combo",None)
            delay=RIFT_DELAY[slot]
            travel=slot in ("e","move")
            if travel:
                distance=reach if slot=="move" else min(reach,max(0,d))
                steps=max(1,ceil(distance/5))
                for i in range(1,steps+1):
                    tx,ty=arcana.point(pos(p),a,distance*i/steps)
                    if self.port:
                        if not self.port.nav.clear((x,y),(tx,ty)):break
                    elif not self.ship:
                        lo,hi=self.api.horizontal_limits(self.room["mode"])
                        if not (lo+20<=tx<=hi-20 and self.api.WALL+20<=ty<=self.api.arena_height(self.room)-self.api.WALL-20):break
                    if self.blocked(tx,ty,20) or (not self.practice and self.water(tx,ty,20)):break
                    x,y=tx,ty
                if slot=="move":
                    distance=dist(pos(p),(x,y))
                    if not distance:return
                    if not self.practice:p["safe"]=0
                    self.start_cooldown(p,slot,cd)
                    delay=max(.05,delay*distance/reach)
                else:p["jump_until"]=self.now+delay
            elif slot in ("q","r"):p["breaker_until"]=max(p.get("breaker_until",0),self.now+delay)
            if travel or slot=="r":
                p.update(root=self.now+delay+.09,hook_until=0,rope=None,dodge=False,dash_end=0)
            zone=dict(p=p,slot="rift_"+slot,x=x,y=y,r=130 if slot=="e" else reach,
                      end=self.now+delay,a=a,origin=pos(p),damage=damage,duration=delay)
            if slot=="move":
                zone.update(hits=set(),can_refund=self.now>=p.get("rush_refund_at",0))
            self.zones.append(zone)
        p["rift_busy"]=self.now+(.25 if slot=="s" else delay)+.12
        flight=dict(tx=x,ty=y,duration=delay) if slot in ("e","move") else {}
        if slot=="s" and ("fang_combo" in p or self.now<p.get("fang_next",0)):flight["overlay"]=True
        self.emit("riftCast",id=p["id"],look="rift",slot=slot,a=a,x=p["x"],y=p["y"],**flight)

    def charge_contacts(self,z,start,motion):
        p=z["p"]
        for v in list(self.targets(p)):
            if v["id"] in z["hits"] or self.api.allies(p,v):continue
            mx,my=motion.get(v["id"],(0,0))
            hit=hitboxes.sweep(hitboxes.frame(v,self.now),
                start[0]-v["x"]+mx,start[1]-v["y"]+my,
                p["x"]-start[0]-mx,p["y"]-start[1]-my,20)
            if hit is None:continue
            spot=tuple(u+(w-u)*hit for u,w in zip(start,pos(p)))
            if not self.api.clear_shot(self.room,spot,pos(v)) or self.magic.crossed(spot,pos(v),0):continue
            z["hits"].add(v["id"])
            if not self.hit(p,v,z["damage"],"rift_move",z["a"]):continue
            # Only the first contact can trigger the five-second hit lockout.
            # Kills refund independently, even during that window.
            if z["can_refund"] and not self.practice:
                z["can_refund"]=False
                p["rush_refund_at"]=self.now+5
                p["cd"].pop("move",None)
            if not v["hp"] or not combat.control(v,self.now,CC["rush"]):continue
            arcana.stop(v,self.now,CC["rush"],air=True)
            self.emit("launch",id=p["id"],look="rift",x=v["x"],y=v["y"])

    def rift_zone(self,z,motion=None):
        p=z["p"]
        slot=z["slot"][5:]
        # A stun applied on the landing tick can lock recovery but cannot
        # retroactively cancel the leap or the hammer strike.
        landing=slot in ("q","e","r") and self.now+1e-8>=z["end"]
        if not p["alive"] or p["look"]!="rift" or (p.get("stun_end",0)>self.now and not landing):
            if slot=="e":p["jump_until"]=0
            return False
        if slot in ("e","move"):
            u=max(0,min(1,1-(z["end"]-self.now)/z["duration"]))
            start=pos(p)
            p["x"],p["y"]=[a+(b-a)*u for a,b in zip(z["origin"],pos(z))]
            if slot=="move":self.charge_contacts(z,start,motion or {})
            if self.port and self.port.cross_portal(p,self.now,start,travel_end=z["end"]+.09):
                p["jump_until"]=p["rift_busy"]=0
                return False
        else:
            z["x"],z["y"]=pos(p)
        if self.now+1e-8<z["end"]:return True
        x,y=pos(z)
        if slot=="e":p["jump_until"]=0
        self.emit("riftHit",id=p["id"],look="rift",slot=slot,x=x,y=y,r=z["r"],a=z["a"])
        if slot=="move":return False
        for v in list(self.targets(p)):
            distance=dist((x,y),pos(v))
            if distance>z["r"]+hitboxes.monster_radius(v):continue
            if not self.api.clear_shot(self.room,(x,y),pos(v)) or self.magic.crossed((x,y),pos(v),0):continue
            angle=atan2(v["y"]-y,v["x"]-x)
            rings=combat.RULES["shipbreaker"]
            damage=rings["outerDamage"] if slot=="r" and distance>rings["innerRadius"] else z["damage"]
            if not self.hit(p,v,damage,"rift_"+slot,angle):continue
            if not v["hp"]:continue
            if slot=="q" and combat.control(v,self.now,CC["slam"]):
                arcana.stop(v,self.now,CC["slam"],air=True,lift_hitbox=False)
            elif slot=="e" and combat.control(v,self.now,CC["jump"]):arcana.stop(v,self.now,CC["jump"])
            elif slot=="r":v["rift_slow"]=self.now+1.5
        return False

    def explode(self,b):
        if not b["end"]:return
        b["end"]=0
        self.emit("blast",id=b["p"]["id"],x=b["x"],y=b["y"],r=145)
        for v in list(self.targets(b["p"])):
            if dist(pos(b),pos(v))<=145:self.hit(b["p"],v,54,"e",atan2(v["y"]-b["y"],v["x"]-b["x"]))

    def sonic_burst(self,b):
        p=b["p"]
        self.emit("sonic",id=p["id"],look="echo",x=b["x"],y=b["y"],r=215)
        for v in list(self.targets(p)):
            if dist(pos(v),pos(b))>215:continue
            a=atan2(v["y"]-b["y"],v["x"]-b["x"])
            if self.hit(p,v,16,"sonic",a) and v["hp"] and not combat.stun_immune(v,self.now):
                self.push(v,a,175)
                v.update(rope=None,hook_until=0)
                combat.stun(v,self.now,.65)

    def seek(self,b,dt):
        # A basic shot commits to a single life at launch. Converge even
        # against a faster runner, with no collision against bystanders.
        target=self.room["players"].get(b["lock"])
        if (not target or not target["alive"] or target.get("life")!=b["life"]
                or self.port.locked or self.port.boarded):
            return False
        dx,dy=target["x"]-b["x"],target["y"]-b["y"]
        gap=hypot(dx,dy)
        b["a"]=atan2(dy,dx)
        left=max(0,gap-BODY_RADIUS-b["r"])
        b["speed"]=max(b["speed"],left/max(.001,b["flight"]))
        step=dt*b["speed"]
        if step>=left or dt>=b["flight"]:
            # Recheck dodge, invulnerability, stealth and directional shields
            # at impact. A deflected shot never retargets a different player.
            if any(p is target for p in self.targets(b["p"])):
                point=hitboxes.torso_point(target,self.now,b["a"])
                self.hit(b["p"],target,b["damage"],"npc",b["a"],contact=point)
            return False
        b["x"]+=dx*step/gap
        b["y"]+=dy*step/gap
        b["flight"]-=dt
        return True

    def advance(self,b,dt,motion=None):
        if b["slot"]=="salvo":
            # Spectral rounds intentionally pierce scenery and actors.
            travel=min(b["speed"]*dt,b["left"])
            vx,vy=cos(b["a"])*travel,sin(b["a"])*travel
            for v in self.targets(b["p"]):
                if v["id"] in b["hits"] or self.api.allies(b["p"],v):continue
                dx,dy=b["x"]-v["x"],b["y"]-v["y"]
                if abs(dx)>abs(vx)+210 or abs(dy)>abs(vy)+210:continue
                mx,my=(motion or {}).get(v["id"],(0,0))
                shape=hitboxes.frame(v,self.now)
                u=hitboxes.sweep(shape,dx+mx,dy+my,vx-mx,vy-my,b["r"])
                if u is None:continue
                b["hits"].add(v["id"])
                self.hit(b["p"],v,b["damage"],"salvo",b["a"],
                         contact=hitboxes.surface_point(shape,dx+mx+u*(vx-mx),dy+my+u*(vy-my)))
            b.update(x=b["x"]+vx,y=b["y"]+vy,left=b["left"]-travel)
            return b["left"]>.01
        if "lock" in b:return self.seek(b,dt)
        if b["slot"] in ("orb","gale","harpoon","pulse","spear","ruby","knife","shard","hail","voidball","venom","tide"):
            return self.magic.advance(b,dt)
        p,a=b["p"],b["a"]
        candidates=self.targets(p,include_dodge=True)
        if "guided" in b:
            # Steer only this bolt. Keep the normal swept collision, cover,
            # dodge and shield checks, without hitting bystanders.
            target,life=b["guided"]
            if (target.get("life")!=life or target.get("hidden",0)>self.now
                    or not any(v is target for v in candidates)):return False
            candidates=(target,)
            gap=dist(pos(b),pos(target))
            if gap>(FARM["bounceReach"] if b["hits"] else spec(p,"a")[2])+200:return False  # A portal crossing breaks the lock.
            a=b["a"]=arcana.angle(pos(b),pos(target))
            b["speed"]=max(b["speed"],gap/max(dt,b["flight"],.001))
            b["left"]=gap
            b["flight"]-=dt
        if "first_dt" in b:dt=min(dt,b.pop("first_dt"))
        duration=b["speed"]*dt
        extra=0
        if "muzzle" in b:
            extra=b.pop("muzzle")
            b["left"]+=extra
            dt+=extra/b["speed"]
        travel=min(b["left"],b["speed"]*dt)
        count=max(1,ceil(travel/8))
        sx,sy=cos(a)*travel/count,sin(a)*travel/count
        # Reject distant island crews once per shot, before all the 8-unit
        # sweeps. Include both ends of a moving disc. Player silhouettes and
        # the admiral's ground-disc salvo still use the full test below.
        motion=motion or {}
        radius=hitboxes.MONSTER_RADIUS+max(b["r"],14)
        reach_x=radius+abs(sx*count)
        reach_y=radius+hitboxes.MONSTER_HEIGHT+abs(sy*count)
        targets=[]
        for v in candidates:
            if self.api.allies(p,v):continue
            if b["slot"]=="buck" and v["id"] in b["hits"]:continue
            delta=motion.get(v["id"],(0,0))
            if self.port and hitboxes.monster_radius(v) and (
                    abs(v["x"]-b["x"])>reach_x+abs(delta[0]) or
                    abs(v["y"]-b["y"])>reach_y+abs(delta[1])):continue
            targets.append((v,delta,hitboxes.frame(v,self.now,ground=b["slot"]=="npc")))
        u=0
        for index in range(count):
            start_x,start_y=pos(b)
            b["x"]+=sx
            b["y"]+=sy
            b["left"]-=travel/count
            x,y=pos(b)
            if self.magic.walls and self.magic.wall((x,y),4,True):self.magic.mirror(b)
            if b["slot"]=="sonic":
                if (b["left"]<=.01 or self.blocked(x,y,14) or
                        any(not v.get("dodge") and dist((x,y),pos(v))<=BODY_RADIUS+14 for v,_,_ in targets)):
                    self.sonic_burst(b)
                    return False
                continue
            if (b["slot"] not in ("r","shockwave","jadePalm") or self.port) and self.blocked(x,y,5):
                if not self.port and not self.practice and self.room["mode"]=="dm" and not p.get("npc"):
                    for i,box in enumerate(self.api.CARGO):
                        if self.room["cargo"][i] and self.api.circle_hits(x,y,5,box):
                            if "cargo_hits" in b:
                                if i in b["cargo_hits"]:break
                                b["cargo_hits"].add(i)
                            self.api.break_cover(self.room,i,30,self.now)
                            break
                return False
            for bomb in self.barrels:
                if bomb["end"] and dist((x,y),pos(bomb))<23:
                    self.explode(bomb)
                    return False
            # Muzzle travel is instantaneous. A round expiring early only
            # tests the matching fraction of the target's movement.
            end=max(0,((index+1)*travel/count-extra)/duration) if duration else 0
            first,victim=2,None
            dodged=None
            for v,(mx,my),shape in targets:
                if b["slot"]=="buck" and v["id"] in b["hits"]:continue
                dx=start_x-v["x"]+mx*(1-u)
                dy=start_y-v["y"]+my*(1-u)
                vx,vy=sx-mx*(end-u),sy-my*(end-u)
                contact=hitboxes.sweep(shape,dx,dy,vx,vy,b["r"])
                if contact is None or contact>=first:continue
                point=(start_x+sx*contact,start_y+sy*contact)
                if (b["slot"] not in ("r","shockwave","jadePalm") or self.port) and not self.api.clear_shot(self.room,point,pos(v)):continue
                if v.get("dodge"):
                    if (not p.get("npc") and v.get("dashes") and v.get("dash_end",0)>self.now
                            and v.get("evaded_at")!=v["dash_end"]):
                        if dodged is None:dodged=[]
                        dodged.append((contact,v))
                    continue
                if b["slot"]=="buck":
                    self.soul_hit(p,v,b,hitboxes.surface_point(shape,dx+vx*contact,dy+vy*contact))
                    continue
                first,victim=contact,v
                strike_shape,hit_x,hit_y=shape,dx+vx*contact,dy+vy*contact
            # A nearer hit consumes the shot even if it was tested last.
            if dodged:
                for contact,v in dodged:
                    if contact>=first:continue
                    v["evaded_at"]=v["dash_end"]
                    self.emit("evade",id=v["id"],x=v["x"],y=v["y"])
                if "guided" in b:return False
            u=end
            if victim is not None:
                v=victim
                x,y=start_x+sx*first,start_y+sy*first
                damage=b["damage"]
                if b["slot"]=="round":
                    health=v["cap"] if v.get("npc") else cap(v)
                    damage=(health*7+5)//10
                landed=self.hit(p,v,damage,b["slot"],a,
                                contact=hitboxes.surface_point(strike_shape,hit_x,hit_y))
                if landed and b["slot"]=="jadePalm":
                    self.emit("monkHit",id=p["id"],slot="a",x=x,y=y,a=a)
                if landed and b["slot"] in ("shadebolt","phantom"):
                    self.emit("veilHit",id=p["id"],slot=b["slot"],x=x,y=y,a=a)
                if landed and b["slot"]=="arc":
                    self.api.arc_jump(self.room,p,v,self.now,self)
                if landed and b["slot"]=="r":
                    self.emit("void",id=p["id"],x=x,y=y)
                if landed and b.get("bounces") and v.get("npc") in CAMPAIGN["roles"]:
                    return self.bounce_pve(b,v)
                if landed and b["slot"]=="e" and v["hp"] and combat.control(v,self.now,CC["reel"]+CC["hook"]):
                    v.update(caught=(p,self.now,0),hook_combo=(p["id"],self.now+2))
                    arcana.stop(v,self.now,CC["reel"]+CC["hook"])
                    self.emit("catch",look="wick",id=p["id"],x=v["x"],y=v["y"],r=54)
                return False
        return b["left"]>.01

    def advance_wave(self,z):
        # Sweep each section independently so cover cuts a gap in the crest.
        now=min(self.now,z["end"])
        shadow=z["slot"]=="undertow"
        distance=(now-z["at"])*WAVE_SPEED
        if shadow:
            step=int((now-z["start"]+1e-7)/UNDERTOW["interval"])
            distance=(step-z["step"])*UNDERTOW["step"]
            if not distance:return now+1e-7<z["end"]
            z["step"]=step
        z["at"]=now
        ux,uy=cos(z["a"]),sin(z["a"])
        stride=z["r"]*2/WAVE_LANES
        steps=max(1,ceil(distance/10))
        for _ in range(steps):
            z["x"]+=ux*distance/steps
            z["y"]+=uy*distance/steps
            for i in range(WAVE_LANES):
                side=(i+.5)*stride-z["r"]
                if z["lanes"]&(1<<i) and self.blocked(z["x"]-uy*side,z["y"]+ux*side,stride/2):
                    z["lanes"]&=~(1<<i)
            if not z["lanes"]:return False
            for v in self.targets(z["p"]):
                if v["id"] in z["hits"]:continue
                dx,dy=v["x"]-z["x"],v["y"]-z["y"]
                along=abs(dx*ux+dy*uy)
                if along>hitboxes.MONSTER_RADIUS:continue
                side=dy*ux-dx*uy
                radius=hitboxes.monster_radius(v)
                if radius:
                    if along**2+max(0,abs(side)-z["r"])**2>radius**2:continue
                    # An edge hit still needs an unobstructed section of the wave.
                    side=max(-z["r"],min(z["r"]-.001,side))
                    if not self.api.clear_shot(self.room,(z["x"]-uy*side,z["y"]+ux*side),pos(v)):continue
                elif along>22:continue
                lane=int((side+z["r"])//stride)
                if not 0<=lane<WAVE_LANES or not z["lanes"]&(1<<lane):continue
                z["hits"].add(v["id"])
                if shadow:
                    self.hit(z["p"],v,z["damage"],"undertow",z["a"])
                    continue
                if monk.guarding(v,self.now):
                    monk.deflect(self,v,z["p"],0,"wave",z["a"])
                    v=z["p"]
                    if not v["hp"] or monk.guarding(v,self.now) or v.get("dodge"):continue
                if self.api.blocks_shot(self.room,v,z["a"],0) or combat.stun_immune(v,self.now):continue
                until=min(self.now+LIFT_TIME,combat.stun(v,self.now,LIFT_TIME))
                v.update(air_duration=until-self.now,lift_hitbox=True,air=max(v.get("air",0),until),
                         rope=None,hook_until=0,dash_end=0,vortex_end=0)
        return now+1e-7<z["end"]

    def prison(self,z):
        now,p=self.now,z["p"]
        if not p["alive"] or p["look"]!="wick":return False
        # The six wall bases use the same hexagon as the renderer. Test the
        # actor's ground point, independent of the animated weapon and cape.
        inside={}
        for v in self.targets(p,include_dodge=True):
            if self.api.allies(p,v):continue
            key=v["id"]
            dx,dy=v["x"]-z["x"],v["y"]-z["y"]
            edge=max(abs(dy)/CAGE_HEIGHT,abs(dx)/z["r"]+.5*abs(dy)/CAGE_HEIGHT)
            due=z["inside"].get(key)
            if edge<=1:
                if due is None:due=now+CAGE_INTERVAL
                while due<=min(now,z["end"])+1e-7 and v["hp"]:
                    self.hit(p,v,z["damage"],"prison",atan2(dy,dx))
                    due+=CAGE_INTERVAL
                if v["hp"] and now+1e-7<z["end"]:
                    inside[key]=due
                    v["caged"]=True
            elif due is not None and now<z["end"] and now>=z["escaped"].get(key,0):
                # Count a crossing even during a dash. Suppress boundary jitter.
                z["escaped"][key]=now+1
                if self.hit(p,v,z["damage"],"escape",atan2(dy,dx)):
                    v["exit_slow"]=now+TEMPO["exitSlow"]
                    self.emit("chainBreak",id=p["id"],look="wick",x=z["x"]+dx/edge,y=z["y"]+dy/edge)
        z["inside"]=inside
        return now+1e-7<z["end"]

    def vortex_targets(self,z):
        for v in self.targets(z["p"]):
            if self.api.allies(z["p"],v) or dist(pos(v),pos(z))>z["r"]+hitboxes.monster_radius(v):continue
            if self.api.clear_shot(self.room,pos(z),pos(v)):yield v

    def black_vortex(self,z):
        age=self.now-z["end"]
        if age < -1e-8:
            # Use the existing slow on contact, including late arrivals.
            # It wears off at collapse and never shortens a longer debuff.
            for v in self.vortex_targets(z):
                if monk.guarding(v,self.now):continue
                v["brine"]=max(v.get("brine",0),z["end"])
            return True
        if "caught" not in z:
            # Decide membership once, at collapse. Late arrivals walk through.
            owner=z["p"]
            z["caught"]=[]
            z["progress"]=0
            self.emit("collapse",id=owner["id"],look="king",x=z["x"],y=z["y"],r=z["r"])
            until=z["end"]+PULL_DURATION+VORTEX_STUN
            for v in self.vortex_targets(z):
                if monk.guarding(v,self.now):
                    monk.deflect(self,v,owner,0,"blackVortex",arcana.angle(pos(z),pos(v)))
                    v=owner
                    if v in z["caught"] or v.get("dodge"):continue
                elif not self.hit(owner,v,spec(owner,"e")[0],"e",arcana.angle(pos(z),pos(v))):continue
                if not v["hp"] or not combat.control(v,self.now,until-self.now):continue
                z["caught"].append(v)
                if v.get("training_bot"):v["returning"]=True
                v.update(rope=None,hook_until=0,caught=None,flight_end=0,vortex_end=0)
                combat.stun(v,self.now,until-self.now)
        u=arcana.clamp(age/PULL_DURATION,1)
        progress=u*u*(3-2*u)
        for v in z["caught"]:
            if not v["hp"] or dist(pos(v),pos(z))>z["r"]+hitboxes.monster_radius(v)+1:continue
            travel=dist(pos(v),pos(z))*(progress-z["progress"])/max(1e-8,1-z["progress"])
            if travel>0:self.push(v,arcana.angle(pos(v),pos(z)),travel,patrol=True)
        z["progress"]=progress
        return u<1-1e-8

    def update_zone(self,z,dt,motion=None):
        if z["slot"]=="legend":return legends.tick(self,z)
        if z["slot"]=="blackVortex":return self.black_vortex(z)
        if z["slot"]=="prison":return self.prison(z)
        if z["slot"].startswith("rift_"):return self.rift_zone(z,motion)
        if z["slot"] in ("thunder","cinderfall"):
            if self.now+1e-8<z["end"]:return True
            owner=z["p"]
            self.emit(z["slot"],id=owner["id"],look=owner["look"],x=z["x"],y=z["y"],r=z["r"])
            for v in list(self.targets(owner)):
                if dist(pos(v),pos(z))<=z["r"]+hitboxes.monster_radius(v):
                    angle=atan2(v["y"]-z["y"],v["x"]-z["x"])
                    damage=z["damage"]
                    marked=z["slot"]=="cinderfall" and owner["id"] in v.get("scorched",())
                    if marked:damage+=combat.RULES["meteorBonus"]
                    if not self.hit(owner,v,damage,z["slot"],angle):continue
                    if marked:
                        v.get("scorched",set()).discard(owner["id"])
                        self.emit("finish",id=owner["id"],target=v["id"],look="ember",x=v["x"],y=v["y"])
                    if v["hp"]>0:
                        if not combat.control(v,self.now,CC["thunder"]):continue
                        combat.stun(v,self.now,CC["thunder"])
                        v.update(rope=None,hook_until=0,flight_end=0)
            return False
        if z["slot"]=="sigil":return spells.resolve(self,z,BODY_RADIUS,cap)
        if z["slot"] in ("wave","undertow"):return self.advance_wave(z)
        if self.now>=z["end"]:return False
        pulse=self.now>=z["next"]
        if pulse:z["next"]=self.now+.4
        for v in self.targets(z["p"]):
            d=dist(pos(v),pos(z))
            if d>z["r"]+BODY_RADIUS:continue
            a=atan2(z["y"]-v["y"],z["x"]-v["x"])
            if monk.guarding(v,self.now):
                if pulse:self.hit(z["p"],v,6,"e",a)
                continue
            if z["slot"]=="ice":v["brine"]=self.now+.45
            elif (d>8 or v.get("training_bot")) and v.get("hook_until",0)<=self.now and (v.get("root",0)<=self.now or in_vortex(v,self.now)):
                self.push(v,a,min(d,dt*205))
                if not v.get("npc") or self.practice:v["vortex_end"]=v["root"]
            if pulse:self.hit(z["p"],v,6,"e",a)
        return True

    def rewind_clear(self,x,y):
        if self.port:return self.port.walk(x,y)
        if self.ship:
            return not self.blocked(x,y,20)
        if self.room["mode"]!="dm":
            lo,hi=self.api.horizontal_limits(self.room["mode"])
            if not (lo+20<=x<=hi-20 and self.api.WALL+20<=y<=self.api.arena_height(self.room)-self.api.WALL-20):
                return False
        return not self.blocked(x,y,20) and not self.water(x,y,20)

    def rewind(self,p):
        # Freeze the route at cast time. The animation must not move the
        # three-second target or read positions produced by its own hops.
        angle,start,index,history=p["rewind"]
        if not p["alive"] or p.get("caught") or p.get("stun_end",0)>self.now:
            p["rewind"]=None
            return
        while index<4 and self.now+1e-6>=start+index*.1:
            x,y=pos(p)
            target=start-REWIND_SECONDS*(index+1)/4
            i=len(history)-1
            while i and history[i][0]>target+1e-6:i-=1
            # A repaired crate can occupy a previously valid position.
            for _,tx,ty,_ in history[i:]:
                if self.rewind_clear(tx,ty):
                    p.update(x=tx,y=ty)
                    break
            if index==3:p["hp"]=history[i][3]
            self.emit("rewind",id=p["id"],look="tick",x=x,y=y,tx=p["x"],ty=p["y"],a=angle,n=index)
            index+=1
        p["rewind"]=(angle,start,index,history) if index<4 else None

    def land(self,p):
        origin=p["flight_origin"]
        p["flight_origin"]=None
        if not p["alive"]:return
        def valid(x,y):
            if self.practice:
                return not self.blocked(x,y,21)
            if self.port:return self.port.walk(x,y)
            return not self.blocked(x,y,21) and not self.water(x,y,21)
        x,y=pos(p)
        if valid(x,y):return
        # Search outward in 2px rings, then fall back to the take-off point.
        for r in range(2,241,2):
            for i in range(48):
                a=i*pi/24
                tx,ty=x+r*cos(a),y+r*sin(a)
                if valid(tx,ty):
                    origin=(tx,ty)
                    break
            else:continue
            break
        p.update(x=origin[0],y=origin[1],root=max(p.get("root",0),self.now+.1),
                 rope=None,hook_until=0,dash_end=0)
        self.emit("land",id=p["id"],x=p["x"],y=p["y"])

    def tick(self,dt,now):
        self.now=now
        for p in self.room["players"].values():
            if p.get("hero_key")!=p["look"] or p.get("practice")!=self.practice:
                self.clear_attacks(p)
                reset(p,self.practice)
            if p.get("flight_origin") and not active(p,"astra",now):self.land(p)
            if p.get("rewind"):self.rewind(p)
            if p.get("tap") and now>=p["recover_at"]:
                until,slot,a,d,drag,view=p.pop("tap")
                if now<=until:self.cast(p,slot,a,d,drag,fire_view=view)
            if "primary_burst" in p:self.primary_burst(p)
            if p["look"]=="monk":monk.tick(self,p)
            if p["look"] in ("rift","monk"):self.fang_tick(p)
            if p["look"]=="rogue":rogue.tick(self,p,cap,disoriented)
            if p["look"]=="king":self.king_tick(p)
            if p.get("tempest_form")==TEMPEST_BLUE:self.blue_regen(p)
            if self.port or not p.get("bot"):p["dodge"]=now<p["dash_end"]
        units=() if self.port and self.port.boarded else self.units
        for v in [*self.room["players"].values(),*units]:
            if "soul_push" in v:self.soul_recoil(v)
            if "repelled" in v:rogue.recoil(self,v)
            if "disorient" in v:self.stagger(v)
            if not v.get("caught"):continue
            owner,start,previous=v["caught"]
            if not v["hp"] or not owner["alive"] or owner["id"] not in self.room["players"]:
                v["caught"]=None
                if v.get("stun_end")==start+CC["reel"]+CC["hook"]:
                    v["root"]=v["stun_end"]=0
                continue
            # Grip, reel halfway, hold tension, then pull to contact.
            age=now-start
            def ease(u):
                u=max(0,min(1,u))
                return u*u*(3-2*u)
            progress=.5*(ease((age-.10)/.17)+ease((age-.37)/.18))
            if progress>previous:
                d=dist(pos(owner),pos(v))
                fraction=(progress-previous)/(1-previous)
                self.push(v,atan2(owner["y"]-v["y"],owner["x"]-v["x"]),max(0,d-35)*fraction)
            if progress<1:
                v["caught"]=(owner,start,progress)
            else:
                v["caught"]=None
                combat.stun(v,now,CC["hook"])
                self.emit("reel",look="wick",id=owner["id"],x=v["x"],y=v["y"],r=72)
        for b in self.barrels:
            if b["end"] and b["end"]<=now:self.explode(b)
        self.barrels=[k for k in self.barrels if k["end"]>now and k["p"]["id"] in self.room["players"]]
        self.magic.tick(dt)
        self.npcs(dt)
        self.shots=[b for b in self.shots if b["p"].get("npc") or b["p"]["id"] in self.room["players"]]
        # Never sweep a respawn, rewind or teleport across the map.
        motion={}
        current={}
        for v in [*self.room["players"].values(),*units]:
            if not v["hp"] or v.get("rewind") or v.get("dodge") or active(v,"astra",now):continue
            key=v["id"]
            current[key]=pos(v)
            prior=self.previous_targets.get(key)
            if prior and dist(prior,pos(v))<=dt*1200:
                motion[key]=(v["x"]-prior[0],v["y"]-prior[1])
            v["stance"]=hitboxes.stance(v,*motion.get(key,(0,0)))
        self.previous_targets=current
        for p in self.room["players"].values():
            if channeling(p,now):self.channel_beam(p,dt)
        self.shots=[b for b in self.shots if self.advance(b,dt,motion)]
        # Rebuild the union of active prisons.
        for v in [*self.room["players"].values(),*units]:v["caged"]=False
        self.zones=[z for z in self.zones if z["p"]["id"] in self.room["players"] and self.update_zone(z,dt,motion)]
        for coin in self.coins:
            if "expires" in coin and coin["expires"]<=now:continue
            if "collector" in coin:
                last=self.room["players"].get(coin["collector"])
                if not last or not last["alive"] or dist(pos(coin),pos(last))>96:del coin["collector"]
            if coin["at"]>now:continue
            for p in self.room["players"].values():
                if p["alive"] and p["id"]!=coin.get("collector") and dist(pos(coin),pos(p))<56:
                    if coin.get("potion"):
                        if not self.port or self.port.phase!="islands" or p.get("potion"):continue
                        if not self.api.clear_shot(self.room,pos(p),pos(coin)) or self.magic.crossed(pos(p),pos(coin),0):continue
                        p["potion"]=True
                        self.emit("coin",id=p["id"],x=coin["x"],y=coin["y"],gain=0,stored=True)
                    elif coin.get("heal"):
                        if p["hp"]>=cap(p):continue
                        amount=TEMPO["potion"] if self.port else 45
                        if self.port and not self.port.boarded:
                            amount=round(cap(p)*CAMPAIGN["rift"]["potionFraction"])
                        gain=min(cap(p)-p["hp"],amount)
                        p["hp"]+=gain
                        self.emit("coin",id=p["id"],x=coin["x"],y=coin["y"],gain=gain)
                    elif coin.get("drain"):
                        p.update(drain_end=now+10,drain_credit=0)
                        self.emit("drain",id=p["id"],x=coin["x"],y=coin["y"])
                    else:
                        if p["level"]>=len(XP):continue
                        before=p["xp"]
                        award(self.room,p,20 if "crate" in coin else 25 if "expires" in coin else 55)
                        self.emit("pickup",id=p["id"],x=coin["x"],y=coin["y"],xp=p["xp"]-before,level=p["level"])
                        p["powerups"]=p.get("powerups",0)+1
                    if "expires" in coin:
                        coin["expires"]=now
                    elif coin.get("heal"):
                        coin["at"]=now+(TEMPO["potionDelay"] if self.port else 15)
                    else:coin.update(at=now+self.api.POWER_WAIT,collector=p["id"])
                    break
        # Retire expired and collected drops in the same tick.
        self.coins=[c for c in self.coins if c.get("expires",now+1)>now]

        for p in self.room["players"].values():
            if p["look"]!="tick":continue
            history=p["timeline"]
            if not p["alive"] or p["hp"]<=0:
                history.clear()
                continue
            history.append((now,p["x"],p["y"],p["hp"]))
            while len(history)>1 and history[1][0]<=now-REWIND_SECONDS:
                history.popleft()

    def populate(self):
        if self.port:
            spots=self.api.harbor.TRIAL_HEALS if self.port.boarded else self.port.chart.heals
            self.coins=[dict(x=x,y=y,at=0,heal=True) for x,y in spots]
            if not self.port.boarded:self.units.extend(self.api.harbor.inhabitants(self.port.chart.camps))
            return
        if self.practice:
            for i,(x,y) in enumerate(self.api.CABIN["practiceBots"],start=1):
                key=self.api.LOOKS[0]
                bot=self.api.new_player(self.room,f"npc{i}",f"Storm {i+1}",(x,y),look=key)
                bot.update(bot=True,training_bot=True,npc=key,home=(x,y),lane=i,
                           base=KITS[key][0],cap=KITS[key][0],a=pi,brine=0,wall_end=0,alive=True)
                reset(bot,True)
                self.units.append(bot)
        elif self.room["mode"] in ("dm2","deck","pit"):
            data={"deck":self.api.DECK,"dm2":self.api.HALL,"pit":self.api.PIT}[self.room["mode"]]
            self.coins=[dict(x=x,y=y,at=0,heal=True) for x,y in data["heals"]]
        else:
            self.coins=[dict(x=x,y=y,at=0) for x,y in [self.api.DM_CENTER,*self.api.DM_CENTERS]]
            self.coins.extend(dict(x=x,y=y,at=0,heal=True) for x,y in self.api.DM_HEALS)

    def release_attack(self,v,stats,attack):
        now=self.now
        v.update(wind=0,state="attack",recover=now+attack["recovery"])
        if stats["attack"]=="seeker":
            target=self.room["players"].get(v["quarry"])
            if (not target or not any(p is target for p in self.targets(v))
                    or dist(pos(target),pos(v))>CREW["rangedStop"]
                    or not self.api.clear_shot(self.room,pos(v),pos(target))
                    or self.magic.crossed(pos(v),pos(target),0)):
                v.update(state="recovery",next=v["recover"])
                return
            v["a"]=arcana.angle(pos(v),pos(target))
            shot=self.projectile(v,v["a"],"npc",stats["damage"],CREW["rangedStop"],
                                 attack["speed"],attack["radius"])
            shot.update(lock=target["id"],life=target.get("life"),flight=attack["maxFlight"])
        elif stats["attack"]=="salvo":
            # The admiral's telegraphed fan remains a dodgeable special.
            for offset in (-.48,-.24,0,.24,.48):
                self.projectile(v,v["a"]+offset,"npc",stats["damage"],attack["range"],
                                attack["speed"],attack["radius"])
        else:
            for p in self.targets(v):
                dx,dy=p["x"]-v["x"],p["y"]-v["y"]
                distance=hypot(dx,dy)
                if (distance<=attack["reach"]
                        and dx*cos(v["a"])+dy*sin(v["a"])>=distance*cos(attack["halfAngle"])
                        and self.api.clear_shot(self.room,pos(v),pos(p))):
                    self.hit(v,p,stats["damage"],"npc",v["a"])
        v["strike"]=(now,v["a"])

    def alert_crew(self,victim,attacker):
        # A direct hit wakes the squad even on a killing blow. Nearby
        # stragglers can assist across groups, but never relay the alert.
        for ally in self.units:
            if ally is not victim:
                if not ally["hp"] or ally.get("leash"):continue
                if ally["guard"]!=victim["guard"]:
                    if dist(pos(ally),pos(victim))>175:continue
                    if not self.api.clear_shot(self.room,pos(ally),pos(victim)) or self.magic.crossed(pos(ally),pos(victim),0):continue
            if ally.get("alert",0)<=self.now:
                ally.update(quarry=attacker["id"],planAt=0)
            ally["alert"]=self.now+4

    def island_enemy(self,v,dt,crew,patrol=None):
        if patrol is None:patrol={}
        now=self.now
        camp=v["camp"]
        # A detached guard pursues and returns around its own wall. Bounty,
        # biome and all combat distances still belong to the parent camp.
        center=v["guard"]
        role=v["npc"]
        stats=self.api.harbor.crew_stats(v)
        attack=CAMPAIGN["attacks"][stats["attack"]]
        ranged=stats["attack"]!="cutlass"
        if max(v.get("stun_end",0),v.get("root",0))>now or v.get("caught"):
            v.update(wind=0,planAt=0,state="idle",pace=0)
            return
        if v["wind"]:
            if now>=v["wind"]:
                self.release_attack(v,stats,attack)
                # Damage can change player eligibility mid-pass.
                patrol.clear()
            elif stats["attack"]=="seeker":
                target=self.room["players"].get(v["quarry"])
                if target:v["a"]=turn(v["a"],arcana.angle(pos(v),pos(target)),dt*CREW["turnLimit"])
            return
        if now<v.get("recover",0):
            v["state"]="recovery"
            return
        scale=CREW["pursuitScale"]
        if dist(pos(v),center)>camp["leash"]*scale:v["leash"]=True
        if dist(pos(v),v["home"])<CREW["returnRadius"]:v["leash"]=False
        alert=v.get("alert",0)>now
        reach=camp["reset"] if alert else camp["aggro"]
        quarry=v.get("quarry") if alert else None
        target=None
        if not v.get("leash"):
            # Extend pursuit only for the engaged pirate. A larger detection
            # circle would pull neighbouring camps and players at spawn.
            # Idle guards share their detection circle, but score targets
            # from their own feet. Alerted guards have individual quarries.
            if alert:
                options=[p for p in self.targets(v)
                         if dist(pos(p),center)<(reach*scale if p["id"]==quarry else reach)]
            else:
                key=(center,reach)
                options=patrol.get(key)
                if options is None:
                    options=patrol[key]=[p for p in self.targets(v) if dist(pos(p),center)<reach]
            if options:
                target=min(options,key=lambda p:dist(pos(p),pos(v))-CREW["targetBias"]*(p["id"]==quarry))
        if target:
            v.update(alert=now+2,quarry=target["id"])
            x,y=pos(target)
        else:
            x,y=v["home"]
        d=hypot(x-v["x"],y-v["y"])
        if not target and d<CREW["arrival"]:
            v.update(state="idle",pace=0,a=v["rest_angle"])
            return
        aim=atan2(y-v["y"],x-v["x"])
        stop=attack["range"] if stats["attack"]=="salvo" else CREW["rangedStop" if ranged else "meleeStop"]
        if (target and d<=stop and self.api.clear_shot(self.room,pos(v),pos(target))
                and not self.magic.crossed(pos(v),pos(target),0)):
            v.update(pace=0,course=[],planAt=0)
            if now>=v["next"]:
                v.update(state="windup",a=aim,wind=now+attack["windup"],next=now+attack["period"])
            else:
                v["state"]="recovery"
                v["a"]=turn(v["a"],aim,dt*CREW["turnLimit"])
                crew.separate(v,self.port.nav,self.magic,dt)
            return
        v["state"]="chase" if target else "return"
        speed=CREW["speed"][role]*slow_factor(v,now)*(.55 if v["brine"]>now else 1)
        if not target:speed=min(speed,d*7)
        elif d>stop:speed=min(speed,45+(d-stop)*9)
        if target and not ranged and stop<d<stop+CREW["spacing"]*2.15:
            point=crew.approach(v,(x,y),self.port.nav,now)
            if point is None:
                v.update(pace=0,planAt=0)
                v["a"]=turn(v["a"],aim,dt*CREW["turnLimit"])
                return
            x,y=point
        heading=advance(self.port.nav,self.magic,v,(x,y),crew,speed,dt,now)
        if heading is not None:
            v["a"]=turn(v["a"],heading,dt*CREW["turnLimit"])

    def npcs(self,dt):
        if self.port and self.port.boarded:return
        crew=Neighbours(self.units) if self.port else None
        patrol={}
        now=self.now
        stage=0 if self.practice or self.port else min(4,int((now-self.room["started"])/65))
        for v in self.units:
            if not v["hp"]:
                if now<v["return_at"]:continue
                if self.practice:
                    v.update(base=KITS[v["npc"]][0],look=v["npc"],alive=True,shield=0,root=0,
                             stun_end=0,brine=0,x=v["home"][0],y=v["home"][1])
                    reset(v,True)
                if self.port:
                    self.port.pack_timers.pop(v["guard"],None)
                    v.update(leash=False,alert=0,brine=0,root=0,stun_end=0,caught=None,next=now+.8,
                             pace=0,course=[],planAt=0,quarry=None,state="idle",recover=0,spawn=v["spawn"]+1)
                    v.pop("strike",None)
                for name in ("scorched","soul_push","hook_combo","exit_slow","wick_hook"):v.pop(name,None)
                hp=v["base"]+stage*5
                v.update(x=v["home"][0],y=v["home"][1],hp=hp,cap=hp,wind=0)
            if disoriented(v,now):continue
            if self.practice:
                if max(v.get("root",0),v.get("stun_end",0))>now or v.get("caught"):continue
                target=min((p for p in self.room["players"].values() if p["alive"] and p.get("hidden",0)<=now),
                           key=lambda p:dist(pos(p),pos(v)),default=None)
                if target:
                    v["a"]=atan2(target["y"]-v["y"],target["x"]-v["x"])
                if v.get("returning") and dist(pos(v),v["home"])>dt*185:
                    self.push(v,arcana.angle(pos(v),v["home"]),dt*185,patrol=True)
                    continue
                v.pop("returning",None)
                v["x"],v["y"]=v["home"]
                continue
            if self.port:self.island_enemy(v,dt,crew,patrol)

    def crew_pose(self,v):
        # Optional animation clock in ms. A cancelled wind-up never emits a strike.
        pose=[v["camp"]["biome"]]
        if v["wind"]:
            pose.append(max(1,round((v["wind"]-self.now)*1000)))
        elif "strike" in v:
            at,aim=v["strike"]
            if self.now-at<.36:
                pose.extend((round((at-self.now)*1000),round(aim,2)))
        return pose

    def snapshot(self):
        units=() if self.port and self.port.boarded else self.units
        return dict(magic=self.magic.snapshot(),
                    disoriented=[v["id"] for v in units if disoriented(v,self.now)],
                    barrels=[[k["x"],k["y"],*k["start"],round(k["land"]-self.now,2)] for k in self.barrels if k["end"]],
                    xpWait=[[c["x"],c["y"],round(c["at"]-self.now,2)] for c in self.coins
                            if c["at"]>self.now and not c.get("heal") and "expires" not in c],
                    shadows=[[*p["origin"],round(p["shadow"]-self.now,2)] for p in self.room["players"].values() if p.get("shadow",0)>self.now],
                    units=[[v["id"],v["npc"],round(v["x"]),round(v["y"]),v["hp"],v["cap"],round(v["a"],2),int(bool(v.get("wind"))),
                            v["caught"][0]["id"] if v.get("caught") else None,
                            int(v.get("brine",0)>self.now),int(v.get("stun_end",0)>self.now),round(max(0,v.get("air",0)-self.now)*.75/v.get("air_duration",.75),3)]
                           +(self.crew_pose(v) if self.port else [])
                           for v in units if v["hp"]],
                    shots=[[b["id"],b["p"]["id"],b["p"].get("look","npc"),"seeker" if "lock" in b else b["slot"],
                            round(b["x"]),round(b["y"]),round(b["a"],3),b["r"],b["speed"]]
                           for b in self.shots],
                    zones=[[z["p"]["id"],z["slot"],round(z["x"]),round(z["y"]),z["r"],round(z["end"]-self.now,2)]
                           +([CAGE_HEIGHT,CAGE_DURATION] if z["slot"]=="prison" else [z["a"]] if z["slot"].startswith("rift_") else [z["a"],z["lanes"],WAVE_LANES] if z["slot"] in ("wave","undertow") else [z["key"],z["a"],z["delay"]] if z["slot"]=="sigil" else []) for z in self.zones if z["slot"] not in ("rift_move","legend") and "caught" not in z],
                    coins=[[c["x"],c["y"],3 if c.get("potion") else 2 if c.get("drain") else int(c.get("heal",False)),round(c["expires"]-self.now,2) if "expires" in c else 0] for c in self.coins if c["at"]<=self.now<c.get("expires",self.now+1)])
