"""Campaign. All positions, including scenery footings, are authored once
in chart coordinates. The server and chart receive the same world units.
"""
from math import atan2, hypot, dist
from random import uniform, shuffle, choice, random
import heroes
from navigation import Navigation
from ship_layout import SHIP_PLANES, SHIP_BASES, CABIN_COVER

SCALE=5.4
DECK_SCALE=.25
MID=660

def point(x,y):
    return round(x*SCALE),round(y*SCALE)

def offset(x,y):
    return point(MID+x,MID+y)

SIZE,HEIGHT=point(2*MID,2*MID)
CENTER=offset(0,0)
OX,OY=CENTER[0]-2800,CENTER[1]-670

# Mirror a single shore segment. The slight indents break up the skyline
# without pinching the flanking paths or favouring any of the four homes.
SHORE=[(0,-584),(89,-566),(115,-531),(152,-527),(161,-553),
       (302,-552),(308,-526),(333,-524),(366,-513),(406,-539),(482,-548),
       (534,-544),(548,-502),(544,-450),(569,-399),(564,-344),
       (537,-307),(544,-281),(574,-254),(572,-158),(541,-126),
       (536,-103),(575,-65)]
FOREST=[offset(sx*x,sy*y) for sx,sy in ((1,1),(1,-1),(-1,-1),(-1,1))
        for x,y in (SHORE if sx==sy else SHORE[::-1])]
FLOOR=[FOREST]
# The existing timed PvP encounter has its own independent collision plane.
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
COVER=[]
CLIFFS=[]
ARENA_COVER=[]
PORTAL_AXES=((0,-1),(1,0),(0,1),(-1,0))
RUNES=[offset(508*dx,508*dy) for dx,dy in PORTAL_AXES]
LINKS=(2,3,0,1)
PORTAL_REACH=165
# Distances from pad centre towards the sea. The three edge-on arches
# catch the player's feet near centre, allowing for their body radius.
PORTAL_FRONT=(10*SCALE,2*SCALE,2*SCALE,2*SCALE)
PORTAL_BACK=23*SCALE
PORTAL_HALF_WIDTH=(20*SCALE,24*SCALE,24*SCALE,24*SCALE)

def portal_crossing(start,end):
    """Sweep accepted movement across the opening, even between packets."""
    for i,((x,y),(nx,ny)) in enumerate(zip(RUNES,PORTAL_AXES)):
        a=(start[0]-x)*nx+(start[1]-y)*ny
        b=(end[0]-x)*nx+(end[1]-y)*ny
        front,width=PORTAL_FRONT[i],PORTAL_HALF_WIDTH[i]
        if max(a,b)<front or min(a,b)>PORTAL_BACK:continue
        u=(start[0]-x)*ny-(start[1]-y)*nx
        v=(end[0]-x)*ny-(end[1]-y)*nx
        if a<front<=b or a>PORTAL_BACK>=b:
            edge=front if a<front else PORTAL_BACK
            if abs(u+(v-u)*(edge-a)/(b-a))<=width:return i
        # A diagonal approach can miss the front then enter from the side.
        if i!=0 and (u < -width <= v or u > width >= v):
            edge=-width if u<0 else width
            if front<=a+(b-a)*(edge-u)/(v-u)<=PORTAL_BACK:return i

def barrier(x,y,w,h,kind=None):
    a,b=point(x-w/2,y-h/2)
    u,v=point(x+w/2,y+h/2)
    box=(a,b,u-a,v-b)
    WALLS.append(box)
    if kind:COVER.append((*point(x,y),*point(w,h),kind))
    if kind=="cliff":CLIFFS.append(box)
    return box

# The order fixes each spawn's identity, bounty and role across respawns.
FORMATIONS={
    "small":"swabbie captain swabbie raider gunner raider swabbie swabbie",
    "elite":"gunner captain gunner raider swabbie raider swabbie raider swabbie",
    "boss":"gunner warden gunner raider raider raider swabbie swabbie swabbie swabbie",
}
HEALTH={"swabbie":55,"raider":80,"gunner":64,"captain":144,"warden":360}

