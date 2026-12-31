"""Model Map. Survey coordinates are in the reference's overhead projection.
The network carries planar subdivisions once, never a mesh or a height raster.
Each plane is z = ax + by + c, in world units above the main floor.
"""
from math import atan2, cos, sin, hypot, pi, isfinite
from types import SimpleNamespace
from campaign_collision import Field, inside
import model_zones

# Default, minimum, maximum, increment. Heights are magnitudes in game units.
CONTROLS = dict(upper=(240, 80, 420, 5), lower=(240, 80, 420, 5),
                width=(100, 75, 135, 1),
                run=(100, 75, 145, 1), wall=(160, 90, 300, 5),
                scale=(80, 80, 125, 1))


def settings(values):
    result = {}
    for key, (initial, low, high, step) in CONTROLS.items():
        v = values.get(key, initial)
        if type(v) not in (int, float) or not low <= v <= high or not isfinite(v):
            raise ValueError(key)
        result[key] = round(v / step) * step

    monsters = values.get("monsters", True)
    if type(monsters) is not bool:
        raise ValueError("monsters")
    result["monsters"] = monsters
    return result


class TerrainField(Field):
    # The default FFA chart is 121 by 121 navigation cells. Keep the warm
    # links on the shared field, including across simultaneous matches.
    cache_size = 16384
    warm_index = 0

    def warm_links(self, size):
        side = 1 + size // self.step
        # Spread link tests across the gate countdown. No goals, dynamic
        # collision, bot decisions or random numbers are evaluated early.
        end = min(side*side, self.warm_index+48)
        for i in range(self.warm_index, end):
            x,y = divmod(i,side)
            cell = (x*self.step,y*self.step)
            if self.valid(cell):
                self.neighbors(cell)
        self.warm_index = end

    def walk_factor(self, x, y):
        for index in self.arena["entries"].values():
            if inside(x, y, self.planes[index][0]):
                return self.arena["stepSpeed"]
        return 1

    def height(self, x, y):
        for ring, a, b, c in self.planes:
            if inside(x, y, ring):
                return a*x + b*y + c
        return 0


