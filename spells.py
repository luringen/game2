"""Directional casts. Only the server chooses hits and resolves displacement."""
import json
from math import ceil, cos, sin, hypot, atan2, pi
from pathlib import Path

data=Path(__file__).with_name("js").joinpath("spells.js").read_text(encoding="utf-8-sig")
SPELLS=json.loads(data.split("=",1)[1].strip().rstrip(";"))


def trace(sim,x,y,a,reach):
    steps=max(1,ceil(reach/6))
    for i in range(1,steps+1):
        d=i*reach/steps
        if sim.blocked(x+d*cos(a),y+d*sin(a),3):
            return (i-1)*reach/steps
    return reach


def cast(sim,p,a,d):
    key=p["look"]
    shape,reach,width,delay=SPELLS[key][5:]
    x,y=p["x"],p["y"]
    if shape=="pool":
        length=trace(sim,x,y,a,min(reach,max(0,d)))
        x+=length*cos(a)
        y+=length*sin(a)
    elif key=="jet":
        sim.push(p,a+pi,96)
    sim.zones.append(dict(slot="sigil",p=p,key=key,a=a,x=x,y=y,r=width,
                          delay=delay,end=sim.now+delay,repeat=False))


def inside(shape,reach,width,front,side,body):
    if shape=="pool":return hypot(front,side)<=width+body
    if shape=="fan":
        return front>=0 and hypot(front,side)<=reach+body and abs(side)*cos(.79)-front*sin(.79)<=body
    angles={"fork":(-.24,.24),"trident":(-.29,0,.29)}.get(shape,(0,))
    for angle in angles:
        u=front*cos(angle)+side*sin(angle)
        v=side*cos(angle)-front*sin(angle)
        if hypot(max(-u,u-reach,0),max(0,abs(v)-width))<=body:return True
    return False


def resolve(sim,z,body,cap):
    p,key=z["p"],z["key"]
    if not p["alive"] or p["look"]!=key:return False
    if sim.now<z["end"]:return True
    x,y,a=z["x"],z["y"],z["a"]
    _,_,base,_,_,shape,reach,width,_=SPELLS[key]
    if key in ("pearl","echo","astra"):
        # Don't teleport back after a pull, or blink through a wall.
        if p.get("root",0)>sim.now or p.get("caught"):return False
        if key=="pearl":
            angle=atan2(y-p["y"],x-p["x"])
            sim.push(p,angle,min(reach,hypot(x-p["x"],y-p["y"])))
            x,y=p["x"],p["y"]
        else:
            sim.push(p,a,reach if key=="astra" else 85)
        sim.emit("land",id=p["id"],x=p["x"],y=p["y"])
    sim.emit("sigil",id=p["id"],look=key,x=x,y=y,a=a)
    hits=[]
    for v in sim.targets(p):
        if sim.api.allies(p,v):continue
        dx,dy=v["x"]-x,v["y"]-y
        if not inside(shape,reach,width,dx*cos(a)+dy*sin(a),dy*cos(a)-dx*sin(a),body):continue
        length,angle=hypot(dx,dy),atan2(dy,dx)
        if trace(sim,x,y,angle,length)<length:continue
        hits.append((length,angle,v))
    hits.sort(key=lambda hit:hit[0])
    landed=False
    for length,angle,v in hits:
        damage=base
        if key=="rook" and v["hp"]*2<(v["cap"] if v.get("npc") else cap(v)):damage+=12
        if key=="echo" and length>=155:damage+=10
        before=v["hp"]
        if not sim.hit(p,v,damage,"q",angle):
            if key=="wick":break
            continue
        landed=True
        if key=="wick":
            p["hp"]=min(cap(p),p["hp"]+min(14,before-v["hp"]))
            break
        if not v["hp"]:continue
        if key=="rook":sim.push(v,angle,104)
        if key=="riptide":sim.push(v,angle+pi,min(115,length))
        if key=="astra":sim.push(v,a+pi/2 if sin(angle-a)>0 else a-pi/2,80)
        if key=="hex" or key=="brine" and v.get("brine",0)>sim.now:
            v.update(root=max(v.get("root",0),sim.now+.6),rope=None,hook_until=0)
        if key=="brine":v["brine"]=sim.now+1.6
    if key=="astra" and landed:
        p["shield"]=min(sim.api.SHIELD_HP,p["shield"]+12)
    if key=="dredge":
        for bomb in sim.barrels:
            if bomb["p"] is p and bomb["end"] and hypot(bomb["x"]-x,bomb["y"]-y)<=width:
                sim.explode(bomb)
    if key=="tick" and not z["repeat"]:
        z.update(repeat=True,delay=.65,end=sim.now+.65)
        return True
    return False
