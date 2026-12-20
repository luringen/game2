"""Server-owned combat simulation. Positions are in deck units, clocks in seconds."""
from math import pi, sin, cos, atan2, hypot, ceil, dist

# Base HP, weapon sprite, class ability cooldown.
KITS = {
    "wick": (112,"pistol",8),
    "rook": (136,"shell",13),
    "hex": (110,"arc",10),
    "pearl": (122,"ak",11),
    "brine": (110,"arc",9),
    "dredge": (126,"grenade",8),
}
XP=(0,60,130,210,300,400)
TRAINING_ORBS=[(4160,260+120*i) for i in range(5)]
TRAP=(3850,812)
SHELL_SPREAD=(-.17,-.085,0,.085,.17)
SHELL_SPEED=850
SHELL_LIFE=1.0

def best(p):
    return 2 if p["level"]>=3 else 1

def pos(p):
    return p["x"],p["y"]


def reset(p, practice=False):
    key=p["look"]
    p.update(xp=0,level=1,peak=1,vortex_end=0,weapon=1,hidden=0,rapid=0,caught=None,
             wallet=0,kit={},armed=KITS[key][1],hp=KITS[key][0],cd={},heat=0,
             iron=0,curse={},last_pos=pos(p),xp_budget=KITS[key][0],
             shadow=0,steps=0,combo_end=0,barrage=0,air=0,dance=0,dashes=[],dash_end=0,
             iron_end=0,heat_end=0,hero_key=key,practice=practice,ram=0,hook_until=0,travel=66)


def cap(p):
    return KITS[p["look"]][0]


def rank(p,slot):
    return 1

def spec(p,slot):
    if slot=="q":return 0,1.5,104
    if slot=="r":return 0,4,1500
    if slot=="e":return 0,KITS[p["look"]][2],650
    l=p["level"]
    if p["weapon"]==2:return 16,.7,SHELL_SPEED*SHELL_LIFE
    return (13,.13,810) if l>=3 else (20,.23 if l==2 else .34,760)

def in_vortex(p,now):
    return p.get("root",0)>now and p["root"]==p.get("vortex_end") and not p.get("caught")

def public(p,now):
    if p.get("hero_key")!=p["look"]:return {}
    left=lambda end:round(max(0,end-now),2)
    cds=[left(p["cd"].get(s,0)) for s in "aqer"]
    steps=p["steps"] if now<p["combo_end"] else 0
    if now<p["shadow"]:cds[2]=0
    if steps:cds[3]=0
    return dict(harbor=p.get("harbor",False),steps=steps,window=left(p["combo_end"]),wallet=p["wallet"],xp=int(p["xp"]),cap=cap(p),
                cds=cds,vortex=in_vortex(p,now),
                buff=[left(p[k]) for k in ("barrage","air","shadow","dance")],
                stacks=0,weapon=p["weapon"],hidden=left(p["hidden"]),rapid=left(p["rapid"]),
                drain=left(p.get("drain_end",0)),caught=p["caught"][0]["id"] if p.get("caught") else None,
                dash=[left(t) for t in p["dashes"] if t>now],hook=left(p["cd"].get("hook",0)))


def award(room,p,xp,coins=0):
    if p.get("practice"):return
    gap=max(q["level"] for q in room["players"].values())-p["level"]
    p["xp"]=min(XP[-1],p["xp"]+xp*(1+min(.45,max(0,gap)*.12)))
    p["wallet"]+=coins
    while p["level"]<6 and p["xp"]>=XP[p["level"]]:
        p["level"]+=1
        p.update(peak=max(p["peak"],p["level"]),weapon=best(p))

def lose(p):
    p["xp"]=max(XP[max(0,p["peak"]-2)],p["xp"]-35)
    p["level"]=sum(p["xp"]>=n for n in XP)
    p.update(weapon=best(p),hidden=0,rapid=0,caught=None)

def credit(room,p,v,lost,now,bounty):
    if v["hp"]<=0:
        bonus=max(0,v["level"]-p["level"])*15+min(4,v["streak"])*6+int(bounty)*12
        award(room,p,35+bonus,0 if p.get("harbor") else 18+bonus)
        for pid,t in v.get("helpers",{}).items():
            if pid!=p["id"] and now-t<=5 and pid in room["players"]:
                award(room,room["players"][pid],22,0 if p.get("harbor") else 9)


