"""Monk's jade wave, mobile barrage, meditation, leaps and spirit copies."""
from math import ceil, cos, dist, pi, radians
from locomotion import BOT, PLAYER
import arcana
import combat
import hitboxes
from arcana import xy, point, angle

EPS=1e-7
RULES=combat.RULES["monk"]
CHANNELS={"q":RULES["barrage"],"s":RULES["meditation"],
          "e":RULES["kickTime"],"move":RULES["slamTime"]}
RADIUS={"e":RULES["kickRadius"],"move":RULES["slamRadius"]}
STUN={"e":RULES["kickStun"],"move":RULES["slamStun"]}


def clear(p):
    p.pop("monk",None)


def interrupt(sim,p):
    state=p.get("monk")
    if not state:return
    act=state.pop("cast",None)
    if act:
        if act["slot"]=="flip":p.update(dash_end=0,dodge=False)
        if "to" in act:p["monk_step"]=p.get("monk_step",0)+1
        sim.emit("monkStop",id=p["id"],seq=act["seq"])


def active(p,now):
    action=p.get("monk",{}).get("cast")
    return action["slot"] if action and now+EPS<action["end"] else ""


def guarding(p,now):
    return (p.get("look")=="monk" and active(p,now)=="q" and p.get("alive",True)
            and p["hp"]>0 and now>=p.get("stun_end",0) and not p.get("caught"))


def deflect(sim,p,attacker,damage,slot,a):
    # Test at impact, independently of the fists' short forward attack cone.
    # Return through the normal hit pipeline so shields, credit and deaths work.
    # A second guard absorbs the return instead of reflecting it indefinitely.
    if slot=="monk_deflect":return
    origin=xy(p)
    target=xy(attacker)
    back=angle(origin,target)
    sim.emit("monkDeflect",id=p["id"],target=attacker["id"],x=origin[0],y=origin[1],
             tx=target[0],ty=target[1],a=a,damage=damage)
    if (attacker["hp"]<=0 or guarding(attacker,sim.now) or attacker.get("god")
            or attacker.get("safe",0)>sim.now or attacker.get("dodge")):return
    if damage:
        sim.hit(p,attacker,damage,"monk_deflect",back)
    elif slot=="e" and attacker.get("look")=="wick":
        duration=combat.CC["reel"]+combat.CC["hook"]
        if combat.control(attacker,sim.now,duration):
            attacker["caught"]=(p,sim.now,0)
            arcana.stop(attacker,sim.now,duration)
            sim.emit("catch",look="wick",id=p["id"],x=target[0],y=target[1],r=54)


def mitigate(p,amount,now):
    if active(p,now)!="s" or now<p.get("stun_end",0):return amount
    # Carry fractional HP across small hits only within this meditation.
    act=p["monk"]["cast"]
    reduced=act.get("remainder",0)+amount*(1-RULES["reduction"])
    damage=round(reduced)
    act["remainder"]=reduced-damage
    return damage


def public(p,now):
    state=p.get("monk",{})
    action=state.get("cast")
    info=dict(legendStep=p.get("monk_step",0),legendTravel=bool(action and "to" in action))
    if spirit:=state.get("spirits"):
        pack=dict(seq=spirit["seq"],age=round(now-spirit["start"],3))
        if "end" in spirit:pack["left"]=round(max(0,spirit["end"]-now),3)
        if "target" in spirit:
            pack.update(target=spirit["target"],x=round(spirit["point"][0],1),
                        y=round(spirit["point"][1],1),attack=round(now-spirit["jump"],3))
        info["monkSpirits"]=pack
    if action:
        info.update(monkAction=action["slot"],monkAge=round(now-action["start"],3),
                    monkSeq=action["seq"],monkAim=round(action["a"],4))
        if "to" in action:
            info["monkTravel"]=[*action["origin"],*action["to"],action["duration"]]
            if action["slot"]=="flip":info["monkTravel"].extend(action["land"])
    return info


def sight(sim,o,t):
    return (sim.api.clear_shot(sim.room,o,t) and not sim.magic.crossed(o,t,0)
            and (not sim.port or sim.port.nav.clear(o,t)))


def nearby(sim,p,r,o=None,*,include_radius=False):
    if o is None:o=xy(p)
    for v in sim.targets(p):
        if (v.get("dodge") or v.get("hidden",0)>sim.now or sim.api.allies(p,v)
                or v.get("god") or v.get("safe",0)>sim.now):continue
        reach=r+hitboxes.monster_radius(v) if include_radius else r
        if dist(o,xy(v))<=reach and sight(sim,o,xy(v)):yield v


def priority(p,v):
    return (bool(v.get("npc") and not v.get("training_bot")),dist(xy(p),xy(v)),str(v["id"]))


def stun(sim,v,act):
    if not v["hp"]:return
    now=sim.now
    if act["slot"]=="q":
        # Each landed punch refreshes one second from contact. Never bank
        # unused time, release someone else's stun or bypass stun immunity.
        duration=RULES["punchStun"]
        if not combat.control(v,now,duration,chained=True):return
        cap=duration+max(0,now-v.get("stun_start",now))
        end=arcana.stop(v,now,duration,cap=cap)
        if not v.get("npc"):
            v["resolve_until"]=max(v.get("resolve_until",0),end+combat.TEMPO["grace"])
    else:
        duration=STUN[act["slot"]]
        if combat.control(v,now,duration):arcana.stop(v,now,duration)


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


