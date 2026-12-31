"""Shared arena skill simulation. All coordinates and damage are server-owned."""
import json
import hitboxes, combat
from math import atan2, cos, sin, dist, pi, ceil
from pathlib import Path

KITS=json.loads(Path(__file__).with_name("js").joinpath("skillbook.js").read_text(encoding="utf8").split("=",1)[1].strip().rstrip(";"))

def skill(key,slot):
    if slot in ("q","e","r"):return KITS[key]["qer".index(slot)]
    if slot=="move" and len(KITS[key])==4:return KITS[key][3]

def xy(p):return p["x"],p["y"]
def point(o,a,d):return o[0]+cos(a)*d,o[1]+sin(a)*d
def angle(o,t):return atan2(t[1]-o[1],t[0]-o[0])
def clamp(d,r):return min(max(0,d),r)
def along(o,a,t):return (t[0]-o[0])*cos(a)+(t[1]-o[1])*sin(a)
def line(o,a,d,t):return dist(t,point(o,a,clamp(along(o,a,t),d)))

def stop(v,now,duration,*,air=False,lift_hitbox=True,cap=combat.CC["maxStun"]):
    end=combat.stun(v,now,duration,cap=cap)
    v.update(dodge=False,dash_end=0,hook_until=0,rope=None)
    until=min(now+duration,end)
    if air:v.update(air=until,air_duration=until-now,lift_hitbox=lift_hitbox)
    return until

def freeze(v,now,duration):
    v["frozen"]=stop(v,now,duration)

def cast_again(p,slot):
    return next((b for b in p.get("recasts",[]) if b["button"]==slot and b["left"]>0),None)

