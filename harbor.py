"""Dead Man's Harbor. Author the coastline, trails and clearings in chart
coordinates. Both the client and the simulation receive the same world units.
"""
from math import hypot, dist
from random import Random, uniform
from navigation import Navigation
from ship_layout import SHIP_PLANES, SHIP_BASES, CABIN_COVER

SCALE=16
def point(x,y):
    return round(x*SCALE),round(y*SCALE)

SIZE,HEIGHT=point(1672,941)
CENTER=point(845,421)
OX,OY=CENTER[0]-2800,CENTER[1]-670
# Clockwise from the skull coast. The tidal channels stay open to the sea.
north=[(42,133),(73,88),(137,85),(171,42),(230,49),(300,33),(382,39),
       (447,59),(511,44),(566,67),(632,50),(702,68),(748,102),(797,79),
       (805,111),(769,140),(747,178),(767,204),(725,239),(738,277),
       (674,300),(620,292),(578,320),(525,333),(509,386),(455,415),
       (390,409),(341,435),(294,419),(236,425),(204,392),(132,380),
       (96,348),(37,342),(23,294),(52,253),(36,212),(78,173)]
south=[(23,632),(40,578),(77,536),(93,483),(150,461),(201,472),(245,448),
       (304,453),(350,480),(412,459),(464,485),(529,469),(568,516),
       (557,548),(623,536),(659,582),(711,587),(765,572),(787,607),
       (743,643),(784,698),(744,738),(761,770),(734,814),(757,854),
       (688,883),(610,904),(535,885),(473,904),(379,900),(323,881),
       (268,910),(184,894),(120,909),(41,874),(28,819),(62,784),
       (19,737),(37,688)]
def mirror(path):
    return [(1672-x,y) for x,y in path]

ISLANDS=[[point(*p) for p in path] for path in (north,mirror(north),mirror(south),south)]
FLOOR=ISLANDS.copy()
FLAGSHIP=[(round(OX+x+20*nx),round(OY+y+20*ny)) for x,y,nx,ny in SHIP_PLANES]
WALLS=[(OX+x,OY+y,w,h) for x,y,w,h in CABIN_COVER]
# Approximate the two circular statue footprints with narrow overlapping bands.
for x,y,r in SHIP_BASES:
    for w,h in ((.93,.4),(.73,.73),(.4,.93)):
        a,b=round(w*r),round(h*r)
        WALLS.append((OX+x-a,OY+y-b,a*2,b*2))

BASES=[]
PORTS=[]
LANDMARKS=[]
CAMPS=[]
ROUTES=[]
BRIDGES=[]
def barrier(x,y,w,h):
    WALLS.append((*point(x-w/2,y-h/2),*point(w,h)))

for i,(name,color,x,y) in enumerate([
        ("Skullwatch","#cd8aff",164,148),("Amethyst Spire","#4de6a1",1508,148),
        ("Emberfall","#ff6353",1484,857),("Sunken Sun","#4fbfff",188,857)]):
    d=1 if i in (0,3) else -1
    PORTS.append(point(x,y))
    BASES.append(dict(name=name,color=color,chest=point(x+d*34,y-18),boat=point(x-d*49,y-9)))
    barrier(x+d*34,y-18,27,17)
    barrier(x-d*49,y-9,58,27)

# Landmarks face their boss arenas. Block the stepped foundation, not the
# projected roof, so players can circle behind even the tallest silhouette.
for i,(x,y,w,h) in enumerate([(364,199,192,174),(1326,199,219,179),
                               (1443,651,273,183),(264,654,226,162)]):
    LANDMARKS.append((*point(x,y),*point(w,h)))
    barrier(x,y-h*.20,w*.75,h*.34)
    barrier(x,y-h*.42,w*.49,h*.17)

