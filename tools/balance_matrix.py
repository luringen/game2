"""Deterministic live-rule comparisons. Use --full for exhaustive openers, bot economy and style probes."""
import itertools
import json
import random
from statistics import median
import sys
from unittest.mock import patch

from combat_lab import DT, COMBOS, heroes, server, harbor, run, duel, raid

KEYS = server.LOOKS
LEVELS = (1, 5, 10, 15)


def trial(seed, focus=False):
    """Run a real standalone match with four live bot controllers.
    The separate focus case deliberately stacks three kits onto one stationary player."""
    random.seed(seed)
    now = 4000.
    with patch.object(server.time, "monotonic", lambda: now):
        room = server.fresh_room()
        roster = [KEYS[(seed+i)%len(KEYS)] for i in range(4)]
        for i, key in enumerate(roster):
            room["players"][str(i)] = server.new_player(room, str(i), key, (0,0), look=key)
        server._setup_match(room, "trial", now)
        port, sim = room["portgame"], room["battle"]
        port.transfer("battle", now)
        sim.now = now
        group = list(port.players.values())
        for i, p in enumerate(group):
            port.move(p, (harbor.cx+[0,118,-118,0][i], harbor.cy+(120 if i==3 else 0)) if focus else port.spawn(p))
            p.update(safe=0, bot=not focus, think=0, path=[], target=None, fire_at=now,
                     dodge_until=0, dodge_ready=now+1,aim_error=0,strafe=1,switch=now+1)
        first = None
        for i in range(1,1801):
            now = 4000+i*DT
            if focus:
                for p in group[1:]:
                    v=group[0]
                    aim=heroes.arcana.angle(heroes.pos(p),heroes.pos(v))
                    for s in COMBOS[p["look"]]:
                        slot="thunder" if p["look"]=="jarl" and s=="e" else s
                        if p["cd"].get(slot,0)>now:continue
                        view=(harbor.cx-850,harbor.cy-600,harbor.cx+850,harbor.cy+600,v["x"],v["y"],1)
                        sim.cast(p,slot,aim,120,fire_view=view)
                        if p["cd"].get(slot,0)>now:break
                sim.tick(DT,now)
            else:
                port.tick(now)
                if not port.locked:
                    server.tick_bots(room,DT,now)
                    sim.tick(DT,now)
            deaths=sum(p["deaths"] for p in group)
            if deaths and first is None:first=round(i*DT,2)
            if (focus and deaths) or port.finished:break
        return dict(roster=roster,first=first,deaths=deaths,phase=port.phase)


def measure(full):
    data={"heroes":{}, "duels":[], "trial":[], "focus":[]}
    for level in LEVELS:
        for a,b in itertools.product(KEYS, repeat=2):
            for spacing in (110,410):
                data["duels"].append(dict(a=a,b=b,level=level,distance=spacing,**duel(a,b,spacing,level)))
    for a in KEYS:
        results=data["heroes"][a]={}
        # Fire the basic attack alone across the same lane. Count impacts per trigger, including misses.
        probe=run(a,"jarl",level=15,moving=True,attacks=heroes.combat.basic_attack(a),duration=8)
        results["aim"]={k:probe[k] for k in ("hits","casts","contacts","launched","dps")}
        for level in LEVELS:
            row=results[level]={}
            p=dict(look=a,level=level,harbor=True,x=0,y=0)
            heroes.reset(p)
            p.update(level=level)
            row["speed"]=round(server.PLAYER["speed"]*heroes.movement(p,4000),2)
            row["target"]=run(a,"jarl",level)
            row["strafe"]=run(a,"jarl",level,moving=True)
            row["farm"]=[run(a,level=level,camp=k) for k in ("small","elite","boss")]
        if full:
            # One full rotation against each health pool. Trial uses its real
            # level-15 body with rank-one skills and live arena modifiers.
            results["stationary"]={mode:{b:run(a,b,trial=mode=="trial")["time"] for b in KEYS}
                                   for mode in ("campaign","trial")}
            hits=[]
            for order in itertools.permutations(COMBOS[a]):
                r=run(a,"jarl",attacks=order,once=True,duration=3)
                hits.append((r["opening"],"".join(order),r["cc"]))
            results["peak"]=max(hits)
            results["maxControl"]=max(x[2] for x in hits)
            results["styles"]={style:[duel(a,b,410,10,style,gap) for b in KEYS]
                               for style,gap in [("novice",0),("defend",0),("static",0),("behind",2)]}
    for seed in range(len(KEYS)):
        data["trial"].append(trial(seed))
        data["focus"].append(trial(seed,True))
    if full:
        data["raid"]=raid(1200)
        data["otherRaids"]=[raid(1200,seed)[-1] for seed in (92,111)]
    return data


def summary(data):
    print("Non-mirror 1v1 wins ordered by", *KEYS, "draw")
    for level in LEVELS:
        fights=[d for d in data["duels"] if d["level"]==level and d["a"]!=d["b"]]
        print(level,"median",round(median(d["time"] for d in fights),2),
              "wins",*[sum(d["winner"]==a for d in fights) for a in (*KEYS,None)])
    for key,rows in data["heroes"].items():
        r=rows["15"]
        print(key,*(r[k]["time"] for k in ("target","strafe")),r["target"]["opening"],
              rows.get("peak"),"farm totals",*[round(sum(m["time"] for m in rows[str(i)]["farm"]),1) for i in LEVELS])
        print("  Basic attack in 8s",rows["aim"],"max CC in opener",rows.get("maxControl"))
        if "stationary" in rows:
            print("  full HP stationary, seconds",rows["stationary"])
    for style in data["heroes"][KEYS[0]].get("styles",{}):
        matchups=[(a,b,m) for a,row in data["heroes"].items()
                  for b,m in zip(KEYS,row["styles"][style]) if a!=b]
        print(style,"at 410 units",sum(a==m["winner"] for a,b,m in matchups),
              "wins of",len(matchups),"median",round(median(m["time"] for a,b,m in matchups),2))
    if data.get("raid"):
        for r in [data["raid"][-1],*data["otherRaids"]]:
            print("raid duration, warning, chest",r["at"],r["warning"],r["spawn"])
            for bot in r["bots"]:
                print(" ",bot["hero"],"XP/min",bot["xpMin"],"net gold/min",bot["netGoldMin"],
                      "final level",bot["level"],"maxed at",bot["reached15"])
    print("trial",[(r["first"],r["deaths"]) for r in data["trial"]],"focus",[r["first"] for r in data["focus"]])
    for row in data.get("raid",[])[::4]:
        print(row["at"],[(b["level"],b["xp"],b["bank"]) for b in row["bots"]])


if __name__=="__main__":
    if "--read" in sys.argv:
        with open(sys.argv[2]) as file:summary(json.load(file))
    else:
        results=measure("--full" in sys.argv)
        if "--json" in sys.argv:print(json.dumps(results))
        else:summary(json.loads(json.dumps(results)))
