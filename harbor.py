"""Campaign. All positions, including scenery footings, are authored once
in chart coordinates. The server and chart receive the same world units.
"""
from functools import lru_cache
from math import atan2, hypot, dist, sin, cos, pi
from random import uniform, shuffle, random
import heroes
import maelstrom
import model_terrain
import model_zones
from types import SimpleNamespace
import json
from pathlib import Path
from campaign_collision import Field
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
# Three lane pickups per quadrant and one on each approach from the portals.
ISLAND_HEALS=[offset(sx*x,sy*y) for sx in (-1,1) for sy in (-1,1)
              for x,y in ((196,414),(402,228),(120,230))]
ISLAND_HEALS.extend(offset(370*dx,376*dy) for dx,dy in PORTAL_AXES)
LINKS=(2,3,0,1)
PORTAL_REACH=165
# Distances from pad centre towards the sea. The three edge-on arches
# catch the player's feet near centre, allowing for their body radius.
PORTAL_FRONT=(10*SCALE,2*SCALE,2*SCALE,2*SCALE)
PORTAL_BACK=23*SCALE
PORTAL_HALF_WIDTH=(20*SCALE,24*SCALE,24*SCALE,24*SCALE)

def portal_crossing(start,end,runes=RUNES,fronts=PORTAL_FRONT):
    """Sweep accepted movement across the opening, even between packets."""
    for i,((x,y),(nx,ny)) in enumerate(zip(runes,PORTAL_AXES)):
        a=(start[0]-x)*nx+(start[1]-y)*ny
        b=(end[0]-x)*nx+(end[1]-y)*ny
        front,width=fronts[i],PORTAL_HALF_WIDTH[i]
        if max(a,b)<front or min(a,b)>PORTAL_BACK:continue
        u=(start[0]-x)*ny-(start[1]-y)*nx
        v=(end[0]-x)*ny-(end[1]-y)*nx
        # A portal extending onto the pad has a separate landing. Catch
        # feet already inside when a roll or a stun ends, even at rest.
        if front<=0 and front<=b<=PORTAL_BACK and abs(v)<=width:return i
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

# Each quadrant has six independent parties of two melee and two ranged.
ECONOMY=heroes.CAMPAIGN["economy"]
RECOVERY=heroes.CAMPAIGN["recovery"]

def crew_stats(v):
    return heroes.CAMPAIGN["roles"][v["npc"]]


def recovery(p,stats,now):
    if not p["alive"] or p["hp"]<=0:return 0
    cap=heroes.cap(p)
    combat=now<p.get("pvp_until",0)
    recent=[(t,n) for t,n in p["recovery"] if now-t<RECOVERY["window"]]
    remaining=round(cap*RECOVERY["pvpBudget" if combat else "budget"])-sum(n for _,n in recent)
    amount=round(cap*stats["heal"]*(RECOVERY["pvpScale"] if combat else 1))
    gain=max(0,min(cap-p["hp"],remaining,amount))
    if gain:
        p["hp"]+=gain
        recent.append((now,gain))
    p["recovery"]=recent
    return gain


