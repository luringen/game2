"""Model Map. Survey coordinates are in the reference's overhead projection.
The network carries planar subdivisions once, never a mesh or a height raster.
Each plane is z = ax + by + c, in world units above the main floor.
"""
from math import cos, sin, hypot, pi, isfinite
from types import SimpleNamespace
from campaign_collision import Field, inside

# Default, minimum, maximum, increment. Heights are magnitudes in game units.
CONTROLS = dict(upper=(240, 80, 420, 5), lower=(240, 80, 420, 5),
                depth=(105, 35, 205, 5), width=(100, 75, 135, 1),
                run=(100, 75, 145, 1), wall=(160, 90, 300, 5),
                scale=(100, 80, 125, 1))


def settings(values):
    result = {}
    for key, (initial, low, high, step) in CONTROLS.items():
        v = values.get(key, initial)
        if type(v) not in (int, float) or not low <= v <= high or not isfinite(v):
            raise ValueError(key)
        result[key] = round(v / step) * step
    result["depth"] = min(result["depth"], result["upper"] - 5, result["lower"] - 5)
    monsters = values.get("monsters", False)
    if type(monsters) is not bool:
        raise ValueError("monsters")
    result["monsters"] = monsters
    return result


class TerrainField(Field):
    def height(self, x, y):
        for ring, a, b, c in self.planes:
            if inside(x, y, ring):
                return a*x + b*y + c
        return 0


