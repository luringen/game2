"""Server-owned Jade Rhythm, channels, ground travel and spirit reservations."""
from math import ceil, cos, dist, radians
import arcana
import combat
from arcana import xy, point, angle

D=40
EPS=1e-7
CHANNELS={"s":2,"q":3,"r":.30,"e":.45,"move":.28}


def release(action):
    v=action.get("victim")
    end=action.get("stun")
    if v and end and v.get("monk_lock") is action["token"]:
        v.pop("monk_lock",None)
        if v.get("stun_end")==end:
            v["stun_end"]=0
            if v.get("root")==end:v["root"]=0


def clear(p):
    state=p.pop("monk",None)
    if state:release(state.get("cast",{}))
    p.pop("monk_slow",None)
    p.pop("monk_lock",None)
    p.pop("monk_cc",None)


def interrupt(sim,p):
    state=p.get("monk")
    if not state:return
    act=state.pop("cast",None)
    if act:
        release(act)
        if "to" in act:p["monk_step"]=p.get("monk_step",0)+1
        sim.emit("monkStop",id=p["id"],seq=act["seq"])


def active(p,now):
    action=p.get("monk",{}).get("cast")
    return action["slot"] if action and now+EPS<action["end"] else ""


def public(p,now):
    state=p.get("monk",{})
    action=state.get("cast")
    info=dict(beads=2 if state.get("echo",0)>now else int(state.get("window",0)>now),
              legendStep=p.get("monk_step",0),legendTravel=bool(action and "to" in action))
    if action:
        info.update(monkAction=action["slot"],monkAge=round(now-action["start"],3),
                    monkSeq=action["seq"],monkAim=round(action["a"],4))
        if "to" in action:
            info["monkTravel"]=[*action["origin"],*action["to"],action["duration"]]
    return info


def sight(sim,o,t):
    return (sim.api.clear_shot(sim.room,o,t) and not sim.magic.crossed(o,t,0)
            and (not sim.port or sim.port.nav.clear(o,t)))


def nearby(sim,p,r,o=None):
    if o is None:o=xy(p)
    for v in sim.targets(p):
        if (v.get("dodge") or v.get("hidden",0)>sim.now or sim.api.allies(p,v)
                or v.get("god") or v.get("safe",0)>sim.now):continue
        if dist(o,xy(v))<=r and sight(sim,o,xy(v)):yield v


def priority(p,v):
    return (bool(v.get("npc") and not v.get("training_bot")),dist(xy(p),xy(v)),str(v["id"]))


def rhythm(p,cast,now):
    if cast.get("spent") or not p.get("alive") or "monk" not in p:return
    cast["spent"]=True
    state=p["monk"]
    if state.get("echo",0)>now:return
    if state.get("window",0)>now and state["first"]!=cast["slot"]:
        state.update(echo=now+5,window=0)
    else:state.update(window=now+5,first=cast["slot"])


def stun(sim,p,v,seconds,act):
    if not v["hp"]:return
    now=sim.now
    # Account for E and M2 in a single four-second window per attacker.
    budget=v.setdefault("monk_cc",{})
    for k in tuple(budget):
        if budget[k][0]<=now:del budget[k]
    until,used=budget.get(p["id"],(now+4,0))
    duration=min(seconds,2-used,combat.CC["maxStun"])
    if duration<=EPS or not combat.control(v,now,duration):return
    prior=max(now,v.get("stun_end",0))
    end=arcana.stop(v,now,duration)
    budget[p["id"]]=(until,used+max(0,end-prior))
    if act["slot"]=="s" and end>prior and prior==now:
        act.update(stun=end,token=object())
        v["monk_lock"]=act["token"]


def path(sim,p,a,length):
    start=last=xy(p)
    steps=max(1,ceil(length/4))
    for i in range(1,steps+1):
        t=point(start,a,length*i/steps)
        if sim.blocked(*t,20) or (not sim.practice and sim.water(*t,20)):break
        if sim.port and not sim.port.nav.clear(last,t):break
        if sim.magic.crossed(last,t,19):break
        last=t
    return last


