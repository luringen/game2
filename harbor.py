"""Dead Man's Harbor. Coordinates and collision geometry are shared with the client."""
from math import dist,cos,sin,atan2,pi
from navigation import Navigation
import heroes

# Author geometry in the illustrated chart's pixel coordinates.
SIZE=4264
SCALE=SIZE/1254
def point(x,y):return round(x*SCALE),round(y*SCALE)

CENTER=point(627,586)
BOSS=point(627,654)
PORTS=tuple(point(*v) for v in [(627,118),(116,586),(1138,586),(627,1109)])
FLOOR=[]
WALLS=[]
def polygon(*vertices):
    FLOOR.append([point(*v) for v in vertices])

def rect(x,y,r,b):
    polygon((x,y),(r,y),(r,b),(x,b))

# Ship decks and their narrow gangways.
polygon((448,90),(496,67),(756,67),(803,87),(781,131),(710,142),(523,142),(474,128))
polygon((444,1116),(508,1070),(748,1070),(794,1096),(794,1144),(743,1165),(498,1165))
polygon((105,424),(142,455),(151,522),(151,677),(131,730),(94,751),(61,704),(59,493),(78,447))
polygon((1145,422),(1188,459),(1196,674),(1160,752),(1112,716),(1103,486))
rect(605,118,649,207)
rect(606,984,648,1120)
rect(118,569,217,604)
rect(1029,568,1135,603)
# Stone courtyard and the four open gates.
polygon((510,381),(741,381),(869,480),(869,694),(746,796),(509,796),(386,693),(386,482))
rect(588,227,666,396)
rect(589,778,666,954)
rect(226,547,412,623)
rect(846,547,1005,623)
# Octagonal pier circuit, mirrored left to right.
rect(429,183,825,242)
rect(556,168,698,313)
rect(426,932,827,1009)
rect(558,870,698,1033)
for flip in (False,True):
    def mirror(*vs):
        polygon(*[(1254-x if flip else x,y) for x,y in vs])
    mirror((183,391),(263,391),(263,783),(183,783))
    mirror((183,391),(427,183),(469,183),(446,244),(262,405),(183,417))
    mirror((183,750),(262,750),(450,933),(470,1009),(426,1009),(183,792))
    mirror((60,180),(157,111),(240,108),(312,180),(368,244),(282,321),(170,281),(76,253))
    mirror((62,992),(147,920),(224,889),(270,842),(346,930),(302,1068),(204,1126),(89,1064))
    def wall(x,y,w,h):
        WALLS.append((*point(1254-x-w if flip else x,y),*point(w,h)))
    for y in (364,800):
        wall(496,y,84,14)
    for y in (474,632):wall(363,y,17,68)
    for i in range(7):
        wall(365+19*i,465-15*i,22,18)
        wall(365+19*i,688+16*i,22,18)
    for i in range(4):
        wall(466+17*i,496-i*13,18,18)
        wall(448+i*20,668+i*17,23,21)
    wall(262,141,33,23)
    wall(110,1060,30,22)
LOOT=[point(*v) for v in [(420,214),(833,214),(222,420),(1032,424),
      (222,770),(1032,770),(420,968),(833,968),(156,191),(1098,191),
      (171,1003),(1083,1003),(404,554),(851,619),(620,408),(635,768)]]
CAMPS=[(point(x,y),kind) for kind,spots in (
    ("skeleton",[(119,206),(203,150),(238,232)]),
    ("gunner",[(992,194),(1062,145),(1115,230)]),
    ("crab",[(157,964),(242,1048)]),
    ("captain",[(1029,964),(1103,1049)])) for x,y in spots]

# Polygonal floor pieces. Reject by bounds before checking their edges.
def prepare(vertices):
    xs,ys=zip(*vertices)
    edges=[(a,b,c-a,d-b) for (a,b),(c,d) in zip(vertices,vertices[1:]+vertices[:1])]
    return min(xs),max(xs),min(ys),max(ys),edges
AREAS=[prepare(v) for v in FLOOR]

def on_ship(p):
    return dry(*pos(p),[AREAS[(0,2,3,1)[p["port"]]]])

def dry(x,y,areas=AREAS):
    for l,r,t,b,edges in areas:
        if l<=x<=r and t<=y<=b:
            inside=False
            for u,v,dx,dy in edges:
                if (v>y)!=(v+dy>y) and x<u+(y-v)*dx/dy:inside=not inside
            if inside:return True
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
            self.scatter((x+(CENTER[0]-x)*.21,y+(CENTER[1]-y)*.21),150,5)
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
            sim.units.append(dict(npc="kraken",id="kraken",x=BOSS[0],y=BOSS[1],home=BOSS,
                                   hp=390,cap=390,base=390,next=now,a=0,brine=0))
        for p in self.room["players"].values():
            if not p["alive"]:continue
            d=dist(pos(p),PORTS[p["port"]])
            if p["escape"]:
                if d>300 and not on_ship(p):
                    p.update(escape=0,retry=now+3)
                    self.announce("CAPTAIN LEFT THE SHIP  ·  ESCAPE CANCELLED",now)
                elif now>=p["escape"]:
                    self.winner=p["id"]
                    self.done=True
                    return
            elif (d<115 or on_ship(p)) and now<self.limit:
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
        elif self.kraken and any(v['npc']=='kraken' and v['hp'] for v in sim.units):goal=BOSS
        else:
            points=[v for i,v in enumerate(LOOT) if self.chests[i]<=now]
            points.extend(tuple(v[:2]) for v in self.drops)
            goal=min(points,key=lambda v:dist(here,v),default=CENTER)
        if now>=p["think"]:
            p.update(think=now+.65,path=nav.route(here,goal))
        while len(p["path"])>1 and dist(here,p["path"][0])<48 and nav.clear(here,p["path"][1]):
            p["path"].pop(0)
        if p["path"] and dist(here,goal)>32:
            u,v=p["path"][0]
            a=atan2(v-p["y"],u-p["x"])
            step=min(dist(here,(u,v)),dt*(160 if p["brine"]>now else 253))
            x,y=p["x"]+step*cos(a),p["y"]+step*sin(a)
            if walk(x,y):p.update(x=x,y=y)
            else:p["path"]=[]
        target=min((v for v in sim.targets(p) if dist(here,pos(v))<560 and sim.api.clear_shot(self.room,here,pos(v))),
                   key=lambda v:dist(here,pos(v)),default=None)
        p.update(target=target,aim_error=.12*sin(now*3+p["port"]))
