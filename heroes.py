"""Server-owned combat simulation. Positions are in deck units, clocks in seconds."""
import json
import riptide
import duels
from collections import deque
from pathlib import Path
from math import pi, sin, cos, atan2, hypot, ceil, dist

AVAILABLE=duels.ACTIVE

# Base HP, weapon sprite, class ability cooldown.
KITS = {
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
KITS.update({key:(116,"pistol",cd) for key,(_,_,cd) in STORM.items()})
KITS["riptide"] = (110,"pistol",10)
WAVE_SPEED, WAVE_RANGE, WAVE_WIDTH = 660, 594, 240
WAVE_LANES = 15
LIFT_TIME = .75
XP=(0,55,120,185,255,325,400,480,565,655,750,850,1030,1270,1580)
TRAINING_ORBS=[(3466+98*i,202) for i in range(7)]
REFIT_ORBS=[(2976+98*i,202) for i in range(7)]
REFIT_TRAP=(4030,202)
# Original projectile speed, lifetime, radius, damage and reload.
VOID=(1500,.85,3,150,1.55)
ARC=(690,1.65,8,58,.59)  # Only flight time extends the original 1.32s.
def speed_bonus(level):
    return .20 if level>=13 else .16 if level>=7 else .13 if level>=5 else .08 if level>=4 else 0

def dash_cd(level):
    return 1.25 if level>=9 else 2

HOOK_RANGE=780

def hook_speed(level):
    return 1400 if level>=15 else 1120

def hook_cd(p):
    return 7 if p.get("harbor") else 7.5

TRAP=(4125,1110)
SHELL_SPREAD=(-.17,-.085,0,.085,.17)
SHELL_SPEED=850
SHELL_LIFE=1.0

def best(p):
    if p.get('look') in AVAILABLE:return 1
    return 3 if p["level"]>=12 else 2 if p["level"]>=8 else 1

def pos(p):
    return p["x"],p["y"]


REWIND_SECONDS=3.0

def rewind_wait(p,now):
    history=p.get("timeline")
    return max(0,history[0][0]+REWIND_SECONDS-now) if history else REWIND_SECONDS

def reset(p, practice=False):
    key=p["look"]
    p["timeline"]=deque() if key=="tick" else None
    if practice:p.update(training_streak=0,training_combo=0,training_until=0,drain_credit=0)
    p.update(wind_end=0,ice_end=0,ice_guard=0,recover=0,pull_until=0,rewind=None,flight_origin=None,storm_end=0,xp=0,level=1,peak=1,vortex_end=0,weapon=1,hidden=0,rapid=0,caught=None,
             wallet=0,kit={},armed=KITS[key][1],hp=KITS[key][0],cd={},heat=0,
             iron=0,curse={},last_pos=pos(p),xp_budget=KITS[key][0],
             shadow=0,steps=0,combo_end=0,barrage=0,air=0,dance=0,dashes=[],dash_end=0,
             iron_end=0,heat_end=0,hero_key=key,practice=practice,ram=0,hook_until=0,travel=66)


def cap(p):
    return KITS[p["look"]][0]


def has_saber(p):
    if p['look'] in AVAILABLE:return False
    # Practice level controls can deliberately take the player back to knife.
    return max(p["level"],p.get("peak",1))>=11

def rank(p,slot):
    return 1

def spec(p,slot):
    if slot=="q":return 0,1.5 if has_saber(p) else 1,104
    if slot=="r":return VOID[3],VOID[4],VOID[0]*VOID[1]
    if slot=="e":return 0,KITS[p["look"]][2],650
    l=p["level"]
    if p["weapon"]==3:return ARC[3],ARC[4],ARC[0]*ARC[1]
    if p["weapon"]==2:return 16,.49 if l>=10 else .7,SHELL_SPEED*SHELL_LIFE
    return (15,.09 if l>=6 else .11,810) if l>=3 else (20,.23 if l==2 else .34,760)

def in_vortex(p,now):
    return p.get("root",0)>now and p["root"]==p.get("vortex_end") and not p.get("caught")

def flying(p,now):
    # The first 0.2s of the wing animation are take-off.
    return active(p,"astra",now) and p["storm_end"]-now<=1.8

def active(p,look,now):
    return p.get("look")==look and p.get("storm_end",0)>now

def recharge(p):
    return 5 if p.get("harbor") else 2.8 if p["look"] in AVAILABLE else dash_cd(p["level"])

def bot_slots(p,d,now):
    if now<p.get("recover",0):return
    if d<(145 if p["look"]!="hex" else 85):yield "q"
    if d<570:yield "e"
    if d<490:yield "m"
    if d<560:yield "r"
    if d<750:yield "a"

def movement(p,now):
    if p["look"]=="jet":return 2.35 if active(p,"jet",now) else 1
    if p["look"] in AVAILABLE:return .62 if now<p.get("recover",0) else .94
    boost=2.35 if active(p,"jet",now) else 1.55 if active(p,"astra",now) else 1
    return (1+speed_bonus(p["level"]))*boost

def public(p,now):
    if p.get("hero_key")!=p["look"]:return {}
    left=lambda end:round(max(0,end-now),2)
    cds=[left(p["cd"].get(s,0)) for s in ("aqerm" if p["look"] in AVAILABLE else "aqer")]
    steps=p["steps"] if now<p["combo_end"] else 0
    if p["look"]=="tick":cds[2]=max(cds[2],round(rewind_wait(p,now),2))
    if now<p["shadow"]:cds[2]=0
    if steps:cds[3]=0
    return dict(harbor=p.get("harbor",False),steps=steps,window=left(p["combo_end"]),wallet=p["wallet"],xp=int(p["xp"]),cap=cap(p),
                move=movement(p,now),storm=left(p.get("storm_end",0)),hookRange=HOOK_RANGE,hookSpeed=hook_speed(p["level"]),hookMax=hook_cd(p),
                wind=left(p.get("wind_end",0)),ice=p.get("ice_guard",0) if now<p.get("ice_end",0) else 0,
                dashMax=recharge(p),pull=left(p.get("pull_until",0)) if p.get("pull_ready",0)<=now else 0,cds=cds,vortex=in_vortex(p,now),
                buff=[left(p[k]) for k in ("barrage","air","shadow","dance")],
                stacks=0,saber=has_saber(p),weapon=p["weapon"],hidden=left(p["hidden"]),rapid=left(p["rapid"]),
                drain=left(p.get("drain_end",0)),caught=p["caught"][0]["id"] if p.get("caught") else None,
                dash=[left(t) for t in p["dashes"] if t>now],hook=left(p["cd"].get("hook",0)))


def award(room,p,xp,coins=0):
    if p.get("practice"):return
    gap=max(q["level"] for q in room["players"].values())-p["level"]
    p["xp"]=min(XP[-1],p["xp"]+round(xp*(1+min(.35,max(0,gap)*.055))))
    p["wallet"]+=coins
    while p["level"]<len(XP) and p["xp"]>=XP[p["level"]]:
        p["level"]+=1
        p["peak"]=max(p["peak"],p["level"])
        if p["level"] in (8,12):p["weapon"]=best(p)

def lose(p):
    p["xp"]=max(XP[max(0,p["peak"]-2)],p["xp"]-35)
    p["level"]=sum(p["xp"]>=n for n in XP)
    p.update(weapon=best(p),hidden=0,rapid=0,caught=None)

def credit(room,p,v,lost,now,bounty):
    if v["hp"]<=0:
        bonus=min(45,max(0,v["level"]-p["level"])*15)+min(4,v["streak"])*6+int(bounty)*12
        award(room,p,35+bonus,0 if p.get("harbor") else 18+bonus)
        for pid,t in v.get("helpers",{}).items():
            if pid!=p["id"] and now-t<=5 and pid in room["players"]:
                award(room,room["players"][pid],22,0 if p.get("harbor") else 9)


class Arena:
    def __init__(self,api,room,practice=False):
        self.api,self.room,self.practice=api,room,practice
        self.port=room.get("portgame")
        self.salt={}
        self.shots=[]
        self.blades=[]
        self.barrels=[]
        self.zones=[]
        self.units=[]
        self.coins=[]
        self.refit=practice and room.get("refit",False)
        self.orb_points=REFIT_ORBS if self.refit else TRAINING_ORBS
        self.trap=REFIT_TRAP if self.refit else TRAP
        self.level_step=2
        self.trap_step=2 if self.refit else 1
        self.orbs=[0]*len(self.orb_points) if practice else []
        self.seq=0
        self.now=api.combat_time(room)
        for p in room["players"].values():reset(p,practice)
        self.populate()

    def emit(self,kind,**data):
        self.api.broadcast(self.room,dict(t="hero",kind=kind,**data))

    def targets(self,p):
        if not self.practice:
            for v in self.room["players"].values():
                if v is not p and v["alive"] and not active(v,"astra",self.now) and (not p.get("npc") or v.get("hidden",0)<=self.now) and v["safe"]<=self.now and not v["dodge"]:
                    yield v
        if not p.get("npc"):
            for v in self.units:
                if v["hp"]>0:yield v

    def water(self,x,y,r):
        return not self.api.harbor.dry(x,y) if self.port else self.api.in_lagoon(x,y,r,"dm")

    def blocked(self,x,y,r=5):
        if self.practice:
            return any(self.api.circle_hits(x,y,r,b) for b in self.api.range_cover(self.room))
        return self.api.room_blocked(self.room,x,y,r)

    def push(self,v,a,length,stun=False,patrol=False):
        for _ in range(ceil(length/7)):
            step=min(7,length)
            x,y=v["x"]+step*cos(a),v["y"]+step*sin(a)
            if self.practice and not (56<x<self.api.HUB_W-56 and 56<y<self.api.HUB_H-56):break
            if self.blocked(x,y,20) or (not self.practice and self.water(x,y,20)):
                if stun:v["stun_end"]=self.now+.57
                break
            v.update(x=x,y=y)
            length-=step
        if not patrol and (not v.get("npc") or self.practice):
            v["root"]=max(v.get("root",0),v.get("stun_end",0),self.now+.12)

    def hit(self,p,v,damage,slot,a):
        now=self.now
        if v["hp"]<=0:return False
        if slot in ("q","blade") and active(v,"echo",now):return False
        if slot=="shell":slot="a"
        if slot=="q":damage=v["cap"] if v.get("npc") else cap(v)
        if (not v.get("npc") or v.get("training_bot")) and self.api.blocks_shot(self.room,v,a,damage):return False
        hero=p.get("look")
        if v.get("npc"):
            if v.get("training_bot"):
                before=v["hp"]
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
                if p.get("drain_end",0)>now:
                    p["hp"]=min(cap(p),p["hp"]+min(damage,v["hp"])//4)
                v["hp"]=max(0,v["hp"]-damage)
            if not v["hp"]:
                if self.practice and p.get("level",1)>=14:
                    p["shield"]=min(self.api.SHIELD_HP,p.get("shield",0)+8)
                v["return_at"]=now+(3 if self.practice else 35 if v["npc"]=="captain" else 23)
                elite=v["npc"]=="captain"
                award(self.room,p,30 if elite else 11,17 if elite else 6)
        else:
            self.api.hurt_player(self.room,v,None if p.get("npc") else p,damage,source=("sniper" if slot=="r" else "arc" if slot=="arc" else hero+slot) if hero else "creep")
        if v.get("npc"):
            self.emit("impact",x=round(v["x"]),y=round(v["y"]),id=p["id"],n=damage,lethal=not v["hp"])
        return True

    def projectile(self,p,a,slot,damage,length,speed,radius):
        self.seq+=1
        self.shots.append(dict(id=self.seq,p=p,a=a,slot=slot,damage=damage,x=p["x"],y=p["y"],
                               left=length,speed=speed,r=radius,hits=set(),back=False))

    def clear_attacks(self,p):
        p["pull_until"]=0
        self.salt={k:v for k,v in self.salt.items() if p["id"] not in k}
        self.shots=[b for b in self.shots if b["p"] is not p]
        self.blades=[b for b in self.blades if b[1] is not p]
        self.barrels=[b for b in self.barrels if b["p"] is not p]
        self.zones=[z for z in self.zones if z["p"] is not p]

    def cast(self,p,slot,a,d=300):
        now=self.now
        if slot=="reset":return
        if not p["alive"] or p["wall_end"]>now:return
        if p.get("root",0)>now and not (slot=="hook" and in_vortex(p,now)):return
        if p["look"] in duels.KITS and slot not in ("dash","hook"):
            return duels.cast(self,p,slot,a,d)
        if p["look"]=="riptide" and slot not in ("dash","hook"):
            return riptide.cast(self,p,slot,a,d)
        claws=active(p,"echo",now)
        if claws and slot not in ("a","dash","hook"):return
        if slot in ("1","2","3"):
            if int(slot)<=best(p):p["weapon"]=int(slot)
            return
        if slot not in ("a","q","e","r","dash","hook"):return
        if slot=="dash":
            p["dashes"]=[t for t in p["dashes"] if t>now]
            if len(p["dashes"])>=(1 if self.port else 2) or now<p["dash_end"]:return
            p["dashes"].append(max([now]+p["dashes"])+recharge(p))
            if p["look"]=="jet":p["wind_end"]=now+3
            p.update(dash_end=now+.17,dodge=True)
            return
        key=p["look"]
        if slot=="e" and now<p["shadow"]:
            p.update(x=p["origin"][0],y=p["origin"][1],root=now+.16,shadow=0,hidden=0)
            self.emit("blink",id=p["id"],x=p["x"],y=p["y"])
            return
        if now<p["cd"].get(slot,0):return
        if slot=="hook":
            escaping=in_vortex(p,now)
            water=False
            for length in range(8,HOOK_RANGE+8,8):
                x,y=p["x"]+length*cos(a),p["y"]+length*sin(a)
                if self.blocked(x,y,7) or (self.practice and (x<40 or x>self.api.HUB_W-40 or y<40 or y>self.api.HUB_H-40)):
                    if water:return
                    p["hook_until"]=now+length/hook_speed(p["level"])+.14
                    break
                if self.port:
                    if not self.api.harbor.dry(x,y):water=True
                    elif water and self.api.harbor.walk(x,y):
                        p.update(x=x,y=y,root=now+.2)
                        break
            else:return
            if escaping:
                if in_vortex(p,now):p["root"]=0
                if p.get("stun_end")==p["vortex_end"]:p["stun_end"]=0
                p["vortex_end"]=0
            p["cd"]["hook"]=now+hook_cd(p)
            return
        if not rank(p,slot):return
        if key=="tick" and slot=="e" and rewind_wait(p,now)>1e-6:return
        # Claws use the standard pistol cadence/damage and the knife reach.
        damage,cd,length=(20,.34,104) if claws else spec(p,slot)
        p["cd"][slot]=now+cd*(.55 if slot=="a" and p["rapid"]>now else 1)
        if slot!="e":p["hidden"]=0
        saber=slot=="q" and has_saber(p)
        self.emit("cast",claws=claws,firstShot=self.seq+1,pellets=len(SHELL_SPREAD) if slot=="a" and p["weapon"]==2 else 1,
                  saber=saber,id=p["id"],look=key,slot=slot,x=p["x"],y=p["y"],a=a,n=p["weapon"])
        if slot=="e":
            d=max(0,min(650,d))
            x,y=p["x"]+cos(a)*d,p["y"]+sin(a)*d
            if key=="echo":
                self.clear_attacks(p)
                p.update(storm_end=now+10)
                p["cd"]["a"]=now
            elif key=="astra":
                p.update(storm_end=now+2,flight_origin=pos(p))
            elif key=="tick":
                p.update(rewind=(a,now,0,tuple(p["timeline"])),root=now+.42,rope=None,hook_until=0,dash_end=0,dodge=False)
                self.rewind(p)
            elif key in STORM:p["storm_end"]=now+{"jarl":6,"jet":1}[key]
            elif key=="wick":self.projectile(p,a,"e",8,745,1070,11)
            elif key=="rook":p.update(drain_end=max(p.get("drain_end",0),now+5),rapid=now+5,drain_credit=0)
            elif key=="pearl":p.update(origin=pos(p),shadow=now+5,hidden=now+3)
            elif key=="dredge":
                bomb=dict(x=x,y=y,p=p,start=pos(p),land=now,end=now+3)
                self.barrels.append(bomb)
                if any(dist((x,y),pos(v))<=38 for v in self.targets(p)):self.explode(bomb)
            else:
                self.zones.append(dict(p=p,x=x,y=y,r=166,slot="r" if key=="hex" else "ice",
                                       end=now+(2 if key=="hex" else 4),next=now))
            return
        origins=[pos(p)]
        if p["shadow"]>now and slot in ("a","r"):origins.append(p["origin"])
        for origin in origins:
            if slot=="q" or claws:
                if saber:
                    self.blades.append((now+.18,p,origin,a))
                for v in list(self.targets(p)):
                    dx,dy=v["x"]-origin[0],v["y"]-origin[1]
                    if hypot(dx,dy)<=length and dx*cos(a)+dy*sin(a)>=hypot(dx,dy)*.26 and self.api.clear_shot(self.room,origin,pos(v)):
                        self.hit(p,v,damage,slot,a)
                if not self.practice and not self.port and self.room["mode"]=="dm":
                    for i,box in enumerate(self.api.CARGO):
                        if not self.room["cargo"][i]:continue
                        x,y,w,h=box
                        tx,ty=max(x,min(x+w,origin[0])),max(y,min(y+h,origin[1]))
                        dx,dy=tx-origin[0],ty-origin[1]
                        reach=hypot(dx,dy)
                        if (reach<=length and dx*cos(a)+dy*sin(a)>=reach*.26
                                and self.api.clear_shot(self.room,origin,(tx,ty),ignore=box)):
                            self.api.break_cover(self.room,i,damage if claws else self.room["cargo"][i],now)
                continue
            if slot=="r" or p["weapon"]==3:
                sniper=slot=="r"
                speed,_,radius,_,_=VOID if sniper else ARC
                self.projectile(p,a,"r" if sniper else "arc",damage,length,speed,radius)
                self.shots[-1].update(x=origin[0]+20*cos(a),y=origin[1]+20*sin(a),muzzle=50 if sniper else 26)
            elif p["weapon"]==2:
                # The original volley shared one muzzle, then spread over a one-second flight.
                for offset in SHELL_SPREAD:
                    self.projectile(p,a+offset,"shell",damage,length,SHELL_SPEED,5)
                    self.shots[-1].update(x=origin[0]+20*cos(a),y=origin[1]+20*sin(a),muzzle=26)
            else:
                self.projectile(p,a,slot,damage,length,960,8)
                self.shots[-1].update(x=origin[0],y=origin[1])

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
            if self.hit(p,v,16,"sonic",a) and v["hp"]:
                self.push(v,a,175)
                v.update(rope=None,hook_until=0,stun_end=max(self.now+.65,v.get("stun_end",0)))
                v["root"]=max(v.get("root",0),v["stun_end"])

    def advance(self,b,dt):
        p,a=b["p"],b["a"]
        if "muzzle" in b:
            extra=b.pop("muzzle")
            b["left"]+=extra
            dt+=extra/b["speed"]
        travel=min(b["left"],b["speed"]*dt)
        count=max(1,ceil(travel/8))
        for _ in range(count):
            b["x"]+=cos(a)*travel/count
            b["y"]+=sin(a)*travel/count
            b["left"]-=travel/count
            x,y=pos(b)
            if self.zones and riptide.intercept(self,b):return False
            if b["slot"]=="sonic":
                if (b["left"]<=.01 or self.blocked(x,y,14) or
                        any(dist((x,y),pos(v))<=35 for v in self.targets(p))):
                    self.sonic_burst(b)
                    return False
                continue
            radius=b["r"] if b["slot"]=="fang" or b["slot"] in duels.PROJECTILES else 5
            if b["slot"]!="r" and self.blocked(x,y,radius):
                if b["slot"]=="fang":riptide.fx(self,p,"spray",x,y,a)
                if not self.port and not self.practice and not p.get("npc"):
                    for i,box in enumerate(self.api.CARGO):
                        if self.room["cargo"][i] and self.api.circle_hits(x,y,radius,box):
                            self.api.break_cover(self.room,i,30,self.now)
                            break
                if b["slot"]=="returner":
                    b["x"]-=cos(a)*travel/count
                    b["y"]-=sin(a)*travel/count
                    return duels.turn(b)
                return False
            for bomb in self.barrels:
                if bomb["end"] and dist((x,y),pos(bomb))<23:
                    self.explode(bomb)
                    return False
            for v in self.targets(p):
                if b["slot"]=="fang" or b["slot"] in duels.PROJECTILES:
                    # Sweep the whole substep, including a graze between samples.
                    dx,dy=x-v["x"],y-v["y"]
                    back=max(0,min(travel/count,dx*cos(a)+dy*sin(a)))
                    if hypot(dx-back*cos(a),dy-back*sin(a))>duels.BODY+b["r"]:continue
                elif dist((x,y),pos(v))>(20 if b["slot"] in ("arc","r","shell") else 21)+b["r"]:continue
                if b["slot"] in duels.PROJECTILES:
                    if v["id"] in b["hits"] or self.api.allies(p,v):continue
                    b["hits"].add(v["id"])
                    if not duels.strike(self,p,v,b["damage"],b["slot"],a):return False
                    if b["slot"]=="returner":continue
                    return False
                if b["slot"]=="fang":
                    riptide.strike(self,p,v,"fang",b["damage"],a)
                    return False
                landed=self.hit(p,v,b["damage"],b["slot"],a)
                if landed and b["slot"]=="arc":
                    self.api.arc_jump(self.room,p,v,self.now,self)
                if landed and b["slot"]=="r":
                    self.emit("void",id=p["id"],x=x,y=y)
                if landed and b["slot"]=="e" and v["hp"]:
                    v.update(caught=(p,self.now,0),rope=None,hook_until=0,dash_end=0)
                    v["root"]=max(v.get("root",0),self.now+.6)
                    self.emit("catch",look="wick",id=p["id"],x=v["x"],y=v["y"],r=54)
                return False
        if b["slot"]=="returner" and b["left"]<=.01:return duels.turn(b)
        return b["left"]>.01

    def launch_wave(self,p,a):
        self.zones.append(dict(p=p,x=p["x"],y=p["y"],slot="wave",a=a,r=WAVE_WIDTH/2,
                               end=self.now+WAVE_RANGE/WAVE_SPEED,at=self.now,hits=set(),lanes=(1<<WAVE_LANES)-1))

    def advance_wave(self,z):
        # Sweep each section independently so cover cuts a gap in the crest.
        now=min(self.now,z["end"])
        distance=(now-z["at"])*WAVE_SPEED
        z["at"]=now
        ux,uy=cos(z["a"]),sin(z["a"])
        stride=WAVE_WIDTH/WAVE_LANES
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
                front,side=dx*ux+dy*uy,dy*ux-dx*uy
                if abs(front)>duels.BODY:continue
                span=(duels.BODY**2-front**2)**.5
                first=max(0,ceil((side+z["r"]-span)/stride)-1)
                last=min(WAVE_LANES-1,int((side+z["r"]+span)//stride))
                if not any(z["lanes"]&(1<<i) for i in range(first,last+1)):continue
                z["hits"].add(v["id"])
                if not riptide.strike(self,z["p"],v,"crest",6,z["a"]) or not v["hp"]:continue
                until=self.now+LIFT_TIME
                v.update(air=max(v.get("air",0),until),root=max(v.get("root",0),until),stun_end=max(v.get("stun_end",0),until),
                         rope=None,hook_until=0,dash_end=0,vortex_end=0)
        return now<z["end"]

    def update_zone(self,z,dt):
        if "lane" in z:return duels.resolve(self,z)
        if z["slot"] in ("maw","breakwater","undertow"):return riptide.resolve(self,z)
        if z["slot"]=="wave":return self.advance_wave(z)
        if self.now>=z["end"] or not z["p"]["alive"]:return False
        pulse=self.now>=z["next"]
        if pulse:z["next"]=self.now+.4
        for v in self.targets(z["p"]):
            d=dist(pos(v),pos(z))
            if d>z["r"]+duels.BODY:continue
            if z["p"].get("look") in duels.KITS:
                n=max(1,ceil(d/7))
                if self.api.allies(z["p"],v) or any(self.blocked(z["x"]+(v["x"]-z["x"])*i/n,z["y"]+(v["y"]-z["y"])*i/n,3) for i in range(1,n)):continue
            a=atan2(z["y"]-v["y"],z["x"]-v["x"])
            if z["slot"]=="ice":v["brine"]=max(v.get("brine",0),self.now+.45)
            elif (d>8 or v.get("training_bot")) and v.get("hook_until",0)<=self.now and (v.get("root",0)<=self.now or in_vortex(v,self.now)):
                self.push(v,a,min(d,dt*205))
                if not v.get("npc") or self.practice:v["vortex_end"]=v["root"]
            if pulse:
                if z["p"].get("look") in duels.KITS:
                    duels.strike(self,z["p"],v,3 if z["slot"]=="ice" else 4,"blizzard" if z["slot"]=="ice" else "vortex",a)
                else:self.hit(z["p"],v,6,"e",a)
        return True

    def rewind_clear(self,x,y):
        if self.port:return self.api.harbor.walk(x,y)
        if self.practice:
            return (56<=x<=self.api.HUB_W-56 and 56<=y<=self.api.HUB_H-56
                    and not self.blocked(x,y,20))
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
                return (56<=x<=self.api.HUB_W-56 and 56<=y<=self.api.HUB_H-56
                        and not self.blocked(x,y,21))
            if self.port:return self.api.harbor.walk(x,y)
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
        if self.salt:
            alive={v["id"] for v in [*self.room["players"].values(),*self.units] if v["hp"]>0}
            self.salt={k:v for k,v in self.salt.items() if v[1]>now and k[0] in alive and k[1] in alive}
        for p in self.room["players"].values():
            if p.get("hero_key")!=p["look"] or p.get("practice")!=self.practice:reset(p,self.practice)
            if p.get("flight_origin") and not active(p,"astra",now):self.land(p)
            if p.get("rewind"):self.rewind(p)
            if self.practice:self.train(p)
            if not p.get("bot"):p["dodge"]=now<p["dash_end"]
        for v in [*self.room["players"].values(),*self.units]:
            if not v.get("caught"):continue
            owner,start,previous=v["caught"]
            if not v["hp"] or not owner["alive"] or owner["id"] not in self.room["players"]:
                v["caught"]=None
                if v.get("root")==start+.6:v["root"]=v.get("stun_end",0)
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
                v["stun_end"]=max(v.get("stun_end",0),now+1)
                v["root"]=max(v.get("root",0),v["stun_end"])
                self.emit("reel",look="wick",id=owner["id"],x=v["x"],y=v["y"],r=72)
        for b in self.barrels:
            if b["end"] and b["end"]<=now:self.explode(b)
        self.barrels=[k for k in self.barrels if k["end"]>now and k["p"]["id"] in self.room["players"]]
        self.npcs(dt)
        self.shots=[b for b in self.shots if b["p"].get("npc") or b["p"]["id"] in self.room["players"]]
        self.shots=[b for b in self.shots if self.advance(b,dt)]
        while self.blades and self.blades[0][0]<=now:
            _,p,origin,a=self.blades.pop(0)
            if p["id"] not in self.room["players"] or not p["alive"]:continue
            for spread in (-.24,0,.24):
                self.projectile(p,a+spread,"blade",12,300,920,6)
                self.shots[-1].update(x=origin[0],y=origin[1])
        self.zones=[z for z in self.zones if z["p"]["id"] in self.room["players"] and self.update_zone(z,dt)]
        self.coins=[c for c in self.coins if c.get("expires",now+1)>now]
        for coin in self.coins:
            if "collector" in coin:
                last=self.room["players"].get(coin["collector"])
                if not last or not last["alive"] or dist(pos(coin),pos(last))>96:del coin["collector"]
            if coin["at"]>now:continue
            for p in self.room["players"].values():
                if p["alive"] and p["id"]!=coin.get("collector") and dist(pos(coin),pos(p))<56:
                    if coin.get("heal"):
                        if p["hp"]>=cap(p):continue
                        p["hp"]=min(cap(p),p["hp"]+45)
                        self.emit("coin",id=p["id"],x=coin["x"],y=coin["y"])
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
                        coin["at"]=coin["expires"]=now
                    elif coin.get("heal"):
                        coin["at"]=now+15
                    else:coin.update(at=now+self.api.POWER_WAIT,collector=p["id"])
                    break

        for p in self.room["players"].values():
            if p["look"]!="tick":continue
            history=p["timeline"]
            if not p["alive"] or p["hp"]<=0:
                history.clear()
                continue
            history.append((now,p["x"],p["y"],p["hp"]))
            while len(history)>1 and history[1][0]<=now-REWIND_SECONDS:
                history.popleft()

    def train(self,p):
        if not p["alive"] or p.get("root",0)>self.now:return
        if dist(pos(p),self.trap)<43:
            if p["look"] in AVAILABLE:self.clear_attacks(p)
            if p.get("timeline"):p["timeline"].clear()
            level=max(1,p["level"]-self.trap_step)
            x,y=self.trap
            if self.refit:
                reset(p,True)
                p.update(brine=0,stun_end=0,dodge=False)
                y+=105
            else:
                x-=105
            p.update(training_streak=0,training_until=0,x=x,y=y,root=self.now+.22,hp=cap(p),shield=0,rope=None,
                     rewind=None,dash_end=0,hook_until=0,hidden=0,shadow=0,rapid=0,drain_end=0,wall_end=0)
            self.emit("trap",id=p["id"],x=self.trap[0],y=self.trap[1],step=self.trap_step)
        else:
            if p["level"]>=len(XP):return
            for i,point in enumerate(self.orb_points):
                if self.orbs[i]<=self.now and dist(pos(p),point)<37:
                    self.orbs[i]=self.now+3
                    level=min(len(XP),p["level"]+self.level_step)
                    self.emit("pickup",id=p["id"],x=point[0],y=point[1],xp=XP[level-1]-p["xp"],level=level)
                    break
            else:return
        p.update(level=level,peak=level,xp=XP[level-1])
        p["weapon"]=best(p)

    def populate(self):
        if self.port:return
        if self.practice:
            for i,(x,y) in enumerate([(3410,320),(3410,502),(3410,684),(3410,870),(3410,1060)]):
                key=AVAILABLE[i%len(AVAILABLE)]
                bot=self.api.new_player(self.room,f"npc{i}",key.title(),(x,y),look=key)
                bot.update(bot=True,training_bot=True,npc=key,home=(x,y),lane=i,
                           base=KITS[key][0],cap=KITS[key][0],a=pi,brine=0,wall_end=0,alive=True)
                reset(bot,True)
                self.units.append(bot)
        else:
            self.coins=[dict(x=x,y=y,at=0) for x,y in [self.api.DM_CENTER,*self.api.DM_CENTERS]]
            self.coins.extend(dict(x=x,y=y,at=0,heal=True) for x,y in self.api.DM_HEALS)

    def npcs(self,dt):
        now=self.now
        stage=0 if self.practice or self.port else min(4,int((now-self.room["started"])/65))
        for v in self.units:
            if not v["hp"]:
                if now<v["return_at"]:continue
                if self.practice:
                    v["npc"]=AVAILABLE[(AVAILABLE.index(v["npc"])+1)%len(AVAILABLE)]
                    v.update(base=KITS[v["npc"]][0],look=v["npc"],name=v["npc"].title(),alive=True,shield=0,root=0,
                             stun_end=0,brine=0,x=v["home"][0],y=v["home"][1])
                    reset(v,True)
                hp=v["base"]+stage*5
                v.update(x=v["home"][0],y=v["home"][1],hp=hp,cap=hp,wind=0)
            if self.practice:
                if max(v.get("root",0),v.get("stun_end",0))>now or v.get("caught"):continue
                target=min((p for p in self.room["players"].values() if p["alive"] and p.get("hidden",0)<=now),
                           key=lambda p:dist(pos(p),pos(v)),default=None)
                if target:
                    v["a"]=atan2(target["y"]-v["y"],target["x"]-v["x"])
                # Walk back to the patrol after a pull rather than snapping home.
                x,y=v["home"]
                i=v["lane"]
                clock=now-self.room["started"]
                phase=clock*(.32+i*.048)+i*2
                dx=x+(184 if i==1 else 340)*cos(phase)-v["x"]
                dy=y+32*sin(clock*.82+i)+6*sin(phase*2)-v["y"]
                # Strafe across the nearest shooter's aim while staying in the lane.
                if target and dist(pos(target),pos(v))<670:
                    weave=28*sin(clock*1.6+i)
                    dx-=sin(v["a"])*weave
                    dy+=cos(v["a"])*weave
                step=min(hypot(dx,dy),dt*(118+17*i)*(.63 if v["brine"]>now else 1))
                self.push(v,atan2(dy,dx),step,patrol=True)
                continue
            if v["npc"]=="kraken":
                if now>=v["next"]:
                    v["next"]=now+2.6
                    for i in range(12):self.projectile(v,i*pi/6+now,"npc",14,530,320,16)
                continue
            if v.get("stun_end",0)>now or v.get("caught"):continue
            home=v["home"]
            if dist(pos(v),home)>315:v["leash"]=True
            if dist(pos(v),home)<12:v["leash"]=False
            target=min((p for p in self.targets(v) if dist(pos(p),home)<353 and self.api.clear_shot(self.room,pos(v),pos(p))),
                       key=lambda p:dist(pos(p),pos(v)),default=None)
            if v.get("leash"):target=None
            x,y=pos(target) if target else home
            d=hypot(x-v["x"],y-v["y"])
            gun=v["npc"]=="gunner"
            if v.get("wind"):
                if now<v["wind"]:continue
                v["wind"]=0
                dmg=(12 if v["npc"]=="captain" else 6)+stage
                if gun:self.projectile(v,v["a"],"npc",dmg,425,318,10)
                elif target and d<68:self.hit(v,target,dmg,"npc",v["a"])
            v["a"]=atan2(y-v["y"],x-v["x"])
            if target and d<(310 if gun else 48):
                if now>=v["next"]:
                    v.update(wind=now+.34,next=now+(1.9 if gun else 1.24))
            elif d>5:
                speed=224 if v["npc"]=="crab" else 133
                step=min(d,dt*speed*(.55 if v["brine"]>now else 1))
                for offset in (0,.8,-.8,1.5,-1.5):
                    a=v["a"]+offset
                    u,w=v["x"]+step*cos(a),v["y"]+step*sin(a)
                    if not self.blocked(u,w,14) and not self.water(u,w,14):
                        v.update(x=u,y=w)
                        break

    def snapshot(self):
        return dict(**(dict(step=self.level_step,trapStep=self.trap_step,
                            orbs=[pt for pt,end in zip(self.orb_points,self.orbs) if end<=self.now],trap=self.trap) if self.practice else {}),barrels=[[k["x"],k["y"],*k["start"],round(k["land"]-self.now,2)] for k in self.barrels if k["end"]],
                    xpWait=[[c["x"],c["y"],round(c["at"]-self.now,2)] for c in self.coins
                            if c["at"]>self.now and not c.get("heal") and "expires" not in c],
                    shadows=[[*p["origin"],round(p["shadow"]-self.now,2)] for p in self.room["players"].values() if p.get("shadow",0)>self.now],
                    units=[[v["id"],v["npc"],round(v["x"]),round(v["y"]),v["hp"],v["cap"],round(v["a"],2),int(bool(v.get("wind"))),
                            v["caught"][0]["id"] if v.get("caught") else None,
                            int(v.get("brine",0)>self.now),int(v.get("stun_end",0)>self.now),round(max(0,v.get("air",0)-self.now),3)]
                           for v in self.units if v["hp"]],
                    shots=[[b["id"],b["p"]["id"],b["p"].get("look","npc"),b["slot"],
                            round(b["x"]),round(b["y"]),round(b["a"],3),b["r"],b["speed"]]
                           for b in self.shots],
                    salt=[[i,j,s,round(end-self.now,2)] for (i,j),(s,end) in self.salt.items()],
                    zones=[[z["p"]["id"],z["slot"],round(z["x"]),round(z["y"]),z["r"],round(z["end"]-self.now,2)]
                           +([z["a"],z["lanes"],WAVE_LANES] if z["slot"]=="wave" else [z["a"],z["charged"]] if "charged" in z else [z["a"],z["lane"],z["phase"],z["delay"]] if "lane" in z else []) for z in self.zones],
                    coins=[[c["x"],c["y"],2 if c.get("drain") else int(c.get("heal",False)),round(c["expires"]-self.now,2) if "expires" in c else 0] for c in self.coins if c["at"]<=self.now<c.get("expires",self.now+1)])
