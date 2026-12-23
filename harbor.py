"""Dead Man's Harbor. Author the coastline, trails and clearings in chart
coordinates. Both the client and the simulation receive the same world units.
"""
from math import hypot, dist
from random import Random, uniform, shuffle, choice, random
import heroes
from navigation import Navigation
from ship_layout import SHIP_PLANES, SHIP_BASES, CABIN_COVER

# Compact chart units match the forest sketch. The lobby deck keeps its real
# collision scale inside the lake, even when seen from afar on the minimap.
SCALE=10
def point(x,y):
    return round(x*SCALE),round(y*SCALE)

SIZE,HEIGHT=point(1448,1086)
CENTER=point(724,516)
OX,OY=CENTER[0]-2800,CENTER[1]-670
# A single level forest surrounds an impassable lake. No land route to the deck.
def outline(coords):
    return [point(*p) for p in coords]

FOREST=outline([(103,122),(164,72),(330,87),(400,64),(533,55),(631,74),
    (742,52),(844,74),(1016,51),(1137,83),(1270,61),(1344,104),(1332,216),
    (1384,334),(1342,416),(1361,561),(1346,738),(1310,791),(1361,910),
    (1303,978),(1191,975),(1110,948),(1000,985),(843,966),(737,1002),
    (605,963),(513,980),(348,951),(175,1007),(93,940),(136,779),(82,673),
    (125,583),(97,479),(130,357),(94,286),(151,214)])
LAKE=outline([(417,521),(443,442),(510,396),(557,356),(628,335),(704,327),
    (756,337),(834,343),(912,383),(988,431),(1022,490),(1031,542),
    (987,595),(934,626),(890,666),(798,680),(734,707),(637,693),
    (553,658),(495,627),(449,579)])
FLOOR=[FOREST,LAKE]
FLAGSHIP=[(round(OX+x+20*nx),round(OY+y+20*ny)) for x,y,nx,ny in SHIP_PLANES]
WALLS=[(OX+x,OY+y,w,h) for x,y,w,h in CABIN_COVER]
# Approximate the two circular statue footprints with narrow overlapping bands.
for x,y,r in SHIP_BASES:
    for w,h in ((.93,.4),(.73,.73),(.4,.93)):
        a,b=round(w*r),round(h*r)
        WALLS.append((OX+x-a,OY+y-b,a*2,b*2))

BASES=[]
PORTS=[]
CAMPS=[]
ROUTES=[]
RUNES=outline([(724,259),(1066,517),(724,755),(381,517)])

def barrier(x,y,w,h):
    WALLS.append((*point(x-w/2,y-h/2),*point(w,h)))

# The back and flanks of each camp have a low stone wall. The two gaps on
# the inner side admit both the lakeside and outer forest trails.
for i,(name,color,x,y) in enumerate([
        ("Violet Watch","#cd8aff",213,145),("Emerald Watch","#4de6a1",1235,145),
        ("Crimson Watch","#ff6353",1249,914),("Sapphire Watch","#4fbfff",199,914)]):
    dx=1 if i in (0,3) else -1
    dy=1 if i<2 else -1
    PORTS.append(point(x+dx*41,y+dy*17))
    props=[]
    for a,b,w in [(-79,-29,26),(-46,-52,40),(0,-58,46),(47,-51,38),
                  (80,-30,23),(-92,0,22),(-79,31,26),(-45,52,36),(-5,58,32),(91,0,16)]:
        u,v=x+a*dx,y+b*dy
        props.append((*point(u,v),w*SCALE))
        barrier(u,v,w,14)
    BASES.append(dict(name=name,color=color,chest=point(x,y),walls=props,side=dx,approach=dy))
    barrier(x,y,48,30)

FORMATIONS={
    "small":("crab","crab"),
    "medium":("gunner","raider","crab"),
    "elite":("captain","raider"),
    "contested":("gunner","raider","raider"),
    "boss":("warden",),
}
HEALTH={"crab":55,"raider":80,"gunner":64,"captain":144,"warden":360}

def inhabitants():
    for index,c in enumerate(CAMPS):
        for lane,(role,(x,y)) in enumerate(zip(FORMATIONS[c["kind"]],c["spawns"])):
            hp=HEALTH[role]
            yield dict(id=f"isle{index}-{lane}",npc=role,camp=c,home=(x,y),x=x,y=y,
                       base=hp,hp=hp,cap=hp,a=0,wind=0,brine=0,next=0,phase=index+lane*2)

