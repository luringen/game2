"""Campaign. Author the coastline, trails and clearings in chart
coordinates. Both the client and the simulation receive the same world units.
"""
from math import hypot, dist
from random import Random, uniform, shuffle, choice, random
import heroes
from navigation import Navigation
from ship_layout import SHIP_PLANES, SHIP_BASES, CABIN_COVER

# The deck occupies its own play space during summons. The forest lagoon
# stays impassable even while the camera transitions to the PvP encounter.
SCALE=5
DECK_SCALE=SCALE/20
def point(x,y):
    return round(x*SCALE),round(y*SCALE)

SIZE,HEIGHT=point(1254,1254)
CENTER=point(627,610)
OX,OY=CENTER[0]-2800,CENTER[1]-670

def outline(coords):
    return [point(*p) for p in coords]

FOREST=outline([(81,149),(152,78),(281,76),(375,96),(467,68),(632,98),
    (760,69),(892,95),(975,71),(1114,81),(1174,137),(1160,251),(1203,368),
    (1189,493),(1208,601),(1181,720),(1201,830),(1162,971),(1178,1086),
    (1110,1140),(948,1150),(834,1126),(689,1154),(546,1130),(425,1154),
    (290,1137),(155,1154),(75,1084),(90,990),(56,870),(72,744),(46,630),
    (71,474),(52,355),(94,254)])
LAKE=outline([(431,604),(457,550),(511,508),(561,476),(626,470),(690,478),
    (757,509),(803,550),(823,616),(799,661),(746,708),(684,740),
    (624,751),(561,742),(506,705),(454,661)])
FLOOR=[FOREST,LAKE]
FLAGSHIP=[(round(OX+x+20*nx),round(OY+y+20*ny)) for x,y,nx,ny in SHIP_PLANES]
DECK_WALLS=[(OX+x,OY+y,w,h) for x,y,w,h in CABIN_COVER]
# Approximate the two circular statue footprints with narrow overlapping bands.
for x,y,r in SHIP_BASES:
    for w,h in ((.93,.4),(.73,.73),(.4,.93)):
        a,b=round(w*r),round(h*r)
        DECK_WALLS.append((OX+x-a,OY+y-b,a*2,b*2))

WALLS=[]
BASES=[]
PORTS=[]
CAMPS=[]
ROUTES=[]
RUNES=outline([(627,352),(910,610),(627,868),(344,610)])

def barrier(x,y,w,h):
    WALLS.append((*point(x-w/2,y-h/2),*point(w,h)))

# The back and flanks of each camp have a low stone wall. The two gaps on
# the inner side admit both the lakeside and outer forest trails.
for i,(name,color,x,y) in enumerate([
        ("Violet Watch","#cd8aff",206,180),("Emerald Watch","#4de6a1",1048,180),
        ("Crimson Watch","#ff6353",1048,1040),("Sapphire Watch","#4fbfff",206,1040)]):
    dx=1 if i in (0,3) else -1
    dy=1 if i<2 else -1
    PORTS.append(point(x+dx*68,y+dy*29))
    props=[]
    for a,b,w in [(-79,-29,26),(-46,-52,40),(0,-58,46),(47,-51,38),
                  (80,-30,23),(-92,0,22),(-79,31,26),(-45,52,36),(-5,58,32),(91,0,16)]:
        u,v=x+a*dx,y+b*dy
        props.append((*point(u,v),w*SCALE))
        barrier(u,v,w,14)
    BASES.append(dict(name=name,color=color,chest=point(x,y),walls=props,side=dx,approach=dy))
    barrier(x,y,48,30)

# Ranks run from the back to the front of the clearing. Leave open
# space for dodges between the admiral and the melee screen.
FORMATIONS={
    "small":("swabbie swabbie","raider gunner raider","swabbie swabbie"),
    "medium":("raider gunner raider","swabbie swabbie","swabbie gunner swabbie"),
    "elite":("gunner captain gunner","raider swabbie raider","swabbie raider swabbie"),
    "contested":("raider captain raider","gunner raider gunner","swabbie swabbie swabbie"),
    "boss":("gunner warden gunner","raider raider raider","swabbie swabbie swabbie swabbie"),
}
HEALTH={"swabbie":55,"raider":80,"gunner":64,"captain":144,"warden":360}

