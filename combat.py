"""Shared balance tables and server-authoritative build rules."""
import json
from pathlib import Path
from locomotion import BOT, PLAYER

RULES = json.loads(Path(__file__).with_name("js").joinpath("combat-rules.js")
                   .read_text(encoding="utf-8-sig").split("export const combat =",1)[1].split(";",1)[0].strip())
for variant, base in RULES["variants"].items():
    for table in ("profiles","kits","order"):
        RULES[table][variant] = RULES[table][base]
STORM_MAGES = frozenset({"jarl"} | {key for key, base in RULES["variants"].items() if base=="jarl"})
KITS = RULES["kits"]
ECLIPSE = RULES["eclipseStep"]
KITS["shadowgem"]["move"][2] = BOT["dodge"]*PLAYER["dodgeTime"]*ECLIPSE["dodgeLengths"]*ECLIPSE["hops"]
SHOTS = RULES["shots"]
CC = RULES["control"]
FARM = RULES["farm"]
GATES = RULES["gates"]
TEMPO = RULES["tempo"]
PROFILES = RULES["profiles"]

# A shot's internal tag names its visual effect. M2 is historically called "r".
IMPACTS = {"jadePalm":"a","legend_ultimate":"r","r":"s","shockwave":"s","phantom":"s","buck":"q","magic":"q",
           "repulsion":"q","cinderfall":"q","shadebolt":"a",
           "thunder":"e","beam":"r","prison":"r","escape":"r","twister":"r",
           "salvo":"r","undertow":"q","ambush":"r"}


def slot_of(effect):
    return IMPACTS.get(effect,effect.removeprefix("rift_").removeprefix("monk_"))


def clear_fangs(p):
    for key in ("fang_combo","fang_until","fang_hold","fang_next","fang_ready"):
        p.pop(key,None)


def clear_life(p):
    clear_fangs(p)
    p.pop("respawn_boost",None)
    p.update(recover_at=0,pressure=0,pressure_at=0,attackers={},links={},fraction=0)
    p.pop("tap",None)
    p.pop("evaded_at",None)


def fixed_damage(profile,slot):
    return profile.get("fixedDamage") or slot=="s" or (slot=="r" and profile.get("fixedUltimate"))


def player_hit(p,v,damage,effect,now,arena):
    """Fixed hits and direct M2 count toward pressure but keep their listed
    damage before defenses. Only scaled damage can consume leftover fractions."""
    profile=PROFILES[p["look"]]
    slot=slot_of(effect)
    cap=KITS[v["look"]]["hp"]
    direct=0
    if fixed_damage(profile,slot):
        # The clone is already scaled at launch. Both use the same defenses.
        direct,power=damage,0
    else:
        power=damage*profile["player"].get(slot,1)
    if not direct and not power:return 0,None
    key=p["id"]
    event=None
    if "chain" in profile:
        first,second,bonus,_=profile["chain"]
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
    if not power:return direct,event
    amount=full+(power-full)*TEMPO["overflow"]+v["fraction"]
    loss=int(amount+0.5)
    v["fraction"]=amount-loss
    return direct+loss,event


def monster_hit(p,v,damage,effect,level_bonus):
    profile=PROFILES[p["look"]]
    slot=slot_of(effect)
    if fixed_damage(profile,slot):return damage
    scale=profile["monster"].get(effect,profile["monster"].get(slot,1))
    if v.get("tier")=="boss":scale*=profile["boss"]
    return round(damage*(1+level_bonus)*scale)


def stats(key, slot, rank=1):
    power, delay, reach = KITS[key][slot]
    i = max(0,rank-1)
    return power[i],delay[i],reach


def spec(p,slot):
    return stats(p["look"],slot,p.get("ranks",{}).get(slot,1))


def basic_attack(key):
    return "a" if PROFILES.get(key,{}).get("primary",True) else "s"


def rank(p,slot):
    if slot=="a" and basic_attack(p.get("look"))!="a":return 0
    if slot=="thunder":slot="e"
    return p.get("ranks",{}).get(slot,1)


def reset(p, island=False):
    clear_life(p)
    p.update(ranks=RULES["start"].copy() if island else dict.fromkeys(GATES,1),
             learning=island,resolve_until=0,pvp_until=0,recovery=[],prey={})
    if basic_attack(p.get("look"))!="a":p["ranks"]["a"]=0


def unlock_level(key,slot):
    default=RULES["shiftLevel"] if slot=="move" else GATES[slot][0]
    return RULES["unlockLevels"].get(key,{}).get(slot,default)


def unlock(p):
    """First ranks are granted by Campaign level, independently of spending."""
    if p.get("learning"):
        for slot in GATES:
            if slot=="a" and basic_attack(p.get("look"))!="a":continue
            if p["level"]>=unlock_level(p.get("look"),slot) and not p["ranks"][slot]:
                p["ranks"][slot]=1


def points(p):
    # Derive the budget from earned levels. Never accept a balance from a client.
    if not p["learning"] or p.get("maelstrom"):return 0
    spent=sum(max(0,n-1) for n in p["ranks"].values())
    return max(0,p["level"]-GATES["r"][0]-spent)


def train(p,slot,current,step=1):
    if not isinstance(slot,str) or slot not in GATES or type(current)!=int or type(step)!=int:return False
    if slot=="a" and basic_attack(p.get("look"))!="a":return False
    if current!=rank(p,slot) or not 0<=current+step<=len(GATES[slot]):return False
    if p.get("practice"):
        if step not in (-1,1) or current+step<RULES["start"][slot]:return False
    elif (not current or step!=1 or not p["learning"] or points(p)<=0 or
          p["level"]<GATES[slot][current]):return False
    p["ranks"][slot]+=step
    return True


def auto_train(p,order=None):
    if not p.get("learning"):return
    unlock(p)
    priority=order or RULES["order"].get(p["look"],"qeras")
    while points(p)>0:
        choices=priority if order else "r"+priority
        if not any(train(p,s,rank(p,s)) for s in choices):break


def stun_immune(v,now):
    """Bloodfang resists stuns until Q, E or R lands."""
    return v.get("look")=="rift" and now+1e-8<max(v.get("jump_until",0),v.get("breaker_until",0))


def stun(v,now,duration,*,cap=CC["maxStun"]):
    """Keep the entire uninterrupted stun, including pull and wall hits, within the cap."""
    if stun_immune(v,now):return now
    previous=v.get("stun_end",0)
    if previous<=now:v["stun_start"]=now
    limit=v.get("stun_start",now)+cap
    # A shorter control effect must not truncate an active barrage.
    end=max(previous,min(limit,now+duration))
    v.update(stun_end=end,root=max(end,v.get("root",0)))
    return end


def control(v,now,duration,*,chained=False,cap=CC["maxStun"]):
    """The first hard disable owns its duration plus a short escape window."""
    # A rejected disable must not grant grace after touchdown.
    if stun_immune(v,now):return False
    if chained or v.get("npc"):return True
    if now<v.get("resolve_until",0):return False
    v["resolve_until"]=now+min(duration,cap)+TEMPO["grace"]
    return True
