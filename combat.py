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
    v["resolve_until"]=now+duration+CC["grace"]
    return True