def inhabitants():
    for index,c in enumerate(CAMPS):
        lane=0
        for group in c["groups"]:
            for _ in range(group["count"]):
                role=c["mechanics"][lane]
                x,y=c["spawns"][lane]
                hp=HEALTH[role]
                yield dict(id=f"isle{index}-{lane}",npc=role,camp=c,home=(x,y),x=x,y=y,
                           guard=group["center"],rest_angle=group["facing"],
                           respawn=55 if role=="warden" else c["respawn"],
                           base=hp,hp=hp,cap=hp,a=group["facing"],wind=0,brine=0,next=0,phase=index+lane*2,
                           state="idle",spawn=0)
                lane+=1


def camp(i,name,kind,center,sx,sy):
    # Keep the clearing, chart label and floor mask independent of the guards.
    side=kind=="elite"
    w,h={"small":(228,148),"elite":(196,154),"boss":(208,144)}[kind]
    x,y=center
    def at(u,v):
        du,dv=(v,u) if side else (u,v)
        return offset(sx*(x-du),sy*(y-dv))
    corners=[at(u*w,v*h) for u,v in
             [(-.39,-.09),(-.22,-.43),(.22,-.43),(.39,-.09),(.39,.25),(.25,.5),(-.25,.5),(-.39,.25)]]
    spawns=[]
    groups=[]
    roles=FORMATIONS[kind].split()

    def post(a,b,vertical,slots,*,outward=False):
        # Face the lane perpendicular to the wall. Only the central guards
        # stand with their backs to the arena and look out towards the coast.
        facing=atan2(0,sx if outward else -sx) if vertical else atan2(-sy,0)
        groups.append(dict(center=offset(sx*a,sy*b),count=len(slots),facing=facing))
        for along,depth in slots:
            dx,dy=(depth,along) if vertical else (along,depth)
            spawns.append(offset(sx*(a+dx),sy*(b+dy)))

    pair=[(-11,-2),(11,2)]
    if kind=="small":
        # Two pairs on each shoulder, opening towards the lane. The south
        # coping projects over the back row, so keep that rank further in.
        back=513 if sy<0 else 500
        post(180 if sy<0 else 200,back,False,pair)
        post(263,back,False,pair)
        post(294,back-34,False,pair)
        post(161,back-34,False,pair)
    elif kind=="elite":
        # Three staggered trios along the outer wall, captain in the centre.
        trio=[(-12,6),(0,-12),(12,6)]
        middle=217 if sy<0 else 205
        spacing=42 if sy<0 else 44
        post(528,middle,True,trio)
        post(504,middle-spacing,True,trio)
        post(504,middle+spacing,True,trio)
    else:
        # The admiral and escort guard the long wall. A pair covers each
        # of the other two walls, leaving the middle of the clearing open.
        back=315 if sy<0 else 297
        post(274,back,False,[(-14,2),(14,-2)])
        post(192 if sy<0 else 207,back,False,pair)
        post(316,258,True,pair)
        # Each half of a central flank belongs to the nearest admiral.
        # The two halves meet without exchanging IDs, loot or return points.
        post(264,20,True,[(-10,-9),(-10,9),(10,-9),(10,9)],outward=True)
    assert len(spawns)==len(roles)
    CAMPS.append(dict(id=name.lower().replace(" ","-"),name=name,kind=kind,biome=i,
        center=at(0,0),size=point(h,w) if side else point(w,h),boundary=corners,spawns=spawns,
        difficulty={"small":1,"elite":3,"boss":5}[kind],
        aggro=365 if kind!="boss" else 380,leash=440 if kind!="boss" else 480,
        reset=520 if kind!="boss" else 570,respawn=23,loot=["xp","coins"],mechanics=roles,
        groups=groups))