def inhabitants(camps=CAMPS):
    for index,c in enumerate(camps):
        lane=0
        for group in c["groups"]:
            for slot in range(group["count"]):
                facing=group["angles"][slot] if "angles" in group else group["facing"]
                role=c["mechanics"][lane]
                x,y=c["spawns"][lane]
                stats=heroes.CAMPAIGN["roles"][role]
                hp=stats["hp"]
                yield dict(id=f"isle{index}-{lane}",npc=role,camp=c,home=(x,y),x=x,y=y,
                           guard=group["center"],rest_angle=facing,
                           tier=None,respawn=c["respawn"],
                           base=hp,hp=hp,cap=hp,a=facing,wind=0,brine=0,next=0,phase=index+lane*2,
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
    roles=[]

    def post(a,b,vertical,slots,*,outward=False):
        facing=atan2(0,sx if outward else -sx) if vertical else atan2(-sy,0)
        groups.append(dict(center=offset(sx*a,sy*b),count=len(slots),facing=facing))
        for index,(along,depth) in enumerate(slots):
            roles.append("swabbie" if index<len(slots)//2 else "gunner")
            dx,dy=(depth,along) if vertical else (along,depth)
            spawns.append(offset(sx*(a+dx),sy*(b+dy)))

    # Coordinates are distances from the compass. Mirror east/west and
    # stagger the ranks to keep the back line visible past the front one.
    # Southern posts sit a little further in, above the roof of each wall.
    north=sy<0
    if kind=="small":
        # One squad beside the portal, the other near the entrance to base.
        if north:
            post(175,498,False,[(-16,-9),(8,-12),(-8,12),(16,9)])
            post(275,499,False,[(-7,-12),(17,-9),(-17,9),(7,12)])
        else:
            # Keep the southern banner and the tall reeds between the gunners.
            post(172,485,False,[(-12,-11),(12,-11),(-25,11),(25,11)])
            post(285,480,False,[(-12,-11),(12,-11),(-21,11),(21,11)])
    elif kind=="elite":
        # Leave the centre of each coastal clearing open.
        post(512,258 if north else 233,True,[(-7,-12),(17,-12),(-17,10),(7,10)])
        post(514,181 if north else 156,True,[(-17,-12),(7,-12),(-7,10),(17,10)])
    else:
        # One formation in the inner clearing and one beside the arena.
        # The latter faces away from the wall, shielding its gunners.
        post(268,316 if north else 300,False,[(-16,-10),(8,-10),(-8,10),(16,10)])
        post(273,40,True,[(-8,10),(16,10),(-16,-10),(8,-10)],outward=True)
    CAMPS.append(dict(id=name.lower().replace(" ","-"),name=name,kind=kind,biome=i,
        center=at(0,0),size=point(h,w) if side else point(w,h),boundary=corners,spawns=spawns,
        difficulty={"small":1,"elite":3,"boss":5}[kind],
        aggro=365 if kind!="boss" else 380,leash=440 if kind!="boss" else 480,
        reset=520 if kind!="boss" else 570,respawn=heroes.CAMPAIGN["packRespawn"],loot=["xp","coins"],mechanics=roles,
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
        ("Violet Watch","#cd8aff","Violet Mutiny","Black Sails","Violet Guard"),
        ("Emerald Watch","#4de6a1","Bilge Rats","Green Corsairs","Emerald Guard"),
        ("Crimson Watch","#ff6353","Red Knives","Blood Tide","Crimson Guard"),
        ("Sapphire Watch","#4fbfff","Salt Dogs","Blue Marauders","Sapphire Guard")]):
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


# Generated from the rendering geometry by tools/bake_harbor_colliders.mjs.
nav=Field(FOREST,json.loads(Path(__file__).with_name("harbor-colliders.json").read_text()),
          step=round(5*SCALE))
deck_nav=Field([(OX+x,OY+y) for x,y,_,_ in SHIP_PLANES],
               [["cabin",OX+x,OY+y,OX+x+w,OY+y,OX+x+w,OY+y+h,OX+x,OY+y+h]
                for x,y,w,h in CABIN_COVER]+[["statue",OX+x,OY+y,r] for x,y,r in SHIP_BASES],33)
walk=nav.walk
on_deck=deck_nav.walk

def crosses_cliff(a,b):
    # Blinks can clear low cover, but cannot bypass the stair gates.
    return bool(nav.sweep(a,b,.01,flying=True,coast=False))

def portal_zones(runes,fronts=PORTAL_FRONT):
    return [[(x+nx*d-ny*w,y+ny*d+nx*w) for d,w in (
    (front,-width),(PORTAL_BACK,-width),(PORTAL_BACK,width),(front,width))]
    for (x,y),(nx,ny),front,width in zip(runes,PORTAL_AXES,fronts,PORTAL_HALF_WIDTH)]

PORTAL_ZONES=portal_zones(RUNES)

DECK_SPAWNS=[(OX+x,OY+y) for x,y in [(1550,-181),(3700,-181),(3700,1510),(1550,1510)]]
# Harbor playtest rules. Durations are in seconds, distances in deck units.
RULES=heroes.CAMPAIGN["rift"]
GATE_TIME,RESPAWN=RULES["gate"],RULES["respawn"]
GOAL,GEM_VALUE=RULES["goal"],25
PRIZE=(RULES["bonus"],0)
# Trial art, collision and pickups all use the same authored ground points.
TRIAL=json.loads(Path(__file__).with_name("js").joinpath("trial-layout.js").read_text(
    encoding="utf-8").split("export const trial =",1)[1].strip().rstrip(";"))

def trial_point(x,y):
    return x*TRIAL["unit"],y*TRIAL["unit"]

cx,cy=trial_point(*TRIAL["center"])
TRIAL_SPAWNS=[trial_point(*p) for p in TRIAL["spawns"]]
TRIAL_HEALS=[trial_point(*p) for p in TRIAL["heals"]]
RIM=[trial_point(*p) for p in TRIAL["boundary"]]
TRIAL_AREA=prepare(RIM)

def trial_field():
    solids=[]
    for x,y,_,u,v,_ in TRIAL["walls"]:
        # Normal to the segment. End posts are wider than the stone panel.
        k=9/hypot(u-x,v-y)
        dx,dy=(y-v)*k,(u-x)*k
        solids.append(["rock",*trial_point(x+dx,y+dy),*trial_point(u+dx,v+dy),
                       *trial_point(u-dx,v-dy),*trial_point(x-dx,y-dy)])
        for p in ((x,y),(u,v)):
            solids.append(["post",*trial_point(*p),15*TRIAL["unit"]])
    for x,y,_,radius in TRIAL["pillars"]:
        solids.append(["post",*trial_point(x,y),(radius-4)*TRIAL["unit"]])
    return Field(RIM,solids)

trial_nav=trial_field()
# Each line ends inside the two adjacent footprints. The render and both
# movement solvers use these same eight sills, including the angled exits.
def sills(b):
    def at(x,y):return offset(-b["side"]*x,-b["approach"]*y)
    return [(at(550,425),at(435,425)),(at(351,450),at(403,420))]
GATES=[line for base in BASES for line in sills(base)]
gate_nav=Field(FOREST,nav.data["solids"]+[["cliff",*a,*b] for a,b in GATES])
REACH,BANK_REACH=150,360
LOOT_LIFETIME=100
BOOST_DURATION,BOOST_SPEED=3,1.12
MUSTER=[(cx+u,cy+v) for u,v in [(-184,-124),(184,-124),(184,158),(-184,158)]]
DECK_PHASES={"muster","ritual","scatter","battle","last","sudden","prize","recall"}
OPEN_PHASES={"islands","battle","last","sudden"}
# These fields belong to the connection, even across a temporary arena body.
IDENTITY=("session","writer","pump","queue","party","special","lobby_look","bot","bot_account","port","maelstrom","id","name","look","resume","absent","god")


# Per-room chart references keep simultaneous voyages on independent terrain.
PACIFIC=SimpleNamespace(name="harbor",size=SIZE,center=CENTER,rim=FOREST,area=AREAS[0],
    ports=PORTS,bases=BASES,walls=WALLS,cover=COVER,cliffs=CLIFFS,arena=ARENA_COVER,
    camps=CAMPS,gates=GATES,routes=ROUTES,heals=ISLAND_HEALS,runes=RUNES,
    nav=nav,gate_nav=gate_nav,zones=PORTAL_ZONES,portal_front=PORTAL_FRONT)


def challenge(chart):
    chart.area=prepare(chart.rim)
    chart.portal_front=PORTAL_FRONT
    chart.zones=portal_zones(chart.runes)
    solids=json.loads(Path(__file__).with_name(chart.name+"-colliders.json").read_text())
    chart.nav=Field(chart.rim,solids,step=round(5*SCALE))
    chart.gate_nav=Field(chart.rim,solids+[["cliff",*a,*b] for a,b in chart.gates])
    return chart


REACH_CHART=challenge(SimpleNamespace(**maelstrom.build(point,heroes.CAMPAIGN["packRespawn"])))
HERO_CHART=challenge(SimpleNamespace(**maelstrom.build(point,heroes.CAMPAIGN["packRespawn"],hero=True)))
def model_chart(values,zones=(),*,ffa=False):
    span=tuple(max(axis)-min(axis) for axis in zip(*HERO_CHART.rim))
    chart=model_terrain.build(HERO_CHART.size,span,values,heroes.CAMPAIGN["packRespawn"],zones,ffa=ffa)
    chart.area=prepare(chart.rim)
    # The south-facing pool projects in front of the lintel. Start at its
    # visible swirl, leaving the arrival point 15 map units up the lane.
    chart.portal_front=(*PORTAL_FRONT[:2],-3*chart.model["sy"],PORTAL_FRONT[3])
    chart.zones=portal_zones(chart.runes,chart.portal_front)
    return chart


ISLANDS={"harbor":PACIFIC,"maelstrom":REACH_CHART,"hero":model_chart({},ffa=True),"model":model_chart({})}


@lru_cache(maxsize=2)
def saved_chart(ffa, zones):
    # Only the read-only, saved geometry is shared. Each edit constructs
    # a new chart and active matches retain their original collision field.
    return model_chart({},[list(zone) for zone in zones],ffa=ffa)


def preload_charts():
    # Avoid a synchronous first build on the socket loop when another
    # match is already in play. A missing file uses the default islands.
    try:
        zones=tuple(map(tuple,model_zones.load()))
        if zones:
            for ffa in (True,False):
                saved_chart(ffa,zones)
    except (OSError,ValueError):
        pass


def layout(standalone=False,chart=PACIFIC):
    if standalone:
        # Preserve stage index 1 without sending island meshes and navigation.
        return [[],[],TRIAL["width"],TRIAL_SPAWNS,(cx,cy),TRIAL["height"],[],
                dict(collision=[None,trial_nav.data],rules=dict(muster=MUSTER,respawn=RESPAWN))]
    if hasattr(chart,"model"):
        # The editor needs only the island. The FFA also has a timed Trial.
        world=dict(scale=SCALE,island=chart.name,model=chart.model,camps=chart.camps,
                   bases=chart.bases,routes=[],runes=chart.runes,cover=[],cliffs=[],arenaCover=[],
                   collision=[chart.nav.data],gates=chart.gates,portalZones=chart.zones,links=LINKS,
                   portalReach=PORTAL_REACH,objective=chart.center,
                   rules=dict(goal=GOAL,gem=GEM_VALUE,reach=REACH,bank=BANK_REACH,
                              prize=PRIZE,respawn=RESPAWN))
        if chart.name=="hero":
            world["collision"].append(trial_nav.data)
            world["rules"]["muster"]=MUSTER
        return [[chart.rim],[],chart.size,chart.ports,chart.center,chart.size,[],world]
    return [[chart.rim],chart.walls,chart.size,chart.ports,chart.center,chart.size,[],
            dict(scale=SCALE,island=chart.name,ship=(OX,OY),deck=FLAGSHIP,
            deckWalls=DECK_WALLS,deckScale=DECK_SCALE,
            camps=chart.camps,bases=chart.bases,routes=chart.routes,runes=chart.runes,
            bridges=getattr(chart,"bridges",[]),
            cover=chart.cover,cliffs=chart.cliffs,arenaCover=chart.arena,
            collision=[chart.nav.data,trial_nav.data],gates=chart.gates,portalZones=chart.zones,
            links=LINKS,portalReach=PORTAL_REACH,objective=chart.center,
            rules=dict(goal=GOAL,gem=GEM_VALUE,reach=REACH,bank=BANK_REACH,prize=PRIZE,
                       muster=MUSTER,respawn=RESPAWN))]


class Harbor:
    def __init__(self,room,roster,now):
        self.room=room
        self.model=room["mode"]=="model"
        self.carried=self.model or room["mode"] in ("maelstrom","hero")
        self.standalone=room["mode"]=="trial"
        self.chart=ISLANDS.get(room["mode"],PACIFIC)
        # Share the terrain, not the sandbox's roster, editing or victory rules.
        self.terrain=hasattr(self.chart,"model")
        if self.terrain:
            self.zone_version=0
            self.zone_redo=[]
            self.zones=self.saved_zones=[]
            try:
                zones=model_zones.load()
                if zones:
                    self.chart=saved_chart(not self.model,tuple(map(tuple,zones)))
                    self.zones=self.saved_zones=zones
            except (ValueError,OSError) as exc:
                print("Model Map zones unavailable:",exc,flush=True)
        self.paused=0
        self.frozen_at=None
        self.saved={}
        self.hunt={}
        self.banking={}
        self.pack_timers={}
        # Account duels omit guests. Keep a separate match report
        # across the temporary Trial bodies, including guests and bots.
        self.kill_feed=[]
        self.kill_matrix={}
        self.trial_totals={}
        self.hunt_start=None
        self.hunt_serial=0
        self.taken=None
        self.next_hunt=RULES["firstHunt" if self.terrain else "huntInterval"]
        self.hunt_warning=RULES["huntWarning"]
        self.hunts_claimed=0
        self.peak_gold=0
        self.winner=None
        self.tried=self.model
        self.revision=0
        self.nav=self.chart.nav
        self.ashore={}
        self.start=None
        self.champion=None
        self.prize_paid=0
        self.finished=False
        self.loot={}
        self.serial=0
        self.spots=TRIAL_SPAWNS
        self.set_phase("loading",now,RULES["loadTimeout"])
        # Assign the decks once. Revives, the loading chart and the return
        # from the Trial all use the same port for the rest of the match.
        ports=list(range(len(self.chart.ports)))
        if room["mode"]=="hero":shuffle(ports)
        for slot,p in enumerate(self.players.values()):
            i=ports[slot%len(ports)]
            x,y=self.start_position(i)
            p.update(port=i,maelstrom=self.carried,x=x,y=y,harbor=True,brine=0,gems=0,potion=False,quick_until=0,
                     lobby_look=p["look"],respawn_at=0,bank_after=0)

    def layout(self):
        data=layout(self.standalone,self.chart)
        if self.model:
            data[7]["editable"]=self.room.get("edit_model",False)
            data[7]["zoneState"]=self.zone_state()
        return data

    def zone_state(self):
        return dict(version=self.zone_version,redo=bool(self.zone_redo),dirty=self.zones!=self.saved_zones)

    def edit_zone(self,msg):
        if msg.get("version")!=self.zone_version:
            raise ValueError("Map changed. Try again.")
        action=msg.get("action")
        zones,redo=self.zones,self.zone_redo
        if action=="draw":
            zones,redo=[*zones,model_zones.validate(msg.get("zone"))],[]
        elif action=="undo" and zones:
            zones,redo=zones[:-1],[*redo,zones[-1]]
        elif action=="redo" and redo:
            zones,redo=[*zones,redo[-1]],redo[:-1]
        elif action=="save":
            # A saved survey must also work at the default scale on the host.
            model_chart({},zones)
            model_zones.save(zones)
            self.saved_zones=zones
            return
        else:
            raise ValueError("Nothing to change")
        chart=model_chart(self.chart.model["settings"],zones)
        self.zones,self.zone_redo=zones,redo
        self.zone_version+=1
        self.chart,self.nav=chart,chart.nav
        battle=self.room["battle"]
        # Sweeps assume a free starting point. Only move actors actually
        # covered by this edit, and invalidate paths without resetting combat.
        for p in self.players.values():
            pos=p["x"],p["y"]
            if not self.walk(*pos):
                self.move(p,self.nav.closest(pos) or self.spawn(p))
                p.update(life=p.get("life",0)+1,dash_end=0,dive=None,pull=None)
                battle.previous_targets.pop(p["id"],None)
        for u in battle.units:
            # Guards cache a course until planAt, even while returning to camp.
            u.update(course=[],planAt=0)
            if not self.walk(u["x"],u["y"]):
                u["x"],u["y"]=u["home"]
                battle.previous_targets.pop(u["id"],None)

    def change_model(self,values):
        """Install one complete immutable survey for this room, including a new path cache."""
        chart=model_chart(values,self.zones)
        factor=chart.size/self.chart.size
        battle=self.room["battle"]
        self.room["deck"]=chart.walls
        self.chart,self.nav=chart,chart.nav
        self.revision+=1
        for p in self.players.values():
            dest=p["x"]*factor,p["y"]*factor
            if not self.walk(*dest):dest=self.spawn(p)
            p.update(x=dest[0],y=dest[1],last_pos=dest,life=p.get("life",0)+1,travel=0,state_ack=0,
                     path=[],think=0,rope=None,dive=None,pull=None,dash_end=0,hook_until=0)
        timers={}
        if bool(chart.camps)!=bool(battle.units):
            battle.units=list(inhabitants(chart.camps))
            battle.previous_targets.clear()
            battle.shots.clear()
        for u,base in zip(battle.units,inhabitants(chart.camps)):
            if u["guard"] in self.pack_timers:timers[base["guard"]]=self.pack_timers[u["guard"]]
            dest=u["x"]*factor,u["y"]*factor
            if not self.walk(*dest):dest=base["home"]
            u.update(x=dest[0],y=dest[1],camp=base["camp"],guard=base["guard"],home=base["home"],
                     course=[],planAt=0)
        self.pack_timers=timers
        if factor!=1:
            for item in battle.coins:
                if item.get("potion"):
                    item["x"]*=factor
                    item["y"]*=factor
            for _,_,drop in self.loot.values():
                drop[1]*=factor
                drop[2]*=factor
            battle.shots.clear()
            battle.zones.clear()
            battle.previous_targets.clear()

    @property
    def players(self):
        return self.room["players"]

    @property
    def boarded(self):
        return self.standalone or self.phase in DECK_PHASES or (self.phase=="victory" and self.frozen_at is not None)

    @property
    def locked(self):
        return self.phase not in OPEN_PHASES or self.finished

    def set_phase(self,phase,now,duration):
        if phase!="islands":self.banking.clear()
        self.phase=phase
        self.until=now+duration
        self.duration=duration
        self.nav=trial_nav if self.boarded else self.chart.gate_nav if phase=="gate" else self.chart.nav
        self.room["deck"]=[] if self.boarded else self.chart.walls

    def dry(self,x,y):
        return inside(x,y,TRIAL_AREA) if self.boarded else inside(x,y,self.chart.area)

    def crosses_cliff(self,a,b):
        return not self.boarded and bool(self.chart.nav.sweep(a,b,.01,flying=True,coast=False))

    def walk(self,x,y):
        return self.nav.walkable(x,y)

    def start_position(self,port):
        if self.standalone:return MUSTER[port]
        return getattr(self.chart,"starts",self.chart.ports)[port]

    def spawn(self,p):
        spot=(self.spots if self.boarded else self.chart.ports)[p["port"]]
        if self.model:
            # More than four captains can share the four bases. Keep the
            # original spawn unless someone is already standing on it.
            others=[(q["x"],q["y"]) for q in self.players.values() if q is not p and q["alive"]]
            if any(dist(spot,q)<60 for q in others):
                for radius in (72,144,216):
                    for i in range(8):
                        a=i*pi/4
                        pos=spot[0]+radius*cos(a),spot[1]+radius*sin(a)
                        if self.walk(*pos) and all(dist(pos,q)>=60 for q in others):
                            return pos
        return spot

    def move(self,p,spot):
        p.update(x=spot[0],y=spot[1],last_pos=spot,travel=0,state_ack=0,
                 dodge=False,rope=None,root=0,brine=0,stun_end=0,vortex_safe=0)

    def revive(self,p,spot,now):
        self.move(p,spot)
        heroes.combat.clear_life(p)
        if self.phase in ("islands","battle"):heroes.boost_respawn(p,now)
        self.room["battle"].emit("rebirth",id=p["id"],x=p["x"],y=p["y"])
        p.update(alive=True,hp=heroes.cap(p),xp_budget=heroes.cap(p),respawn_at=0,
                 life=p.get("life",0)+1,safe=now+heroes.CAMPAIGN["spawnShield"],shield=0,resolve_until=0)

    def clock(self,real):
        # Countdown and trial deadlines use monotonic time. The island has
        # its own clock so all absolute cooldowns, AI and loot deadlines pause.
        if self.boarded:return real
        return (self.frozen_at if self.frozen_at is not None else real)-self.paused

    def preparation(self,now):
        if self.model:
            self.start=self.room["started"]=now
            self.revision+=1
            self.set_phase("islands",now,86400)
            return
        if self.standalone:
            self.start=self.room["started"]=now
            self.transfer("muster",now)
            return
        self.revision+=1
        self.set_phase("gate",now,GATE_TIME)
        self.room["started"]=self.until
        for p in self.players.values():self.move(p,self.start_position(p["port"]))

    def start_forest(self,now):
        self.start=self.room["started"]=now
        self.set_phase("islands",now,0 if self.terrain else RULES["awakening"])
        self.room["battle"].now=now
        self.revision+=1

    def drop(self,x,y,now,gold=0,gems=0):
        if not (gold or gems):return
        self.serial+=1
        self.loot[self.serial]=(self.boarded,now+LOOT_LIFETIME,
                                [self.serial,round(x),round(y),gold,gems])

    def crew_fallen(self,v,now):
        # The guard point identifies one pack, even if it is chasing away
        # from home. No individual respawn while any pack member is alive.
        guard=v["guard"]
        v["return_at"]=float("inf")
        pack=[u for u in self.room["battle"].units if u["guard"]==guard]
        if any(u["hp"] for u in pack):return
        until=now+v["respawn"]
        self.pack_timers[guard]=until
        for u in pack:u["return_at"]=until

    def credit(self,p,gold,gems,now):
        if self.carried:
            gold+=gems*GEM_VALUE
            gems=0
        p["wallet"]+=gold
        p["gems"]+=gems
        if self.carried:
            p["objective"]=p["wallet"]
            self.peak_gold=max(self.peak_gold,p["wallet"])
            if not self.model and p["wallet"]>=GOAL and self.winner is None:
                # Lock the result immediately, let the last coins fly home.
                self.winner=p["id"]
                self.set_phase("victory",now if self.boarded else now+self.paused,1.45)
        return gold,gems

    def reward(self,p,v,now):
        if self.winner is not None:return
        # A life can be settled only once, including simultaneous AoE hits.
        if v.get("paid")==v["spawn"]:return
        v["paid"]=v["spawn"]
        stats=crew_stats(v)
        before=p["xp"]
        heroes.award(self.room,p,stats["xp"])
        xp=p["xp"]-before
        home=p["port"]==v["camp"]["biome"]
        gold,gems=stats["gold"]*RULES["mobGoldScale"],stats["gems"]
        # A neutral Crown pack pays every player equally, with no second
        # invasion multiplier or random gem on top of the guaranteed bonus.
        bonus=v["camp"].get("goldBonus",0)
        if bonus:gold=round(gold*(100+bonus)/100)
        elif not home:gold=round(gold*ECONOMY["away"])
        x,y=v["x"],v["y"]
        if not bonus and not home and not gems and gold and random()<.08:gems=1
        gold,gems=self.credit(p,gold,gems,now)
        heal=recovery(p,stats,now)
        speed=p["alive"] and p["hp"]>0 and now>=p.get("pvp_until",0) and random()<.12
        if speed:p.update(quick_until=now+BOOST_DURATION,quick_speed=BOOST_SPEED)
        # One independent roll per paid monster, even on a multi-hit kill.
        potion=heroes.CAMPAIGN["healingPotion"]
        if self.terrain and self.phase=="islands" and random()<1/potion["dropOdds"]:
            self.room["battle"].coins.append(dict(x=x,y=y,at=now,potion=True,expires=now+potion["lifetime"]))
        self.room["battle"].emit("bounty",id=p["id"],x=x,y=y,gold=gold,gems=gems,
                                 bonus="speed" if speed else "",heal=heal,tier=v.get("tier"),
                                 xp=xp,target=v["id"],spawn=v["spawn"])

    REPORT_FIELDS=("frags","deaths","assists","damage","damageTaken")

    def record_kill(self,killer,victim,real):
        counts=self.kill_matrix.setdefault(killer,{})
        counts[victim]=counts.get(victim,0)+1
        self.kill_feed.insert(0,[max(0,int(real-self.room["started"])),killer,victim])
        del self.kill_feed[6:]

    def finish_report(self,rows):
        # A carried bank can hit the goal during the Trial itself. Merge
        # the saved island stats in that case, or the Trial stats on land.
        extra=self.saved if self.boarded else self.trial_totals
        for row in rows:
            pid=row["id"]
            prior=extra.get(pid,{})
            for key in self.REPORT_FIELDS:
                row[key]=row.get(key,0)+prior.get(key,0)
            row["killsByVictim"]=self.kill_matrix.get(pid,{}).copy()

    def fallen(self,p,now,killer=None):
        if self.boarded and not self.carried:return
        pid=p["id"]
        self.banking.pop(pid,None)
        self.hunt.pop(pid,None)
        last_hit=killer and killer is not p and self.players.get(killer["id"]) is killer and not killer.get("npc")
        if self.carried:
            # One integer transfer, rounded to the closest coin (half up).
            take=(p["wallet"]+5)//10
            p["wallet"]-=take
            p.update(objective=p["wallet"],quick_until=0)
            if last_hit and take:
                self.credit(killer,take,0,now)
                killer["prey"][pid]=now+ECONOMY["repeat"]
                self.room["battle"].emit("plunder",id=killer["id"],target=pid,gold=take,
                                         x=p["x"],y=p["y"],voyage=self.revision)
            return
        gold=round(p["wallet"]*ECONOMY["lost"])
        if last_hit:
            # Only the last hit loots the bag. Repeat protection applies to
            # newly minted kill gold, never to the victim's existing coins.
            prey=killer["prey"]
            bonus=RULES["killGold"] if now>=prey.get(pid,0) else 0
            prey[pid]=now+ECONOMY["repeat"]
            take=p["wallet"]+bonus
            killer["wallet"]+=take
            gold=0
            p["wallet"]=0
            if take:
                self.room["battle"].emit("plunder",id=killer["id"],target=pid,gold=take,
                                         x=p["x"],y=p["y"],voyage=self.revision)
        self.drop(p["x"],p["y"],now,gold,p["gems"])
        p.update(wallet=p["wallet"]-gold,gems=0,quick_until=0,respawn_at=now+RESPAWN)

    def interrupt_bank(self,p,now):
        if self.carried:return
        if self.phase=="islands":
            self.banking.pop(p["id"],None)
            p["bank_after"]=now+RULES["bankDelay"]

    def settle_banks(self,now):
        if self.carried:return
        # Use the match clock, not the number of frames or interaction packets.
        # Whole gems consume the same budget as their gold equivalent.
        for pid,p in self.players.items():
            ready=max(p.get("bank_after",0),p.get("stun_end",0),p.get("root",0))
            if (not p["alive"] or not (p["wallet"] or p["gems"]) or now<ready
                    or dist((p["x"],p["y"]),self.chart.bases[p["port"]]["chest"])>BANK_REACH):
                self.banking.pop(pid,None)
                continue
            start,paid=self.banking.get(pid,(now,0))
            budget=max(0,int((now-start)*RULES["bankRate"]+1e-6)-paid)
            coins=min(p["wallet"],budget)
            gems=min(p["gems"],(budget-coins)//GEM_VALUE)
            amount=coins+gems*GEM_VALUE
            p["wallet"]-=coins
            p["gems"]-=gems
            p["objective"]+=amount
            if p["objective"]>=GOAL:
                self.finished=True
                self.winner=pid
                self.set_phase("victory",now,4)
                return
            if not (p["wallet"] or p["gems"]):del self.banking[pid]
            else:self.banking[pid]=(start,paid+amount)

    def cross_portal(self,p,now,previous=None,*,travel_end=None):
        if self.phase!="islands" or self.finished or not p["alive"]:return
        origin=p["x"],p["y"]
        if previous is None:
            source=next((i for i,pt in enumerate(self.chart.runes) if dist(origin,pt)<=PORTAL_REACH),None)
        else:
            source=portal_crossing(previous,origin,self.chart.runes,self.chart.portal_front)
        if source is None:return
        # A server-owned rush/dive locks client movement until it lands.
        # Only that exact lock can be interrupted, never an enemy root.
        own_lock=travel_end is not None and p.get("root")==travel_end
        if (p.get("stun_end",0)>now or p.get("caught")
                or (not own_lock and (p.get("root",0)>now or p.get("dive")))
                or p.get("pull") or heroes.channeling(p,now)
                or p.get("veil_action") or heroes.disoriented(p,now) or heroes.flying(p,now)):return
        destination=LINKS[source]
        tx,ty=self.chart.runes[destination]
        nx,ny=PORTAL_AXES[destination]
        if self.terrain and destination==2:
            # Land ahead of the south lintel, on the lane side of the pool.
            ty-=18*self.chart.model["sy"]
        battle=self.room["battle"]
        if battle.magic.crossed(origin,self.chart.runes[source],19):return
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
                 life=life,portal_life=life,rope=None,hook_until=0,dash_end=0,dodge=False)
        if own_lock:p["root"]=0
        p.pop("legend_until",None)
        battle.previous_targets.pop(p["id"],None)
        return True

    def interact(self,p,msg,now):
        if msg.get("voyage")!=self.revision or not p["alive"] or self.finished:return
        action=msg.get("action")
        if self.locked or p.get("stun_end",0)>now or p.get("root",0)>now:return
        pos=(p["x"],p["y"])
        if action=="potion":
            if self.phase!="islands" or not p.get("potion") or msg.get("life")!=p.get("life",0):return
            gain=min(heroes.cap(p)-p["hp"],heroes.CAMPAIGN["healingPotion"]["hp"])
            if gain<=0:return
            p["potion"]=False
            p["hp"]+=gain
            self.room["battle"].emit("coin",id=p["id"],x=p["x"],y=p["y"],gain=gain,drank=True)
            return
        if action=="portal":
            # A click sent before an automatic crossing belongs to the old shore.
            if "life" not in msg or msg["life"]==p.get("life",0):self.cross_portal(p,now)
            return
        if action=="pickup":
            n=msg.get("item")
            if type(n)!=int or n not in self.loot:return
            deck,end,(_,x,y,gold,gems)=self.loot[n]
            if deck!=self.boarded or now>=end or dist(pos,(x,y))>REACH:return
            self.credit(p,gold,gems,now)
            del self.loot[n]

    def duel_plan(self,bot,previous,now):
        # Sample on decision ticks, never per frame. An error lasts one
        # aim correction, while a movement decision lasts a whole strafe.
        target=bot["target"]
        if not target:
            bot["aim_error"]=0
            bot.pop("duel_range",None)
            return
        if "caution" not in bot:
            bot["caution"]=random()
        caution=bot["caution"]
        farm=target.get("npc",False)
        if previous is not target:
            reaction=uniform(.08,.16) if farm else uniform(.18,.36)
            bot["fire_at"]=max(bot.get("fire_at",0),now+reaction)
        if previous is not target or now>=bot.get("footwork_until",0):
            bot["footwork_until"]=now+uniform(.68,1.42)
            if random()<.7:bot["strafe"]=-bot.get("strafe",1)
            melee=bot["look"] in ("rift","monk")
            reach=85 if melee else 265+60*caution
            if not farm:
                # Back off while wounded, except for occasional overcommitment.
                if now>=bot.get("risk_after",0) and random()<.16-.07*caution:
                    reach=45 if melee else 129
                    bot["risk_after"]=now+4
                elif bot["hp"]<heroes.cap(bot)*.37 and target["hp"]>bot["hp"]:
                    reach+=135
            bot["duel_range"]=reach+uniform(-20,20)

        # Account for lateral motion without tracking a dodge instantly.
        dx,dy=target["x"]-bot["x"],target["y"]-bot["y"]
        distance=max(1,hypot(dx,dy))
        side=(dx*target.get("vy",0)-dy*target.get("vx",0))/distance
        lead=max(-.18,min(.18,side/1400))
        error=uniform(-.043,.043)+lead*uniform(.15,.83)
        if not farm and now>=bot.get("slip_after",0) and random()<.10+min(.09,abs(side)/2400):
            error=uniform(.19,.32)*(-1 if random()<.5 else 1)
            bot["slip_after"]=now+1.55
        bot["aim_error"]=error*min(1,distance/180)

    def plan(self,bot,now):
        # Use the normal attack, steering and swept movement paths. Expensive
        # A* routes are retained while a distant objective stays in place.
        here=bot["x"],bot["y"]
        bot["think"]=now+.28+random()*.13
        def distance(q):return dist(here,(q["x"],q["y"]))
        enemies=[q for q in self.players.values() if q is not bot and q["alive"] and q.get("hidden",0)<=now]
        rivals=[q for q in enemies if distance(q)<520]
        def interact(action,**msg):self.interact(bot,dict(voyage=self.revision,action=action,**msg),now)
        if not self.boarded:
            for n,(_,_,(_,x,y,_,_)) in list(self.loot.items()):
                if dist(here,(x,y))<=REACH:interact("pickup",item=n)
            if bot["id"] in self.banking:
                bot.update(path=[],hold=True,target=None)
                return
        units=[q for q in self.room["battle"].units if q["hp"]>0] if not self.boarded else []
        # Healthy captains who have farmed two packs may risk the court.
        # After clearing it, fan back out. Nearby PvP always takes priority.
        if self.chart.name=="hero" and units and not rivals and bot["xp"]>=88 and bot["hp"]>=heroes.cap(bot)*.7:
            crown=[q for q in units if q["camp"].get("goldBonus")]
            if crown:units=crown
        target=min(rivals or (enemies if self.boarded else units),key=distance,default=None)
        heading_home=not self.carried and not self.boarded and bot["wallet"]>=heroes.CAMPAIGN["satchel"]["fullGold"]
        # Let wounded bots contest nearby potions without crossing walls.
        potion=None
        if bot["hp"]<heroes.cap(bot)*.65:
            potion=min((q for q in self.room["battle"].coins if q.get("heal") and q["at"]<=now
                        and distance(q)<570 and self.nav.clear(here,(q["x"],q["y"]))),
                       key=distance,default=None)
        if potion:
            goal=potion["x"],potion["y"]
        elif heading_home:
            port=bot["port"]
            goal=tuple((a+b)/2 for a,b in zip(self.chart.ports[port],self.chart.bases[port]["chest"]))
        elif not self.boarded and (self.hunt_start is not None or (
                self.start is not None and 0<self.next_hunt-(now-self.start)<8
                and bot["hp"]>heroes.cap(bot)*.55 and (self.carried or bot["wallet"]<600))):
            goal=self.chart.center
        elif target:
            goal=(target["x"],target["y"])
        else:goal=(cx,cy) if self.boarded else self.chart.center
        previous=bot.get("target")
        bot["target"]=target if target and distance(target)<640 and self.nav.clear(here,(target["x"],target["y"])) else None
        if self.chart.name=="hero":
            self.duel_plan(bot,previous,now)
        # M2 has no windup. A bot can dodge a visible incoming shot only
        # on its normal decision tick and spends its real Space cooldown.
        if bot["target"] and not target.get("npc") and not heroes.stationary(bot,now):
            for shot in self.room["battle"].shots:
                if shot["p"] is not target or shot["slot"] not in ("r","shockwave","phantom"):continue
                dx,dy=here[0]-shot["x"],here[1]-shot["y"]
                along=cos(shot["a"])*dx+sin(shot["a"])*dy
                across=cos(shot["a"])*dy-sin(shot["a"])*dx
                if 0<along<shot["left"] and abs(across)<48:
                    if self.chart.name=="hero" and random()>.66+.19*bot["caution"]:
                        break
                    self.room["battle"].cast(bot,"dash",0)
                    break
        if goal==self.chart.center and dist(here,goal)<90:
            bot.update(path=[],hold=True)
            return
        bot["hold"]=False
        if not potion and bot["target"] and distance(target)<min(300,heroes.spec(bot,heroes.combat.basic_attack(bot["look"]))[2]*.74) and goal!=self.chart.center and not heading_home:
            bot["path"]=[]
        elif self.nav.clear(here,goal):
            bot["path"]=[goal]
        elif not bot.get("path") or dist(goal,bot.get("plan_goal",here))>145:
            bot.update(path=self.nav.route(here,goal,connected=True),plan_goal=goal)

    def transfer(self,phase,now):
        self.revision+=1
        duration=RULES[phase]
        self.set_phase(phase,now,duration)

    def treasure(self,now):
        elapsed=now-self.start
        # A late hunt can only follow a claimed first chest. Let the
        # winner's reveal finish before starting a new countdown.
        if (self.terrain and self.hunts_claimed==1 and self.next_hunt==float("inf")
                and self.peak_gold>=RULES["lastHuntGold"] and (not self.taken or now-self.taken[1]>=3)):
            self.hunt_serial+=1
            self.hunt_warning=RULES["lastWarning"]
            self.next_hunt=elapsed+self.hunt_warning
        if self.hunt_start is None:
            if elapsed+1e-8<self.next_hunt:return
            self.hunt_start=self.start+self.next_hunt
            self.taken=None
        for pid,p in self.players.items():
            if not p["alive"] or dist((p["x"],p["y"]),self.chart.center)>RULES["huntRadius"]:
                self.hunt.pop(pid,None)
            else:
                self.hunt.setdefault(pid,now)
        if not self.hunt:return
        pid=min(self.hunt,key=self.hunt.get)
        if now-self.hunt[pid]<RULES["huntHold"]:return
        p=self.players[pid]
        self.credit(p,RULES["huntGold"],0,now)
        heroes.award(self.room,p,ECONOMY["huntXP"])
        self.taken=(pid,now)
        self.hunt.clear()
        self.hunt_start=None
        self.hunts_claimed+=1
        self.next_hunt=float("inf") if self.terrain else elapsed+RULES["huntInterval"]

    def warn_chest(self,real):
        elapsed=self.clock(real)-self.start
        self.hunt.clear()
        self.taken=self.hunt_start=None
        self.hunt_serial+=1
        self.hunt_warning=RULES["huntWarning"]
        self.next_hunt=elapsed+self.hunt_warning

    def lift(self,real):
        self.champion=None
        self.tried=True
        self.frozen_at=real
        self.island=self.room["battle"]
        # Account duels belong to the whole match, even if a player reaches
        # the gold goal during the Trial and never returns to the island.
        # End casts once. No transient references to targets or projectiles
        # can survive a dimension change. Preserve the island simulation itself.
        boosts={pid:p["quick_until"] for pid,p in self.players.items()}
        self.island.break_travel()
        self.transfer("dusk",real)
        # Freeze the island immediately. These exact spots are also the return points.
        for pid,p in self.players.items():
            self.ashore[pid]=p["x"],p["y"]
            p["quick_until"]=boosts[pid]
            self.saved[pid]={k:v for k,v in p.items() if k not in IDENTITY}
            p.update(alive=True,hp=max(1,p["hp"]),respawn_at=0)

    def summon(self,real):
        self.transfer("muster",real)
        api=self.island.api
        for p in self.players.values():
            # Keep the dictionary used by the socket pump, replace its game
            # fields with a fresh body. No nested kit or cooldown is shared.
            identity={k:p[k] for k in IDENTITY if k in p}
            spot=MUSTER[p["port"]]
            fresh=api.new_player(self.room,p["id"],p["name"],spot,look=p["look"])
            p.clear()
            p.update(fresh)
            p.update(identity)
            p.update(harbor=True,brine=0,stun_end=0,vortex_safe=0,objective=self.saved[p["id"]]["objective"],
                     quick_until=0,gems=0,respawn_at=0,life=self.saved[p["id"]].get("life",0)+1,
                     active=0,root=0,damage=0,assists=0,helpers={},losses={},bestRun=0,combo=0,
                     combo_until=0,drain_end=0,pending_shots={},blade_ready=0,orbit_ready=0,wall_ready=0,
                     fire_at=real,think=0,path=[],aim_error=0,strafe=1,dodge_ready=0,dodge_until=0)
        self.room["battle"]=heroes.Arena(api,self.room)
        self.equip_trial()
        if self.carried:
            for p in self.players.values():p["wallet"]=p["objective"]=self.saved[p["id"]]["wallet"]

    def add_player(self,p):
        # A late arrival needs a real island body as well as a Trial body.
        counts=[0]*len(self.chart.ports)
        for group in (self.players,self.room.get("joining",{})):
            for q in group.values():
                if q is not p:counts[q["port"]]+=1
        i=counts.index(min(counts))
        p.update(port=i,maelstrom=self.carried,life=0,harbor=True,gems=0,potion=False,quick_until=0,lobby_look=p["look"],respawn_at=0,bank_after=0)
        self.move(p,self.start_position(i) if self.phase in ("loading","gate") else self.chart.ports[i])
        heroes.reset(p)
        if self.frozen_at is not None:
            self.saved[p["id"]]={k:v for k,v in p.items() if k not in IDENTITY}
            self.ashore[p["id"]]=self.chart.ports[i]
        if self.boarded:
            p["life"]+=1
            self.move(p,MUSTER[i] if self.phase in ("loading","muster","ritual") else self.spawn(p))
            heroes.combat.reset(p)
            self.equip_challenger(p)
            if self.phase in ("last","sudden"):
                self.contenders.append(p["id"])
                self.tie[p["id"]]=max(self.tie.values(),default=-1)+1

    def remove_player(self,pid):
        for group in (self.saved,self.ashore,self.hunt,self.banking,getattr(self,"tie",{})):
            group.pop(pid,None)
        if pid in getattr(self,"contenders",()):self.contenders.remove(pid)
        if self.champion==pid:self.champion=None
        if self.taken and self.taken[0]==pid:self.taken=None

    def equip_trial(self):
        for p in self.players.values():self.equip_challenger(p)

    def equip_challenger(self,p):
        levels=heroes.thresholds(p)
        p.update(level=len(levels),peak=len(levels),xp=levels[-1],safe=0,
                     a=atan2(cy-p["y"],cx-p["x"]))

    def restore(self,real):
        self.transfer("return",real)
        self.room["battle"]=self.island
        for pid,p in self.players.items():
            life=p["life"]+1
            self.trial_totals[pid]={k:p.get(k,0) for k in self.REPORT_FIELDS}
            keep={k:p[k] for k in IDENTITY if k in p}
            if self.carried:keep.update(wallet=p["wallet"],objective=p["wallet"])
            p.clear()
            p.update(self.saved[pid])
            p.update(keep)
            if p.get("bot"):
                p.update(strafe=1,dodge_ready=0,dodge_until=0,aim_error=0,fire_at=0,hold=False,target=None)
            p.update(life=life,last_pos=self.ashore[pid],state_ack=0,travel=0,alive=True,
                     hp=max(1,p["hp"]),respawn_at=0)
        self.island.now=self.clock(real)

    def land(self,real):
        self.paused+=real-self.frozen_at
        self.frozen_at=None
        now=self.clock(real)
        self.revision+=1
        self.set_phase("islands",real,0)
        for pid,p in self.players.items():
            saved=self.saved[pid]
            if self.carried and pid==self.champion and p["wallet"]>=GOAL:self.credit(p,0,0,now)
            p.update(alive=saved["alive"],hp=saved["hp"],respawn_at=saved["respawn_at"],
                     safe=max(saved["safe"],now+RULES["protection"]),think=0,path=[])
        self.saved.clear()
        self.ashore.clear()
        self.champion=None

    def safe_spawn(self,p):
        enemies=[(v["x"],v["y"]) for v in self.players.values() if v is not p and v["alive"]]
        return max(TRIAL_SPAWNS,key=lambda s:min((dist(s,e) for e in enemies),default=0))

    def settle(self,real):
        living=[p for p in self.players.values() if p["alive"]]
        if len(living)>1 and self.phase=="sudden":
            # Escalating true damage ends even a stalemate between healers.
            if real>=self.next_curse:
                self.next_curse=real+1
                for p in living:
                    if p.get("god"):continue
                    loss=min(p["hp"],6+3*int(real-self.sudden_at))
                    p["damageTaken"]=p.get("damageTaken",0)+loss
                    p["hp"]-=loss
                    if not p["hp"]:self.room["battle"].api.kill_player(self.room,p,None)
                living=[p for p in living if p["alive"]]
        if len(living)>1 and (self.phase!="sudden" or real<self.until):
            self.contenders=[p["id"] for p in living]
            return
        # Mutual lethal hits among the last survivors: arena damage, kills,
        # then a stable, randomly assigned tiebreaker for otherwise exact ties.
        pool=living or [self.players[i] for i in self.contenders if i in self.players]
        winner=max(pool or self.players.values(),key=lambda p:(p["hp"],p["damage"],p["frags"],self.tie[p["id"]]))
        self.champion=winner["id"]
        self.room["battle"].break_travel()
        if not winner["alive"]:self.revive(winner,(winner["x"],winner["y"]),real)
        self.prize_paid=0
        self.transfer("prize",real)

    def pay_champion(self,real):
        # Cumulative integer entitlement makes a skipped frame, reconnect or
        # repeated snapshot harmless. Only the server changes the real balance.
        if self.standalone or self.champion not in self.players:return
        total=RULES["bonus"]
        due=int(total*(1-max(0,self.until-real)/self.duration))
        if due<=self.prize_paid:return
        p=self.players[self.champion]
        p["wallet"]+=due-self.prize_paid
        if self.carried:
            # Let everyone complete the return before resolving the gold goal.
            p["objective"]=p["wallet"]
        else:
            self.saved[self.champion]["wallet"]+=due-self.prize_paid
        self.prize_paid=due

    def recall(self,at):
        # Show even eliminated pirates leaving through their own seal. Only
        # these temporary bodies change, never their paused island health.
        self.transfer("recall",at)
        for p in self.players.values():
            if not p["alive"]:
                p.update(alive=True,hp=heroes.cap(p),life=p["life"]+1,respawn_at=0)


    def tick(self,real):
        if self.finished:return
        if self.phase=="victory":
            self.finished=real>=self.until
            return
        if self.phase=="gate":
            if real>=self.until:self.start_forest(self.until)
            elif self.terrain and any(p.get("bot") for p in self.players.values()):
                self.chart.nav.warm_links(self.chart.size)
        if self.phase=="islands":
            now=self.clock(real)
            self.settle_banks(now if self.terrain or self.tried else self.clock(min(real,self.until)))
            if self.finished:return
            if self.terrain:
                # Count a Trial prize on return, and latch milestones even
                # if a later death costs the leader part of their gold.
                for p in self.players.values():
                    self.peak_gold=max(self.peak_gold,p["wallet"])
                if (not self.tried and self.peak_gold>=RULES["trialGold"]
                        and (not self.taken or now-self.taken[1]>=3)):
                    self.lift(real)
                    return
            elif not self.tried and real>=self.until:
                self.lift(self.until)
                return
            for n,(_,expires,_) in list(self.loot.items()):
                if now>=expires:del self.loot[n]
            self.treasure(now)
        if self.phase in ("islands","battle"):
            now=self.clock(real)
            for p in self.players.values():
                if not p["alive"] and now>=p["respawn_at"]:
                    self.revive(p,self.safe_spawn(p) if self.boarded else self.spawn(p),now)
            if self.phase=="islands":return
        if self.phase in ("last","sudden"):
            if self.phase=="last" and real>=self.until:
                self.sudden_at=self.next_curse=self.until
                self.set_phase("sudden",self.until,RULES["sudden"])
            self.settle(real)
            return
        if self.phase=="prize":self.pay_champion(real)
        if real<self.until:return
        at=self.until
        if self.phase=="dusk":self.transfer("lift",at)
        elif self.phase=="lift":self.transfer("stun",at)
        elif self.phase=="stun":self.transfer("seal",at)
        elif self.phase=="seal":self.transfer("slam",at)
        elif self.phase=="slam":self.transfer("extract",at)
        elif self.phase=="extract":self.summon(at)
        elif self.phase=="muster" and self.standalone:self.transfer("ritual",at)
        elif self.phase in ("muster","ritual"):
            self.transfer("scatter",at)
            for p in self.players.values():self.move(p,self.spawn(p))
        elif self.phase=="scatter":
            self.transfer("battle",at)
            self.room["battle"].now=at
        elif self.phase=="battle":
            # Deaths incurred before Final Stand still earn their last life.
            for p in self.players.values():
                if not p["alive"]:self.revive(p,self.safe_spawn(p),real)
            self.contenders=list(self.players)
            shuffle(self.contenders)
            self.tie={pid:i for i,pid in enumerate(self.contenders)}
            self.set_phase("last",at,RULES["last"])
        elif self.phase=="prize":
            if self.standalone:
                self.winner=self.champion
                self.finished=True
            else:self.recall(at)
        elif self.phase=="recall":self.restore(at)
        elif self.phase=="return":self.land(at)

    def ship(self,p,now):
        pid=p["id"]
        return dict(id=pid,port=p["port"],potion=bool(p.get("potion")),
                    **({"z":round(self.nav.height(p["x"],p["y"]),2)} if self.terrain and not self.boarded else {}),
                    gems=p["gems"],speed=round(max(0,p["quick_until"]-now),1),
                    banking=pid in self.banking,bankWait=round(max(0,p.get("bank_after",0)-now),2),
                    progress=round((now-self.hunt[pid])/RULES["huntHold"],3) if pid in self.hunt and self.hunt_start is not None and self.phase=="islands" else 0,
                    alive=p["alive"],bot=p.get("bot",False),portalLife=p.get("portal_life"))

    def snapshot(self,real):
        now=self.clock(real)
        elapsed=0 if self.start is None else max(0,(self.frozen_at if self.frozen_at is not None else real)-self.paused-self.start)
        hunting=self.hunt_start is not None and self.phase=="islands"
        remaining=self.next_hunt-elapsed
        warning=self.phase=="islands" and not hunting and 0<remaining<=self.hunt_warning
        return dict(carriedBank=self.carried,huntSerial=self.hunt_serial,huntWarning=self.hunt_warning,
                    huntIn=round(remaining,3) if warning else None,stage=int(self.boarded),phase=self.phase,revision=self.revision,standalone=self.standalone,
                    left=round(max(0,self.until-real),3),duration=self.duration,elapsed=round(elapsed,2),
                    locked=self.locked and self.phase!="gate",champion=self.champion,winner=self.winner,
                    hunt=round(now-self.hunt_start,2) if hunting else None,
                    claimAge=round(now-self.taken[1],2) if self.taken else 0,
                    taken=self.taken[0] if self.phase=="islands" and self.taken and now-self.taken[1]<3 else None,
                    prizePaid=self.prize_paid if self.phase in ("prize","recall") else 0,
                    camps=[[x,y] for (x,y),end in self.pack_timers.items()
                           if self.phase=="islands" and end>now],
                    drops=[[*v,round(now+LOOT_LIFETIME-end,3)] for deck,end,v in self.loot.values() if not self.boarded and end>now],
                    ships=[self.ship(p,now) for p in self.players.values()])
