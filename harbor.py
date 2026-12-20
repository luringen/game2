"""Dead Man's Harbor. Coordinates and collision geometry are shared with the client."""
from math import dist,cos,sin,atan2,pi
from navigation import Navigation
import heroes

SIZE=3800
CENTER=(1900,1900)
PORTS=((1900,230),(230,1900),(3570,1900),(1900,3570))
FLOOR=[(1280,1280,1240,1240),(1750,150,300,3500),(150,1750,3500,300)]
WALLS=[]
LOOT=[]
CAMPS=[]
for i in range(4):
    def turn(x,y):
        for _ in range(i):x,y=SIZE-y,x
        return x,y
    def box(x,y,w,h):
        a,b=turn(x,y)
        c,d=turn(x+w,y+h)
        return min(a,c),min(b,d),abs(a-c),abs(b-d)
    FLOOR.extend([box(1650,40,500,440),box(850,850,2100,200),box(1480,710,840,480)])
    WALLS.extend([box(1510,815,65,65),box(2110,1020,75,75),box(1330,1480,205,64),
                  box(2060,1610,70,70),box(1660,1290,55,120),box(920,914,60,60)])
    LOOT.extend([turn(1650,980),turn(2220,870),turn(1110,960),turn(1610,1650)])
    CAMPS.extend([(turn(2010,860),"skeleton"),(turn(1250,950),"gunner"),(turn(1750,1510),"captain" if i%2==0 else "skeleton")])

def dry(x,y):
    for a,b,w,h in FLOOR:
        if not (a<=x<=a+w and b<=y<=b+h):continue
        if max(w,h)!=500:return True
        side=min(x,y,SIZE-x,SIZE-y)
        u=abs((x if w==500 else y)-1900)
        if side>=65 and u<min(222,90+side*.65):return True
    return False

def walk(x,y):
    return dry(x,y) and not any(a-21<x<a+w+21 and b-21<y<b+h+21 for a,b,w,h in WALLS)

nav=Navigation(walk)
nav.step=48

def pos(p):return p["x"],p["y"]

