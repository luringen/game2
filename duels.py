"""Server-side skillshots and timed fields for the combat trial."""
import json
from pathlib import Path
from math import atan2, ceil, cos, hypot, sin

def catalog(name):
    source = (Path(__file__).parent / "js" / (name+".js")).read_text(encoding="utf8")
    return json.loads(source.split("=", 1)[1].strip().rstrip(";"))

# Combat uses a body disc independent of deck movement and cosmetic equipment.
BODY = 24

def touches_lane(front, side, length, width):
    return hypot(max(0,-front,front-length), max(0,abs(side)-width)) <= BODY

def touches_fan(front, side, radius):
    if front < 0:return False
    if abs(side)*cos(1.05)<=front*sin(1.05):
        return hypot(front,side)<=radius+BODY
    along=min(radius,front*cos(1.05)+abs(side)*sin(1.05))
    return hypot(front-along*cos(1.05),abs(side)-along*sin(1.05))<=BODY

ACTIVE = tuple(catalog("available"))
KITS = catalog("duels")
# Field name, placement reach, radius or lane half-width, wind-up, lane length
FIELDS = {
    "hex": {"m": ("seal",510,105,2,0), "q": ("echoRune",0,108,.48,0),
            "r": ("eclipse",560,176,.8,0)},
    "jet": {"q": ("fan",0,145,.14,0), "r": ("tempest",0,68,.65,650)},
    "brine": {"m": ("fault",0,57,.5,540), "q": ("nova",0,134,.24,0),
              "r": ("glacier",590,158,1.1,0)}
}
SHOTS = {"hex":("quill",770,830,11),"jet":("star",700,950,10),
         "brine":("spike",780,780,13)}
PROJECTILES = {"quill","star","spike","returner"}

def event(sim,p,kind,x,y,a,**data):
    sim.emit("duel",id=p["id"],look=p["look"],effect=kind,x=x,y=y,a=a,**data)

def trace(sim,p,a,length,body=False):
    for i in range(1,ceil(length/6)+1):
        d=min(i*6,length)
        x,y=p["x"]+cos(a)*d,p["y"]+sin(a)*d
        if not (sim.rewind_clear(x,y) if body else not sim.blocked(x,y,4)):
            return (i-1)*6
    return length

def cast(sim,p,slot,a,d):
    now=sim.now
    key=p["look"]
    if slot not in ("a","m","q","e","r") or now<p["dash_end"]:return
    if key=="hex" and slot=="m" and p.get("pull_ready",0)<=now<p["pull_until"]:
        for z in sim.zones:
            if z["p"] is p and z["slot"]=="seal":
                z["end"]=now+.2
                p["pull_until"]=0
                event(sim,p,"snap",z["x"],z["y"],a)
                return
    if now<p["cd"].get(slot,0) or now<p["recover"]:return
    spell=KITS[key][slot]
    p["cd"][slot]=now+spell[4]
    p["recover"]=now+{"a":.17,"m":.19,"q":.21,"e":.23,"r":.38}[slot]
    x,y=p["x"],p["y"]
    event(sim,p,slot,x,y,a)
    if slot=="a" or (key=="jet" and slot=="m"):
        kind,length,speed,radius=SHOTS[key] if slot=="a" else ("returner",480,700,15)
        charged=key=="jet" and slot=="a" and p["wind_end"]>now
        if charged:p["wind_end"]=0
        sim.projectile(p,a,kind,spell[2]+8*charged,length,speed,radius)
        return
    if slot=="e" and key=="jet":
        p.update(storm_end=now+1,wind_end=now+3)
        return
    if slot=="e":
        distance=trace(sim,p,a,max(0,min(570,d)))
        sim.zones.append(dict(p=p,x=x+cos(a)*distance,y=y+sin(a)*distance,r=166,
                              slot="r" if key=="hex" else "ice",end=now+(2 if key=="hex" else 4),next=now))
        return
    kind,reach,r,delay,lane=FIELDS[key][slot]
    if reach:
        length=trace(sim,p,a,max(0,min(d,reach)))
        x+=length*cos(a)
        y+=length*sin(a)
    if kind=="seal":p.update(pull_ready=now+.4,pull_until=now+delay-.2)
    if kind=="nova":p.update(ice_guard=18,ice_end=now+1.1)
    if kind in ("echoRune","fan"):
        direction=a if kind=="echoRune" else a+3.141592653589793
        length=trace(sim,p,direction,min(175,max(0,d)) if kind=="echoRune" else 108,True)
        p.update(x=x+length*cos(direction),y=y+length*sin(direction),root=now+.1,hook_until=0,rope=None)
        sim.emit("land",id=p["id"],x=p["x"],y=p["y"])
    sim.zones.append(dict(p=p,x=x,y=y,a=a,slot=kind,r=r,end=now+delay,
                          lane=trace(sim,p,a,lane),phase=0,delay=delay,damage=spell[2]))