def build(size, span, values, respawn, zones=(), *, ffa=False):
    cfg = settings(values)
    ratio = cfg["scale"] / 100
    size = round(size * ratio)
    # Match the playable span as well as the outer world box. Only three
    # numbers come from the scale reference. No points or obstacles do.
    k = span[0] * ratio / (1258-26)
    sy = span[1] * ratio / (1146-67)
    upper, lower, wall = [cfg[key]*ratio for key in ("upper", "lower", "wall")]
    width, run = cfg["width"] / 100, cfg["run"] / 100
    def pt(x, y):
        return (round(size/2+(x-642)*k, 3), round(size/2+(y-606.5)*sy, 3))

    def reflect(points):
        return [(1284-x, y) for x, y in points[::-1]]

    def polygon(points):
        return [pt(*p) for p in points]

    # Extend the four berths beyond the original survey while keeping the
    # road network, arena and world scale fixed.
    rim_half = [(642, 135), (588, 148), (548, 136), (407, 136), (390, 101), (396, 68),
                (398, 8), (368, -13), (143, -13), (110, 11), (110, 61),
                (76, 158), (59, 195), (55, 246), (65, 279), (70, 299),
                (44, 309), (30, 369), (39, 412), (28, 455), (33, 522),
                (51, 551), (82, 564), (93, 594), (85, 639), (44, 663),
                (28, 736), (37, 790), (26, 851), (48, 901), (83, 913),
                (78, 942), (57, 976), (51, 1018), (63, 1075), (115, 1113), (143, 1127)]
    solids, surfaces, rails, posts, spires, ring_sites = [], [], [], [], [], []
    floors, curves, stair_ids, side_camps = [], [], [], []
    gates = []
    def block(points, z=0):
        floors.append(z)
        solids.append(["cliff", *(v for p in points for v in p)])

    def plane(poly, height):
        surfaces.append([polygon(poly), 0, 0, height])

    def terrace(poly, z, skip):
        plane(poly, z)
        for i, p in enumerate(poly):
            if i not in skip:
                rail(p, poly[(i+1) % len(poly)], 9, 53*ratio, z)

    def post(x, y, w=21, height=None, z=0):
        posts.append([*pt(x, y), w*k, height or wall*1.38, z])
        x, y = pt(x, y)
        r = w*k/2
        block([(x-r,y-r),(x+r,y-r),(x+r,y+r),(x-r,y+r)], z)

    def rail(p, q, thickness=12, height=wall, z=0, arc=False):
        x, y = pt(*p)
        u, v = pt(*q)
        w = thickness*k
        if not arc:
            rails.append([x, y, u, v, w, height, z])
        d = w/(2*hypot(u-x,v-y))
        dx, dy = (y-v)*d, (u-x)*d
        block([(x+dx,y+dy),(u+dx,v+dy),(u-dx,v-dy),(x-dx,y-dy)], z)

    # A ramp and its two continuous cheek walls share their exact endpoints.
    def stairs(p, q, half, z0, z1):
        x, y = pt(*p)
        u, v = pt(*q)
        assert x == u and v != y
        slope = (z1-z0)/(v-y)
        left, right = x-half*k, x+half*k
        ring = [(left,y),(left,v),(right,v),(right,y)]
        stair_ids.append(len(surfaces))
        surfaces.append([ring, 0, slope, z0-slope*y])
        for edge in (left, right):
            t = k*2.6
            block([(edge-t,y),(edge-t,v),(edge+t,v),(edge+t,y)], [z0,z1,z1,z0])
        return ring

    bottom = 1106+55*run
    low_width = 37*width
    rim_half += [(230-low_width,1106),(230-low_width,bottom),(146,bottom),
                 (122,bottom+17),(122,bottom+45),(160,bottom+65),
                 (300,bottom+65),(337,bottom+45),(337,bottom+17),(310,bottom),
                 (230+low_width,bottom),(230+low_width,1106),(331,1123), (342,1117),
                 (344,1070),(353,1114),(485,1116),(528,1102),(567,1107),
                 (603,1099),(626,1110)]
    # Round just the exposed stone edge. Anchor all stair cuts, plateaux
    # and extremities so the collision boundary remains the visual contour.
    smooth = []
    for i, p in enumerate(rim_half):
        if i<11 or p[1]>=1024 or p[0]==26:
            smooth.append(p)
            continue
        prev, nxt = rim_half[i-1], rim_half[i+1]
        for j in range(5):
            a = .44*(1-j/4)**2
            b = .44*(j/4)**2
            smooth.append(tuple(a*prev[d]+(1-a-b)*p[d]+b*nxt[d] for d in (0,1)))
    rim_half = smooth
    rim = polygon(rim_half + [(642,1110)] + reflect(rim_half[1:]))
    north_portal, east_portal, south_portal, west_portal = 202, 595, 1012, 608
    for right in (False, True):
        def side(x):
            return 1284-x if right else x

        def point(x, y):
            return side(x), y

        # Supports and panels share a centre line with their blocking
        # polygons. A corner has one post even when two panels meet it.
        def curtain(points, widths=None, low_posts=()):
            widths = widths or {}
            for p, q in zip(points, points[1:]):
                rail(point(*p), point(*q), 16, wall*1.12)
            for i, (x, y) in enumerate(points):
                post(side(x), y, widths.get(i, 22), wall*(1.145 if i in low_posts else 1.24))

        # The two short returns and the outer wall form one open alcove.
        # Keep the outer posts low so the archers remain visible.
        def alcove(start, direction, end):
            back = start + direction*122
            curtain([(145,start),(83,start),(83,back),(145,back),
                     (145,back+direction*35),end], {1:18,2:18,5:16}, low_posts=(1,2))

        h = 20*width
        top = [(110,11),(143,-13),(368,-13),(398,8),(398,39),(358,63),
               (227+h,63),(227-h,63),(151,63),(110,36)]
        terrace([point(*p) for p in top],upper,{6})
        for x in (197,323):
            post(side(x),-8,16,112*ratio,upper)
        for x in (154,354,227-h,227+h):
            post(side(x),63,14,66*ratio,upper)
        landing = 63+50*run
        north_stair = stairs(point(227,63),point(227,landing),h,upper,0)

        low = [(146,bottom),(122,bottom+17),(122,bottom+45),(160,bottom+65),
               (300,bottom+65),(337,bottom+45),(337,bottom+17),(310,bottom),
               (230+low_width,bottom),(230-low_width,bottom)]
        terrace([point(*p) for p in low],-lower,{8})
        south_stair = stairs(point(230,1106),point(230,bottom),low_width,0,-lower)
        for x in (230-low_width,230+low_width):
            post(side(x),bottom,15,134*ratio,-lower)

        # The four landings open out onto their diamond courts. Keep the
        # cut to the coast open between these arms and the side camps.
        alcove(288,-1,(227-h-5,landing))
        curtain([(227+h+5,landing),(326,landing+10),(326,248)], {0:16})
        alcove(949,1,(230-low_width-5,1106))
        curtain([(230+low_width+5,1106),(332,1106),(332,973)], {0:16})
        if ffa:
            # The grille and its collision share the ground-level edge
            # of each ramp, between the lanterns on the courtyard side.
            gates.append((north_stair[1], north_stair[2]))
            gates.append((south_stair[0], south_stair[3]))
        # End each back wall at the outer post so the approach from
        # the base stays open. Keep the return beside the portal.
        for back, lip in ((149,north_portal+17), (1096,south_portal+28)):
            curtain([(386,back),(562,back),(562,lip),(596,lip)], {3:16})
        for y, tip in ((350,376),(878,852)):
            curtain([(475,tip),(475,y),(541,y)], {0:16,1:20,2:20})
            # The central returns are seen from above. Cover the projected
            # top of the horizontal wall and the caps at both ends.
            def cover(x1,x2,row,depth,height):
                left,base=pt(side(x1),row)
                right,_=pt(side(x2),row)
                # Preserve the through road north of the top pair and the
                # approach to the southern stairs even at maximum F6 height.
                back=max(base-depth*k-height,pt(0,326 if y==350 else 803)[1])
                block([(left,back),(right,back),(right,base),(left,base)])
            cover(475,541,y,8,wall*1.12)
            for x,row,r in ((475,tip,8),(475,y,10),(541,y,10)):
                cover(x-r,x+r,row,r,wall*1.24)
        # The four coastal camps share one street frontage. Keep the upper
        # lantern, finish the lower arm flush and leave a short double pier
        # between the two entrances. Use these same footprints for navigation.
        for start, end in ((350,546),(680,876)):
            upper_tip = len(posts)
            curtain([(202,start),(84,start),(84,end)])
            side_camps.append(dict(outer=len(rails)-1, lower=len(rails),
                                   upperTip=upper_tip, divider=len(posts)))
            rail(point(84,end),point(194,end),16,wall*1.12)
            center = (start+end)/2 - 2
            curtain([(199.5,center-10),(199.5,center+10)], {0:20,1:20})
        for x,y in ((294,304),(290,916)):
            outline = polygon([point(x,y-15),point(x+21,y),point(x,y+17),point(x-21,y)])
            if right:
                outline.reverse()
            spires.append([outline,wall*1.48])
            block(outline)
        # Tuck the backing under the arch. The 43-unit gap leaves at least
        # one navigation row between the end posts even at 80% map scale.
        rail(point(172,589),point(172,661),18,130*ratio)
        post(side(172),589,23,150*ratio)
        post(side(172),661,23)
        post(side(172),676,21,wall*.66)
        for y,sgn in ((north_portal,-1),(south_portal,1)):
            arc = [point(642-44*cos(i*pi/16),y+sgn*36*sin(i*pi/16)) for i in range(9)]
            curves.append([polygon(arc),10*k,wall*.78])
            for p,q in zip(arc,arc[1:]):
                rail(p,q,10,wall*.78,arc=True)

    post(642,north_portal-36,16,wall)
    post(642,south_portal+36,19,wall)

    # The arena and both approaches share the island floor. Only the two
    # marked treads affect walking speed. The four base ramps keep their slope.
    half = 51.5*width + 2.6   # free width between the two 5.2-wide cheeks
    north, south = -116, 131
    side_x, corner_x = 217, 141
    gate_x = 119
    court = dict(stepSpeed=.85, rail=len(rails), post=len(posts), entries={}, wings=[],
                 wingHeight=wall*1.23)

    def local(x, y):
        return 642+x, 606.5+y

    outline = [(-corner_x,north),(corner_x,north),(side_x,-74),
               (side_x,99),(corner_x,south),(-corner_x,south),
               (-side_x,99),(-side_x,-74)]
    for i, p in enumerate(outline):
        # One uninterrupted collider per side, including east and west.
        if i not in (0, 4):
            rail(local(*p),local(*outline[(i+1)%8]),14,wall*.86)
        post(*local(*p),16,wall*1.07)
    for sign in (-1, 1):
        post(*local(sign*side_x,0),20,wall*1.12)
        for row in (-70,70):
            ring_sites.append(local(sign*142,row))

    for name, row, direction in (("north",north,-1),("south",south,1)):
        landing = row+direction*62*run
        court["entries"][name] = len(surfaces)
        stairs(local(0,row),local(0,landing),half,0,0)
        # The camera projects Y - Z. Keep the mesh on the original tread
        # endpoints, but block up to the visible back edge of its coping.
        for sign in (-1,1):
            rail(local(sign*corner_x,row),local(sign*gate_x,row),14,wall*.86)
            a, b = pt(*local(sign*gate_x, row)), pt(*local(sign*gate_x, landing))
            edge = size/2 + sign*half*k
            back = min(a[1],b[1]) - court["wingHeight"]
            front = max(a[1],b[1])
            block([(edge,back),(a[0],back),(a[0],front),(edge,front)])
            court["wings"].append([edge,a[0],a[1],b[1]])
    surfaces.append([polygon([local(*p) for p in outline]),0,0,0])
    runes = polygon([(642,north_portal),(1086,east_portal),(642,south_portal),(198,west_portal)])
    ports = polygon([(230,166),(1054,166),(1054,1046),(230,1046)])
    # Keep the same clockwise order as the respawn diamonds. Only the
    # initial FFA countdown starts on the carpets, in line with the stairs.
    decks = polygon([(227,25),(1057,25),(1054,bottom+32.5),(230,bottom+32.5)])
    if zones:
        def height(x,y):
            return next((a*x+b*y+c for ring,a,b,c in surfaces if inside(x,y,ring)),0)
        model_zones.apply(solids,floors,size,zones,height)
    nav = TerrainField(rim, solids, step=42)
    nav.data["zones"]=zones
    nav.planes = surfaces
    nav.arena = court
    gate_nav = nav
    if gates:
        gate_nav = TerrainField(rim, solids+[["cliff",*a,*b] for a,b in gates], step=nav.step)
        gate_nav.planes = surfaces
        gate_nav.arena = court
    camps = []
    clans = (("jade","Jade Watch",1), ("frost","Frostguard",3),
             ("ember","Ember Watch",2), ("amethyst","Amethyst Watch",0))

    def watch(index, location, packs, ring=False):
        clan,name,biome = clans[index]
        groups,spawns,roles = [],[],[]
        # Each anchor is also a separate aggro, leash and respawn point.
        # A shallow arc of three archers behind two offset fighters. Keep
        # both ranks readable from above, even when facing a side entrance.
        for u,v,dx,dy,spacing in packs:
            facing = atan2(dy,dx)
            groups.append(dict(center=pt(u,v),count=5,facing=facing))
            for slot,depth in ((-.5,11),(.5,11),(-1,-10),(0,-13),(1,-10)):
                across = slot*spacing
                if dy==0:  # Side entrances face east or west.
                    spawns.append(pt(u+dx*depth, v+across))
                else:
                    spawns.append(pt(u+across+dx*depth, v+dy*(depth-dx*across*.42)))
            roles.extend(["swabbie"]*2+["gunner"]*3)
        center = tuple(sum(g["center"][j] for g in groups)/len(groups) for j in (0,1))
        camps.append(dict(id=location if ring else clan+"-"+location,clan=clan,
                          name=name,center=center,size=(275,275) if ring else (190*k,165*sy),
                          kind="small",biome=biome,groups=groups,spawns=spawns,mechanics=roles,
                          difficulty=1,aggro=255 if ring else 290,leash=480 if ring else 500,
                          reset=600,respawn=respawn,loot=["xp","coins"]))

    # Keep ring IDs and centres for the arena. All survey offsets scale
    # with the same X/Y factors as the camp walls, including at 80%.
    rings = [pt(x,y) for x,y in ring_sites]
    for i,(x,y) in enumerate(ring_sites):
        watch((0,2,1,3)[i],f"ring-{i}",[(x,y,0,1 if y<606.5 else -1,21)],True)
    for i in range(4):
        south,right = i>=2,i%2
        dx,dy = (-1 if right else 1),(-1 if south else 1)
        def column(x):
            return 1284-x if right else x
        # Keep both packs near the rear wall. The southern wall projects
        # into the clearing, so leave room for its cap below the archers.
        row = 1019 if south else 179
        watch(i,"ridge",[(column(511),row,0,dy,24),
                         (column(376),row,.22*dx,dy,20)])
        start = 680 if south else 350
        watch(i,"coast",[(column(142),start+40,dx,0,22),
                         (column(146),start+121,dx,0,22)])
    # Append the four small watches so existing pack and monster IDs stay
    # stable. Face the courtyard and keep the starting diamond out of aggro.
    for i,(clan,name,biome) in enumerate(clans):
        east = i % 2
        y = 995 if i >= 2 else 212
        center = pt(1284-126 if east else 126, y)
        slots = [(118,-16,.38),(143,0,.08),(118,16,-.28)]
        group = dict(center=center,count=len(slots),facing=pi if east else 0,
                     angles=[pi-a if east else a for _,_,a in slots])
        camps.append(dict(id=clan+"-base",clan=clan,name=name,center=center,
                          size=(62*k,122*sy),kind="small",biome=biome,groups=[group],
                          spawns=[pt(1284-x if east else x, y+dy) for x,dy,_ in slots],
                          mechanics=["gunner","swabbie","gunner"],difficulty=1,
                          aggro=210,leash=500,reset=600,respawn=respawn,loot=["xp","coins"]))
    if zones:
        landings = [*ports,*decks,*runes,(runes[2][0],runes[2][1]-18*sy)]
        if any(not nav.walk(*p) for p in landings):
            raise ValueError("Keep bases and portals clear")
        if any(not nav.walk(*p) for camp in camps for p in camp["spawns"]):
            raise ValueError("Keep monster spawns clear")
    model = dict(controls=CONTROLS, settings=cfg, planes=surfaces, rails=rails, posts=posts,
                 floors=floors, arena=court, stairs=stair_ids, sy=sy, curves=curves,
                 sideCamps=side_camps, spires=spires, rings=rings, k=k)
    return SimpleNamespace(name="hero" if ffa else "model", size=size, rim=rim, nav=nav, gate_nav=gate_nav, model=model,
                           walls=[], ports=ports, starts=decks if ffa else ports,
                           center=(size/2,size/2), runes=runes, camps=camps if cfg["monsters"] else [],
                           bases=[dict(chest=p,court=p,color=("#10f9df","#ff6250","#cf83ff","#ffb728")[i],name=f"Base {i+1}") for i,p in enumerate(ports)],
                           gates=gates, routes=[], heals=[], cover=[], cliffs=[], arena=[])