class Harbor:
    def __init__(self,room):
        self.room=room
        self.start=room["started"]
        self.limit=self.start+600
        self.chests=[self.start+(120 if i%4 in (2,3) else 0) for i in range(len(LOOT))]
        self.next=self.start+60
        self.open=False
        self.drops=[]
        self.kraken=False
        self.winner=None
        self.done=False
        self.note=""
        self.until=0
        self.stage=0
        used=set()
        for p in room["players"].values():
            i=("wick","rook","hex","pearl").index(p["look"])
            if i in used:i=min(set(range(4))-used)
            self.assign(p,i)
            used.add(i)

    def assign(self,p,i):
        x,y=PORTS[i]
        p.update(port=i,x=x,y=y,objective=0,escape=0,reveal=0,heal=0,channel=None,
                 harbor=True,homebound=False,think=0,retry=0)

    def announce(self,text,now):
        self.note=text
        self.until=now+4

    def scatter(self,point,total,count=1):
        for i in range(count):
            a=2*pi*i/count
            r=115 if count>1 else 0
            x,y=point[0]+r*cos(a),point[1]+r*sin(a)
            if not walk(x,y):x,y=point
            if total:self.drops.append([round(x),round(y),total//count])

    def death(self,p,killer,now):
        lost=p["wallet"]//2
        p["wallet"]-=lost
        self.scatter(pos(p),lost)
        p.update(channel=None,reveal=0,homebound=False)
        if killer and killer is not p:killer["wallet"]+=40
        if p["escape"]:
            p.update(escape=0,objective=p["objective"]-150)
            x,y=PORTS[p["port"]]
            self.scatter((x+(1900-x)*.21,y+(1900-y)*.21),150,5)
            self.announce("ESCAPE STOPPED  ·  150 GOLD SPILLED",now)

    def tick(self,now,sim):
        if self.done:return
        if now>=self.limit and not any(p["escape"] for p in self.room["players"].values()):
            self.done=True
            return
        t=now-self.start
        self.stage=sum(t>=v for v in (120,240,420))
        if now>=self.next and now<self.limit:
            self.open=True
            self.next+=60
            self.announce("THE CURSED TREASURE HAS SURFACED!",now)
        if t>=300 and not self.kraken:
            self.kraken=True
            sim.units.append(dict(npc="kraken",id="kraken",x=1900,y=2090,home=(1900,2090),
                                   hp=390,cap=390,base=390,next=now,a=0,brine=0))
        for p in self.room["players"].values():
            if not p["alive"]:continue
            d=dist(pos(p),PORTS[p["port"]])
            if p["escape"]:
                if d>300:
                    p.update(escape=0,retry=now+3)
                    self.announce("CAPTAIN LEFT THE SHIP  ·  ESCAPE CANCELLED",now)
                elif now>=p["escape"]:
                    self.winner=p["id"]
                    self.done=True
                    return
            elif d<185 and now<self.limit:
                p.update(objective=p["objective"]+p["wallet"],wallet=0,homebound=False)
                if p["objective"]>=1000 and now>=p.get("retry",0):
                    p.update(escape=now+20,safe=0)
                    self.announce("CAPTAIN "+p["name"].upper()+" IS PREPARING TO ESCAPE!",now)
                elif now>=p["heal"]:
                    p.update(heal=now+1,hp=min(heroes.cap(p),p["hp"]+14),safe=now+.25)
                if not p["escape"]:p["safe"]=max(p["safe"],now+.12)
            for pile in self.drops[:]:
                if dist(pos(p),pile[:2])<53:
                    p["wallet"]+=pile[2]
                    self.drops.remove(pile)
            if self.open and dist(pos(p),CENTER)<88 and now>=p.get("interrupted",0):
                if p["channel"] is None:p["channel"]=now
                if now-p["channel"]>=3:
                    self.open=False
                    p.update(wallet=p["wallet"]+150,reveal=now+12,channel=None)
                    heroes.award(self.room,p,60)
                    self.announce(p["name"].upper()+" IS CURSED  ·  FOLLOW THE GOLD",now)
            else:p["channel"]=None
            for i,point in enumerate(LOOT):
                if self.chests[i]<=now and dist(pos(p),point)<58:
                    self.chests[i]=now+115
                    p["wallet"]+=25
                    if self.stage==3:self.scatter(point,10)
        if now>=self.limit and not any(p["escape"] for p in self.room["players"].values()):self.done=True

    def snapshot(self,now):
        return dict(stage=self.stage,open=self.open,next=max(0,round(self.next-now)),
                    note=self.note if now<self.until else "",winner=self.winner,
                    piles=self.drops[:],chests=[v for i,v in enumerate(LOOT) if now>=self.chests[i]],
                    ships=[dict(id=p["id"],name=p["name"],port=p["port"],gold=p["objective"],
                       escape=round(max(0,p["escape"]-now),1),curse=p["reveal"]>now,
                       progress=round((now-p["channel"])/3,2) if p["channel"] is not None else 0)
                       for p in self.room["players"].values()])

    def bot(self,sim,p,now,dt):
        here=pos(p)
        players=[v for v in sim.targets(p) if not v.get("npc")]
        chasing=next((v for v in players if v["escape"]),None)
        home=PORTS[p["port"]]
        if p["wallet"]>=165 or p["wallet"]+p["objective"]>=1000 or p["hp"]<38:p["homebound"]=True
        if p["escape"]:goal=home
        elif chasing and p["hp"]>30:goal=PORTS[chasing["port"]]
        elif p["homebound"]:goal=home
        elif self.open or self.next-now<6:goal=CENTER
        elif self.kraken and any(v['npc']=='kraken' and v['hp'] for v in sim.units):goal=(1900,2090)
        else:
            points=[v for i,v in enumerate(LOOT) if self.chests[i]<=now]
            points.extend(tuple(v[:2]) for v in self.drops)
            goal=min(points,key=lambda v:dist(here,v),default=CENTER)
        if now>=p["think"]:
            p.update(think=now+.65,path=nav.route(here,goal))
        while p["path"] and dist(here,p["path"][0])<20:p["path"].pop(0)
        if p["path"] and dist(here,goal)>32:
            u,v=p["path"][0]
            a=atan2(v-p["y"],u-p["x"])
            step=dt*(160 if p["brine"]>now else 253)
            x,y=p["x"]+step*cos(a),p["y"]+step*sin(a)
            if walk(x,y):p.update(x=x,y=y)
            else:p["path"]=[]
        target=min((v for v in sim.targets(p) if dist(here,pos(v))<560 and sim.api.clear_shot(self.room,here,pos(v))),
                   key=lambda v:dist(here,pos(v)),default=None)
        p.update(target=target,aim_error=.12*sin(now*3+p["port"]))
