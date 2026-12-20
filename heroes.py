"""Server-owned combat simulation. Positions are in deck units, clocks in seconds."""
from math import pi, sin, cos, atan2, hypot, ceil, dist

# HP, weapon sprite, basic interval, damage, effective range, Q/E/R cooldown
KITS = {
    "wick": (112,"pistol",.30,8,710,6,10,38),
    "rook": (136,"shell",.74,4,346,7,11,45),
    "hex": (110,"arc",.49,10,600,7,12,43),
    "pearl": (122,"ak",.34,9,668,6,11,40),
}
UNLOCK = dict(q=1,e=2,r=5)
XP = (0,60,130,210,300,400,510,630,760,900,1050,1210)


def pos(p):
    return p["x"],p["y"]


def reset(p, practice=False):
    key=p["look"]
    p.update(xp=XP[-1] if practice else 0,level=12 if practice else 1,
             wallet=0,kit={},armed=KITS[key][1],hp=KITS[key][0],cd={},heat=0,
             iron=0,curse={},last_pos=pos(p),xp_budget=KITS[key][0],
             shadow=0,steps=0,combo_end=0,barrage=0,air=0,dance=0,dashes=[],dash_end=0,
             iron_end=0,heat_end=0,hero_key=key,practice=practice,ram=0,hook_until=0,travel=66)


def cap(p):
    return KITS[p["look"]][0]


def rank(p,slot):
    upgrades={"a":(1,6,11),"q":(1,3,7),"e":(2,4,9),"r":(5,10,12)}
    if p.get("harbor"):upgrades={"a":(1,),"q":(1,3),"e":(2,5),"r":(4,6)}
    return sum(p["level"]>=n for n in upgrades[slot])


def spec(p,slot):
    key=p["look"]
    kit=KITS[key]
    n=max(0,rank(p,slot)-1)
    if slot=="a":
        damage=kit[3]+(int(n==2) if key=="rook" else n)
        rate=(.65 if p.get("harbor") else kit[2])/(1+p["heat"]*(.09 if p["level"]>=8 else .065))
        return damage,rate,kit[4]+(40 if key=="rook" and n else 0)
    damage={"wick":(21+4*n,30+5*n,5+n),"rook":(22+4*n,13+3*n,32+6*n),
            "hex":(13+3*n,4+n,31+6*n),"pearl":(12+2*n,0,16+3*n)}[key]["qer".index(slot)]
    return damage,kit[5+"qer".index(slot)]-n*(3 if slot=="r" else .6),0


def public(p,now):
    if p.get("hero_key")!=p["look"]:return {}
    left=lambda end:round(max(0,end-now),2)
    cds=[left(p["cd"].get(s,0)) for s in "aqer"]
    steps=p["steps"] if now<p["combo_end"] else 0
    if now<p["shadow"]:cds[2]=0
    if steps:cds[3]=0
    return dict(harbor=p.get("harbor",False),steps=steps,window=left(p["combo_end"]),wallet=p["wallet"],xp=int(p["xp"]),cap=cap(p),
                cds=cds,
                buff=[left(p[k]) for k in ("barrage","air","shadow","dance")],
                stacks={"rook":p["iron"],"wick":p["heat"],"hex":max((n for n,t in p["curse"].values() if t>now),default=0),
                        "pearl":35}[p["look"]],
                dash=[left(t) for t in p["dashes"] if t>now],hook=left(p["cd"].get("hook",0)))


def award(room,p,xp,coins=0):
    if p.get("practice"):return
    gap=max(q["level"] for q in room["players"].values())-p["level"]
    limit=6 if p.get("harbor") else 12
    p["xp"]=min(XP[limit-1],p["xp"]+xp*(1+min(.45,max(0,gap-1)*.12)))
    p["wallet"]+=coins
    while p["level"]<limit and p["xp"]>=XP[p["level"]]:
        p["level"]+=1


def credit(room,p,v,lost,now,bounty):
    paid=min(lost,v["xp_budget"])
    v["xp_budget"]-=paid
    award(room,p,paid*.16)
    if v["hp"]<=0:
        bonus=min(4,v["streak"])*6+int(bounty)*12
        award(room,p,35+bonus,0 if p.get("harbor") else 18+bonus)
        for pid,t in v.get("helpers",{}).items():
            if pid!=p["id"] and now-t<=5 and pid in room["players"]:
                award(room,room["players"][pid],22,0 if p.get("harbor") else 9)