def camp(i,name,kind,x,y,species):
    w,h={"small":(109,76),"medium":(121,85),"elite":(122,81),
         "contested":(126,85),"boss":(145,92)}[kind]
    center=point(x,y)
    corners=[point(x+u*w,y+v*h) for u,v in
             [(-.48,-.26),(-.28,-.5),(.32,-.47),(.5,-.19),(.46,.29),(.24,.5),(-.35,.46),(-.5,.18)]]
    offsets={1:[(0,0)],2:[(-16,-5),(16,6)],3:[(-23,6),(0,-12),(22,7)]}
    CAMPS.append(dict(id=name.lower().replace(" ","-"),name=name,kind=kind,biome=i,species=species,
        center=center,size=point(w,h),boundary=corners,
        spawns=[point(x+a,y+b) for a,b in offsets[len(FORMATIONS[kind])]],
        difficulty=list(FORMATIONS).index(kind)+1,
        aggro=h*SCALE*.55,leash=w*SCALE*.64,reset=w*SCALE*.87,
        respawn=55 if kind=="boss" else 23,loot=["xp","coins"],mechanics=FORMATIONS[kind],
        patrol=[point(x-w/4,y),point(x,y-h/4),point(x+w/4,y),point(x,y+h/4)]))

# Forest atlas order: golem, wolf, spider, boar, crystalback, stag.
camp(0,"Silver Fangs","small",326,338,1)
camp(0,"Moss Giant","boss",500,178,0)
camp(0,"Hollow Web","small",239,484,2)
camp(1,"Silk Glen","medium",922,174,2)
camp(1,"Crystalback","boss",1114,330,4)
camp(1,"Widow Nest","contested",1216,539,2)
camp(2,"Briar Nest","medium",1171,689,2)
camp(2,"Moon Pack","small",995,796,1)
camp(2,"Stoneheart","boss",854,887,0)
camp(3,"Bramble Tusks","small",497,758,3)
camp(3,"Root Giant","boss",278,651,0)
camp(3,"Spirit Stags","elite",530,906,5)

def trail(*coords):
    ROUTES.append(outline(coords))

# Each fork is shared by the navigation checks and the painted paths.
for flip in (False,True):
    def road(*coords):
        trail(*[(1448-x if flip else x,y) for x,y in coords])
    road((254,162),(300,189),(348,242),(413,264),(500,178),(551,126),(624,91),(724,120))
    road((254,162),(280,202),(236,247),(169,288),(168,361),(239,484),(174,532),(149,600),
         (175,696),(246,751),(280,800),(240,897))
    road((413,264),(326,338),(270,391),(239,484),(320,468),(381,517),(335,579),
         (278,651),(246,751))
    road((168,361),(242,338),(326,338),(395,392),(381,517),(417,606),(468,681),
         (497,758),(417,831),(340,857),(240,897))
    road((413,264),(470,300),(543,266),(622,277),(724,259))
    road((500,178),(559,211),(622,277))
    road((624,91),(652,166),(724,201),(724,259))
    road((278,651),(371,668),(417,606))
    road((280,800),(357,740),(425,708),(497,758),(562,702),(641,757),(724,755))
    road((417,831),(447,888),(530,906),(630,948),(724,913))
    road((497,758),(545,834),(530,906))
    road((545,834),(641,757),(697,837),(724,913))
trail((947,178),(922,174))
trail((1122,338),(1114,330))
trail((1209,484),(1216,539),(1274,532))
trail((1170,651),(1171,689),(1202,751))
trail((951,758),(995,796),(1031,831))
trail((903,834),(854,887),(818,948))

def prepare(poly):
    xs,ys=zip(*poly)
    return min(xs),max(xs),min(ys),max(ys),[(x,y,u-x,v-y) for (x,y),(u,v) in zip(poly,poly[1:]+poly[:1])]

def inside(x,y,area):
    l,r,t,b,edges=area
    if not(l<=x<=r and t<=y<=b):return False
    hit=False
    for u,v,dx,dy in edges:
        if (v>y)!=(v+dy>y) and x<u+(y-v)*dx/dy:hit=not hit
    return hit

AREAS=list(map(prepare,FLOOR))
DECK_AREA=prepare(FLAGSHIP)
def dry(x,y):
    return inside(x,y,AREAS[0]) and not inside(x,y,AREAS[1])

# Cluster foundations leave a broad clearance for combat on each trail.
def distance(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]
    f=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy or 1)))
    return hypot(p[0]-a[0]-f*dx,p[1]-a[1]-f*dy)