def strike(sim,p,v,damage,kind,a):
    if sim.api.allies(p,v):return False
    now=sim.now
    key=p["look"]
    pair=p["id"],v["id"]
    last,end=sim.salt.get(pair,("",0))
    ink=key=="hex" and now<end and last!=kind
    freeze=key=="brine" and kind in ("spike","glacier") and now<v.get("brine",0)
    if not sim.hit(p,v,damage+9*ink+10*freeze,kind,a):return False
    if key=="hex":
        if ink or not v["hp"]:sim.salt.pop(pair,None)
        else:sim.salt[pair]=(kind,now+4)
        if ink and p["alive"]:p["hp"]=min(110,p["hp"]+6)
    if v["hp"]:
        if key=="brine":v["brine"]=0 if freeze else now+1.8
        if freeze or kind=="seal":
            until=now+(.55 if freeze else .35)
            v.update(root=max(v.get("root",0),until),stun_end=max(v.get("stun_end",0),until),hook_until=0,rope=None)
    event(sim,p,"ink" if ink else "freeze" if freeze else "hit",v["x"],v["y"],a)
    return True

def turn(b):
    # Commit to one straight return line. Moving again can make the blade miss.
    if b["back"] or not b["p"]["alive"]:return False
    dx,dy=b["p"]["x"]-b["x"],b["p"]["y"]-b["y"]
    b.update(back=True,hits=set(),a=atan2(dy,dx),left=min(800,hypot(dx,dy)),speed=930)
    return b["left"]>1

def resolve(sim,z):
    p,kind=z["p"],z["slot"]
    if not p["alive"]:return False
    if sim.now<z["end"]:return True
    x,y,a,r=z["x"],z["y"],z["a"],z["r"]
    event(sim,p,kind,x,y,a,r=r,lane=z["lane"],phase=z["phase"])
    for v in list(sim.targets(p)):
        dx,dy=v["x"]-x,v["y"]-y
        length=hypot(dx,dy)
        front=dx*cos(a)+dy*sin(a)
        if kind in ("fault","tempest"):
            if not touches_lane(front,dy*cos(a)-dx*sin(a),z["lane"],r):continue
        elif length>r+BODY:continue
        if kind=="fan" and not touches_fan(front,dy*cos(a)-dx*sin(a),r):continue
        n=max(1,ceil(length/7))
        if any(sim.blocked(x+dx*i/n,y+dy*i/n,3) for i in range(1,n)):continue
        damage=z["damage"]
        if kind=="eclipse":
            if (length<=105)!=(z["phase"]==1):continue
            if not z["phase"]:damage=18
        if kind=="glacier" and length>93:damage=23
        direction=atan2(dy,dx) if length else a
        if strike(sim,p,v,damage,kind,direction) and kind=="nova" and v["hp"]:
            sim.push(v,direction,82)
    if z["phase"]<{"tempest":2,"eclipse":1}.get(kind,0):
        z["phase"]+=1
        z["delay"]=.24 if kind=="tempest" else .48
        z["end"]=sim.now+z["delay"]
        return True
    return False