FORMATIONS={
    "small":("crab","crab"),
    "medium":("gunner","raider","crab"),
    "elite":("captain","gunner","raider"),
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
    w,h={"small":(99,54),"medium":(114,61),"elite":(124,67),
         "contested":(126,65),"boss":(168,82)}[kind]
    center=point(x,y)
    corners=[point(x+u*w,y+v*h) for u,v in
             [(-.48,-.26),(-.28,-.5),(.32,-.47),(.5,-.19),(.46,.29),(.24,.5),(-.35,.46),(-.5,.18)]]
    CAMPS.append(dict(id=name.lower().replace(" ","-"),name=name,kind=kind,biome=i,species=i+species*4,
        center=center,size=point(w,h),boundary=corners,
        spawns=[center,point(x-w*.23,y+5),point(x+w*.23,y+5)],
        difficulty=list(FORMATIONS).index(kind)+1,
        aggro=h*SCALE*.48,leash=w*SCALE*.58,reset=w*SCALE*.82,
        respawn=55 if kind=="boss" else 23,loot=["xp","coins"],mechanics=FORMATIONS[kind],
        patrol=[point(x-w/4,y),point(x,y-h/4),point(x+w/4,y),point(x,y+h/4)]))

camp(0,"Lost Watch","small",167,205,3)
camp(0,"Bone Hounds","medium",155,302,1)
camp(0,"Skull Gate","boss",376,243,0)
camp(0,"Wraith Garden","elite",610,131,2)
camp(0,"Ribcage","contested",594,242,1)
camp(0,"Hollow Grove","medium",369,372,2)
camp(1,"Sprite Hollow","small",1505,214,3)
camp(1,"Shardfang","medium",1510,317,1)
camp(1,"Amethyst Court","boss",1297,246,0)
camp(1,"Glacial Vale","elite",1035,138,2)
camp(1,"Shattered Crown","contested",1016,247,1)
camp(2,"Coal Pier","small",1368,833,3)
camp(2,"Brimstone","medium",1065,787,2)
camp(2,"Caldera","boss",1346,699,0)
camp(2,"Hellhounds","elite",1048,671,1)
camp(2,"Cinder Steps","contested",1197,571,3)
camp(3,"Scorpion Bay","small",186,763,3)
camp(3,"Sandbar","medium",317,844,3)
camp(3,"Sun Altar","boss",344,699,0)
camp(3,"Serpent Pit","elite",575,802,1)
camp(3,"Sunken Ruins","contested",609,668,2)
camp(3,"Palm Spring","medium",505,570,3)

def trail(*points):
    ROUTES.append([point(*p) for p in points])

# Each fork and crossing is an actual point on the traversable path.
for flip in (False,True):
    def road(*path):
        trail(*(mirror(path) if flip else path))
    road((164,148),(168,207),(217,219),(248,278),(310,298),(378,246),
         (472,268),(522,306),(595,242),(674,211),(712,221))
    road((164,148),(221,154),(255,186),(268,247),(310,298),(262,348),
         (225,372),(244,416))
    road((168,207),(105,228),(97,260),(155,302),(203,328),(248,278))
    road((155,302),(176,364),(225,372))
    road((262,348),(365,380),(441,358),(478,388))
    road((310,298),(397,319),(441,358),(522,306))
    road((472,268),(506,219),(473,180),(487,112),(560,82),(610,131),
         (699,115),(748,111),(787,102))
    road((506,219),(580,184),(610,131))
    road((580,184),(595,242),(700,274),(712,221),(699,174),(748,111))
    road((188,857),(186,763),(94,704),(82,627),(121,558),(191,511),
         (244,465),(314,491),(395,495),(425,542),(514,569),(553,505))
    road((188,857),(317,844),(397,793),(344,699),(428,655),(514,569),
         (570,594),(609,668),(699,661),(746,609))
    road((186,763),(241,731),(344,699))
    road((344,699),(355,751),(472,781),(575,802),(664,848),(733,836))
    road((317,844),(456,858),(575,802),(664,754),(725,705),(758,706))
    road((397,793),(459,718),(428,655),(511,620),(609,668),(664,754))
    road((609,668),(545,726),(575,802))
    road((712,221),(707,253))
    road((570,594),(625,562))
    road((699,661),(725,705))
    road((746,609),(764,594))
    road((478,388),(456,377))
trail((1368,833),(1355,844),(1484,857))
trail((1197,571),(1158,569))
trail((1035,138),(1062,131))
trail((1016,247),(1077,242))
trail((1048,671),(1063,668))
trail((1065,787),(1097,802))

def bridge(a,b,width=19):
    x,y=point(*a)
    u,v=point(*b)
    dx,dy=u-x,v-y
    d=hypot(dx,dy)
    # A small inset keeps feet inside the stone coping. Extend the ends
    # to join the next section around bends without trapping a player.
    tx,ty=dx/d,dy/d
    r=width*SCALE/2-18
    poly=[(round(X+tx*end-ty*s*r),round(Y+ty*end+tx*s*r))
          for X,Y,end,s in [(x,y,-38,1),(u,v,38,1),(u,v,38,-1),(x,y,-38,-1)]]
    FLOOR.append(poly)
    BRIDGES.append(((x,y),(u,v),width*SCALE))

bridge((787,102),(885,102))
bridge((712,221),(836,270))
bridge((960,221),(836,270))
bridge((733,836),(939,836))
bridge((758,706),(914,706))
for sign in (1,-1):
    def cross(a,b):
        bridge(*(mirror([a,b]) if sign<0 else [a,b]))
    cross((244,416),(244,465))
    cross((456,377),(553,459))
    cross((553,459),(553,505))
    cross((625,562),(686,555))
    cross((686,555),(764,594))
    bridge((836-sign*72,594),(845,558))
# The ring connects islands only. Never include the PvP deck in its floor.
for x,y in [(836,270),(845,558),(553,459),(1119,459)]:
    FLOOR.append([point(x+u,y+v) for u,v in [(-14,-11),(14,-11),(14,11),(-14,11)]])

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
    return any(inside(x,y,a) for a in AREAS)

# Cluster foundations leave a broad clearance for combat on each trail.
def distance(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]
    f=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy or 1)))
    return hypot(p[0]-a[0]-f*dx,p[1]-a[1]-f*dy)

