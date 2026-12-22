"""Dead Man's Harbor island. All coordinates are in movement units."""
from navigation import Navigation

SIZE,HEIGHT=8400,6600
CENTER=(4200,3300)
# Clockwise, starting at the northwest mooring. Only travel distances are mirrored.
BIOMES=[
    ("Veilwood","#c68aff",["Lost Chapel","Wraith Garden","Midnight Abbey","King's Tomb"]),
    ("Jade Reach","#61f2ae",["Jade Spring","Orchid Hollow","Sunken Temple","Crystal Basin"]),
    ("Emberfall","#ff7854",["Cinder Steps","Ashen Quarry","Obsidian Gate","Caldera"]),
    ("Frostsound","#83e4ff",["Driftwatch","The Ice Shelf","Glacier Gate","Frost Cathedral"])
]
def local(i,x,y):
    return (SIZE-x if i in (1,2) else x, HEIGHT-y if i>=2 else y)

# One coastline with a flooded inner basin. The flagship is a view into the
# existing arena, never a second set of arena walls in the jungle simulation.
COAST=[(1530,275),(2380,150),(3190,325),(3870,228),(4800,168),(5500,317),
 (6530,207),(6980,359),(7260,800),(7510,1140),(7810,1300),(8030,1950),
 (7850,2670),(8110,3270),(7920,4040),(8000,4730),(7730,5330),(7220,5600),
 (6970,6230),(6080,6440),(5190,6280),(4400,6460),(3640,6380),(3070,6270),
 (2350,6450),(1490,6220),(1190,5660),(715,5350),(425,4840),(528,4110),
 (274,3480),(495,2740),(345,1920),(749,1250),(1130,995)]
BASIN=[(2810,2720),(3100,2350),(5120,2350),(5610,2640),(5840,3300),
       (5470,3990),(5130,4250),(3110,4250),(2780,3890),(2670,3320)]
FLOOR=[COAST]
PORTS=[]
BASES=[]
WALLS=[]
CAMPS=[]
ROUTES=[]
def barrier(x,y,w,h):
    WALLS.append((x-w//2,y-h//2,w,h))

# Formation order matches the central and two flanking spawn points.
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

def camp(key,name,kind,biome,x,y,w,h):
    # Convex fight envelope inside the wider landmark perimeter.
    corners=[(x+round(u*w),y+round(v*h)) for u,v in
             [(-.48,-.26),(-.28,-.5),(.32,-.47),(.5,-.19),(.46,.29),(.24,.5),(-.35,.46),(-.5,.18)]]
    CAMPS.append(dict(id=key,name=name,kind=kind,biome=biome,center=(x,y),size=(w,h),
        boundary=corners,spawns=[(x,y),(x-w//5,y+65),(x+w//5,y-65)],
        difficulty=["small","medium","elite","contested","boss"].index(kind)+1,
        aggro=min(w,h)*.42,leash=max(w,h)*.68,reset=max(w,h)*.85,
        respawn=55 if kind=="boss" else 23,loot=["xp","coins"],mechanics=FORMATIONS[kind],patrol=[(x-w//4,y),(x,y-h//4),(x+w//4,y),(x,y+h//4)]))

for i,(region,color,names) in enumerate(BIOMES):
    def at(x,y):return local(i,x,y)
    hull=[at(*p) for p in [(145,390),(286,264),(779,264),(943,354),(1030,496),
          (1030,624),(943,766),(779,856),(286,856),(145,730)]]
    bridge=[at(*p) for p in [(975,453),(1630,453),(1630,667),(975,667)]]
    FLOOR.extend([hull,bridge])
    PORTS.append(at(651,560))
    BASES.append(dict(name=region,color=color,chest=at(365,560)))
    barrier(*at(365,560),96,68)
    # Offset secondary clearings and vary cover without changing the route graph.
    skew=[-1,1,0,-.55][i]
    points=[]
    for j,(kind,x,y,w,h) in enumerate([
        ("small",1930,780,700,592),("medium",1220+int(skew*80),1840,920,795),
        ("elite",3070,1410+int(skew*85),1050,900),("boss",2100,2600,1110,990)]):
        p=at(x,y)
        points.append(p)
        camp(region.lower()+"-"+kind,names[j],kind,i,*p,w,h)
    a,b,e,k=points
    fork=at(2050,1610)
    ROUTES.extend([[at(1480,560),a,fork,k],[a,at(1490,1210),b,k],
                   [b,fork,e,at(2700,2090),k],[a,at(2670,815),e],
                   [e,at(3650,1700),at(4200,1120)],[b,at(974,2580),at(1050,3300)],
                   [k,at(1510,3000),at(1050,3300)],[k,at(2070,3300)]])
    for x,y,w,h in [(1450,858,130,148),(2250,1170,160,103),(1720,1380,145,112),
        (790,1260,100,168),(1400,2400,142,146),(1300,2560,134,176),
        (2330,1980,163,112),(2420,1690,128,172),(2820,530,155,148),
        (3370,660,196,160),(3620,810,122,142),(3400,2100,212,105),
        (1780,3200,132,110),(2500,3200,112,98),(668,2630,117,185)]:
        barrier(*at(x+int(35*skew),y),w,h)
for i,(name,x,y,w,h) in enumerate([("Smuggler's Pass",4200,1120,940,1020),
    ("Saltwind Cove",7350,3300,940,990),("Meridian Ruins",4200,5480,940,1020),
    ("Siren's Rest",1050,3300,940,990)]):
    camp("crossing-"+str(i),name,"contested",i,x,y,w,h)
for y in (470,2070,4530,6130):
    barrier(4200,y,196,96)
ROUTES.extend([[(3070,1650 if y<3300 else 4950),(3070,y),(4200,y),(5330,y),(5330,1650 if y<3300 else 4950)] for y in (1960,4640)])
ROUTES.extend([[(x,2660),(x,3300),(x,3940)] for x in (2100,6300)])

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
WATER=prepare(BASIN)
def dry(x,y):
    return not inside(x,y,WATER) and any(inside(x,y,a) for a in AREAS)

def walk(x,y):
    return dry(x,y) and all((x-max(a,min(x,a+w)))**2+(y-max(b,min(y,b+h)))**2>=20**2
        for a,b,w,h in WALLS if a-21<x<a+w+21 and b-21<y<b+h+21)

nav=Navigation(walk)
nav.step=56

def layout(api):
    transfer=dict(destination="dm",focus=CENTER,landings=api.DM_CENTERS)
    return [FLOOR,WALLS,SIZE,PORTS,CENTER,HEIGHT,[],dict(basin=BASIN,camps=CAMPS,
            bases=BASES,routes=ROUTES,transfer=transfer)]

class Harbor:
    def __init__(self,room):
        self.room=room
        self.start=room["started"]
        for i,p in enumerate(room["players"].values()):
            x,y=PORTS[i]
            p.update(port=i,x=x,y=y,harbor=True,brine=0)

    def snapshot(self,now):
        return dict(stage=0,ships=[dict(id=p["id"],port=p["port"]) for p in self.room["players"].values()])
