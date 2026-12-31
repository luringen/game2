"""Shadowstep Rogue. The server owns targeting, movement, clone and release clocks."""
from math import cos, sin, pi, dist, ceil
from arcana import skill, xy, point, angle, stop

import combat
import hitboxes

KIT = {slot:combat.stats("rogue",slot) for slot in combat.GATES}
KIT["move"]=(0,skill("rogue","move")[2],combat.RULES["flashRange"])
# Time until release, travel duration. Shots allow normal movement while casting.
TIMING = {"a":(combat.RULES["boltWind"],0), "s":(0,0), "q":(.09,.46), "r":(.19,.235)}
PHANTOM = combat.RULES["phantom"]
CLONE_LIFE = PHANTOM["cloneLife"]
# Free casts in practice can reproduce the maximum overlap of a ranked E.
MAX_CLONES = ceil(CLONE_LIFE/min(combat.KITS["rogue"]["e"][1]))


def clear(p):
    p.pop("doubles",None)
    action=p.pop("veil_action",None)
    if action and p.get("root")==action["end"]:
        p["root"]=0


def return_clone(p,now):
    # A ready E in a match always creates a new double, even if the previous
    # return was unused. A return itself never spends or refreshes cooldown.
    if not p.get("doubles") or (not p.get("practice") and now>=p["cd"].get("e",0)):return
    clone=p["doubles"][-1]
    if clone["end"]>now and not clone.get("returned"):return clone


def public(p,now):
    info={"veilStep":p.get("veil_step",0)}
    if p["alive"] and p.get("doubles"):
        info["doubles"]=[[c["id"],c["x"],c["y"],round(c["a"],4),round(c["end"]-now,3)]
                         for c in p["doubles"] if c["end"]>now]
        if return_clone(p,now):info["canReturn"]=True
    if (action:=p.get("veil_action")) and action["end"]>now:
        info["veil"]={**action["cue"],"age":round(now-action["start"],3)}
    return info


def visible(sim,origin,target):
    return sim.api.clear_shot(sim.room,origin,target) and not sim.magic.crossed(origin,target,0)


def choose(sim,p,origin,reach,aim):
    """Choose the legal enemy closest to the cursor for Q or R."""
    best=None
    score=float("inf")
    for v in sim.targets(p):
        if sim.api.allies(p,v):continue
        pos=xy(v)
        if dist(origin,pos)>reach+hitboxes.monster_radius(v):continue
        d=dist(aim,pos)
        if d<score and visible(sim,origin,pos):
            best,score=v,d
    return best


def sweep(sim,origin,a,length):
    last=origin
    for i in range(1,ceil(length/5)+1):
        end=point(origin,a,min(i*5,length))
        if not sim.valid_gate(*end) or sim.magic.crossed(last,end,19):break
        last=end
    return last


def expire(sim,p):
    clone=p["doubles"].pop(0)
    if not p["doubles"]:del p["doubles"]
    sim.emit("veilFade",id=p["id"],clone=clone["id"],x=clone["x"],y=clone["y"],a=clone["a"])


def expire_due(sim,p):
    while p.get("doubles") and p["doubles"][0]["end"]<=sim.now:expire(sim,p)


def blink(sim,p,slot,dest,a):
    x,y=xy(p)
    p.pop("seat",None)
    p.update(x=dest[0],y=dest[1],last_pos=dest,travel=0,rope=None,hook_until=0)
    p["veil_step"]=p.get("veil_step",0)+1
    sim.previous_targets.pop(p["id"],None)
    sim.emit("veilBlink",id=p["id"],slot=slot,x=x,y=y,tx=dest[0],ty=dest[1],a=a,step=p["veil_step"])