def build(size, span, values, respawn):
    cfg = settings(values)
    ratio = cfg["scale"] / 100
    size = round(size * ratio)
    # Match the playable span as well as the outer world box. Only three
    # numbers come from the scale reference. No points or obstacles do.
    k = span[0] * ratio / (1258-26)
    sy = span[1] * ratio / (1146-67)
    upper, lower, depth, wall = [cfg[key]*ratio for key in ("upper", "lower", "depth", "wall")]
    width, run = cfg["width"] / 100, cfg["run"] / 100
    def pt(x, y):
        return (round(size/2+(x-642)*k, 3), round(size/2+(y-606.5)*sy, 3))

    def reflect(points):
        return [(1284-x, y) for x, y in points[::-1]]

    def polygon(points):
        return [pt(*p) for p in points]

    rim_half = [(642, 135), (588, 148), (548, 136), (398, 136),
                (398, 88), (368, 67), (143, 67), (110, 91), (110, 141),
                (96, 182), (102, 206), (86, 230), (83, 284), (70, 299),
                (44, 309), (30, 369), (39, 412), (28, 455), (33, 522),
                (51, 551), (82, 564), (93, 594), (85, 639), (44, 663),
                (28, 736), (37, 790), (26, 851), (48, 901), (83, 913),
                (96, 948), (87, 984), (108, 1024), (143, 1047)]
    solids, surfaces, rails, posts, spires, rings = [], [], [], [], [], []
    floors, curves = [], []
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
        horizontal = p[1] == q[1]
        x, y = pt(*p)
        u, v = pt(*q)
        a = (z1-z0)/(u-x) if horizontal else 0
        b = 0 if horizontal else (z1-z0)/(v-y)
        dx, dy = (0, half*sy) if horizontal else (half*k, 0)
        ring = [(x-dx,y-dy),(u-dx,v-dy),(u+dx,v+dy),(x+dx,y+dy)]
        surfaces.append([ring, a, b, z0-a*x-b*y])
        for sign in (-1, 1):
            t = k*2.6
            ox, oy = (0,t) if horizontal else (t,0)
            l, r = x+sign*dx, u+sign*dx
            top, end = y+sign*dy, v+sign*dy
            block([(l-ox,top-oy),(r-ox,end-oy),(r+ox,end+oy),(l+ox,top+oy)],
                  [z0,z1,z1,z0])
        return ring

    bottom = 1026+55*run
    low_width = 37*width
    rim_half += [(230-low_width,1026),(230-low_width,bottom),(146,bottom),
                 (122,bottom+17),(122,bottom+45),(160,bottom+65),
                 (300,bottom+65),(337,bottom+45),(337,bottom+17),(310,bottom),
                 (230+low_width,bottom),(230+low_width,1026),(305,1043),
                 (344,1070),(353,1114),(485,1116),(528,1102),(567,1107),
                 (603,1099),(626,1110)]
    # Round just the exposed stone edge. Anchor all stair cuts, plateaux
    # and extremities so the collision boundary remains the visual contour.
    smooth = []
    for i, p in enumerate(rim_half):
        if i<9 or p[1]>=1024 or p[0]==26:
            smooth.append(p)
            continue
        prev, nxt = rim_half[i-1], rim_half[i+1]
        for j in range(5):
            a = .44*(1-j/4)**2
            b = .44*(j/4)**2
            smooth.append(tuple(a*prev[d]+(1-a-b)*p[d]+b*nxt[d] for d in (0,1)))
    rim_half = smooth
    rim = polygon(rim_half + [(642,1110)] + reflect(rim_half[1:]))
    wide = 29*width
    # Keep the corner and the entry column apart at maximum stair width.
    knee = min(539, 600-wide-29)
    for right in (False, True):
        def side(x):
            return 1284-x if right else x

        def point(x, y):
            return side(x), y

        # Supports and panels share a centre line with their blocking
        # polygons. A corner has one post even when two panels meet it.
        def curtain(points, widths=None):
            widths = widths or {}
            for p, q in zip(points, points[1:]):
                rail(point(*p), point(*q), 16, wall*1.12)
            for i, (x, y) in enumerate(points):
                post(side(x), y, widths.get(i, 22), wall*1.24)

        h = 20*width
        top = [(110,91),(143,67),(368,67),(398,88),(398,119),(358,143),
               (227+h,143),(227-h,143),(151,143),(110,116)]
        terrace([point(*p) for p in top],upper,{6})
        for x in (197,323):
            post(side(x),72,16,112*ratio,upper)
        for x in (154,354,227-h,227+h):
            post(side(x),143,14,66*ratio,upper)
        stairs(point(227,143),point(227,143+50*run),h,upper,0)

        low = [(146,bottom),(122,bottom+17),(122,bottom+45),(160,bottom+65),
               (300,bottom+65),(337,bottom+45),(337,bottom+17),(310,bottom),
               (230+low_width,bottom),(230-low_width,bottom)]
        terrace([point(*p) for p in low],-lower,{8})
        stairs(point(230,1026),point(230,bottom),low_width,0,-lower)
        for x in (230-low_width,230+low_width):
            post(side(x),bottom,15,134*ratio,-lower)

        # The four landings open out onto their diamond courts. Keep the
        # cut to the coast open between these arms and the side camps.
        landing = 143+50*run
        curtain([(145,288),(145,landing+18),(227-h-5,landing)], {2:16})
        curtain([(227+h+5,landing),(326,landing+10),(326,248)], {0:16})
        curtain([(145,963),(145,1026),(230-low_width-5,1026)], {2:16})
        curtain([(230+low_width+5,1026),(332,1026),(332,973)], {0:16})
        curtain([(396,185),(396,153),(522,153),(522,181)])
        curtain([(389,1046),(389,1078),(515,1078),(515,1046)])
        for y, tip in ((350,376),(878,852)):
            curtain([(475,tip),(475,y),(541,y)], {0:16,1:20,2:20})
        for start, end in ((350,546),(680,876)):
            curtain([(202,start),(84,start),(84,end),(202,end)])
            curtain([(202,start+61),(202,end-61)])
        for x,y in ((294,304),(287,525),(288,708),(290,916)):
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
        for y,end in ((207,148),(1052,1092)):
            curtain([(562,end),(562,y),(596,y)], {2:16})
        for y,sgn in ((190,-1),(1024,1)):
            arc = [point(642-44*cos(i*pi/16),y+sgn*36*sin(i*pi/16)) for i in range(9)]
            curves.append([polygon(arc),10*k,wall*.78])
            for p,q in zip(arc,arc[1:]):
                rail(p,q,10,wall*.78,arc=True)
        # Recessed arena. Keep the two side entrances between the diagonals.
        for p,q in [((499,470),(414,knee)),((414,knee),(414,600-wide)),
                    ((414,600+wide),(414,681)),((414,681),(479,754))]:
            rail(point(*p),point(*q),15,wall+depth,-depth)
        for x,y in ((499,470),(479,754),(414,knee),
                    (414,600-wide-8),(414,600+wide+8),(414,681)):
            post(side(x),y,20,wall*1.31+depth,-depth)
        stairs(point(414,600),point(414+65*run,600),wide,0,-depth)
        post(side(613),613,32,wall*1.44,-depth)
        for x,y in ((495,520),(487,654)):
            rings.append(pt(side(x),y))

    def arena_entry(row, corner, start, end):
        half = 40*width
        for sign, x in ((-1,corner),(1,1284-corner)):
            edge = 642+sign*half
            rail((x,row),(edge,row),14,wall+depth,-depth)
            post(edge+sign*10,row,20,wall*1.31+depth,-depth)
        # Share the landing vertices with the pit floor. Each stair crosses
        # the rim, so both the upper paving and the recessed floor need a cut.
        _, left, right, _ = stairs((642,start),(642,end),half,0,-depth)
        west, east = pt(corner,row), pt(1284-corner,row)
        return [west,(left[0],west[1]),left,right,(right[0],east[1]),east]

    north = arena_entry(470,499,470-19*run,470+27*run)
    # Keep the southern lip clear of the ring road. The run recedes from
    # the camera, so y - z must stay monotone even at maximum depth.
    south_start = 754+min(44*run,48)
    south = arena_entry(754,479,south_start,south_start-max(69*run,depth/sy+25))
    arena = (north + polygon([(870,knee),(870,681)]) +
             south[::-1] + polygon([(414,681),(414,knee)]))
    post(642,154,16,wall)
    post(642,1060,19,wall)
    # Ramps precede the underlying arena in both height samplers.
    surfaces.append([arena,0,0,-depth])
    runes = polygon([(642,190),(1086,608),(642,1024),(198,608)])
    ports = polygon([(230,238),(1054,238),(1054,974),(230,974)])
    nav = TerrainField(rim, solids, step=42)
    nav.planes = surfaces
    camps = []
    for i, (x,y) in enumerate(rings):
        facing = 0 if x<size/2 else pi
        camps.append(dict(id=f"ring-{i}", name=f"Ring {i+1}", center=(x,y), size=(275,275),
                          kind="small", biome=0, groups=[dict(center=(x,y),count=1,facing=facing)],
                          spawns=[(x,y)], mechanics=["swabbie" if i%2 else "gunner"], difficulty=1,
                          aggro=255, leash=480, reset=600, respawn=respawn, loot=["xp","coins"]))
    model = dict(controls=CONTROLS, settings=cfg, planes=surfaces, rails=rails, posts=posts,
                 floors=floors, sy=sy, curves=curves,
                 spires=spires, rings=rings, k=k)
    return SimpleNamespace(name="model", size=size, rim=rim, nav=nav, gate_nav=nav, model=model,
                           walls=[], ports=ports, center=(size/2,size/2), runes=runes, camps=camps if cfg["monsters"] else [],
                           bases=[dict(chest=p,court=p,color=("#10f9df","#ff6250","#cf83ff","#ffb728")[i],name=f"Base {i+1}") for i,p in enumerate(ports)],
                           gates=[], routes=[], heals=[], cover=[], cliffs=[], arena=[])
