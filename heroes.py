"""Server-owned combat simulation. Positions are in deck units, clocks in seconds."""
from math import sin, cos, atan2, hypot, ceil, dist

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
             iron=0,flow=0,curse={},last_pos=pos(p),xp_budget=KITS[key][0],
             shots_left=0,barrage=0,fortify=0,mist=0,dance=0,dashes=[],dash_end=0,
             iron_end=0,heat_end=0,flow_end=0,boosted=0,hero_key=key,practice=practice,ram=0,hook_until=0,travel=66)


def cap(p):
    return KITS[p["look"]][0]


def rank(p,slot):
    upgrades={"a":(1,6,11),"q":(1,3,7),"e":(2,4,9),"r":(5,10,12)}
    return sum(p["level"]>=n for n in upgrades[slot])


def spec(p,slot):
    key=p["look"]
    kit=KITS[key]
    n=max(0,rank(p,slot)-1)
    if slot=="a":
        damage=kit[3]+(int(n==2) if key=="rook" else n)
        rate=kit[2]/(1+p["heat"]*(.09 if p["level"]>=8 else .065))
        return damage,rate,kit[4]+(40 if key=="rook" and n else 0)
    damage={"wick":(21+4*n,4+2*n,5+n),"rook":(22+4*n,13+3*n,2+n),
            "hex":(13+3*n,4+n,31+6*n),"pearl":(22+4*n,0,29+6*n)}[key]["qer".index(slot)]
    return damage,kit[5+"qer".index(slot)]-n*(3 if slot=="r" else .6),0


def public(p,now):
    if p.get("hero_key")!=p["look"]:return {}
    left=lambda end:round(max(0,end-now),2)
    return dict(wallet=p["wallet"],xp=int(p["xp"]),cap=cap(p),
                cds=[left(p["cd"].get(s,0)) for s in "aqer"],
                buff=[left(p[k]) for k in ("barrage","fortify","mist","dance")],
                stacks={"rook":p["iron"],"wick":p["heat"],"hex":max((n for n,t in p["curse"].values() if t>now),default=0),
                        "pearl":int(p["flow"])}[p["look"]],boosted=p["shots_left"],
                dash=[left(t) for t in p["dashes"] if t>now],hook=left(p["cd"].get("hook",0)))


def award(room,p,xp,coins=0):
    if p.get("practice"):return
    gap=max(q["level"] for q in room["players"].values())-p["level"]
    p["xp"]=min(XP[-1],p["xp"]+xp*(1+min(.45,max(0,gap-1)*.12)))
    p["wallet"]+=coins
    while p["level"]<12 and p["xp"]>=XP[p["level"]]:
        p["level"]+=1


def credit(room,p,v,lost,now,bounty):
    paid=min(lost,v["xp_budget"])
    v["xp_budget"]-=paid
    award(room,p,paid*.16)
    if v["hp"]<=0:
        bonus=min(4,v["streak"])*6+int(bounty)*12
        award(room,p,35+bonus,18+bonus)
        for pid,t in v.get("helpers",{}).items():
            if pid!=p["id"] and now-t<=5 and pid in room["players"]:
                award(room,room["players"][pid],22,9)


def mitigate(v,amount,now):
    if v["look"]!="rook":return amount
    armor=v["iron"]*(.04 if v["level"]>=8 else .03)+(.19 if v["fortify"]>now else 0)
    v["iron"]=min(4,v["iron"]+1)
    v["iron_end"]=now+2.6
    return max(1,round(amount*(1-armor)))


