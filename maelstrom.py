"""Gold and Hero Challenge islands. Chart coordinates are relative to the hunt."""
from math import atan2


def build(point, pack_respawn, *, hero=False):
    mid = 580 if hero else 500

    def at(x, y):
        return point(mid+x, mid+y)

    # Traverse the shore clockwise so the renderer grows reefs out to sea.
    coast = HERO_COAST if hero else [(0,-405),(60,-395),(96,-378),(153,-386),(200,-376),
             (223,-358),(260,-364),(293,-353),(343,-366),(395,-366),
             (420,-353),(429,-322),(414,-275),(428,-248),(411,-205),
             (418,-158),(415,-75),(430,-47),(441,0)]
    rim = [at(sx*x,sy*y) for sx,sy in ((1,1),(1,-1),(-1,-1),(-1,1))
           for x,y in (coast[:-1] if sx==sy else coast[:0:-1])]
    walls, ports, bases, cover, cliffs, routes, camps, gates = ([] for _ in range(8))
    heals = []
    # Sills, teleport exits and approach lanes share the same coordinates.
    side_pad, end_pad = (374,366) if hero else (331,280)
    runes = [at(0,-end_pad),at(side_pad,0),at(0,end_pad),at(-side_pad,0)]
    bridges = [dict(center=at(s*194,359),size=point(46,46)) for s in (-1,1)] if hero else []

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

        def camp(label,kind,x,y,w,d,side=False,*,premium=False,post=None):
            # Keep the clearing and its grass mask in place. The home rank,
            # detection circle, minimap and respawn all follow the guard post.
            gx,gy = post or (x,y)
            formation = [(-24,-8),(0,-14),(24,-8),(-13,13),(13,13)]
            aggro = 335
            if hero:
                # Keep the paired flank triggers separate without shortening
                # pursuit. Bend the back row around the barrels and rocks.
                aggro = 155 if side else 200
                span = 17 if side or sy>0 else 20
                rear = 5 if side and sy<0 else 9
                inner = 6 if label=="Crossing" and sy>0 else rear
                formation = [(-span,-6),(0,-11),(span,-6),(-10,inner),(10,rear)]
            count = len(formation)
            spawns = [pt(gx+u,gy+v) for u,v in
                      ((b,a) if side else (a,b) for a,b in formation)]
            facing = atan2(0,-sx) if side else atan2(-sy,0)
            center = pt(x,y)
            boundary = [pt(x+w*u,y+d*v) for u,v in
                        ((-.5,-.28),(-.3,-.48),(.34,-.48),(.5,-.19),
                         (.46,.36),(.21,.5),(-.34,.45),(-.5,.21))]
            camps.append(dict(id=(name+"-"+label).lower(), name=name+" "+label,
                kind=kind, biome=i, center=center, size=point(w,d), boundary=boundary,
                spawns=spawns, groups=[dict(center=pt(gx,gy),count=count,facing=facing)],
                mechanics=["swabbie"]*(count-2)+["gunner"]*2, difficulty=1,
                aggro=aggro, leash=400, reset=495, respawn=pack_respawn, loot=["xp","coins"]))
            if premium:
                camps[-1]["goldBonus"]=50

        # Move the whole berth, keeping the ship, vault and landing aligned.
        dx,dy = (66,91) if hero else (0,0)
        ports.append(pt(331+dx,296+dy))
        parapet = []
        # Preserve the berth's relative measurements, including the near sill.
        for x,y,w,d in ((413,306,19,80),(386,366,66,17),(336,360,36,17),(404,353,25,26)):
            x,y=x+dx,y+dy
            wall(sx*x,sy*y,w,d,"base")
            parapet.append((*pt(x,y),point(w,0)[0]))
        vault = (379+dx,348+dy) if sy<0 else (381+dx,334+dy)
        bases.append(dict(name=name+" Watch",color=color,chest=pt(*vault),court=pt(347+dx,304+dy),
                          walls=parapet,side=-sx,approach=-sy))
        wall(sx*vault[0],sy*vault[1],25,17,None)
        if hero:
            # Two pairs of camps face the lanes in each quadrant. The
            # fifth camp holds the same bonus in every corner of the court.
            # The near doors protrude farther into the lane. Offset their
            # first camp to equalise the walk around both sets of piers.
            watch=232 if sy<0 else 246
            crossing=127 if sy<0 else 135
            # The southern parapet and the rock behind Crossing leave less
            # room for the back row than the long northern wall.
            camp("Watch","small",watch,398,119,107,post=(watch,426 if sy<0 else 408))
            camp("Shoal","elite",414,215,112,86,True,post=(441 if sy<0 else 435,215))
            camp("Crossing","small",crossing,398,114,107,post=(136,411) if sy<0 else (143,406))
            camp("Narrows","elite",414,151,112,86,True,post=(442,156))
            camp("Crown","boss",98,61,96,80,premium=True,post=(134,78 if sy<0 else 69))
            for x,y,w,d,kind in HERO_COVER:
                wall(sx*x,sy*y,w,d,kind)
            # Two independent openings. The south-facing masonry overhangs
            # its footing, so the two shores need different end sockets.
            if sy < 0:
                gates.extend([(pt(291,385),pt(312,353)),(pt(355,317),pt(387,287))])
            else:
                gates.extend([(pt(308,363),pt(324,348)),(pt(376,313),pt(388,285))])
            heals.extend(pt(x,y) for x,y in ((130,337),(325,142),(145,208),(43,101)))
            for path in HERO_LANES:
                road(*path)
            if sx>0:
                road((0,end_pad),(0,295),(0,156),(0,0))
            road((291,0),(side_pad,0))
            road((crossing,398),(194,398),(watch,398))
            continue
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
        # The second exit is between the far wall pier and the shore
        # outcrop. The wall itself already seals the middle of the base.
        if sy < 0:
            gates.extend([(pt(246,261),pt(266,239)),(pt(373,215),pt(396,232))])
        else:
            gates.extend([(pt(255,245),pt(277,233)),(pt(371,210),pt(389,232))])
        heals.extend(pt(x,y) for x,y in ((113,235),(272,58),(224,187),(48,94)))
        road((331,296),(272,262),(238,232),(158,215),(76,227),(0,223))
        road((331,296),(356,248),(385,218),(397,155),(400,72),(side_pad,0))
        road((238,232),(232,182),(263,138),(275,70),(282,0),(side_pad,0))
        road((275,70),(295,112),(328,126 if sy<0 else 109))
        road((158,215),(168,290))
        road((98,60),(37,57),(0,0))
        if sx>0:
            road((0,end_pad),(0,223),(0,156),(0,0))
    return dict(name="hero" if hero else "maelstrom",size=point(mid*2,mid*2)[0],center=at(0,0),rim=rim,
                ports=ports,bases=bases,walls=walls,cover=cover,cliffs=cliffs,arena=court,
                camps=camps,gates=gates,routes=routes,heals=heals,runes=runes,bridges=bridges)