def palm(sim,p,act,echo=False):
    speed,width=combat.SHOTS["precision"]
    damage=round(act["power"]*.35) if echo else act["power"]
    b=sim.projectile(p,act["a"],"jadeEcho" if echo else "jadePalm",damage,act["length"],speed,width)
    b["x"],b["y"]=act["origin"]
    if not echo:b["palm"]=act


def cast(sim,p,slot,a,d):
    now=sim.now
    state=p.setdefault("monk",{})
    if slot=="cancel":
        if active(p,now) in ("s","q"):interrupt(sim,p)
        return
    if slot not in ("a","s","q","e","r","move","dash"):return
    if p.get("caught") or p.get("dodge") or now<p.get("stun_end",0) or now<p["cd"].get(slot,0):return
    if state.get("cast") and state["cast"]["end"]<=now+EPS:tick(sim,p)
    if state.get("cast") and state["cast"]["slot"]!="q":return
    if slot in ("dash","move") and (p["dash_end"]>now or any(t>now for t in p["dashes"])):return
    if slot=="dash":
        interrupt(sim,p)
        return True
    power,cd,length=combat.spec(p,slot)
    o=xy(p)
    act=dict(start=now,slot=slot,a=a,origin=o,power=power,length=length,n=0)
    extra={}
    if slot=="s":
        options=(v for v in nearby(sim,p,length) if cos(angle(o,xy(v))-a)>=0 or dist(o,xy(v))<1)
        v=min(options,key=lambda t:(-cos(angle(o,xy(t))-a),priority(p,t)),default=None)
        if not v:return
        a=angle(o,xy(v))
        act.update(victim=v,a=a)
        extra["target"]=v["id"]
    elif slot in ("e","move"):
        target=path(sim,p,a,min(max(0,d),length))
        if slot=="move" and target==o:return
        act["to"]=target
        extra.update(tx=target[0],ty=target[1],r=70 if slot=="e" else 80)
    elif slot=="r" and ("spirits" in state or not any(nearby(sim,p,length))):return
    interrupt(sim,p)
    sim.seq+=1
    act["seq"]=sim.seq
    if slot=="a":
        boosted=state.get("echo",0)>now
        state["left"]=not state.get("left",False)
        extra.update(left=state["left"],charged=boosted)
        if boosted:
            state["echo"]=0
            act["spent"]=True
            state["follow"]=act
        palm(sim,p,act)
    else:
        duration=CHANNELS[slot]
        if slot=="move":
            duration=max(.05,duration*dist(o,target)/length)
            if not sim.practice:p["dashes"]=[now+combat.TEMPO["dodge"]]
        act.update(end=now+duration,duration=duration)
        extra["duration"]=duration
        state["cast"]=act
        if slot=="r":state["spirits"]=dict(start=now,power=power,seq=sim.seq,n=0)
    p.update(hidden=0,a=a)
    if not sim.practice:p["safe"]=0
    sim.start_cooldown(p,slot,cd)
    sim.emit("monkCast",id=p["id"],slot=slot,seq=sim.seq,x=o[0],y=o[1],a=a,**extra)
    if slot=="s":barrage(sim,p,act,0)


def barrage(sim,p,act,age):
    v=act["victim"]
    if (not any(t is v for t in nearby(sim,p,act["length"]))
        or (sim.now+EPS<act.get("stun",0) and v.get("stun_end",0)+EPS<act["stun"])):
        interrupt(sim,p)
        return
    while act["n"]<8 and age+EPS>=act["n"]*.25:
        i=act["n"]
        # Integer HP. Distribute the remainder instead of rounding eight times.
        damage=(i+1)*act["power"]//8-i*act["power"]//8
        if not sim.hit(p,v,damage,"monk_s",act["a"]):
            interrupt(sim,p)
            return
        sim.barrage_bounces(p,v,act,i)
        if not i:stun(sim,p,v,2,act)
        rhythm(p,act,sim.now)
        sim.emit("monkHit",id=p["id"],slot="s",seq=act["seq"],x=v["x"],y=v["y"],a=act["a"],i=i)
        act["n"]+=1
        if not v["hp"]:
            interrupt(sim,p)
            return