class Arena:
    def __init__(self,api,room,practice=False):
        self.api,self.room,self.practice=api,room,practice
        self.port=room.get("portgame")
        self.shots=[]
        self.blades=[]
        self.barrels=[]
        self.zones=[]
        self.units=[]
        self.coins=[]
        self.orbs=[0]*len(TRAINING_ORBS) if practice else []
        self.seq=0
        self.now=api.combat_time(room)
        for p in room["players"].values():reset(p,practice)
        self.populate()

    def emit(self,kind,**data):
        self.api.broadcast(self.room,dict(t="hero",kind=kind,**data))

    def targets(self,p):
        if not self.practice:
            for v in self.room["players"].values():
                if v is not p and v["alive"] and (not p.get("npc") or v.get("hidden",0)<=self.now) and v["safe"]<=self.now and not v["dodge"]:
                    yield v
        if not p.get("npc"):
            for v in self.units:
                if v["hp"]>0:yield v

    def water(self,x,y,r):
        return not self.api.harbor.dry(x,y) if self.port else self.api.in_lagoon(x,y,r,"dm")

    def blocked(self,x,y,r=5):
        if self.practice:
            return any(self.api.circle_hits(x,y,r,b) for b in self.api.RANGE_COVER)
        return self.api.room_blocked(self.room,x,y,r)

    def push(self,v,a,length,stun=False):
        for _ in range(ceil(length/7)):
            step=min(7,length)
            x,y=v["x"]+step*cos(a),v["y"]+step*sin(a)
            if self.practice and not (56<x<self.api.HUB_W-56 and 56<y<self.api.HUB_H-56):break
            if self.blocked(x,y,20) or (not self.practice and self.water(x,y,20)):
                if stun:v["stun_end"]=self.now+.57
                break
            v.update(x=x,y=y)
            length-=step
        if not v.get("npc"):
            v["root"]=max(v.get("root",0),v.get("stun_end",0),self.now+.12)

    def hit(self,p,v,damage,slot,a):
        now=self.now
        if v["hp"]<=0:return False
        if slot=="shell":slot="a"
        if slot in ("q","r"):damage=v["cap"] if v.get("npc") else cap(v)
        if not v.get("npc") and self.api.blocks_shot(self.room,v,a,damage):return False
        hero=p.get("look")
        if v.get("npc"):
            if p.get("drain_end",0)>now:
                p["hp"]=min(cap(p),p["hp"]+min(damage,v["hp"])//4)
            v["hp"]=max(0,v["hp"]-damage)
            if not v["hp"]:
                v["return_at"]=now+(3 if self.practice else (105 if v["npc"]=="captain" else 50) if self.port else 35 if v["npc"]=="captain" else 23)
                elite=v["npc"]=="captain"
                if self.port and v["npc"]=="kraken":
                    v["return_at"]=float("inf")
                    self.port.scatter(pos(v),200,10)
                    award(self.room,p,85)
                else:
                    award(self.room,p,30 if elite else 11,(50 if elite else 10) if self.port else (17 if elite else 6))
        else:
            self.api.hurt_player(self.room,v,None if p.get("npc") else p,damage,source=hero+slot if hero else "creep")
        if v.get("npc"):
            self.emit("impact",x=round(v["x"]),y=round(v["y"]),id=p["id"],n=damage)
        return True

    def projectile(self,p,a,slot,damage,length,speed,radius):
        self.seq+=1
        self.shots.append(dict(id=self.seq,p=p,a=a,slot=slot,damage=damage,x=p["x"],y=p["y"],
                               left=length,speed=speed,r=radius,hits=set(),back=False))

    def cast(self,p,slot,a,d=300):
        now=self.now
        if not p["alive"] or p["wall_end"]>now:return
        if p.get("root",0)>now and not (slot=="hook" and in_vortex(p,now)):return
        if slot in ("1","2"):
            if int(slot)<=best(p):p["weapon"]=int(slot)
            return
        if slot not in ("a","q","e","r","dash","hook"):return
        if slot=="dash":
            p["dashes"]=[t for t in p["dashes"] if t>now]
            if len(p["dashes"])>=(1 if self.port else 2) or now<p["dash_end"]:return
            p["dashes"].append(max([now]+p["dashes"])+(5 if self.port else 1.5 if p["level"]>=5 else 2))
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
            for length in range(8,809,8):
                x,y=p["x"]+length*cos(a),p["y"]+length*sin(a)
                if self.blocked(x,y,7):
                    if water:return
                    p["hook_until"]=now+length/1120+.14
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
            p["cd"]["hook"]=now+(0 if self.practice else 7 if self.port else 7.5)
            return
        if not rank(p,slot):return
        damage,cd,length=spec(p,slot)
        p["cd"][slot]=now+cd*(.55 if slot=="a" and p["rapid"]>now else 1)
        if slot!="e":p["hidden"]=0
        saber=slot=="q" and p["level"]>=6
        self.emit("cast",saber=saber,id=p["id"],look=key,slot=slot,x=p["x"],y=p["y"],a=a,n=p["weapon"])
        if slot=="e":
            d=max(0,min(650,d))
            x,y=p["x"]+cos(a)*d,p["y"]+sin(a)*d
            if key=="wick":self.projectile(p,a,"e",8,745,1070,11)
            elif key=="rook":p.update(drain_end=now+5,rapid=now+5,drain_credit=0)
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
            if slot=="q":
                if saber:
                    self.blades.append((now+.18,p,origin,a))
                for v in list(self.targets(p)):
                    dx,dy=v["x"]-origin[0],v["y"]-origin[1]
                    if hypot(dx,dy)<=length and dx*cos(a)+dy*sin(a)>=hypot(dx,dy)*.26 and self.api.clear_shot(self.room,origin,pos(v)):
                        self.hit(p,v,damage,slot,a)
                continue
            if slot=="r":
                # Resolve the full path now, including shield and bomb collisions.
                self.projectile(p,a,"r",damage,length,length,5)
                ray=self.shots.pop()
                ray.update(x=origin[0],y=origin[1])
                self.advance(ray,1)
                self.emit("beam",id=p["id"],look=key,x=origin[0],y=origin[1],a=a,length=dist(origin,pos(ray)))
                continue
            if p["weapon"]==2:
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
            if b["slot"]!="r" and self.blocked(x,y,5):
                if not self.port and not self.practice and not p.get("npc"):
                    for i,box in enumerate(self.api.CARGO):
                        if self.room["cargo"][i] and self.api.circle_hits(x,y,5,box):
                            self.api.break_cover(self.room,i,30,self.now)
                            if not self.room["cargo"][i]:
                                award(self.room,p,20)
                                if self.api.random.random()<.25:p.update(drain_end=self.now+8,drain_credit=0)
                            break
                return False
            for bomb in self.barrels:
                if bomb["end"] and dist((x,y),pos(bomb))<23:
                    self.explode(bomb)
                    return False
            for v in self.targets(p):
                if dist((x,y),pos(v))>21+b["r"]:continue
                if self.hit(p,v,b["damage"],b["slot"],a) and b["slot"]=="e" and v["hp"]:
                    v["caught"]=(p,self.now+.28)
                    v["root"]=v["stun_end"]=self.now+.3
                    self.emit("catch",id=p["id"],x=v["x"],y=v["y"],r=54)
                return False
        return b["left"]>.01

    def update_zone(self,z,dt):
        if self.now>=z["end"]:return False
        pulse=self.now>=z["next"]
        if pulse:z["next"]=self.now+.4
        for v in self.targets(z["p"]):
            d=dist(pos(v),pos(z))
            if d>z["r"]:continue
            a=atan2(z["y"]-v["y"],z["x"]-v["x"])
            if z["slot"]=="ice":v["brine"]=self.now+.45
            elif d>8 and v.get("hook_until",0)<=self.now and (v.get("root",0)<=self.now or in_vortex(v,self.now)):
                self.push(v,a,min(d,dt*205))
                if not v.get("npc"):v["vortex_end"]=v["root"]
            if pulse:self.hit(z["p"],v,6,"e",a)
        return True

    def tick(self,dt,now):
        self.now=now
        for p in self.room["players"].values():
            if p.get("hero_key")!=p["look"] or p.get("practice")!=self.practice:reset(p,self.practice)
            if self.practice:self.train(p)
            if not p.get("bot"):p["dodge"]=now<p["dash_end"]
        for v in [*self.room["players"].values(),*self.units]:
            if not v.get("caught"):continue
            owner,start=v["caught"]
            if not v["hp"] or not owner["alive"] or owner["id"] not in self.room["players"]:
                v.pop("caught")
            elif now>=start:
                d=dist(pos(owner),pos(v))
                self.push(v,atan2(owner["y"]-v["y"],owner["x"]-v["x"]),max(0,min(d-35,dt*1750)))
                if d<=45 or now-start>.47:
                    v.pop("caught")
                    v["root"]=v["stun_end"]=now+1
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
        for coin in self.coins:
            if coin["at"]>now:continue
            for p in self.room["players"].values():
                if p["alive"] and dist(pos(coin),pos(p))<56:
                    if coin.get("heal"):
                        if p["hp"]>=cap(p):continue
                        p["hp"]=min(cap(p),p["hp"]+45)
                    else:
                        award(self.room,p,32)
                        p["powerups"]=p.get("powerups",0)+1
                    self.emit("coin",id=p["id"],x=coin["x"],y=coin["y"])
                    coin["at"]=now+15
                    break

    def train(self,p):
        if not p["alive"] or p.get("root",0)>self.now:return
        trap=dist(pos(p),TRAP)<43
        if trap:
            level=max(1,p["level"]-1)
            p.update(x=TRAP[0]-105,y=TRAP[1],root=self.now+.22,hp=cap(p),rope=None,
                     dash_end=0,hook_until=0,hidden=0,shadow=0,rapid=0,drain_end=0,wall_end=0)
            self.emit("trap",id=p["id"],x=TRAP[0],y=TRAP[1])
        else:
            if p["level"]>=len(XP):return
            for i,point in enumerate(TRAINING_ORBS):
                if self.orbs[i]<=self.now and dist(pos(p),point)<37:
                    self.orbs[i]=self.now+4
                    level=p["level"]+1
                    break
            else:return
        p.update(level=level,peak=level,xp=XP[level-1])
        p["weapon"]=best(p)

    def populate(self):
        if self.port:
            for point,k in self.api.harbor.CAMPS:
                hp={"crab":40,"captain":90,"gunner":36,"skeleton":42}[k]
                self.units.append(dict(id="npc"+str(len(self.units)),npc=k,x=point[0],y=point[1],home=point,hp=hp,cap=hp,base=hp,next=0,a=0,brine=0))
            return
        if self.practice:
            for i,(x,y) in enumerate([(3410,320),(3410,502),(3410,684)]):
                key=list(KITS)[i]
                hp=KITS[key][0]
                self.units.append(dict(npc=key,id=f"npc{i}",x=x,y=y,home=(x,y),
                                       lane=i,hp=hp,base=hp,cap=hp,next=0,a=pi,brine=0))
        else:
            self.coins=[dict(x=x,y=y,at=0) for x,y in [(1220,1139),*self.api.DM_CENTERS]]
            self.coins.extend(dict(x=x,y=y,at=0,heal=True) for x in (154,2286) for y in (330,1139,1948))

    def npcs(self,dt):
        now=self.now
        stage=self.port.stage if self.port else 0 if self.practice else min(4,int((now-self.room["started"])/65))
        for v in self.units:
            if not v["hp"]:
                if now<v["return_at"]:continue
                if self.practice:
                    v["npc"]=list(KITS)[(list(KITS).index(v["npc"])+3)%len(KITS)]
                    v["base"]=KITS[v["npc"]][0]
                hp=v["base"]+stage*5
                v.update(x=v["home"][0],y=v["home"][1],hp=hp,cap=hp,wind=0)
            if self.practice:
                if v.get("stun_end",0)>now or v.get("caught"):continue
                # Walk back to the patrol after a pull rather than snapping home.
                x,y=v["home"]
                i=v["lane"]
                clock=now-self.room["started"]
                phase=clock*(.8+i*.2)+i*2
                dx=x+(184 if i==1 else 340)*cos(phase)-v["x"]
                dy=y+26*sin(clock*2+i)+15*sin(phase*3.1)-v["y"]
                step=min(1,dt*(250 if v["brine"]>now else 460)/max(.001,hypot(dx,dy)))
                v["x"]+=dx*step
                v["y"]+=dy*step
                continue
            if v["npc"]=="kraken":
                if now>=v["next"]:
                    v["next"]=now+2.6
                    for i in range(12):self.projectile(v,i*pi/6+now,"npc",14,530,320,16)
                continue
            if v.get("stun_end",0)>now:continue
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
        return dict(**(dict(orbs=[pt for pt,end in zip(TRAINING_ORBS,self.orbs) if end<=self.now],trap=TRAP) if self.practice else {}),barrels=[[k["x"],k["y"],*k["start"],round(k["land"]-self.now,2)] for k in self.barrels if k["end"]],
                    shadows=[[*p["origin"],round(p["shadow"]-self.now,2)] for p in self.room["players"].values() if p.get("shadow",0)>self.now],
                    units=[[v["id"],v["npc"],round(v["x"]),round(v["y"]),v["hp"],v["cap"],round(v["a"],2),int(bool(v.get("wind")))]
                           for v in self.units if v["hp"]],
                    shots=[[b["id"],b["p"]["id"],b["p"].get("look","npc"),b["slot"],round(b["x"]),round(b["y"]),round(b["a"],3),b["r"],b["speed"]] for b in self.shots],
                    zones=[[z["p"]["id"],z["slot"],round(z["x"]),round(z["y"]),z["r"],round(z["end"]-self.now,2)] for z in self.zones],
                    coins=[[c["x"],c["y"],int(c.get("heal",False))] for c in self.coins if c["at"]<=self.now])