def inhabitants():
    for index,c in enumerate(CAMPS):
        for lane,(role,(x,y)) in enumerate(zip(c["mechanics"],c["spawns"])):
            hp=HEALTH[role]
            yield dict(id=f"isle{index}-{lane}",npc=role,camp=c,home=(x,y),x=x,y=y,
                       respawn=55 if role=="warden" else c["respawn"],
                       base=hp,hp=hp,cap=hp,a=0,wind=0,brine=0,next=0,phase=index+lane*2,
                       state="idle",spawn=0)

def camp(i,name,kind,x,y):
    w,h=(178,134) if kind=="boss" else (160,120)
    center=point(x,y)
    corners=[point(x+u*w,y+v*h) for u,v in
             [(-.48,-.26),(-.28,-.5),(.32,-.47),(.5,-.19),(.46,.29),(.24,.5),(-.35,.46),(-.5,.18)]]
    # Break up the ranks without rolling new spawn points at every respawn.
    scatter=Random(x*1254+y)
    spawns=[]
    roles=[]
    for row,line in enumerate(FORMATIONS[kind]):
        rank=line.split()
        for lane,role in enumerate(rank):
            dx=(lane-(len(rank)-1)/2)*{2:54,3:46,4:36}[len(rank)]+scatter.randint(-7,7)
            dy=(row-1)*(39 if kind=="boss" else 34)+scatter.randint(-7,7)
            spawns.append(point(x+dx,y+dy*(1 if i<2 else -1)))
            roles.append(role)
    CAMPS.append(dict(id=name.lower().replace(" ","-"),name=name,kind=kind,biome=i,
        center=center,size=point(w,h),boundary=corners,spawns=spawns,
        difficulty=list(FORMATIONS).index(kind)+1,
        aggro=h*SCALE*.61,leash=w*SCALE*.54,reset=w*SCALE*.64,
        respawn=23,loot=["xp","coins"],mechanics=roles,
        patrol=[point(x-w/4,y),point(x,y-h/4),point(x+w/4,y),point(x,y+h/4)]))

# Mirrored routes keep all four starting chests equally close to the first
# two crews. Each quadrant has a third, heavier crew on the outer loop.
for i,(deckhands,cutthroats,admiral) in enumerate([
        ("Violet Mutiny","Black Sails","Admiral Vane"),
        ("Bilge Rats","Green Corsairs","Admiral Keel"),
        ("Red Knives","Blood Tide","Admiral Ash"),
        ("Salt Dogs","Blue Marauders","Admiral Storm")]):
    def mirror(x,y):
        return (1254-x if i in (1,2) else x,1220-y if i>=2 else y)
    def road(*coords):
        ROUTES.append(outline([mirror(*p) for p in coords]))

    camp(i,deckhands,"small",*mirror(296,373))
    camp(i,cutthroats,"elite" if i%2 else "contested",*mirror(428,190))
    camp(i,admiral,"boss",*mirror(170,514))
    road((274,209),(305,218),(362,191),(428,190),(522,161),(627,175))
    road((274,209),(272,268),(296,373),(223,421),(170,514),(152,610))
    road((272,268),(155,319),(119,406),(170,514),(246,585),(344,610))
    road((428,190),(394,272),(296,373),(374,425),(344,514),(344,610))
    road((394,272),(484,319),(548,368),(627,352))
    if i in (0,3):road((627,352),(627,175))
    road((374,425),(457,422),(548,368))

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
        x,y=rand.randrange(46,1208),rand.randrange(68,1154)
        pt=point(x,y)
        if not dry(*pt):continue
        i=int(pt[0]>CENTER[0]) if pt[1]<CENTER[1] else 3-int(pt[0]>CENTER[0])
        r=rand.randrange(13,28)
        if any(hypot((x-u/SCALE)/(109+r),(y-v/SCALE)/(77+r))<1
               for base in BASES for u,v in [base["chest"]]):continue
        if any(dist(pt,p)<(r+51)*SCALE for p in RUNES):continue
        if any(hypot((pt[0]-u)/(w*.56+r*SCALE),(pt[1]-v)/(h*.56+r*SCALE))<1
               for c in CAMPS for (u,v),(w,h) in [(c["center"],c["size"])]):continue
        if any(distance(pt,a,b)<(r+24)*SCALE for a,b in segments):continue
        if any(dist(pt,(u,v))<s+r*SCALE+70 for u,v,s,_ in COVER):continue
        COVER.append((*pt,r*SCALE,i))
        barrier(x,y,r*1.52,r*1.03)