class Magic:
    def __init__(self,sim):
        self.sim=sim
        self.effects=[]
        self.walls=[]
        self.links=[]
        self.serial=0

    @property
    def now(self):return self.sim.now

    def fx(self,p,kind,o,a,d,r,delay,**data):
        self.serial+=1
        z=dict(p=p,kind=kind,o=o,a=a,d=d,r=r,end=self.now+delay,delay=delay,id=self.serial,**data)
        z["key"]=p["look"]
        self.effects.append(z)
        return z

    def each(self,p):
        return list(self.sim.targets(p))

    def strike(self,p,v,n,a,*,critical=False,contact=None):
        return self.sim.hit(p,v,int(n),"magic",a,critical=critical,contact=contact)

    def bind(self,p,targets,group=None):
        if group is None:
            group=dict(p=p,targets=[],end=self.now+4)
            self.links.append(group)
        for v in targets:
            if all(t is not v for t in group["targets"]):group["targets"].append(v)
        group["end"]=self.now+4
        return group

    def echo(self,p,v,damage,a,slot):
        if slot=="shared":return
        for z in self.effects:
            if z["kind"]=="repeat" and v["id"] in z["stored"]:
                z["stored"][v["id"]]+=damage
        done=set()
        for link in self.links:
            if link["end"]<=self.now or not any(t is v for t in link["targets"]):continue
            for t in link["targets"]:
                if t is not v and t["id"] not in done and t["hp"]>0 and t is not p:
                    done.add(t["id"])
                    self.sim.hit(p,t,damage,"shared",a)

    def wall(self,o,r=0,mirror=False):
        for z in self.walls:
            if (z["kind"]=="mirror")!=mirror:continue
            if mirror:
                if line(point(z["o"],z["a"]-pi/2,170),z["a"]+pi/2,340,o)<=r+4:return z
            elif any(dist(o,k)<r+21 for k in z["stones"]):return z

    def crossed(self,o,t,r):
        if not self.walls:return False
        a=angle(o,t)
        return any(self.wall(point(o,a,d),r) for d in range(0,ceil(dist(o,t))+1,6)) or bool(self.wall(t,r))

    def solid(self,o,r=4):
        return self.sim.blocked(*o,r) or (not self.sim.practice and self.sim.water(*o,r))

    def displace(self,v,a,d):
        o=xy(v)
        self.sim.push(v,a,d)
        v["root"]=max(v.get("root",0),self.now+.13)
        return dist(o,xy(v))

    def build(self,p,o,a,ring):
        radius=149 if ring else 211
        center=o if ring else point(o,a,-radius)
        angles=[a+k*pi/12 for k in range(24)] if ring else [a+k*.157 for k in range(-5,6)]
        stones=[point(center,t,radius) for t in angles]
        z=self.fx(p,"prison" if ring else "crystal",o,a,0,radius,1.2 if ring else 4,stones=stones)
        for v in [*self.sim.room["players"].values(),*self.sim.units]:
            if not v["hp"] or min(dist(xy(v),k) for k in stones)>42:continue
            side=angle(center,xy(v))
            sign=1 if dist(center,xy(v))>=radius else -1
            for s in (sign,-sign):
                goal=point(center,side,radius+s*47)
                if not self.solid(goal,20):
                    self.displace(v,angle(xy(v),goal),dist(xy(v),goal))
                    break
        z["stones"]=[k for k in stones if not any(v["hp"] and dist(xy(v),k)<41 for v in [*self.sim.room["players"].values(),*self.sim.units])]
        self.walls.append(z)

    def fire(self,p,kind,a,n,d,speed,r,**data):
        self.sim.projectile(p,a,kind,n,d,speed,r)
        b=self.sim.shots[-1]
        b.update(**data)
        return b

    def burst(self,p,o,a,count,step,n,kind="hail"):
        for j in range(count):
            u,v=o
            self.fire(p,kind,a+(j-(count-1)/2)*step,n,525,930,7,x=u,y=v)

    def mirror(self,b):
        if b.get("split"):return
        b.update(split=True,speed=b["speed"]*1.35)
        for delta in (-.26,.26):
            self.sim.seq+=1
            self.sim.shots.append(dict(b,id=self.sim.seq,a=b["a"]+delta,hits=set(b["hits"])))

    def detonate(self,b):
        p,o=b["p"],xy(b)
        b["left"]=0
        if b["slot"]=="orb":
            self.area(p,o,159,18,pull=True)
        elif not self.solid(o,20):
            p.update(x=o[0],y=o[1],root=self.now+.14,hook_until=0,dash_end=0)
            self.area(p,o,115,31,critical="frozen")

    def area(self,p,o,r,n,pull=False,critical=None,stun=0):
        self.fx(p,"burst",o,0,0,r,.32)
        for v in self.each(p):
            d=dist(o,xy(v))
            if d>r+16:continue
            a=angle(o,xy(v))
            crit=d<46 if critical=="center" else critical and v.get(critical,0)>self.now
            if not self.strike(p,v,n*(2 if crit else 1),a,critical=bool(crit)):continue
            if combat.stun_immune(v,self.now):continue
            if pull:self.displace(v,a+pi,d*.93)
            if stun or (crit and critical=="center"):stop(v,self.now,stun or .75)

    def cast(self,p,slot,a,d,drag):
        key=p["look"]
        o=xy(p)
        target=point(o,a,clamp(d,580))
        if slot=="move":
            if key in combat.STORM_MAGES:p["flight_end"]=self.now+2
            elif key=="astra":p.update(storm_end=self.now+2,flight_origin=o)
            elif key=="ember":p["storm_end"]=self.now+2
            elif key=="jet":p["storm_end"]=self.now+1
            elif key=="tick":
                p.update(rewind=(a,self.now,0,tuple(p["timeline"])),root=self.now+.42,rope=None,hook_until=0,dash_end=0,dodge=False)
                self.sim.rewind(p)
            elif key=="pearl":p.update(origin=o,shadow=self.now+5,hidden=self.now+3)
            else:
                travel=self.displace(p,a,232)
                self.fx(p,"cut",o,a,travel,25,.25)
            return
        if slot=="q":
            if key=="hex":
                b=self.fire(p,"orb",a,0,710,325,15,button=slot)
                p["recasts"]=[b]
            elif key in combat.STORM_MAGES:self.fire(p,"gale",a,combat.spec(p,"q")[0],combat.spec(p,"q")[2],*combat.SHOTS["gale"])
            elif key=="rook":self.fire(p,"harpoon",a,21,735,1030,8)
            elif key=="riptide":
                self.fx(p,"kick",o,a,175,0,.24)
                for v in self.each(p):
                    if dist(o,xy(v))<=180 and along(o,a,xy(v))>=dist(o,xy(v))*.64 and self.sim.api.clear_shot(self.sim.room,o,xy(v)):
                        if self.strike(p,v,21,a):self.fx(p,"launch",xy(v),a,285,22,.27,v=v,hits=set())
            elif key=="tick":self.fx(p,"dome",target,a,min(580,d),132,.8)
            elif key=="pearl":self.fire(p,"pulse",a,22,675,650,80,direction=drag)
            elif key=="brine":self.build(p,target,a,False)
            elif key=="echo":self.fire(p,"spear",a,22,780,1160,9)
            return
        if slot=="e":
            if key=="hex":self.beam(p,o,a,840,11,"needle")
            elif key in combat.STORM_MAGES:
                length=self.displace(p,a,375*(1.3 if p.pop("extended",False) else 1))
                self.fx(p,"cut",o,a,length,26,.24)
                for v in self.each(p):
                    if line(o,a,length,xy(v))<42 and self.strike(p,v,31,a) and v.get("air",0)>self.now:
                        p["extended"]=True
                        p["cd"]["e"]=0
            elif key=="rook":self.fire(p,"ruby",a,26,1510,705,11,bounces=0)
            elif key=="riptide":
                stop(p,self.now,.4,air=True)
                self.fx(p,"dive",target,a,min(d,580),116,.4)
            elif key=="tick":
                b=self.fire(p,"knife",a,16,700,600,9,button=slot)
                p["recasts"]=[b]
            elif key=="pearl":self.beam(p,o,a,785,14,"prism")
            elif key=="brine":self.burst(p,o,a,5,.13,11,"shard")
            elif key=="echo":self.burst(p,o,a,7,.103,9,"voidball")
            elif key=="jet":self.fire(p,"venom",a,30,710,940,13)
            elif key=="astra":
                self.sim.zones.append(dict(p=p,x=o[0],y=o[1],slot="wave",a=a,r=120,end=self.now+.9,at=self.now,hits=set(),lanes=32767))
            return
        if key=="hex":self.fx(p,"rift",point(target,drag,-240),drag,480,108,.6)
        elif key in combat.STORM_MAGES:self.fx(p,"cross",target,pi/4,295,49,.46)
        elif key=="rook":self.fire(p,"tide",a,32,925,510,147,link=self.bind(p,[]))
        elif key=="riptide":
            stop(p,self.now,.4)
            self.fx(p,"charge",o,a,2800,60,.4)
        elif key=="tick":self.fx(p,"chrono",o,a,1580,80,.54)
        elif key=="pearl":self.walls.append(self.fx(p,"mirror",target,a,0,170,4))
        elif key=="brine":self.fx(p,"hammer",target,a,min(d,580),149,.38)
        elif key=="echo":self.fx(p,"omega",o,a,11000,59,.7)
        elif key=="astra":self.fx(p,"quake",target,a,0,185,.42)
        elif key=="jet":
            for j in range(3):self.fx(p,"stars",o,a+.06*j,520,0,.02+.24*j)
        else:
            for j in range(3):self.fx(p,"flame" if key=="wick" else "mine",point(target,a,(j-1)*126),a,0,128,.42+j*.23)

    def beam(self,p,o,a,d,r,kind):
        split=False
        for n in range(4,d+1,4):
            q=point(o,a,n)
            if self.sim.blocked(*q,3) or self.wall(q,3,True):
                split=True
                d=n-4
                break
        self.fx(p,kind,o,a,d,r,.25)
        victims=sorted(self.each(p),key=lambda v:along(o,a,xy(v)))
        damage=28 if kind!="ray" else 19
        for v in victims:
            if line(o,a,d,xy(v))<=r+18 and self.strike(p,v,damage,a) and kind=="needle":
                damage*=1.5
        if split and kind=="prism":
            end=point(o,a,max(0,d-8))
            normal=angle(q,end)
            if self.wall(q,3,True):normal=self.wall(q,3,True)["a"]+pi
            elif self.sim.blocked(q[0],end[1],3):normal=pi if cos(a)>0 else 0
            else:normal=-pi/2 if sin(a)>0 else pi/2
            for b in (-pi/4,0,pi/4):self.beam(p,end,normal+b,460,10,"ray")

    def advance(self,b,dt):
        p,k=b["p"],b["slot"]
        if b["left"]<=0:return False
        targets=self.each(p) if k!="orb" else []
        length=min(b["speed"]*dt,b["left"])
        steps=max(1,ceil(length/7))
        for _ in range(steps):
            o,a=xy(b),b["a"]
            t=point(o,a,length/steps)
            b["left"]-=length/steps
            mirror=self.wall(t,4,True)
            if mirror:self.mirror(b)
            wall=self.wall(t,5)
            if wall or self.solid(t):
                if k=="ruby" and b["bounces"]<3:
                    b.update(a=pi-a if self.solid((t[0],o[1])) else -a,bounces=b["bounces"]+1,
                             speed=b["speed"]*1.23,damage=round(b["damage"]*1.32))
                    self.fx(p,"burst",o,0,0,41,.19)
                    continue
                if k=="shard" and wall and wall["kind"]=="crystal":
                    self.walls.remove(wall)
                    self.effects.remove(wall)
                    self.burst(p,t,a,15,.086,10)
                    self.fx(p,"burst",t,0,0,112,.28)
                if k=="orb":self.detonate(b)
                b["left"]=0
                return False
            b.update(x=t[0],y=t[1])
            if k=="orb":continue
            for v in targets:
                if v["hp"]<=0 or v["id"] in b["hits"]:continue
                contact=None
                if k in ("tide","pulse"):
                    if abs(along(t,a,xy(v)))>34 or abs(along(t,a+pi/2,xy(v)))>b["r"]+18:continue
                else:
                    shape=hitboxes.frame(v,self.now)
                    dx,dy=o[0]-v["x"],o[1]-v["y"]
                    vx,vy=t[0]-o[0],t[1]-o[1]
                    u=hitboxes.sweep(shape,dx,dy,vx,vy,b["r"])
                    if u is None:continue
                    contact=hitboxes.surface_point(shape,dx+u*vx,dy+u*vy)
                b["hits"].add(v["id"])
                if not self.strike(p,v,b["damage"],a,contact=contact):continue
                if k=="gale" and combat.control(v,self.now,combat.CC["gale"]):
                    stop(v,self.now,combat.CC["gale"],air=True,lift_hitbox=False)
                if k=="venom":v["brine"]=self.now+2
                if k=="pulse":self.displace(v,b["direction"],205)
                if k=="tide":self.bind(p,[v],b["link"])
                if k=="harpoon":
                    second=min((q for q in self.each(p) if q is not v and dist(xy(q),xy(v))<310),
                               key=lambda q:dist(xy(q),xy(v)),default=None)
                    if second:self.bind(p,[v,second])
                if k=="spear" and not combat.stun_immune(v,self.now) and self.displace(v,a,316)<314:
                    v["pin"]=stop(v,self.now,1.5)
                if k not in ("gale","venom","pulse","tide","knife"):
                    b["left"]=0
                    return False
        if b["left"]<.01:
            if k=="orb":self.detonate(b)
            b["left"]=0
            return False
        return True

    def rush(self,z,dt):
        p,a=z["p"],z["a"]
        launch=z["kind"]=="launch"
        actor=z.get("v",p)
        if not actor["hp"]:return True
        o=xy(actor)
        reach=min(z["d"],dt*(1060 if launch else 3400))
        length=self.displace(actor,a,reach)
        z["o"]=xy(actor)
        z["d"]-=length
        for v in self.each(p):
            if v is actor or v["id"] in z["hits"]:continue
            if line(o,a,length,xy(v))<z["r"]+21:
                z["hits"].add(v["id"])
                if launch:
                    if not combat.stun_immune(v,self.now):stop(v,self.now,.75,air=True,lift_hitbox=False)
                    self.strike(p,v,20,a)
                elif not combat.stun_immune(v,self.now):z["carried"].append(v)
        for v in z.get("carried",[]):
            if v["hp"]:
                v.update(x=actor["x"],y=actor["y"])
                stop(v,self.now,.14)
        if length<reach-.1 or z["d"]<.1 or self.now>=z["end"]:
            if not launch:self.area(p,xy(p),168,65,stun=.48)
            return True
        return False

    def resolve(self,z):
        p,k,o,a,d,r=(z[key] for key in ("p","kind","o","a","d","r"))
        if k=="charge":
            self.fx(p,"comet",o,a,d,r,1,hits=set(),carried=[])
        elif k=="dive":
            self.displace(p,angle(xy(p),o),min(d,dist(xy(p),o)))
            self.area(p,xy(p),r,32,critical="center")
        elif k=="hammer":self.build(p,o,a,True)
        elif k=="prison":
            self.area(p,o,r+12,63,pull=True)
        elif k=="stars":self.burst(p,o,a,7,.13,10)
        elif k=="quake":
            self.area(p,o,r,20,pull=True)
            self.fx(p,"crash",o,a,0,129,.57)
        elif k=="crash":self.area(p,o,r,44,stun=.8)
        elif k=="mine":self.area(p,o,r,39)
        elif k=="flame":
            self.fx(p,"burst",o,a,0,r,.28)
            for v in self.each(p):
                if dist(xy(v),o)<r+15 and self.strike(p,v,34,a):
                    p["hp"]=min(self.sim.api.heroes.cap(p),p["hp"]+11)
        elif k=="dome":
            self.fx(p,"burst",o,a,0,r,.26)
            for v in self.each(p):
                if dist(o,xy(v))<r+16 and not combat.stun_immune(v,self.now):freeze(v,self.now,1.2)
        elif k=="cross":
            for u in (a,a+pi/2):
                self.fx(p,"cut",point(o,u,-d),u,2*d,r,.26)
            for v in self.each(p):
                if min(line(point(o,u,-d),u,2*d,xy(v)) for u in (a,a+pi/2))>r+16:continue
                air=v.get("air",0)>self.now
                if self.strike(p,v,90 if air else 45,a) and air and not combat.stun_immune(v,self.now):
                    v["air"]=0
                    stop(v,self.now,1)
        elif k in ("rift","fracture","omega","chrono","repeat"):
            if k=="rift":self.fx(p,"fracture",o,a,d,r,.24)
            elif k=="chrono":repeat=self.fx(p,"repeat",o,a,d,r,2,stored={})
            if k!="rift":self.fx(p,"cut",o,a,d,r,.25)
            for v in self.each(p):
                if line(o,a,d,xy(v))>r+17:continue
                if k=="rift":
                    m=point(o,a,d/2)
                    self.displace(v,angle(xy(v),m),dist(xy(v),m)*.9)
                elif k=="chrono":
                    if not combat.stun_immune(v,self.now):freeze(v,self.now,combat.CC["maxStun"])
                    repeat["stored"][v["id"]]=0
                elif k=="repeat":self.strike(p,v,42+z["stored"].get(v["id"],0),a)
                elif k=="omega":
                    lethal=max(v.get("stun_end",0),v.get("pin",0))>self.now
                    self.strike(p,v,999 if lethal else 58,a)
                else:self.strike(p,v,64,a)

    def tick(self,dt):
        roster=self.sim.room["players"]
        for z in self.effects[:]:
            if z not in self.effects:continue
            p=z["p"]
            valid=p["id"] in roster and p["alive"] and p["look"]==z["key"]
            if valid:
                if z["kind"] in ("launch","comet"):
                    if not self.rush(z,dt):continue
                elif self.now<z["end"]:continue
            self.effects.remove(z)
            if z in self.walls:self.walls.remove(z)
            if valid:self.resolve(z)
        for group in self.links:
            group["targets"]=[v for v in group["targets"] if v["hp"] and (v.get("npc") or v["id"] in roster)]
        self.links=[g for g in self.links if g["end"]>self.now and g["p"]["id"] in roster]

    def snapshot(self):
        rows=[[z["kind"],z["p"]["look"],*z["o"],z["a"],z["d"],z["r"],round(z["end"]-self.now,3),z["delay"],z.get("stones")] for z in self.effects]
        for group in self.links:
            for v,t in zip(group["targets"],group["targets"][1:]):
                rows.append(["link","rook",*xy(v),angle(xy(v),xy(t)),dist(xy(v),xy(t)),0,1,1,None])
        for v in [*self.sim.room["players"].values(),*self.sim.units]:
            if not v["hp"]:continue
            for status,key in (("frozen","tick"),("pin","echo")):
                if v.get(status,0)>self.now:
                    rows.append([status,key,*xy(v),0,0,38,v[status]-self.now,2,None])
        return rows