def cast(sim,p,slot,a,d):
    now=sim.now
    action=p.get("veil_action")
    interrupt_bolt=slot=="s" and action and action["cue"]["slot"]=="a"
    if (slot not in KIT or (action and slot!="move" and not interrupt_bolt) or p.get("caught") or p.get("dodge")
            or now<p.get("stun_end",0) or p.get("pull")):return
    damage,cd,reach=KIT[slot] if slot=="move" else combat.spec(p,slot)
    origin=xy(p)
    expire_due(sim,p)
    if slot=="e" and (clone:=return_clone(p,now)):
        dest=xy(clone)
        if not sim.valid_gate(*dest) or sim.magic.crossed(origin,dest,19):return
        if sim.port and sim.port.crosses_cliff(origin,dest):return
        clone["returned"]=True
        blink(sim,p,"e",dest,a)
        return
    if now<p["cd"].get(slot,0):return
    if slot=="move":
        dest=sweep(sim,origin,a,max(0,min(d,reach)))
        if dist(origin,dest)<2:return
        if p.pop("veil_action",None):sim.emit("veilCancel",id=p["id"])
        blink(sim,p,slot,dest,a)
    elif slot=="e":
        if len(p.get("doubles",()))>=MAX_CLONES:expire(sim,p)
        sim.seq+=1
        p.setdefault("doubles",[]).append(dict(id=sim.seq,x=origin[0],y=origin[1],a=a,end=now+CLONE_LIFE))
        sim.emit("veilCopy",id=p["id"],clone=sim.seq,x=origin[0],y=origin[1],a=a)
    else:
        wait,travel=TIMING[slot]
        target=None
        dest=origin
        if slot in ("q","r"):
            aim=point(origin,a,max(0,min(reach,d)))
            target=choose(sim,p,origin,reach,aim)
            if target:
                if slot=="r" and dist(xy(target),aim)>120:return
                a=angle(origin,xy(target))
            elif slot=="r":return
            if slot=="q":
                dest=sweep(sim,origin,a+pi,185)
            else:
                dest=sweep(sim,origin,a,max(0,dist(origin,xy(target))-43))
                if dist(dest,xy(target))>78:return
            p.update(root=now+wait+travel,rope=None,hook_until=0,travel=0)
            p.pop("seat",None)
        cue=dict(slot=slot,x=origin[0],y=origin[1],tx=dest[0],ty=dest[1],a=a,
                 wind=wait,travel=travel)
        if slot=="r":
            cue["focus"]=xy(target)
            cue["focusId"]=target["id"]
        if slot in ("s","r") and p.get("doubles"):
            aim=xy(target) if slot=="r" else point(origin,a,max(0,min(11000,d)))
            for clone in p["doubles"]:
                clone["a"]=angle(xy(clone),aim) if dist(xy(clone),aim)>.001 else a
            cue["echoes"]=[[c["id"],c["a"]] for c in p["doubles"]]
        if interrupt_bolt:
            # Finish the committed primary without delaying the right click.
            fire(sim,p,action["cue"],0)
            p.pop("veil_action",None)
        if slot!="s":
            p["veil_action"]=dict(start=now,end=now+wait+travel,cue=cue,
                                  target=target["id"] if target else None)
        sim.emit("veilCast",id=p["id"],**cue)
        if slot=="s":fire(sim,p,cue,0)
    if not sim.practice and slot!="move":p["safe"]=0
    p["hidden"]=0
    sim.start_cooldown(p,slot,cd)


def fire(sim,p,cue,elapsed):
    heavy=cue["slot"]=="s"
    damage,_,length=combat.spec(p,cue["slot"])
    sources=(p,*p.get("doubles",())) if heavy else (p,)
    for source in sources:
        echo=source is not p
        a=source["a"] if echo else cue["a"]
        bolt=sim.projectile(p,a,"phantom" if heavy else "shadebolt",
                            round(damage*combat.RULES["echoPower"]) if echo else damage,length,*combat.SHOTS["phantom" if heavy else "bolt"])
        bolt.update(x=source["x"],y=source["y"])
        if elapsed>0:bolt["first_dt"]=elapsed
        sim.emit("veilFire",id=p["id"],shot=bolt["id"],slot=cue["slot"],echo=echo,
                 x=bolt["x"],y=bolt["y"],a=a,clone=source["id"] if echo else None)