def wall_flip(sim,p,a):
    # Only a validated Space can start a flip. Preserve a channelled barrage
    # and keep the ordinary roll if this dash is clear or ends at water.
    if active(p,sim.now):return
    start=last=xy(p)
    reach=BOT["dodge"]*PLAYER["dodgeTime"]
    steps=ceil(reach/4)
    for i in range(1,steps+1):
        t=point(start,a,reach*i/steps)
        if sim.blocked(*t,20):break
        if not sim.practice and sim.water(*t,20):return
        if sim.port and not sim.port.nav.clear(last,t):return
        if sim.magic.crossed(last,t,19):break
        last=t
    else:return
    # Independently sweep the push-off, including when already flush with
    # the wall. Neither the approach nor the rebound can cross a corner.
    land=path(sim,{"x":last[0],"y":last[1]},a+pi,RULES["flipRebound"])
    duration=PLAYER["dodgeTime"]+RULES["flipAir"]
    sim.seq+=1
    end=sim.now+duration
    p["monk"]["cast"]=dict(slot="flip",seq=sim.seq,a=a,start=sim.now,end=end,
                           origin=start,to=last,land=land,duration=duration)
    p.update(dash_end=end,a=a)
    sim.emit("monkCast",id=p["id"],slot="flip",seq=sim.seq,x=start[0],y=start[1],
             a=a,tx=last[0],ty=last[1],duration=duration)


def cast(sim,p,slot,a,d):
    now=sim.now
    state=p.setdefault("monk",{})
    if slot=="cancel":
        if active(p,now)=="s":interrupt(sim,p)
        return
    if slot not in ("a","s","q","e","r","move","dash"):return
    if p.get("caught") or p.get("dodge") or now<p.get("stun_end",0):return
    if state.get("cast") and state["cast"]["end"]<=now+EPS:tick(sim,p)
    if slot=="r":
        if now<p["cd"].get(slot,0):return
        power,cd,reach=combat.spec(p,slot)
        sim.seq+=1
        state["spirits"]=dict(start=now,power=power,seq=sim.seq,reach=reach)
        p["hidden"]=0
        if not sim.practice:p["safe"]=0
        sim.start_cooldown(p,slot,cd)
        sim.emit("monkCast",id=p["id"],slot=slot,seq=sim.seq,x=p["x"],y=p["y"],
                 a=p["a"],duration=RULES["summon"],overlay=True)
        return
    if slot=="dash" and active(p,now)=="q":return True
    if state.get("cast") and state["cast"]["slot"]!="s":return
    if slot=="a":sim.start_flurry(p,a)
    if now<p["cd"].get(slot,0):return
    if slot in ("dash","move") and p["dash_end"]>now:return
    if slot=="dash":
        if any(t>now for t in p["dashes"]):return
        interrupt(sim,p)
        return True
    power,cd,length=combat.spec(p,slot)
    o=xy(p)
    act=dict(start=now,slot=slot,a=a,origin=o,power=power,length=length,n=0)
    extra={}
    if slot in ("e","move"):
        target=path(sim,p,a,length if slot=="move" else min(max(0,d),length))
        if slot=="move" and target==o:return
        act["to"]=target
        extra.update(tx=target[0],ty=target[1],r=RADIUS[slot])
    interrupt(sim,p)
    sim.seq+=1
    act["seq"]=sim.seq
    if slot=="a":
        state["left"]=not state.get("left",False)
        extra["left"]=state["left"]
        extra["overlay"]="fang_combo" in p
        sim.heavy_shot(p,a,o,power,length)
    else:
        p.pop("fang_combo",None)
        duration=CHANNELS[slot]
        if slot=="move":
            duration=max(.12,duration*dist(o,target)/length)
        act.update(end=now+duration,duration=duration)
        extra["duration"]=duration
        state["cast"]=act
    p.update(hidden=0,a=a)
    if not sim.practice:p["safe"]=0
    sim.start_cooldown(p,slot,cd)
    sim.emit("monkCast",id=p["id"],slot=slot,seq=sim.seq,x=o[0],y=o[1],a=a,**extra)
    if slot=="q":barrage(sim,p,act,0)


def barrage(sim,p,act,age):
    # Aim and position can change between punches. A miss still spends its beat.
    a=act["a"]=p["a"]
    while act["n"]<RULES["punches"] and age+EPS>=act["n"]*act["duration"]/RULES["punches"]:
        i=act["n"]
        act["n"]+=1
        o=xy(p)
        options=(v for v in nearby(sim,p,act["length"]) if cos(angle(o,xy(v))-a)>=0 or dist(o,xy(v))<1)
        v=min(options,key=lambda t:(-cos(angle(o,xy(t))-a),priority(p,t)),default=None)
        if not v or not sim.hit(p,v,act["power"],"monk_q",a):continue
        stun(sim,v,act)
        sim.barrage_bounces(p,v,act["power"])
        sim.emit("monkHit",id=p["id"],slot="q",seq=act["seq"],x=v["x"],y=v["y"],a=a,i=i)


