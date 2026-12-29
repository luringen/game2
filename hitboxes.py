"""Body silhouettes projected from the skinned crew by tools/bake_hitboxes.mjs."""
import json
from math import atan2, cos, sin, pi, hypot
from pathlib import Path

_DATA = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))
_HEADINGS = _DATA["headings"]
GROUND_RADIUS = 24
MONSTER_RADIUS = 48
MONSTER_HEIGHT = 32


def _bounds(discs):
    return (min(x-r for x,y,r in discs), max(x+r for x,y,r in discs),
            min(y-r for x,y,r in discs), max(y+r for x,y,r in discs), discs)


_FRAMES = {key: [_bounds(d) for d in poses] for key,poses in _DATA["bodies"].items()}
_DEFAULT = _bounds([(0,0,GROUND_RADIUS)])
# The feet and torso are combat targets only. Navigation still uses ground positions.
_MONSTER = _bounds([(0,0,MONSTER_RADIUS),(0,-MONSTER_HEIGHT,MONSTER_RADIUS)])


def stance(v, dx, dy):
    if dx*dx+dy*dy < .25:
        return 0
    return 1 + round((atan2(dy,dx)-v.get("a",0))*2/pi) % 4


def monster_radius(v):
    # Training opponents are pirates with normal skinned hitboxes.
    return MONSTER_RADIUS if v.get("npc") and not v.get("look") else 0


def frame(v, now, *, ground=False):
    if not ground and monster_radius(v):
        return _MONSTER, 0
    frames = _FRAMES.get(v.get("look"))
    if ground or not frames:
        return _DEFAULT, 0
    heading = round(v.get("a",0)*(_HEADINGS/(2*pi))) % _HEADINGS
    count = len(frames)//_HEADINGS
    stance_id = v.get("stance",0)
    if count>5:
        if v["look"]=="corsair" and v.get("scope_end",0)>now and v.get("rounds",0)>0:
            stance_id = 5
        elif v["look"]=="ember" and stance_id==1 and v.get("storm_end",0)>now:
            stance_id = 5
    body = frames[heading*count+stance_id]
    lift = 0
    # Q knock-ups animate the model while follow-up attacks use the same silhouette on the ground.
    if v.get("air",0)>now and v.get("lift_hitbox",True):
        lift = 62*sin(pi*min(1,(v["air"]-now)/v["air_duration"]))
    if v.get("jump_until",0)>now:
        lift += 64*sin(pi*min(1,(v["jump_until"]-now)/.5))
    return body, lift


def contact_time(dx,dy,vx,vy,r):
    """First contact on one relative-motion segment, in [0,1]."""
    gap=dx*dx+dy*dy-r*r
    if gap<=0:return 0
    approach=-(dx*vx+dy*vy)
    if approach<=0:return None
    square=approach*approach-(vx*vx+vy*vy)*gap
    if square<0:return None
    t=gap/(approach+square**.5)
    return t if t<=1 else None


def sweep(shape,dx,dy,vx,vy,r):
    body,lift=shape
    left,right,top,bottom,discs=body
    dy+=lift
    if (max(dx,dx+vx)<left-r or min(dx,dx+vx)>right+r or
            max(dy,dy+vy)<top-r or min(dy,dy+vy)>bottom+r):
        return None
    first=None
    for x,y,radius in discs:
        reach=r+radius
        if abs(dx-x)>reach+abs(vx) or abs(dy-y)>reach+abs(vy):continue
        t=contact_time(dx-x,dy-y,vx,vy,reach)
        if t==0:return 0
        if t is not None and (first is None or t<first):first=t
    return first


def surface_point(shape,dx,dy):
    """Project the swept projectile centre onto the struck body, without its flight radius.

    Offsets stay relative to the pose. The client adds its interpolated position
    and visual knock-up, even when the collision silhouette stays on the ground.
    """
    body,lift=shape
    dy+=lift
    x,y,r=min(body[-1],key=lambda disc:hypot(dx-disc[0],dy-disc[1])-disc[2])
    scale=min(1,r*.84/max(.001,hypot(dx-x,dy-y)))
    return x+(dx-x)*scale,y+(dy-y)*scale


def torso_point(v,now,a):
    body,_=frame(v,now)
    return surface_point((body,0),-18*cos(a),-34-12*sin(a))


def impact_code(angle,critical=False,point=None):
    # One optional integer on an existing damage event. 8-bit heading,
    # critical flag, then signed X/Y biased by 128 (absent for radial hits).
    code=(round(angle*128/pi)&255) | (256 if critical else 0)
    if point is None:return code
    x,y=(max(1,min(255,round(value)+128)) for value in point)
    return code | x<<9 | y<<17


def in_swing(v,now,origin,angle,reach,half_angle=pi*.38):
    """Intersect the discs with the front sector, including both radial edges."""
    body,lift=frame(v,now)
    c,s=cos(angle),sin(angle)
    edge_x,edge_y=cos(half_angle),sin(half_angle)
    for x,y,r in body[-1]:
        dx=v["x"]+x-origin[0]
        dy=v["y"]+y-origin[1]-lift
        front,side=c*dx+s*dy,abs(c*dy-s*dx)
        if side*edge_x<=front*edge_y:
            if hypot(front,side)<=reach+r:return True
        else:
            d=max(0,min(reach,front*edge_x+side*edge_y))
            if hypot(front-edge_x*d,side-edge_y*d)<=r:return True
    return False