def strike(sim,p,action,cap):
    cue=action["cue"]
    slot=cue["slot"]
    v=next((v for v in sim.targets(p) if v["id"]==action["target"] and not sim.api.allies(p,v)),None)
    radius=170 if slot=="q" else 115
    hit=False
    cleave=[]
    a=cue["a"]
    if v and dist(xy(p),xy(v))<=radius+hitboxes.monster_radius(v) and visible(sim,xy(p),xy(v)):
        a=angle(xy(p),xy(v))
        if slot=="q":
            hit=sim.hit(p,v,combat.spec(p,"q")[0],"repulsion",a)
            if hit and v["hp"]>0 and combat.control(v,sim.now,combat.CC["repulse"]):
                stop(v,sim.now,combat.CC["repulse"])
                if v.get("training_bot"):v["returning"]=True
                v["repelled"]=(sim.now,a,0)
        else:
            # Only live E doubles count, never the temporary visual flanks.
            damage=combat.spec(p,"r")[0]+PHANTOM["cloneBonus"]*len(p.get("doubles",()))
            hit=sim.hit(p,v,damage,"ambush",a)
            if hit:
                nearby=sorted(sim.nearby_crew(p,v,PHANTOM["cleaveReach"]),key=lambda pair:pair[0])
                for _,mob in nearby:
                    if not visible(sim,xy(p),xy(mob)):continue
                    if sim.hit(p,mob,damage,"ambush",angle(xy(p),xy(mob))):
                        cleave.append(xy(mob))
                        if len(cleave)==PHANTOM["cleaveExtra"]:break
    x,y=xy(v) if slot=="r" and hit else xy(p)
    sim.emit("veilHit",id=p["id"],slot=slot,x=x,y=y,a=a,hit=hit,cleave=cleave)


def recoil(sim,v):
    start,a,prev=v["repelled"]
    u=min(1,max(0,(sim.now-start)/.19))
    progress=1-(1-u)**3
    if v["hp"]>0 and sim.now<v.get("stun_end",0):
        distance=(progress-prev)*combat.CC["repulseRange"]
        origin=xy(v)
        dest=sweep(sim,origin,a,distance)
        v["x"],v["y"]=dest
        if dist(origin,dest)+1e-6<distance:
            stop(v,sim.now,combat.CC["repulseWall"])
            v["resolve_until"]=v["stun_end"]+combat.TEMPO["grace"]
        elif u<1:
            v["repelled"]=(start,a,progress)
            return
    del v["repelled"]


def tick(sim,p,cap,disoriented):
    now=sim.now
    if not p["alive"]:
        clear(p)
        return
    expire_due(sim,p)
    action=p.get("veil_action")
    if not action:return
    cue=action["cue"]
    slot=cue["slot"]
    if p.get("caught") or p.get("pull") or disoriented(p,now) or p.get("stun_end",0)>now:
        if p.get("root")==action["end"]:p["root"]=max(now,p.get("stun_end",0))
        del p["veil_action"]
        sim.emit("veilCancel",id=p["id"])
        return
    elapsed=now-action["start"]-cue["wind"]
    if elapsed < -1e-8:return
    if not cue["travel"]:
        fire(sim,p,cue,elapsed)
        del p["veil_action"]
        return
    if slot=="q" and not action.get("released"):
        strike(sim,p,action,cap)
        action["released"]=True
    u=min(1,max(0,elapsed/cue["travel"]))
    k=u*u*(3-2*u)
    next_pos=(cue["x"]+(cue["tx"]-cue["x"])*k,cue["y"]+(cue["ty"]-cue["y"])*k)
    p["x"],p["y"]=sweep(sim,xy(p),angle(xy(p),next_pos),dist(xy(p),next_pos))
    if now+1e-8>=action["end"]:
        if slot=="r":strike(sim,p,action,cap)
        p["veil_step"]=p.get("veil_step",0)+1
        del p["veil_action"]