def quadrant(i,side,approach,names):
    # Positive distances point away from the compass. Independent mirrors
    # keep the gates exclusively north and south (never quarter-turn them).
    def at(x,y):
        return offset(side*x,approach*y)
    def wall(x,y,w,h,kind="ruin"):
        return barrier(MID+side*x,MID+approach*y,w,h,kind)
    def road(*points):
        ROUTES.append([at(*p) for p in points])

    name,color,*crews=names
    PORTS.append(at(471,456))
    parapet=[]
    for x,y,w,h in [(546,488,19,80),(519,548,66,17),(469,542,36,17),(537,535,25,26)]:
        wall(x,y,w,h,"base")
        parapet.append((*at(x,y),w*SCALE))
    # The northern vaults have an arched recess. The southern pair sit
    # directly on the timber sill in the corner beside the side rail.
    vault=(512,530) if approach<0 else (514,516)
    BASES.append(dict(name=name,color=color,chest=at(*vault),court=at(489,486),
                      walls=parapet,side=-side,approach=-approach))
    wall(*vault,25,17,None)

    camp(i,crews[0],"small",(231,480),side,approach)
    camp(i,crews[1],"elite",(478,207),side,approach)
    camp(i,crews[2],"boss",(242,278),side,approach)
    # Back walls and short cheeks leave two flanking gaps and a wide mouth.
    wall(230,559,158,22)
    wall(335,527,46,30,"rock")
    wall(125,528,45,33,"rock")
    wall(347,480,24,66)
    wall(113,480,22,66)
    wall(571,207,31,168)
    wall(537,307,49,37,"rock")
    wall(535,107,48,40,"rock")
    # Leave room to turn from the side lane into base above the elite camp.
    # Mirror the setback at both ends of the island, including collision.
    wall(475,304,64,21)
    # Mirror the setback across each side portal for equal approach routes.
    wall(474,112,64,21)
    wall(275,361,85,19)
    wall(169,353,45,18)
    wall(130,326,31,43,"rock")
    wall(361,274,24,80)
    wall(345,219,42,37,"rock")
    # Break long sight lines out of spawn without sealing either exit.
    wall(413,413,49,42,"grove")
    wall(442,395,34,32,"rock")
    wall(403,114,30,43,"grove")
    # Keep the original footprint on both sides of the north portal.
    wall(74,454,34,40,"ruin" if approach<0 else "grove")
    # A hooked outcrop splits the approach from each inner camp. Leave
    # the outer end clear for a retreat behind the captain's parapet.
    wall(74,313,36,36,"grove")
    wall(59,293,25,26,"rock")

    # Overlapping vertical strata form an uninterrupted crescent on each
    # flank. The four short interior ruins protect players contesting centre.
    wall(240,84,66,40,"grove")
    wall(211,43,51,92,"cliff")
    wall(187,103,54,54,"cliff")
    wall(149,134,54,53,"cliff")
    wall(97,156,78,43,"cliff")
    # Freestanding inner ruins. One footprint feeds the server nav grid,
    # client movement and the visible masonry. Leave the cliff gates intact.
    ARENA_COVER.append(len(WALLS))
    wall(100,49,43,15)
    # Bypasses run between the crews, round the headlands and into both gates.
    road((471,456),(384,485),(370,439),(353,389),(278,400),(209,395),(111,381),(0,384))
    road((471,456),(486,369),(399,341),(401,243),(381,181),(339,107),(331,0))
    road((399,341),(353,389))
    road((381,181),(265,166),(195,187),(92,233),(0,235))
    road((381,181),(450,159),(478,207))
    road((331,0),(419,0),(508,0))
    road((209,389),(222,420),(231,480))
    road((265,166),(242,278),(178,255),(92,233))
    if side==1:road((0,508),(0,384),(0,235),(0,156),(0,0))