COVER=[]
def groves():
    rand=Random(87)
    segments=[(a,b) for path in ROUTES for a,b in zip(path,path[1:])]
    segments.extend((a,b) for a,b,w in BRIDGES)
    for _ in range(3300):
        x,y=rand.randrange(62,1610),rand.randrange(63,874)
        pt=point(x,y)
        i=next((i for i,a in enumerate(AREAS[:4]) if inside(*pt,a)),None)
        if i is None:continue
        r=rand.randrange(13,25)
        if any(dist(pt,p)<(r+62)*SCALE for p in PORTS):continue
        if any(dist(pt,(u,v-h*.25))<w*.51+r*SCALE for u,v,w,h in LANDMARKS):continue
        if any(hypot((pt[0]-u)/(w*.56+r*SCALE),(pt[1]-v)/(h*.56+r*SCALE))<1
               for c in CAMPS for (u,v),(w,h) in [(c["center"],c["size"])]):continue
        if any(distance(pt,a,b)<(r+15)*SCALE for a,b in segments):continue
        if any(dist(pt,(u,v))<s+r*SCALE+190 for u,v,s,_ in COVER):continue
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
PVE_WINDOW=(60,180)
BOARDING_WARNING=5
PVP_DURATION=45

def layout():
    return [FLOOR,WALLS,SIZE,PORTS,CENTER,HEIGHT,[],dict(scale=SCALE,ship=(OX,OY),deck=FLAGSHIP,
            camps=CAMPS,bases=BASES,routes=ROUTES,bridges=BRIDGES,landmarks=LANDMARKS,cover=COVER)]

class Harbor:
    def __init__(self,room):
        self.room=room
        self.start=room["started"]
        self.boarded=False
        self.ashore={}
        self.nav=nav
        self.revision=0
        self.transfer_at=self.start+uniform(*PVE_WINDOW)
        for i,p in enumerate(room["players"].values()):
            x,y=PORTS[i]
            p.update(port=i,x=x,y=y,harbor=True,brine=0)

    def dry(self,x,y):
        return inside(x,y,DECK_AREA) if self.boarded else dry(x,y)

    def walk(self,x,y):
        return self.nav.walkable(x,y)

    def spawn(self,p):
        return (DECK_SPAWNS if self.boarded else PORTS)[p["port"]]

    def tick(self,now):
        # Pick once per party and crossing, never per player or snapshot.
        if len(self.room["players"])<2:
            if not self.boarded:return
        elif now<self.transfer_at:return
        self.boarded=not self.boarded
        self.transfer_at=now+(PVP_DURATION if self.boarded else uniform(*PVE_WINDOW))
        self.nav=deck_nav if self.boarded else nav
        self.revision+=1
        battle=self.room["battle"]
        battle.break_travel()
        for p in self.room["players"].values():
            if self.boarded:
                loc=(p["x"],p["y"])
                self.ashore[p["id"]]=loc if p["alive"] and walk(*loc) else PORTS[p["port"]]
                spot=self.spawn(p)
            else:
                spot=self.ashore.pop(p["id"],self.spawn(p))
            p.update(x=spot[0],y=spot[1],last_pos=spot,travel=0,state_ack=0)
        if not self.boarded:self.ashore.clear()

    def snapshot(self,now):
        left=max(0,self.transfer_at-now)
        reveal=self.boarded or (len(self.room["players"])>=2 and left<=BOARDING_WARNING)
        return dict(stage=int(self.boarded),revision=self.revision,left=round(left,2) if reveal else None,
                    ships=[dict(id=p["id"],port=p["port"]) for p in self.room["players"].values()])