def mark(sim,p,v):
    # Arm on the first damaging hit, not the summon, a miss or a bounce
    # after another enemy has already been marked.
    pack=p.get("monk",{}).get("spirits")
    if not pack or "target" in pack:return
    pack.setdefault("end",sim.now+RULES["spiritDuration"])
    pack.update(target=v["id"],life=v.get("life"),npc=bool(v.get("npc")),point=xy(v),
                jump=sim.now,next_hit=sim.now+RULES["flight"])


def spirits(sim,p,state):
    pack=state["spirits"]
    if "end" not in pack:return
    if sim.now+EPS>=pack["end"]:
        state.pop("spirits")
        return
    if "target" not in pack:return
    key=pack["target"]
    v=(next((mob for mob in sim.units if mob["id"]==key),None) if pack["npc"]
       else sim.room["players"].get(key))
    if (not v or not v["hp"] or not v.get("alive",True) or v.get("life")!=pack["life"]
            or sim.api.allies(p,v)):
        pack.pop("target")
        # Prefer an enemy at the last contact, then one near the summoner.
        # With no surviving enemy, orbit until another hit within the same window.
        for center in (pack["point"],xy(p)):
            victim=min((t for t in nearby(sim,p,pack["reach"],center) if t is not v),
                       key=lambda t:dist(center,xy(t)),default=None)
            if victim:
                mark(sim,p,victim)
                break
        return
    visible=v.get("hidden",0)<=sim.now
    if visible:pack["point"]=xy(v)
    if sim.now+EPS<pack["next_hit"]:return
    pack["next_hit"]+=RULES["spiritInterval"]
    if not visible or v.get("dodge") or v.get("god") or not any(t is v for t in sim.targets(p)):return
    # Resolve each fist separately through normal shields, kills and rewards.
    for i in range(RULES["spiritCount"]):
        if not v["hp"]:break
        sim.hit(p,v,pack["power"],"monk_r",angle(xy(p),xy(v))+i*2.0943951)


def travel(sim,p,act,age):
    o,to=act["origin"],act["to"]
    prev=xy(p)
    flip=act["slot"]=="flip"
    if flip and age>=PLAYER["dodgeTime"]:
        # Plant on the wall for the first third of the aerial clip.
        u=min(1,max(0,1.5*(age-PLAYER["dodgeTime"])/RULES["flipAir"]-.5))
        t=point(to,act["a"]+pi,u*u*(3-2*u)*dist(to,act["land"]))
    else:
        u=min(1,(age+EPS)/(PLAYER["dodgeTime"] if flip else act["duration"]))
        t=point(o,act["a"],u*dist(o,to))
    if sim.blocked(*t,20) or sim.magic.crossed(prev,t,19) or (sim.port and not sim.port.nav.clear(prev,t)):
        if flip:
            interrupt(sim,p)
            return
        t=prev
        act["end"]=sim.now
    p["x"],p["y"]=t
    if sim.port and sim.port.cross_portal(p,sim.now,prev,travel_end=act["end"]):
        interrupt(sim,p)
        return
    if sim.now+EPS<act["end"]:return
    p["monk_step"]=p.get("monk_step",0)+1
    if flip:
        p.update(dash_end=0,dodge=False)
        return
    e=act["slot"]=="e"
    sim.emit("monkHit",slot=act["slot"],id=p["id"],seq=act["seq"],x=t[0],y=t[1],a=act["a"])
    for v in list(nearby(sim,p,RADIUS[act["slot"]],include_radius=e)):
        if not e and dist(t,xy(v))>1 and cos(angle(t,xy(v))-act["a"])<cos(radians(50)):continue
        if not sim.hit(p,v,act["power"],"monk_"+act["slot"],angle(t,xy(v))):continue
        stun(sim,v,act)


def tick(sim,p):
    state=p.get("monk")
    if not state:return
    if not p["alive"]:
        clear(p)
        return
    act=state.get("cast")
    if act and (p.get("caught") or p.get("pull") or p.get("stun_end",0)>sim.now or
                sim.api.heroes.disoriented(p,sim.now)):
        interrupt(sim,p)
        act=None
    if "spirits" in state:spirits(sim,p,state)
    if not act:return
    age=sim.now-act["start"]
    slot=act["slot"]
    if slot=="q":barrage(sim,p,act,age)
    elif slot=="s":
        cap=sim.api.max_hp(sim.room,p)
        # Round the cumulative amount so the six pulses add up to 60% even
        # when maximum HP is not divisible by ten.
        total=RULES["heal"]*cap
        while act["n"]<6 and age+EPS>=(act["n"]+1)*act["duration"]/6:
            n=act["n"]
            p["hp"]=min(cap,p["hp"]+round(total*(n+1)/6)-round(total*n/6))
            act["n"]+=1
    elif slot in ("e","move","flip"):travel(sim,p,act,age)
    if sim.now+EPS>=act["end"]:
        state.pop("cast",None)
