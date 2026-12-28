"""Shared balance tables and server-authoritative build rules."""
import json
from pathlib import Path

RULES = json.loads(Path(__file__).with_name("js").joinpath("combat-rules.js")
                   .read_text(encoding="utf-8-sig").split("export const combat =",1)[1].strip().rstrip(";"))
KITS = RULES["kits"]
SHOTS = RULES["shots"]
CC = RULES["control"]
FARM = RULES["farm"]
GATES = RULES["gates"]
TEMPO = RULES["tempo"]
PROFILES = RULES["profiles"]

# A shot's internal tag names its visual effect. M2 is historically called "r".
IMPACTS = {"r":"s","shockwave":"s","phantom":"s","buck":"q","magic":"q",
           "repulsion":"q","cinderfall":"q","shadebolt":"a","cleave":"a",
           "thunder":"e","beam":"r","prison":"r","escape":"r","twister":"r",
           "darkfall":"r","ambush":"r"}


def slot_of(effect):
    return IMPACTS.get(effect,effect.removeprefix("rift_"))


def clear_life(p):
    p.update(recover_at=0,pressure=0,pressure_at=0,attackers={},links={},fraction=0)
    p.pop("windup",None)
    p.pop("tap",None)
    p.pop("evaded_at",None)


def player_hit(p,v,damage,effect,now,arena,secondary=0):
    """Direct M2 always delivers its health share before defensive abilities.
    Follow-up damage, echoes and combo rewards use the normal burst budget."""
    profile=PROFILES[p["look"]]
    slot=slot_of(effect)
    cap=KITS[v["look"]]["hp"]
    direct=0
    if slot=="s":
        percent=RULES["m2HealthPercent"][rank(p,"s")-1]
        share=(cap*percent+99)//100
        direct=0 if secondary else share
        power=share*secondary
    else:
        power=damage*profile["player"].get(slot,1)
    if not direct and not power:return 0,None
    first,second,bonus,name=profile["chain"]
    key=p["id"]
    event=None
    links=v["links"]
    if slot==first:
        links[key]=now+TEMPO["chainWindow"]
        event="prime"
    elif slot==second and links.pop(key,0)>now:
        power+=bonus
        event="finish"
    if arena:power*=TEMPO["arena"]
    v["attackers"]={pid:t for pid,t in v["attackers"].items() if now-t<TEMPO["focusWindow"]}
    v["attackers"][key]=now
    if len(v["attackers"])>1:power*=TEMPO["focusScale"]
    spent=max(0,v["pressure"]-max(0,now-v["pressure_at"])*cap*TEMPO["recharge"])
    spent=min(cap*TEMPO["pressure"],spent+direct)
    room=max(0,cap*TEMPO["pressure"]-spent)
    full=min(room,power)
    v["pressure"]=spent+full
    v["pressure_at"]=now
    amount=full+(power-full)*TEMPO["overflow"]+v["fraction"]
    loss=int(amount+0.5)
    v["fraction"]=amount-loss
    return direct+loss,event


def monster_hit(p,v,damage,effect,level_bonus):
    profile=PROFILES[p["look"]]
    slot=slot_of(effect)
    bonus=FARM["bonus"][rank(p,"a")-1] if slot=="a" and effect!="cleave" else 0
    scale=profile["monster"].get(effect,profile["monster"].get(slot,1))
    if v.get("tier")=="boss":scale*=profile["boss"]
    return round(damage*(1+bonus+level_bonus)*scale)


def stats(key, slot, rank=1):
    power, delay, reach = KITS[key][slot]
    i = max(0,rank-1)
    return power[i],delay[i],reach


def spec(p,slot):
    return stats(p["look"],slot,p.get("ranks",{}).get(slot,1))


def rank(p,slot):
    if slot=="thunder":slot="e"
    return p.get("ranks",{}).get(slot,1)


def reset(p, island=False):
    clear_life(p)
    p.update(ranks=RULES["start"].copy() if island else dict.fromkeys(GATES,1),
             learning=island,resolve_until=0,pvp_until=0,recovery=[],prey={})
    if island and p.get("bot"):auto_train(p)


def points(p):
    # Derive the budget from earned levels. Never accept a balance from a client.
    return p["level"]+sum(RULES["start"].values())-sum(p["ranks"].values()) if p["learning"] else 0


def train(p,slot,current,step=1):
    if not isinstance(slot,str) or slot not in GATES or type(current)!=int or type(step)!=int:return False
    if current!=rank(p,slot) or not 0<=current+step<=len(GATES[slot]):return False
    if p.get("practice"):
        if step not in (-1,1) or current+step<RULES["start"][slot]:return False
    elif (step!=1 or not p["learning"] or points(p)<=0 or
          p["level"]<GATES[slot][current]):return False
    p["ranks"][slot]+=step
    return True


def auto_train(p,order=None):
    if not p.get("learning"):return
    priority=order or RULES["order"].get(p["look"],"qeras")
    while points(p)>0:
        choices=priority if order else "r"+priority
        if not any(train(p,s,rank(p,s)) for s in choices):break


def control(v,now,duration):
    """The first hard disable owns its duration plus a short escape window."""
    if v.get("npc"):return True
    if now<v.get("resolve_until",0):return False
    v["resolve_until"]=now+duration+TEMPO["grace"]
    return True