def mitigate(v,amount,now):
    if v["look"]!="rook":return amount
    armor=v["iron"]*(.04 if v["level"]>=8 else .03)
    v["iron"]=min(4,v["iron"]+1)
    v["iron_end"]=now+2.6
    return max(1,round(amount*(1-armor)))


class Arena:
    def __init__(self,api,room,practice=False):
        self.api,self.room,self.practice=api,room,practice
        self.port=room.get("portgame")
        self.shots=[]
        self.barrels=[]
        self.zones=[]
        self.units=[]
        self.coins=[]
        self.seq=0
        self.now=api.combat_time(room)
        for p in room["players"].values():reset(p,practice)
        self.populate()

    def emit(self,kind,**data):
        self.api.broadcast(self.room,dict(t="hero",kind=kind,**data))

    def targets(self,p):
        if not self.practice:
            for v in self.room["players"].values():
                if v is not p and v["alive"] and v["safe"]<=self.now and not v["dodge"]:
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
        if not v.get("npc") and self.api.blocks_shot(self.room,v,a,damage):return False
        hero=p.get("look")
        if hero=="hex":
            stacks,end=p["curse"].get(v["id"],(0,0))
            stacks=stacks+1 if end>now else 1
            if stacks>=3:
                damage+=16 if p["level"]>=8 else 11
                stacks=0
                self.emit("curse",x=v["x"],y=v["y"],id=p["id"])
            p["curse"][v["id"]]=(stacks,now+4)
        if hero=="wick":
            p.update(heat=min(5,p["heat"]+1),heat_end=now+2.2)
        if hero=="pearl" and v["hp"]<.35*(v["cap"] if v.get("npc") else cap(v)):
            damage=round(damage*(1.45 if p["level"]>=8 else 1.3))
        if v.get("npc"):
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
                               left=length,speed=speed*.78 if self.port else speed,r=radius,hits=set(),back=False))

    def cast(self,p,slot,a,d=300):
        now=self.now
        if not p["alive"] or p.get("root",0)>now or p["wall_end"]>now:return
        if slot not in ("a","q","e","r","dance","dash","hook"):return
        recall=slot=="e" and now<p["shadow"]
        repeat=slot=="r" and p["steps"] and now<p["combo_end"]
        if not (recall or repeat) and p["cd"].get(slot,0)>now:return
        if slot=="dash":
            p["dashes"]=[t for t in p["dashes"] if t>now]
            if len(p["dashes"])>=(1 if self.port else 2) or now<p["dash_end"]:return
            p["dashes"].append(max([now]+p["dashes"])+(5 if self.port else 1.5 if p["level"]>=5 else 2))
            p["dash_end"]=now+.17
            p["dodge"]=True
            return
        if slot=="hook":
            if self.port:
                water=False
                for length in range(8,781,8):
                    x,y=p["x"]+length*cos(a),p["y"]+length*sin(a)
                    if self.blocked(x,y,6):return
                    if not self.api.harbor.dry(x,y):water=True
                    elif water and self.api.harbor.walk(x,y):
                        p.update(x=x,y=y,root=now+.2)
                        break
                else:return
                if not water:return
            elif not self.practice:
                contact=next((d for d in range(8,809,8) if self.blocked(p["x"]+d*cos(a),p["y"]+d*sin(a),7)),None)
                if contact is None:return
                p["hook_until"]=now+contact/1120+.14
            p["cd"]["hook"]=now+(0 if self.practice else 7 if self.port else 7.5)
            return
        if slot=="dance":
            p["dance"]=now+2.5
            p["cd"][slot]=now+3
            return
        if not rank(p,slot) or p["barrage"]>now:return
        damage,cd,length=spec(p,slot)
        n=rank(p,slot)
        if not (recall or repeat):
            cooldown=min(2,cd) if self.practice else cd
            if slot=="r" and p["look"]=="pearl":cooldown=max(5.1,cooldown)
            p["cd"][slot]=now+cooldown
        p.update(a=a,dance=0)
        key=p["look"]
        x,y=pos(p)
        if slot=="a":
            for i in (range(-2,3) if key=="rook" else (0,)):
                self.projectile(p,a+i*.102,"a",damage,length,dict(wick=980,rook=850,hex=730,pearl=1030)[key],8 if key!="hex" else 13)
        elif slot=="q":
            if key=="pearl":
                paired=set()
                for side in (-1,1):
                    self.projectile(p,a-side*.11,slot,damage,615,1170,10)
                    self.shots[-1].update(x=x-side*31*sin(a),y=y+side*31*cos(a),paired=paired)
            else:
                self.projectile(p,a,slot,damage,1300 if key=="wick" else 495+n*45,
                                {"wick":980,"hex":660,"rook":845}[key],10 if key=="wick" else 18)
                self.shots[-1]["bounces"]=n+1 if key=="wick" else 0
        elif key=="wick":
            if slot=="e":
                for i in range(8,int(min(460,max(56,d)))+1,8):
                    u,v=p["x"]+cos(a)*i,p["y"]+sin(a)*i
                    if (self.practice and not (32<u<self.api.HUB_W-32 and 32<v<self.api.HUB_H-32)) or self.blocked(u,v,19) or (not self.practice and self.water(u,v,19)):break
                    x,y=u,v
                self.barrels.append(dict(p=p,x=x,y=y,start=pos(p),land=now+.28,end=now+12,damage=damage,r=136+n*14))
            else:p.update(barrage=now+1.55+n*.25,next_fire=now)
        elif key=="rook":
            if slot=="e":
                p.update(ram=now+.29,ram_a=a,ram_hits=set(),root=now+.32)
            else:
                self.zones.append(dict(p=p,x=x,y=y,r=235+25*n,slot="slam",end=now+.38,next=now+.38,damage=damage))
        elif key=="hex":
            for i in range(0,int(max(0,min(d,470))),8):
                u,v=p["x"]+cos(a)*i,p["y"]+sin(a)*i
                if self.blocked(u,v):break
                x,y=u,v
            self.zones.append(dict(p=p,x=x,y=y,r=(145 if slot=="e" else 205)+n*16,
                                   slot=slot,end=now+(3.4 if slot=="e" else 1.65),next=now+.24,damage=damage))
        elif key=="pearl":
            if recall:
                p.update(x=p["origin"][0],y=p["origin"][1],shadow=0,root=now+.15)
            else:
                if slot=="e":p.update(origin=(x,y),shadow=now+2)
                elif repeat:p["steps"]-=1
                else:p.update(steps=2,combo_end=now+5)
                length=210+20*n if slot=="e" else 255
                p.update(ram=now+.16,ram_a=a,ram_hits=set(),root=now+.21,
                         dash_end=now+.16,dodge=True,move_slot=slot,remaining=length)
        self.emit("cast",id=p["id"],slot=slot,x=round(x),y=round(y),a=round(a,3),look=key,n=n)

    def advance(self,b,dt):
        p,a,slot=b["p"],b["a"],b["slot"]
        key=p.get("look")
        orb=key=="hex" and slot=="q"
        piercing=orb or (key=="pearl" and slot=="q")
        if b["back"]:
            a=b["a"]=atan2(p["y"]-b["y"],p["x"]-b["x"])
        travel=min(b["left"],b["speed"]*dt)
        count=max(1,ceil(travel/15))
        for _ in range(count):
            ox,oy=pos(b)
            b["x"]+=cos(a)*travel/count
            b["y"]+=sin(a)*travel/count
            b["left"]-=travel/count
            x,y=pos(b)
            if b["back"] and dist(pos(p),(x,y))<21:return False
            if not b["back"] and self.blocked(x,y,5):
                if not self.port and not self.practice and not p.get("npc"):
                    for i,box in enumerate(self.api.CARGO):
                        if self.api.circle_hits(x,y,5,box):self.api.break_cover(self.room,i,b["damage"],self.now)
                if b.get("bounces",0) and b["left"]>.01:
                    bx=self.blocked(x,oy,5)
                    by=self.blocked(ox,y,5)
                    a=pi-a if bx and not by else -a if by and not bx else a+pi
                    b.update(x=ox,y=oy,a=a,bounces=b["bounces"]-1)
                    self.emit("spark",x=x,y=y,id=p["id"],r=27)
                    continue
                break
            for keg in self.barrels:
                if keg["land"]<=self.now<keg["end"] and dist((x,y),pos(keg))<19+b["r"]:
                    keg["end"]=0
                    owner=keg["p"]
                    self.emit("powder",x=keg["x"],y=keg["y"],r=keg["r"],id=owner["id"])
                    for target in self.targets(owner):
                        if dist(pos(target),pos(keg))<keg["r"]:
                            self.hit(owner,target,keg["damage"],"e",atan2(target["y"]-keg["y"],target["x"]-keg["x"]))
                    return False
            stop=False
            for v in self.targets(p):
                if v["id"] in b["hits"]:continue
                dx,dy=v["x"]-x,v["y"]-y
                if dx*dx+dy*dy>(19+b["r"])**2:continue
                b["hits"].add(v["id"])
                damage=b["damage"]
                if "paired" in b and v["id"] in b["paired"]:damage+=10
                if self.hit(p,v,damage,slot,a):
                    if "paired" in b:b["paired"].add(v["id"])
                    if key=="rook" and slot=="q":
                        self.push(v,atan2(p["y"]-v["y"],p["x"]-v["x"]),max(0,dist(pos(p),pos(v))-48))
                if not piercing:
                    stop=True
                    break
            if stop or b["left"]<.01:break
        else:return True
        if orb and not b["back"]:
            b.update(back=True,left=1100,hits=set())
            return True
        return False

    def update_zone(self,z,dt):
        p,s=z["p"],z["slot"]
        final=self.now>=z["end"]
        if self.now<z["next"] and not final:return True
        z["next"]=self.now+.48
        for v in self.targets(p):
            d=dist(pos(v),pos(z))
            if d>z["r"]:continue
            a=atan2(v["y"]-z["y"],v["x"]-z["x"])
            if s=="slam":
                if self.hit(p,v,z["damage"],"r",a) and v["hp"]>0:
                    v.update(air=self.now+.75,root=self.now+.75,stun_end=self.now+.75,ram=0)
            elif s=="r" and not final:
                if d>20:self.push(v,a+3.14159,min(d-20,dt*164))
                z["next"]=self.now
            elif self.hit(p,v,z["damage"],s,a) and s!="r":
                v["brine"]=self.now+(1.65 if s=="q" else .68)
        if s=="r":z["next"]=self.now
        if final:self.emit("eruption",x=z["x"],y=z["y"],id=p["id"],r=z["r"],slot=s)
        return not final

    def tick(self,dt,now):
        self.now=now
        for p in self.room["players"].values():
            if p.get("hero_key")!=p["look"] or p.get("practice")!=self.practice:reset(p,self.practice)
            if not self.practice and not self.port:award(self.room,p,dt*1.22)
            if not p["alive"]:continue
            if not p.get("bot") or p["look"]=="pearl":p["dodge"]=now<p["dash_end"]
            if now>=p["heat_end"]:p["heat"]=0
            if now>=p["iron_end"]:p["iron"]=0
            if p["barrage"]>now and p["next_fire"]<=now:
                p["next_fire"]=now+.095
                self.projectile(p,p["a"]+.045*sin(now*21),"r",spec(p,"r")[0],750,1080,9)
            if p.get("ram",0)>now or (p["look"]=="pearl" and p.get("ram") and p.get("remaining",0)>0):
                if p["look"]=="pearl":
                    stride=min(p["remaining"],dt*1750) if now<p["ram"] else p["remaining"]
                    for _ in range(ceil(stride/12)):
                        step=min(stride,12)
                        self.push(p,p["ram_a"],step)
                        stride-=step
                        p["remaining"]-=step
                        if p["move_slot"]=="r":
                            for v in self.targets(p):
                                if v["id"] not in p["ram_hits"] and dist(pos(p),pos(v))<52:
                                    p["ram_hits"].add(v["id"])
                                    self.hit(p,v,spec(p,"r")[0],"r",p["ram_a"])
                    if p["remaining"]<.001:p["ram"]=0
                    continue
                self.push(p,p["ram_a"],dt*940)
                for v in self.targets(p):
                    if v["id"] not in p["ram_hits"] and dist(pos(p),pos(v))<67:
                        p["ram_hits"].add(v["id"])
                        if self.hit(p,v,spec(p,"e")[0],"e",p["ram_a"]):
                            self.push(v,p["ram_a"],110+20*rank(p,"e"),True)
        self.barrels=[k for k in self.barrels if k["end"]>now and k["p"]["id"] in self.room["players"]]
        self.npcs(dt)
        self.shots=[b for b in self.shots if b["p"].get("npc") or b["p"]["id"] in self.room["players"]]
        self.shots=[b for b in self.shots if self.advance(b,dt)]
        self.zones=[z for z in self.zones if z["p"]["id"] in self.room["players"] and self.update_zone(z,dt)]
        for coin in self.coins:
            if coin["at"]>now:continue
            for p in self.room["players"].values():
                if p["alive"] and dist(pos(coin),pos(p))<56:
                    award(self.room,p,0,4)
                    self.emit("coin",id=p["id"],x=coin["x"],y=coin["y"])
                    coin["at"]=now+18
                    break

    def populate(self):
        camps=[(334,554,"skeleton"),(2030,540,"gunner"),(415,1690,"crab"),
               (2050,1750,"captain"),(1210,1980,"gunner"),(1230,235,"skeleton")]
        if self.port:
            for point,k in self.api.harbor.CAMPS:
                hp={"crab":40,"captain":90,"gunner":36,"skeleton":42}[k]
                self.units.append(dict(id="npc"+str(len(self.units)),npc=k,x=point[0],y=point[1],home=point,hp=hp,cap=hp,base=hp,next=0,a=0,brine=0))
            return
        if self.practice:camps=[(1880,430,"dummy"),(2170,550,"dummy"),(2020,697,"dummy")]
        for x,y,kind in camps:
            for i,k in enumerate([kind] if self.practice else [kind,"crab" if kind!="crab" else "skeleton"]):
                hp={"dummy":120,"skeleton":42,"crab":28,"gunner":36,"captain":94}[k]
                self.units.append(dict(npc=k,id="npc"+str(len(self.units)),x=x+i*64,y=y,home=(x+i*64,y),
                                       hp=hp,base=hp,cap=hp,next=0,a=0,brine=0))
        if not self.practice:
            self.coins=[dict(x=x,y=y,at=0) for x in (185,680,1220,1760,2255)
                        for y in (190,505,1100,1685,2010) if not self.blocked(x,y,25)
                        and not self.water(x,y,20)]

    def npcs(self,dt):
        now=self.now
        stage=self.port.stage if self.port else 0 if self.practice else min(4,int((now-self.room["started"])/65))
        for v in self.units:
            if not v["hp"]:
                if now<v["return_at"]:continue
                hp=v["base"]+stage*5
                v.update(x=v["home"][0],y=v["home"][1],hp=hp,cap=hp,wind=0)
            if self.practice:
                v["x"]=v["home"][0]+95*sin(now*1.3+v["home"][1])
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
        return dict(barrels=[[k["x"],k["y"],*k["start"],round(k["land"]-self.now,2)] for k in self.barrels if k["end"]],
                    shadows=[[*p["origin"],round(p["shadow"]-self.now,2)] for p in self.room["players"].values() if p.get("shadow",0)>self.now],
                    units=[[v["id"],v["npc"],round(v["x"]),round(v["y"]),v["hp"],v["cap"],round(v["a"],2),int(bool(v.get("wind")))]
                           for v in self.units if v["hp"]],
                    shots=[[b["id"],b["p"]["id"],b["p"].get("look","npc"),b["slot"],round(b["x"]),round(b["y"]),round(b["a"],3),b["r"],b["speed"]] for b in self.shots],
                    zones=[[z["p"]["id"],z["slot"],round(z["x"]),round(z["y"]),z["r"],round(z["end"]-self.now,2)] for z in self.zones],
                    coins=[[c["x"],c["y"]] for c in self.coins if c["at"]<=self.now])