groves()

# Restrict frequent movement checks to nearby solid footprints.
def blocker_index(walls):
    cells={}
    for a,b,w,h in walls:
        for x in range((a-20)//512,(a+w+20)//512+1):
            for y in range((b-20)//512,(b+h+20)//512+1):
                cells.setdefault((x,y),[]).append((a,b,w,h))
    return cells

forest_cells=blocker_index(WALLS)
deck_cells=blocker_index(DECK_WALLS)

def clear(x,y,cells):
    return all((x-max(a,min(x,a+w)))**2+(y-max(b,min(y,b+h)))**2>=20**2
        for a,b,w,h in cells.get((x//512,y//512),()))

def walk(x,y):
    return dry(x,y) and clear(x,y,forest_cells)

def on_deck(x,y):
    return inside(x,y,DECK_AREA) and clear(x,y,deck_cells)

nav=Navigation(walk)
nav.step=48  # Resolve both flanks of the smaller groves on the existing floor.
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
VAULT=(OX+559,OY+670)
WINNER_SPOT=(OX+715,OY+670)
# Spread out the four arrivals enough to see the other pirates before launch.
MUSTER=[(CENTER[0]+u,CENTER[1]+v) for u,v in [(-118,-86),(118,-86),(118,103),(-118,103)]]
DECK_PHASES={"muster","scatter","battle","last","prize","return"}
OPEN_PHASES={"islands","battle","last"}


def layout():
    return [FLOOR,WALLS,SIZE,PORTS,CENTER,HEIGHT,[],dict(scale=SCALE,ship=(OX,OY),deck=FLAGSHIP,
            deckWalls=DECK_WALLS,deckScale=DECK_SCALE,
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
        self.room["deck"]=DECK_WALLS if self.boarded else WALLS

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
            self.start_forest(now)
            return True
        return False

    def start_forest(self,now):
        self.start=now
        self.room["started"]=now
        self.set_phase("islands",now,uniform(*PVE_WINDOW))
        self.revision+=1
        for p in self.players.values():self.move(p,PORTS[p["port"]])

    def drop(self,x,y,now,gold=0,gems=0):
        if not (gold or gems):return
        self.serial+=1
        self.loot[self.serial]=(self.boarded,now+LOOT_LIFETIME,
                                [self.serial,round(x),round(y),gold,gems])

    def reward(self,p,v,now):
        # A life can be settled only once, including simultaneous AoE hits.
        if v.get("paid")==v["spawn"]:return
        v["paid"]=v["spawn"]
        stats=heroes.CAMPAIGN["roles"][v["npc"]]
        before=p["xp"]
        heroes.award(self.room,p,stats["xp"])
        xp=p["xp"]-before
        # One home bounty per guardian. Visitors can always raid the next spawn.
        home=p["port"]==v["camp"]["biome"]
        gold,gems=stats["gold"],stats["gems"]
        if home and len(self.players)>1:
            if v["id"] in self.collected:gold=gems=0
            self.collected.add(v["id"])
        elif not home:
            gold=round(gold*1.5)
        x,y=v["x"],v["y"]
        if not home and not gems and gold and random()<.08:gems=1
        p["wallet"]+=gold
        p["gems"]+=gems
        # Resolve the original bonus roll on the killing hit, even on repeat
        # home kills. Delayed damage must never revive a dead attacker.
        bonus=""
        if p["alive"] and p["hp"]>0 and (random()<.35 or not gold):
            bonus=choice(("heal","speed"))
            if bonus=="heal":
                heroes.soul_heal(self.room["battle"].api.broadcast,self.room,p,HEAL,"harbor")
            else:
                p.update(quick_until=now+BOOST_DURATION,quick_speed=BOOST_SPEED)
        self.room["battle"].emit("bounty",id=p["id"],x=x,y=y,gold=gold,gems=gems,bonus=bonus,
                                 xp=xp,target=v["id"],spawn=v["spawn"])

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
            deck,end,(_,x,y,gold,gems)=self.loot[n]
            if deck!=self.boarded or now>=end or dist(pos,(x,y))>REACH:return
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
