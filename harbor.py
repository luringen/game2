"""Dead Man's Harbor. Coordinates and collision geometry are shared with the client."""
from math import dist,cos,sin,atan2,pi
from navigation import Navigation
import heroes

# Concept grid, in deck units after scaling.
SCALE=3
SIZE,HEIGHT=1536*SCALE,1024*SCALE
def point(x,y):return round(x*SCALE),round(y*SCALE)

CENTER=point(768,480)
BOSS=point(768,558)
PORTS=tuple(point(*v) for v in [(768,88),(109,487),(1427,487),(768,939)])
FLOOR=[]
WALLS=[]
def polygon(*vertices):
    FLOOR.append([point(*v) for v in vertices])

def rect(x,y,r,b):
    polygon((x,y),(r,y),(r,b),(x,b))

# Ship interiors, then the four gangways.
polygon((610,76),(652,52),(884,52),(926,76),(896,105),(640,105))
polygon((610,944),(650,917),(886,917),(926,944),(892,978),(644,978))
for west in (True,False):
    polygon(*[(x if west else 1536-x,y) for x,y in
              [(95,346),(133,389),(133,577),(95,624),(62,580),(62,390)]])
rect(743,85,793,172)
rect(743,850,793,945)
rect(105,464,187,510)
rect(1349,464,1431,510)
quarter=[(768,148),(601,148),(568,107),(505,107),(485,85),(350,85),(325,102),
         (181,102),(158,125),(130,125),(100,168),(100,238),(78,256),(78,296),
         (131,323),(159,391),(159,487)]
left=quarter+[(x,974-y+min(42,(487-y)*.3)) for x,y in reversed(quarter[:-1])]
polygon(*left,*[(1536-x,y) for x,y in reversed(left[1:-1])])

# Deathmatch-sized timber and cargo, spaced across the larger deck.
def wall(cx,cy,w,h):
    x,y=point(cx,cy)
    WALLS.append((x-w//2,y-h//2,w,h))

for x,y,w,h in [(508,180,36,128),(534,196,120,32),(635,273,38,124),
                (948,235,114,28),(1042,225,130,38),(1070,215,36,96),
                (929,332,36,96),(951,321,96,24),(585,631,160,40),
                (903,687,114,28),(928,676,36,96),(616,781,36,96),
                (643,770,126,30),(988,783,36,96),(1015,794,126,30)]:
    wall(x,y,w,h)
for x in (274,1262):
    for y in (348,623):wall(x,y,36,128)
for x,y in [(518,265),(1101,294),(548,461),(998,502),(500,749),(1045,690)]:
    wall(x,y,58,58)

PLATFORMS=[]
for cx in (417,1119):
    x,y=cx*SCALE-122,471*SCALE-80
    PLATFORMS.append((x,y))
    for u in (0,216):WALLS.append((x+u,y,28,160))
    for u in (28,177):
        for v in (0,132):WALLS.append((x+u,y+v,39,28))

LOOT=[point(x,y) for x in (275,1261) for y in (171,421,552,785)]
LOOT+=[point(x,y) for x in (417,1119) for y in (279,672)]
LOOT+=[point(x,y) for x in (681,855) for y in (305,658)]
CAMPS=[(point(x,y),kind) for kind,spots in (
    ("skeleton",[(282,219),(336,172),(207,261)]),
    ("gunner",[(1217,170),(1276,211),(1330,260)]),
    ("crab",[(302,774),(243,827)]),
    ("captain",[(1228,784),(1301,825)])) for x,y in spots]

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
            i=tuple(heroes.KITS).index(p["look"])%4
            if i in used:i=min(set(range(4))-used)
            self.assign(p,i)
            used.add(i)

    def assign(self,p,i):
        x,y=PORTS[i]
        p.update(port=i,x=x,y=y,objective=0,escape=0,reveal=0,heal=0,channel=None,
                 harbor=True,brine=0,homebound=False,think=0,retry=0)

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
        players=[v for v in sim.targets(p) if not v.get("npc") and v.get("hidden",0)<=now]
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
            step=min(dist(here,(u,v)),dt*265*(.63 if p["brine"]>now else 1))
            x,y=p["x"]+step*cos(a),p["y"]+step*sin(a)
            if walk(x,y):p.update(x=x,y=y)
            else:p["path"]=[]
        target=min((v for v in sim.targets(p) if v.get("hidden",0)<=now and dist(here,pos(v))<560 and sim.api.clear_shot(self.room,here,pos(v))),
                   key=lambda v:dist(here,pos(v)),default=None)
        p.update(target=target,aim_error=.12*sin(now*3+p["port"]))