class Arena:
    def __init__(self,api,room,practice=False):
        self.api,self.room,self.practice=api,room,practice
        self.shots=[]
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

    def blocked(self,x,y,r=5):
        if self.practice:
            return any(self.api.circle_hits(x,y,r,b) for b in self.api.RANGE_COVER)
        return self.api.room_blocked(self.room,x,y,r)

    def push(self,v,a,length,stun=False):
        for _ in range(ceil(length/7)):
            step=min(7,length)
            x,y=v["x"]+step*cos(a),v["y"]+step*sin(a)
            if self.practice and not (56<x<self.api.HUB_W-56 and 56<y<self.api.HUB_H-56):break
            if self.blocked(x,y,20) or (not self.practice and self.api.in_lagoon(x,y,20,"dm")):
                if stun:v["stun_end"]=self.now+.57
                break
            v.update(x=x,y=y)
            length-=step
        if not v.get("npc"):
            v["root"]=max(v.get("stun_end",0),self.now+.105)

    def hit(self,p,v,damage,slot,a):
        now=self.now
        if v["hp"]<=0:return False
        if not v.get("npc") and self.api.blocks_shot(self.room,v,a,damage):return False
        hero=p.get("look")
        if hero=="hex" and slot in ("a","q"):
            stacks,end=p["curse"].get(v["id"],(0,0))
            stacks=stacks+1 if end>now else 1
            if stacks>=3:
                damage+=16 if p["level"]>=8 else 11
                stacks=0
                self.emit("curse",x=v["x"],y=v["y"],id=p["id"])
            p["curse"][v["id"]]=(stacks,now+4)
        if hero=="wick" and slot=="a":
            p.update(heat=min(5,p["heat"]+1),heat_end=now+2.2)
        if hero=="pearl" and slot in UNLOCK and p["alive"] and p["flow"]>=50:
            p.update(flow=0,hp=min(cap(p),p["hp"]+(16 if p["level"]>=8 else 11)))
        if v.get("npc"):
            v["hp"]=max(0,v["hp"]-damage)
            if not v["hp"]:
                v["return_at"]=now+(3 if self.practice else 35 if v["npc"]=="captain" else 23)
                elite=v["npc"]=="captain"
                award(self.room,p,30 if elite else 11,17 if elite else 6)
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
        if not p["alive"] or p.get("root",0)>now or p["wall_end"]>now:return
        if slot not in ("a","q","e","r","dance","dash","hook"):return
        if p["cd"].get(slot,0)>now:return
        if slot=="dash":
            p["dashes"]=[t for t in p["dashes"] if t>now]
            if len(p["dashes"])>=2 or now<p["dash_end"]:return
            p["dashes"].append(max([now]+p["dashes"])+(1.5 if p["level"]>=5 else 2))
            p["dash_end"]=now+.17
            p["dodge"]=True
            return
        if slot=="hook":
            if not self.practice:
                contact=next((d for d in range(8,809,8) if self.blocked(p["x"]+d*cos(a),p["y"]+d*sin(a),7)),None)
                if contact is None:return
                p["hook_until"]=now+contact/1120+.14
            p["cd"]["hook"]=now+(0 if self.practice else 7.5)
            return
        if slot=="dance":
            p["dance"]=now+2.5
            p["cd"][slot]=now+3
            return
        if not rank(p,slot) or p["barrage"]>now:return
        damage,cd,length=spec(p,slot)
        n=rank(p,slot)
        p["cd"][slot]=now+(min(2,cd) if self.practice else cd)
        p.update(a=a,dance=0)
        key=p["look"]
        x,y=pos(p)
        if slot=="a":
            if p["shots_left"]:
                damage+=spec(p,"e")[0]
                p["shots_left"]-=1
            if p["fortify"]>now:damage+=spec(p,"r")[0]
            for i in (range(-2,3) if key=="rook" else (0,)):
                self.projectile(p,a+i*.102,"a",damage,length,dict(wick=980,rook=850,hex=730,pearl=1030)[key],8 if key!="hex" else 13)
        elif slot=="q" and key!="rook":
            self.projectile(p,a,slot,damage,495+n*45,{"wick":810,"hex":660,"pearl":1350}[key],15+n*2)
        elif key=="wick":
            if slot=="e":
                p.update(shots_left=3,dash_end=now+.2,dodge=True)
                self.push(p,a,124+16*n)
            else:p.update(barrage=now+1.55+n*.25,next_fire=now)
        elif key=="rook":
            if slot=="q":
                self.zones.append(dict(p=p,x=x,y=y,r=132+14*n,slot=slot,end=now+.23,next=now+.23,damage=damage))
            elif slot=="e":
                p.update(ram=now+.29,ram_a=a,ram_hits=set(),root=now+.32)
            else:
                p.update(fortify=now+4+n,shield=min(80,p["shield"]+22+10*n))
        elif key=="hex":
            for i in range(0,int(max(0,min(d,470))),8):
                u,v=p["x"]+cos(a)*i,p["y"]+sin(a)*i
                if self.blocked(u,v):break
                x,y=u,v
            self.zones.append(dict(p=p,x=x,y=y,r=(145 if slot=="e" else 205)+n*16,
                                   slot=slot,end=now+(3.4 if slot=="e" else 1.65),next=now+.24,damage=damage))
        elif key=="pearl":
            if slot=="e":p["mist"]=now+.8+n*.24
            else:
                self.projectile(p,a,slot,damage,880+n*120,530,102+20*n)
                p["hp"]=min(cap(p),p["hp"]+13+5*n)
        self.emit("cast",id=p["id"],slot=slot,x=round(x),y=round(y),a=round(a,3),look=key,n=n)

    def advance(self,b,dt):
        p,a,slot=b["p"],b["a"],b["slot"]
        key=p.get("look")
        orb=key=="hex" and slot=="q"
        wave=key=="pearl" and slot=="r"
        piercing=orb or (key=="pearl" and slot!="a")
        if b["back"]:
            a=b["a"]=atan2(p["y"]-b["y"],p["x"]-b["x"])
        travel=min(b["left"],b["speed"]*dt)
        count=max(1,ceil(travel/15))
        for _ in range(count):
            b["x"]+=cos(a)*travel/count
            b["y"]+=sin(a)*travel/count
            b["left"]-=travel/count
            x,y=pos(b)
            if b["back"] and dist(pos(p),(x,y))<21:return False
            if not b["back"] and self.blocked(x,y,5):
                if not self.practice and not p.get("npc"):
                    for i,box in enumerate(self.api.CARGO):
                        if self.api.circle_hits(x,y,5,box):self.api.break_cover(self.room,i,b["damage"],self.now)
                break
            stop=False
            for v in self.targets(p):
                if v["id"] in b["hits"]:continue
                dx,dy=v["x"]-x,v["y"]-y
                if wave:
                    if abs(dx*cos(a)+dy*sin(a))>30 or abs(dy*cos(a)-dx*sin(a))>b["r"]:continue
                elif dx*dx+dy*dy>(19+b["r"])**2:continue
                b["hits"].add(v["id"])
                if self.hit(p,v,b["damage"],slot,a) and wave:self.push(v,a,125)
                if not piercing:
                    stop=True
                    break
            if stop or b["left"]<.01:break
        else:return True
        if orb and not b["back"]:
            b.update(back=True,left=1100,hits=set())
            return True
        if key=="wick" and slot=="q":
            radius=88+rank(p,"q")*18
            self.emit("powder",x=x,y=y,r=radius,id=p["id"])
            for v in self.targets(p):
                if v["id"] not in b["hits"] and dist(pos(v),(x,y))<radius:self.hit(p,v,round(b["damage"]*.72),slot,a)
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
            if s=="r" and not final:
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
            if not self.practice:award(self.room,p,dt*1.22)
            if not p["alive"]:continue
            if not p.get("bot"):p["dodge"]=now<p["dash_end"]
            if now>=p["heat_end"]:p["heat"]=0
            if now>=p["iron_end"]:p["iron"]=0
            distance=dist(p["last_pos"],pos(p))
            if distance>1:
                p["dance"]=0
                p["flow"]=min(100,p["flow"]+min(28,distance)*.16)
                p["flow_end"]=now+.55
            elif now>p["flow_end"]:p["flow"]=max(0,p["flow"]-dt*44)
            p["last_pos"]=pos(p)
            if p["barrage"]>now and p["next_fire"]<=now:
                p["next_fire"]=now+.095
                self.projectile(p,p["a"]+.045*sin(now*21),"r",spec(p,"r")[0],750,1080,9)
            if p.get("ram",0)>now:
                self.push(p,p["ram_a"],dt*940)
                for v in self.targets(p):
                    if v["id"] not in p["ram_hits"] and dist(pos(p),pos(v))<67:
                        p["ram_hits"].add(v["id"])
                        if self.hit(p,v,spec(p,"e")[0],"e",p["ram_a"]):
                            self.push(v,p["ram_a"],110+20*rank(p,"e"),True)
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
        if self.practice:camps=[(1880,430,"dummy"),(2170,550,"dummy"),(2020,697,"dummy")]
        pad=self.room.get("inset",0)
        for x,y,kind in camps:
            if not self.practice and not pad+32<y<self.api.DM_H-pad-32:continue
            for i,k in enumerate([kind] if self.practice else [kind,"crab" if kind!="crab" else "skeleton"]):
                hp={"dummy":120,"skeleton":42,"crab":28,"gunner":36,"captain":94}[k]
                self.units.append(dict(npc=k,id="npc"+str(len(self.units)),x=x+i*64,y=y,home=(x+i*64,y),
                                       hp=hp,base=hp,cap=hp,next=0,a=0,brine=0))
        if not self.practice:
            self.coins=[dict(x=x,y=y,at=0) for x in (185,680,1220,1760,2255)
                        for y in (190,505,1100,1685,2010) if not self.blocked(x,y,25)
                        and not self.api.in_lagoon(x,y,20,"dm")]

    def npcs(self,dt):
        now=self.now
        stage=0 if self.practice else min(4,int((now-self.room["started"])/65))
        for v in self.units:
            if not v["hp"]:
                if now<v["return_at"]:continue
                hp=v["base"]+stage*5
                v.update(x=v["home"][0],y=v["home"][1],hp=hp,cap=hp,wind=0)
            if self.practice:
                v["x"]=v["home"][0]+95*sin(now*1.3+v["home"][1])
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
                    if not self.blocked(u,w,14) and not self.api.in_lagoon(u,w,14,"dm"):
                        v.update(x=u,y=w)
                        break

    def snapshot(self):
        return dict(units=[[v["id"],v["npc"],round(v["x"]),round(v["y"]),v["hp"],v["cap"],round(v["a"],2),int(bool(v.get("wind")))]
                           for v in self.units if v["hp"]],
                    shots=[[b["id"],b["p"]["id"],b["p"].get("look","npc"),b["slot"],round(b["x"]),round(b["y"]),round(b["a"],3),b["r"],b["speed"]] for b in self.shots],
                    zones=[[z["p"]["id"],z["slot"],round(z["x"]),round(z["y"]),z["r"],round(z["end"]-self.now,2)] for z in self.zones],
                    coins=[[c["x"],c["y"]] for c in self.coins if c["at"]<=self.now])