for i,entry in enumerate([
        ("Violet Watch","#cd8aff","Violet Mutiny","Black Sails","Admiral Vane"),
        ("Emerald Watch","#4de6a1","Bilge Rats","Green Corsairs","Admiral Keel"),
        ("Crimson Watch","#ff6353","Red Knives","Blood Tide","Admiral Ash"),
        ("Sapphire Watch","#4fbfff","Salt Dogs","Blue Marauders","Admiral Storm")]):
    quadrant(i,-1 if i in (0,3) else 1,-1 if i<2 else 1,entry)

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
    return inside(x,y,AREAS[0])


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

def crosses_cliff(a,b):
    # Even long blinks must pass through one of the two stair gates.
    return any(segment_hits(a,b,box) for box in CLIFFS)

def segment_hits(a,b,box):
    lo,hi=0,1
    for start,end,edge,span in zip(a,b,box,box[2:]):
        if start==end:
            if not edge<=start<=edge+span:return False
        else:
            t=(edge-start)/(end-start)
            u=(edge+span-start)/(end-start)
            lo,hi=max(lo,min(t,u)),min(hi,max(t,u))
            if lo>hi:return False
    return True

def on_deck(x,y):
    return inside(x,y,DECK_AREA) and clear(x,y,deck_cells)

nav=Navigation(walk)
nav.step=44  # Fits the narrowest shortcuts around the campsite parapets.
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
            camps=CAMPS,bases=BASES,routes=ROUTES,runes=RUNES,cover=COVER,cliffs=CLIFFS,
            arenaCover=ARENA_COVER,
            links=LINKS,portalReach=PORTAL_REACH,objective=CENTER,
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

    def crosses_cliff(self,a,b):
        return not self.boarded and crosses_cliff(a,b)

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

    def cross_portal(self,p,now,previous=None):
        if self.phase!="islands" or self.finished or not p["alive"]:return
        origin=p["x"],p["y"]
        if previous is None:
            source=next((i for i,pt in enumerate(RUNES) if dist(origin,pt)<=PORTAL_REACH),None)
        else:
            source=portal_crossing(previous,origin)
        if source is None:return
        if (p.get("stun_end",0)>now or p.get("root",0)>now or p.get("caught")
                or p.get("hook_until",0)>now or p.get("dash_end",0)>now
                or p.get("pull") or p.get("dive") or heroes.channeling(p,now)
                or p.get("veil_action") or heroes.disoriented(p,now) or heroes.flying(p,now)):return
        destination=LINKS[source]
        tx,ty=RUNES[destination]
        nx,ny=PORTAL_AXES[destination]
        battle=self.room["battle"]
        if battle.magic.crossed(origin,RUNES[source],19):return
        # Reserve a separate spot for each arrival, always on the island
        # side of the trigger so walking away never sends the player back.
        for side,inward in ((0,0),(-60,0),(60,0),(0,60),(-60,60),(60,60)):
            target=tx+side*ny-inward*nx,ty-side*nx-inward*ny
            if not battle.valid_gate(*target):continue
            if any(q is not p and q["alive"] and dist((q["x"],q["y"]),target)<2*battle.api.RADIUS
                   for q in self.players.values()):continue
            break
        else:return
        # A new movement generation discards in-flight coordinates from the
        # old shore. Do not revive, clear debuffs or move the other clients.
        life=p.get("life",0)+1
        p.update(x=target[0],y=target[1],last_pos=target,travel=0,state_ack=0,
                 life=life,portal_life=life,rope=None)
        battle.previous_targets.pop(p["id"],None)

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
        if action=="portal":
            # A click sent before an automatic crossing belongs to the old shore.
            if "life" not in msg or msg["life"]==p.get("life",0):self.cross_portal(p,now)
            return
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
                              portalLife=p.get("portal_life"),
                              shore=self.ashore.get(p["id"]) if self.phase=="return" else None)
                         for p in self.players.values()])
        if self.phase=="draft":
            data.update(order=self.order,picks=self.picks,hover=self.hover,roster=self.roster)
        return data