COVER=[]
def groves():
    rand=Random(87)
    segments=[(a,b) for path in ROUTES for a,b in zip(path,path[1:])]
    for _ in range(4300):
        x,y=rand.randrange(86,1362),rand.randrange(60,990)
        pt=point(x,y)
        if not dry(*pt):continue
        i=int(x>724) if y<516 else 3-int(x>724)
        r=rand.randrange(15,35)
        if any(hypot((x-u/SCALE)/(109+r),(y-v/SCALE)/(77+r))<1
               for base in BASES for u,v in [base["chest"]]):continue
        if any(dist(pt,p)<(r+51)*SCALE for p in RUNES):continue
        if any(hypot((pt[0]-u)/(w*.56+r*SCALE),(pt[1]-v)/(h*.56+r*SCALE))<1
               for c in CAMPS for (u,v),(w,h) in [(c["center"],c["size"])]):continue
        if any(distance(pt,a,b)<(r+22)*SCALE for a,b in segments):continue
        if any(dist(pt,(u,v))<s+r*SCALE+70 for u,v,s,_ in COVER):continue
        COVER.append((*pt,r*SCALE,i))
        barrier(x,y,r*1.52,r*1.03)

groves()

# Restrict frequent movement checks to nearby solid footprints.
cells={}
for a,b,w,h in WALLS:
    for x in range((a-20)//512,(a+w+20)//512+1):
        for y in range((b-20)//512,(b+h+20)//512+1):
            cells.setdefault((x,y),[]).append((a,b,w,h))

def clear(x,y):
    return all((x-max(a,min(x,a+w)))**2+(y-max(b,min(y,b+h)))**2>=20**2
        for a,b,w,h in cells.get((x//512,y//512),()))

def walk(x,y):
    return dry(x,y) and clear(x,y)

def on_deck(x,y):
    return inside(x,y,DECK_AREA) and clear(x,y)

nav=Navigation(walk)
nav.step=96
deck_nav=Navigation(on_deck)
DECK_SPAWNS=[(OX+x,OY+y) for x,y in [(1550,-181),(3700,-181),(3700,1510),(1550,1510)]]
# Harbor playtest rules. Durations are in seconds, distances in deck units.
PVE_WINDOW=(60,180)
PICK_TIME,TOUR_TIME,GATE_TIME=30,10,10
LIFT_TIME,ASSEMBLE_TIME,SCATTER_TIME=2.6,2.4,1.1
PVP_DURATION,PRIZE_TIME,RETURN_TIME=90,8,2.6
LAST_GRACE=30
RESPAWN=5
GOAL,GEM_VALUE=300,25
PRIZE=(50,2)
REACH,BANK_REACH=150,360
LOOT_LIFETIME=100
HEAL,BOOST_DURATION,BOOST_SPEED=24,6,1.2
BOUNTY={"warden":(45,1),"captain":(17,0)}
VAULT=(OX+559,OY+670)
WINNER_SPOT=(OX+715,OY+670)
# Spread out the four arrivals enough to see the other pirates before launch.
MUSTER=[(CENTER[0]+u,CENTER[1]+v) for u,v in [(-118,-86),(118,-86),(118,103),(-118,103)]]
DECK_PHASES={"muster","scatter","battle","last","prize","return"}
OPEN_PHASES={"islands","battle","last"}


def layout():
    return [FLOOR,WALLS,SIZE,PORTS,CENTER,HEIGHT,[],dict(scale=SCALE,ship=(OX,OY),deck=FLAGSHIP,
            camps=CAMPS,bases=BASES,routes=ROUTES,runes=RUNES,cover=COVER,
            rules=dict(goal=GOAL,gem=GEM_VALUE,reach=REACH,bank=BANK_REACH,prize=PRIZE,
                       vault=VAULT,muster=MUSTER,respawn=RESPAWN))]


class Harbor:
    def __init__(self,room,roster,now):
        self.room=room
        self.roster=roster
        self.order=list(room["players"])
        shuffle(self.order)
        self.picks={}
        self.hover=None
        self.revision=0
        self.nav=nav
        self.ashore={}
        self.start=None
        self.champion=None
        self.finished=False
        self.loot={}
        self.serial=0
        self.collected=set()
        self.spots=DECK_SPAWNS.copy()
        self.set_phase("draft",now,PICK_TIME)
        for i,p in enumerate(self.players.values()):
            x,y=PORTS[i]
            p.update(port=i,x=x,y=y,harbor=True,brine=0,gems=0,quick_until=0,
                     lobby_look=p["look"],respawn_at=0)

    @property
    def players(self):
        return self.room["players"]

    @property
    def boarded(self):
        return self.phase in DECK_PHASES

    @property
    def locked(self):
        return self.phase not in OPEN_PHASES or self.finished

    def set_phase(self,phase,now,duration):
        self.phase=phase
        self.until=now+duration
        self.duration=duration
        self.nav=deck_nav if self.boarded else nav

    def dry(self,x,y):
        return inside(x,y,DECK_AREA) if self.boarded else dry(x,y)

    def walk(self,x,y):
        return self.nav.walkable(x,y)

    def spawn(self,p):
        return (self.spots if self.boarded else PORTS)[p["port"]]

    def move(self,p,spot):
        p.update(x=spot[0],y=spot[1],last_pos=spot,travel=0,state_ack=0,
                 dodge=False,rope=None,root=0,brine=0,stun_end=0,vortex_safe=0)

    def revive(self,p,spot,now):
        self.move(p,spot)
        p.update(alive=True,hp=heroes.cap(p),xp_budget=heroes.cap(p),respawn_at=0,
                 life=p.get("life",0)+1,safe=now+1.5,shield=0)

    def choose(self,p,look,lock,now):
        if (self.phase!="draft" or now>=self.until or not self.order or self.order[0]!=p["id"]
                or look not in self.roster or look in self.picks.values()):return
        self.hover=look
        if lock:self.lock_pick(now)

    def lock_pick(self,now):
        pid=self.order.pop(0)
        if pid in self.players:
            look=self.hover or choice([k for k in self.roster if k not in self.picks.values()])
            self.picks[pid]=look
            p=self.players[pid]
            p["look"]=look
            heroes.reset(p)
        self.hover=None
        if self.order:
            self.set_phase("draft",now,PICK_TIME)
        else:
            self.set_phase("tour",now,TOUR_TIME)
            self.room["started"]=self.room["deadline"]=self.until+GATE_TIME

    def prepare(self,now):
        if self.phase=="draft":
            self.picks={k:v for k,v in self.picks.items() if k in self.players}
            while self.order and self.order[0] not in self.players:self.lock_pick(now)
            if self.order and now>=self.until:self.lock_pick(now)
        if self.phase=="tour" and now>=self.until:
            self.set_phase("gate",self.until,GATE_TIME)
        if self.phase=="gate" and now>=self.until:
            self.start=now
            self.room["started"]=now
            self.set_phase("islands",now,uniform(*PVE_WINDOW))
            self.revision+=1
            for p in self.players.values():self.move(p,PORTS[p["port"]])
            return True
        return False

    def drop(self,x,y,now,gold=0,gems=0,boost=""):
        if not (gold or gems or boost):return
        self.serial+=1
        self.loot[self.serial]=(self.boarded,now+LOOT_LIFETIME,
                                [self.serial,round(x),round(y),gold,gems,boost])

    def reward(self,p,v,now):
        # One home bounty per guardian. Visitors can always raid the next spawn.
        home=p["port"]==v["camp"]["biome"]
        gold,gems=BOUNTY.get(v["npc"],(6,0))
        if home and len(self.players)>1:
            if v["id"] in self.collected:gold=gems=0
            self.collected.add(v["id"])
        elif not home:
            gold=round(gold*1.5)
        x,y=v["x"],v["y"]
        self.drop(x,y,now,gold)
        if not home and not gems and gold and random()<.08:gems=1
        if gems:self.drop(x+51,y,now,gems=gems)
        if random()<.35 or not gold:
            self.drop(x-51,y,now,boost=choice(("heal","speed")))

    def fallen(self,p,now):
        gold,gems=p["wallet"],p["gems"]
        if self.boarded:gold,gems=(gold+1)//2,(gems+1)//2
        p["wallet"]-=gold
        p["gems"]-=gems
        self.drop(p["x"],p["y"],now,gold,gems)
        p.update(quick_until=0,respawn_at=now+RESPAWN)

    def interact(self,p,msg,now):
        if msg.get("voyage")!=self.revision or not p["alive"] or self.finished:return
        action=msg.get("action")
        if self.phase=="prize" and action=="claim" and self.champion==p["id"] and now<self.until:
            p["wallet"]+=PRIZE[0]
            p["gems"]+=PRIZE[1]
            self.gather(now)
            return
        if self.locked or p.get("stun_end",0)>now or p.get("root",0)>now:return
        pos=(p["x"],p["y"])
        if action=="bank" and self.phase=="islands":
            cx,cy=BASES[p["port"]]["chest"]
            if dist(pos,(cx,cy))>BANK_REACH:return
            p["objective"]+=p["wallet"]+p["gems"]*GEM_VALUE
            p["wallet"]=p["gems"]=0
            self.finished=p["objective"]>=GOAL
        elif action=="pickup":
            n=msg.get("item")
            if type(n)!=int or n not in self.loot:return
            deck,end,(_,x,y,gold,gems,bonus)=self.loot[n]
            if deck!=self.boarded or now>=end or dist(pos,(x,y))>REACH:return
            if bonus=="heal":
                if p["hp"]>=heroes.cap(p):return
                heroes.soul_heal(self.room["battle"].api.broadcast,self.room,p,HEAL,"harbor")
            if bonus=="speed":p.update(quick_until=now+BOOST_DURATION,quick_speed=BOOST_SPEED)
            p["wallet"]+=gold
            p["gems"]+=gems
            del self.loot[n]

    def transfer(self,phase,now,duration):
        self.room["battle"].break_travel()
        self.revision+=1
        self.set_phase(phase,now,duration)

    def lift(self,now):
        self.transfer("lift",now,LIFT_TIME)
        for p in self.players.values():
            loc=p["x"],p["y"]
            spot=loc if walk(*loc) else PORTS[p["port"]]
            self.ashore[p["id"]]=spot
            if not p["alive"]:self.revive(p,spot,now)
            self.move(p,spot)

    def gather(self,now):
        self.transfer("return",now,RETURN_TIME)
        for p in self.players.values():
            self.revive(p,MUSTER[p["port"]],now)

    def land(self,now):
        self.transfer("islands",now,uniform(*PVE_WINDOW))
        for p in self.players.values():
            self.revive(p,self.ashore.get(p["id"],PORTS[p["port"]]),now)
        self.ashore.clear()
        self.champion=None
        self.loot={n:item for n,item in self.loot.items() if not item[0]}

    def tick(self,now):
        if self.finished:return
        for n,(_,expires,_) in list(self.loot.items()):
            if now>=expires:del self.loot[n]
        if len(self.players)<2 and self.phase!="islands":
            self.land(now)
            return
        if self.phase in ("islands","battle"):
            for p in self.players.values():
                if not p["alive"] and now>=p["respawn_at"]:self.revive(p,self.spawn(p),now)
        if self.phase=="last":
            living=[p for p in self.players.values() if p["alive"]]
            if len(living)==1:
                winner=living[0]
                self.champion=winner["id"]
                self.transfer("prize",now,PRIZE_TIME)
                self.move(winner,WINNER_SPOT)
            elif not living:
                self.gather(now)
            elif now>=self.until:
                # The curse grows until hiding or healing can no longer stall the match.
                if now>=self.next_curse:
                    self.next_curse=now+1
                    for p in living:
                        self.room["battle"].api.hurt_player(self.room,p,None,5+int(now-self.until),source="curse")
            return
        if now<self.until:return
        if self.phase=="islands":
            if len(self.players)>=2:self.lift(now)
        elif self.phase=="lift":
            self.transfer("muster",now,ASSEMBLE_TIME)
            for p in self.players.values():self.revive(p,MUSTER[p["port"]],now)
        elif self.phase=="muster":
            self.transfer("scatter",now,SCATTER_TIME)
            shuffle(self.spots)
            for p in self.players.values():self.move(p,self.spawn(p))
        elif self.phase=="scatter":
            self.transfer("battle",now,PVP_DURATION)
        elif self.phase=="battle":
            # Honour respawns earned before the cut-off, even on a last-second kill.
            for p in self.players.values():
                if not p["alive"]:self.revive(p,self.spawn(p),now)
            self.set_phase("last",now,LAST_GRACE)
            self.next_curse=self.until
        elif self.phase=="prize":self.gather(now)
        elif self.phase=="return":self.land(now)

    def snapshot(self,now):
        left=max(0,self.until-now)
        data=dict(stage=int(self.boarded),phase=self.phase,revision=self.revision,
                  left=None if self.phase=="islands" else round(left,2),duration=self.duration if self.phase!="islands" else None,
                  locked=self.locked,champion=self.champion,
                  drops=[v for deck,end,v in self.loot.values() if deck==self.boarded and end>now],
                  ships=[dict(id=p["id"],port=p["port"],gems=p["gems"],speed=round(max(0,p["quick_until"]-now),1),
                              shore=self.ashore.get(p["id"]) if self.phase=="return" else None)
                         for p in self.players.values()])
        if self.phase=="draft":
            data.update(order=self.order,picks=self.picks,hover=self.hover,roster=self.roster)
        return data
