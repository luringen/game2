"""Campaign 2 — Maelstrom Reach. Chart coordinates are relative to the hunt."""
from math import atan2


def build(point, pack_respawn):
    mid = 500

    def at(x, y):
        return point(mid+x, mid+y)

    # Traverse the shore clockwise so the renderer grows reefs out to sea.
    coast = [(0,-405),(60,-395),(96,-378),(153,-386),(200,-376),
             (223,-358),(260,-364),(293,-353),(343,-366),(395,-366),
             (420,-353),(429,-322),(414,-275),(428,-248),(411,-205),
             (418,-158),(415,-75),(430,-47),(441,0)]
    rim = [at(sx*x,sy*y) for sx,sy in ((1,1),(1,-1),(-1,-1),(-1,1))
           for x,y in (coast[:-1] if sx==sy else coast[:0:-1])]
    walls, ports, bases, cover, cliffs, routes, camps, gates = ([] for _ in range(8))
    heals = []
    # Keep side pads in line with the berths and the other pair at the
    # mouths of the two coves. Their approach routes end on the pads.
    side_pad, end_pad = 331, 280
    runes = [at(0,-end_pad),at(side_pad,0),at(0,end_pad),at(-side_pad,0)]

    def wall(x,y,w,d,kind="ruin"):
        a,b = at(x-w/2,y-d/2)
        u,v = at(x+w/2,y+d/2)
        box = (a,b,u-a,v-b)
        walls.append(box)
        if kind:
            cover.append((*at(x,y),*point(w,d),kind))
        if kind=="cliff":
            cliffs.append(box)

    # Two facing pillars leave the compass and the treasure interaction clear.
    court = []
    for sign in (-1,1):
        court.append(len(walls))
        wall(sign*26,-sign*14,31,16)

    for i,(sx,sy,name,color) in enumerate((
        (-1,-1,"Siren","#10f9df"),(1,-1,"Ember","#ff6250"),
        (1,1,"Dusk","#cf83ff"),(-1,1,"Sunken","#ffb728")
    )):
        def pt(x,y):
            return at(sx*x,sy*y)

        def road(*path):
            routes.append([pt(x,y) for x,y in path])

        def camp(label,kind,x,y,w,d,side=False):
            # Three shields in a shallow arc, with two gunners in the gaps.
            formation = [(-24,-8),(0,-14),(24,-8),(-13,13),(13,13)]
            spawns = [pt(x+u,y+v) for u,v in
                      ((b,a) if side else (a,b) for a,b in formation)]
            facing = atan2(0,-sx) if side else atan2(-sy,0)
            center = pt(x,y)
            boundary = [pt(x+w*u,y+d*v) for u,v in
                        ((-.5,-.28),(-.3,-.48),(.34,-.48),(.5,-.19),
                         (.46,.36),(.21,.5),(-.34,.45),(-.5,.21))]
            camps.append(dict(id=(name+"-"+label).lower(), name=name+" "+label,
                kind=kind, biome=i, center=center, size=point(w,d), boundary=boundary,
                spawns=spawns, groups=[dict(center=center,count=5,facing=facing)],
                mechanics=["swabbie"]*3+["gunner"]*2, difficulty=1,
                aggro=335, leash=400, reset=495, respawn=pack_respawn, loot=["xp","coins"]))

        ports.append(pt(331,296))
        parapet = []
        # Preserve the berth's relative measurements, including the near sill.
        for x,y,w,d in ((413,306,19,80),(386,366,66,17),(336,360,36,17),(404,353,25,26)):
            wall(sx*x,sy*y,w,d,"base")
            parapet.append((*pt(x,y),point(w,0)[0]))
        vault = (379,348) if sy<0 else (381,334)
        bases.append(dict(name=name+" Watch",color=color,chest=pt(*vault),court=pt(347,304),
                          walls=parapet,side=-sx,approach=-sy))
        wall(sx*vault[0],sy*vault[1],25,17,None)
        # North/south coves, side pockets and four parties inside the crater.
        camp("Watch","small",168,290 if sy<0 else 280,148,100)
        camp("Shoal","elite",328,126 if sy<0 else 109,92,102,True)
        camp("Deep","boss",98,60,101,82)
        for x,y,w,d,kind in (
            (190,361,108,20,"ruin"),(117,360,42,38,"rock"),(251,352,38,38,"grove"),
            (243,302,22,78,"ruin"),(69,310,25,65,"ruin"),(70,363,35,38,"rock"),
            (359,195,26,34,"rock"),(320,192,83,20,"ruin"),(379,136,21,98,"ruin"),
            (352,65,58,18,"ruin"),(405,250,32,36,"rock"),
            (269,214,33,34,"grove"),
            (211,43,51,92,"cliff"),(187,103,54,54,"cliff"),
            (149,134,54,53,"cliff"),(97,156,78,43,"cliff"),
            (213,86,33,40,"grove"),(159,151,35,29,"rock")):
            wall(sx*x,sy*y,w,d,kind)
        # Each barrier ends inside solid cover, including the outer sea edge.
        gates.extend([(pt(244,271),pt(269,214)),(pt(269,214),pt(435,231))])
        heals.extend(pt(x,y) for x,y in ((113,235),(272,58),(224,187),(48,94)))
        road((331,296),(272,262),(238,232),(158,215),(76,227),(0,223))
        road((331,296),(356,248),(385,218),(397,155),(400,72),(side_pad,0))
        road((238,232),(232,182),(263,138),(275,70),(282,0),(side_pad,0))
        road((275,70),(295,112),(328,126 if sy<0 else 109))
        road((158,215),(168,290))
        road((98,60),(37,57),(0,0))
        if sx>0:
            road((0,end_pad),(0,223),(0,156),(0,0))
    return dict(name="maelstrom",size=point(mid*2,mid*2)[0],center=at(0,0),rim=rim,
                ports=ports,bases=bases,walls=walls,cover=cover,cliffs=cliffs,arena=court,
                camps=camps,gates=gates,routes=routes,heals=heals,runes=runes)