# Only the outside lanes expand. The arena, steps, weapon ranges, creature
# sizes and clearances between the masonry use the normal world scale.
HERO_COAST = [(0,-482),(65,-474),(106,-457),(156,-473),(236,-468),
              (275,-456),(313,-440),(345,-447),(382,-457),(459,-457),
              (481,-440),(486,-403),(479,-359),(495,-316),(479,-280),
              (497,-232),(493,-147),(477,-103),(489,-61),(503,0)]

HERO_COVER = [
    (205,458,136,20,"ruin"),(117,448,46,39,"rock"),(284,444,42,37,"grove"),
    (295,415,23,54,"ruin"),(76,401,25,71,"ruin"),(73,452,38,38,"rock"),
    (332,327,44,40,"grove"),(366,334,30,27,"rock"),
    (425,275,71,20,"ruin"),(467,274,34,37,"rock"),(477,187,21,121,"ruin"),
    (459,96,42,34,"rock"),(412,92,60,18,"ruin"),
    # Stagger the short walls to leave two turns around each flank camp.
    (347,208,22,72,"ruin"),(342,101,30,36,"grove"),
    (130,280,72,18,"ruin"),(71,280,31,34,"rock"),
    (211,43,51,92,"cliff"),(187,103,54,54,"cliff"),
    (149,134,54,53,"cliff"),(97,156,78,43,"cliff"),
    (213,86,33,40,"grove"),(159,151,35,29,"rock")
]

HERO_LANES = [
    [(397,387),(322,368),(297,344),(234,318),(194,318),(168,325),(115,335),(50,319),(0,276)],
    [(397,387),(420,321),(387,320),(370,296),(379,239),(414,215)],
    [(297,344),(290,278),(370,296)],
    [(290,278),(298,197),(287,128),(291,61),(291,0)],
    [(287,128),(365,137),(414,151),(414,215)],
    [(194,318),(194,398)],
    [(298,197),(231,247),(150,232),(0,231)],
    [(0,108),(98,61)],[(0,108),(0,0)]
]