def spirits(sim,p,state):
    spirit=state["spirits"]
    age=sim.now-spirit["start"]
    while spirit["n"]<4 and age+EPS>=(.30,.65,1.10,1.45)[spirit["n"]]:
        n=spirit["n"]
        spirit["n"]+=1
        if not n%2:
            targets=sorted(nearby(sim,p,6*D),key=lambda v:priority(p,v))[:2]
            if len(targets)==1:targets*=2
            spirit["locks"]=[(v,xy(v),v.get("life")) for v in targets]
            sim.emit("monkWave",id=p["id"],seq=spirit["seq"],wave=n//2,
                     x=p["x"],y=p["y"],points=[pt for _,pt,_ in spirit["locks"]])
        else:
            for i,(v,pt,life) in enumerate(spirit["locks"]):
                if (life!=v.get("life") or not any(t is v for t in nearby(sim,p,1.2*D,pt))
                        or not sight(sim,xy(p),pt)):continue
                half=i and v is spirit["locks"][0][0]
                sim.hit(p,v,spirit["power"]//2 if half else spirit["power"],"monk_r",angle(xy(p),pt))
    if age>=1.85:state.pop("spirits")


def travel(sim,p,act,age):
    o,to=act["origin"],act["to"]
    prev=xy(p)
    u=min(1,(age+EPS)/act["duration"])
    t=point(o,act["a"],u*dist(o,to))
    if sim.blocked(*t,20) or sim.magic.crossed(prev,t,19) or (sim.port and not sim.port.nav.clear(prev,t)):
        t=prev
        act["end"]=sim.now
    p["x"],p["y"]=t
    if sim.port and sim.port.cross_portal(p,sim.now,prev,travel_end=act["end"]):
        interrupt(sim,p)
        return
    if sim.now+EPS<act["end"]:return
    p["monk_step"]=p.get("monk_step",0)+1
    e=act["slot"]=="e"
    sim.emit("monkHit",slot=act["slot"],id=p["id"],seq=act["seq"],x=t[0],y=t[1],a=act["a"])
    for v in list(nearby(sim,p,70 if e else 80)):
        if not e and dist(t,xy(v))>1 and cos(angle(t,xy(v))-act["a"])<cos(radians(50)):continue
        if not sim.hit(p,v,act["power"],"monk_"+act["slot"],angle(t,xy(v))):continue
        rhythm(p,act,sim.now)
        if e:stun(sim,p,v,.6,act)
        elif v["hp"]:v["monk_slow"]=sim.now+.7


def tick(sim,p):
    state=p.get("monk")
    if not state:return
    if not p["alive"]:
        clear(p)
        return
    if "follow" in state and sim.now+EPS>=state["follow"]["start"]+.16:
        palm(sim,p,state.pop("follow"),True)
    if "spirits" in state:spirits(sim,p,state)
    act=state.get("cast")
    if not act:return
    age=sim.now-act["start"]
    slot=act["slot"]
    if (p.get("caught") or p.get("pull") or p.get("stun_end",0)>sim.now or
            sim.api.heroes.disoriented(p,sim.now)):
        interrupt(sim,p)
        return
    if slot=="s":barrage(sim,p,act,age)
    elif slot=="q":
        cap=sim.api.max_hp(sim.room,p)
        while act["n"]<6 and age+EPS>=(act["n"]+1)*.5:
            n=act["n"]
            p["hp"]=min(cap,p["hp"]+round(.03*(n+1)*cap)-round(.03*n*cap))
            act["n"]+=1
    elif slot in ("e","move"):travel(sim,p,act,age)
    if sim.now+EPS>=act["end"]:
        release(act)
        state.pop("cast",None)
