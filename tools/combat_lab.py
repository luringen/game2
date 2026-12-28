"""Live server benchmarks. Run tools/combat_lab.py [--json | --duels | --camps | --raid]."""
import json
import math
import random
import statistics
from contextlib import ExitStack
import sys
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import combat, heroes, harbor, server

DT = .05
COMBOS = {
    "jarl": "esqr", "siren": "esqr", "magma": "esqr", "amora": "esqr", "wick": "erqs", "king": "eqsr", "ember": "qesr",
    "rift": "eqsr", "rogue": "esrq",
    "samurai":"eqsr", "kalestra":"eqsr", "aelthira":"eqsr", "drake":"qser",
    "runeshell":"qers", "shadowgem":"eqsr", "lyra":"eqsr"
}


def run(key, opponent=None, level=15, order="asqer", camp="small", moving=False,
        attacks=None, defender_level=None, site_index=None, group=0, duration=45, once=False, trial=False):
    random.seed(23)
    now = 4000.
    with ExitStack() as stack:
        stack.enter_context(patch.object(server.time, "monotonic", lambda: now))
        room = server.fresh_room()
        for i, look in enumerate((key, opponent or "wick", "rift", "ember")):
            name = str(i)
            room["players"][name] = server.new_player(room,name,name,(0,0),look=look)
        server._setup_match(room,"trial" if trial else "harbor",now)
        now = room["started"]+.1
        port, sim = room["portgame"], room["battle"]
        if trial:
            port.transfer("battle",now)
            sim.now=now
        else:
            port.start_forest(now)
        p, v, *idle = room["players"].values()
        for q in idle:
            q["alive"] = False
        for q, tier in [(p,level),(v,defender_level or level)]:
            q.update(safe=0,level=tier,peak=tier,xp=heroes.CAMPAIGN["levels"][tier-1])
            if "ranks" in q:
                heroes.auto_train(q,order if q is p else "reqsa")
        if opponent:
            sim.units = []
            x,y = (harbor.cx,harbor.cy) if trial else harbor.CENTER
            p.update(x=x-(160 if moving else 50),y=y)
            v.update(x=x+(160 if moving else 50),y=y,a=math.pi)
            targets = [v]
        else:
            v["alive"] = False
            site = (harbor.CAMPS[site_index] if site_index is not None
                    else next(c for c in harbor.CAMPS if c["kind"]==camp))
            center = site["groups"][group]["center"]
            targets = sim.units = [u for u in sim.units if u["camp"] is site and u["guard"]==center]
            x,y = center
            spot = min((pt for pt in (heroes.arcana.point(center,i*math.pi/12,115) for i in range(24))
                        if port.walk(*pt)),key=lambda pt:sum(not server.clear_shot(room,pt,heroes.pos(u)) for u in targets))
            p.update(x=spot[0],y=spot[1],port=site["biome"],hp=round(heroes.cap(p)*.8))
        damage, burst, healing, cc = {}, 0, 0, 0
        opening = landed = attempts = 0
        fired=set()
        start, xp = now,p["xp"]
        # Credit positive health changes at the point of impact, even on a tick
        # where another hit consumes the heal before the next snapshot.
        recover = harbor.recovery
        def count_heal(source,stats,at):
            nonlocal healing
            gain = recover(source,stats,at)
            if source is p:healing += gain
            return gain
        stack.enter_context(patch.object(harbor,"recovery",count_heal))
        original = sim.hit
        shots = contacts = 0
        if attacks in ("a","s"):
            fire = sim.projectile
            def record_shot(source,*args,**kwargs):
                nonlocal shots
                if source is p:shots += 1
                return fire(source,*args,**kwargs)
            sim.projectile = record_shot

        def record(source,target,amount,slot,a,**kw):
            nonlocal burst, opening, landed, contacts
            before = target["hp"]
            result = original(source,target,amount,slot,a,**kw)
            if source is p:
                loss = max(0,before-target["hp"])
                if result:contacts += 1
                if loss:landed += 1
                if now-start<=3.00001:opening += loss
                damage[slot] = damage.get(slot,0)+loss
                if now-start<=1.00001:
                    burst += loss
            return result
        sim.hit = record
        for i in range(1,round(duration/DT)+1):
            alive = [u for u in targets if u["hp"]>0]
            target = min(alive,key=lambda u:math.dist(heroes.pos(p),heroes.pos(u)))
            dist = math.dist(heroes.pos(p),heroes.pos(target))
            aim = heroes.arcana.angle(heroes.pos(p),heroes.pos(target))
            if moving and max(v.get("root",0),v.get("stun_end",0))<=now and not heroes.disoriented(v,now):
                dy = max(-14,min(14,y+105*math.sin(2.7*i*DT)-v["y"]))
                if port.nav.clear(heroes.pos(v),(v["x"],v["y"]+dy)):v["y"]+=dy
            if key=="rift" and dist>105 and max(p.get("root",0),p.get("stun_end",0))<=now:
                pt=heroes.arcana.point(heroes.pos(p),aim,14)
                if port.nav.clear(heroes.pos(p),pt):
                    p.update(x=pt[0],y=pt[1])
            p["a"] = aim
            if i%2:
                for s in attacks or COMBOS[key]:
                    if s=="e" and key=="rogue" and p.get("double"):continue
                    slot = "thunder" if key in combat.STORM_MAGES and s=="e" else s
                    if not heroes.rank(p,slot) or p["cd"].get(slot,0)>now or (once and s in fired):continue
                    view=(x-900,y-600,x+900,y+600,target["x"],target["y"],1)
                    sim.cast(p,slot,aim,dist,fire_view=view)
                    if p["cd"].get(slot,0)>now:
                        fired.add(s)
                        attempts += 1
                        break
            now = start+i*DT
            sim.tick(DT,now)
            cc += DT*int(max(target.get("root",0),target.get("stun_end",0))>now or heroes.disoriented(target,now))
            if not p["alive"] or all(u["hp"]<=0 for u in targets):break
        seconds = round(now-start,2)
        return dict(time=seconds,contacts=contacts,launched=shots if key!="rift" else attempts,clear=all(u["hp"]<=0 for u in targets),burst=burst,opening=opening,casts=attempts,hits=landed,
                    dps=round(sum(damage.values())/seconds,1),healing=healing,cc=round(cc,2),
                    xpMin=round((p["xp"]-xp)*60/seconds),goldMin=round(p["wallet"]*60/seconds),
                    damage=damage,hp=p["hp"])


def benchmark(key):
    rows = {style:{v:run(key,v,**kwargs) for v in server.LOOKS} for style,kwargs in [
        ("combo",{}),("strafe",dict(moving=True)),("early",dict(level=1)),
        ("spells",dict(order="rqesa",level=8)),("behind",dict(level=5,defender_level=11))]}
    rows["farm"] = {f"{camp}-{level}":run(key,level=level,camp=camp,attacks=heroes.combat.basic_attack(key))
                    for camp in ("small","elite","boss") for level in (1,8,15)}
    return rows


def duel(left,right,spacing,level,style="even",gap=0):
    """Two active fighters. Swap sides to expose tick order and starting-distance bias."""
    random.seed(23)
    now=4000.
    with patch.object(server.time,"monotonic",lambda:now):
        room=server.fresh_room()
        for i,key in enumerate((left,right,"rift","ember")):
            room["players"][str(i)]=server.new_player(room,str(i),key,(0,0),look=key)
        server._setup_match(room,"harbor",now)
        now=room["started"]+.1
        port,sim=room["portgame"],room["battle"]
        port.start_forest(now)
        sim.units=[]
        a,b,*idle=room["players"].values()
        for p in idle:p["alive"]=False
        x,y=harbor.CENTER
        for p,sign in [(a,-1),(b,1)]:
            p.update(safe=0,x=x+sign*spacing/2,y=y,level=level-(gap if p is a else 0),peak=level)
            p["xp"]=heroes.CAMPAIGN["levels"][p["level"]-1]
            heroes.auto_train(p)
        prior={p["id"]:heroes.pos(p) for p in (a,b)}
        for i in range(900):
            interval={p["id"]:heroes.pos(p) for p in (a,b)}
            for p,v in [(a,b),(b,a)]:
                if not p["alive"] or not v["alive"]:break
                key=p["look"]
                d=math.dist(heroes.pos(p),heroes.pos(v))
                aim=heroes.arcana.angle(heroes.pos(p),heroes.pos(v))
                if heroes.channeling(p,now):
                    p["beam_goal"]=aim
                    continue
                if max(p.get("root",0),p.get("stun_end",0))>now or heroes.disoriented(p,now):continue
                if not heroes.stationary(p,now):
                    # Close to melee or kite across the central lane using the real collision mesh.
                    melee=key=="rift"
                    step=server.PLAYER["speed"]*DT*heroes.movement(p,now)
                    if p is a and style=="static":step=0
                    if melee and d<90:step=0
                    if not melee and d<400:
                        # Change strafing direction and stutter rather than running
                        # at full speed in the same direction forever.
                        sign=1 if (i//22+(p is b))%2 else -1
                        aim_step=aim+sign*1.78
                        if i%22<6:step=0
                    else:aim_step=aim
                    dest=heroes.arcana.point(heroes.pos(p),aim_step,step)
                    p["x"],p["y"]=port.nav.slide(heroes.pos(p),dest)
                p["a"]=aim
                if i%3:continue
                if p is a and style=="defend" and d<360 and i%18==0:
                    sim.cast(p,"dash",aim+1.57,d)
                if p is a and style=="novice" and i%9==0:aim+=.68
                if key=="rift" and d>390 and now>=p["cd"].get("move",0):
                    sim.cast(p,"move",aim,d)
                    continue
                for s in COMBOS[key]:
                    if s=="e" and key=="rogue" and p.get("double"):continue
                    slot="thunder" if key in combat.STORM_MAGES and s=="e" else s
                    if not heroes.rank(p,slot) or p["cd"].get(slot,0)>now:continue
                    reach=heroes.spec(p,slot)[2]
                    if reach and d>reach+20:continue
                    view=(x-900,y-600,x+900,y+600,v["x"],v["y"],1)
                    # Aim ahead using only the preceding movement sample.
                    heading=aim
                    if slot in ("a","s","e") and not (p is a and style=="novice"):
                        vx,vy=(x-y for x,y in zip(interval[v["id"]],prior[v["id"]]))
                        lead=min(.27,d/1100)*.62/DT
                        if math.hypot(vx,vy)<22:
                            heading=heroes.arcana.angle(heroes.pos(p),(v["x"]+vx*lead,v["y"]+vy*lead))
                    sim.cast(p,slot,heading,d,fire_view=view)
                    if p["cd"].get(slot,0)>now:break
            prior=interval
            now+=DT
            sim.tick(DT,now)
            if not a["alive"] or not b["alive"]:break
        side=None if a["alive"]==b["alive"] else 0 if a["alive"] else 1
        return dict(side=side,winner=(left,right)[side] if side is not None else None,
                    time=round((i+1)*DT,2),hp=[a["hp"],b["hp"]])


def raid(seconds=360,seed=23):
    """Three live bots and one idle connected player. Include the Trial and travel."""
    random.seed(seed)
    now=4000.
    with patch.object(server.time,"monotonic",lambda:now):
        room=server.fresh_room()
        room["players"]["idle"]=server.new_player(room,"idle","idle",(0,0),look="jarl")
        server._setup_match(room,"harbor",now)
        port=room["portgame"]
        snapshots=[]
        maxed={}
        warning=spawn=None
        for i in range(1,round(seconds/DT)+1):
            now=4000.+i*DT
            room["next_snap"]=now+5
            server.update_match(room,DT,now)
            if port.phase=="islands":
                if warning is None and port.snapshot(now).get("huntIn") is not None:warning=round(now-port.start,2)
                if spawn is None and port.hunt_start is not None:spawn=round(port.hunt_start-port.start,2)
            for pid,p in room["players"].items():
                if port.saved.get(pid,p)["level"]==15 and not port.boarded:maxed.setdefault(pid,round(i*DT,2))
            if i%round(60/DT)==0 or port.finished:
                rows=[]
                for pid,p in room["players"].items():
                    if pid=="idle":continue
                    body=port.saved.get(pid,p)
                    rows.append(dict(hero=p["look"],level=body["level"],xp=body["xp"],
                                     bank=body["objective"],bag=body["wallet"],deaths=body["deaths"],
                                     reached15=maxed.get(pid),xpMin=round(body["xp"]*60/(i*DT)),
                                     netGoldMin=round((body["objective"]+body["wallet"])*60/(i*DT))))
                snapshots.append(dict(at=round(i*DT,2),phase=port.phase,bots=rows,warning=warning,spawn=spawn))
            if port.finished:break
        return snapshots


if __name__=="__main__" and "--camps" in sys.argv:
    # Groups are separate pulls. Do not mix travel or respawns into basic attack times.
    for index,camp in enumerate(harbor.CAMPS):
        for key in server.LOOKS:
            rows=[run(key,site_index=index,group=i,attacks=heroes.combat.basic_attack(key))
                  for i in range(len(camp["groups"]))]
            print(index,camp["name"],key,"clear" if all(r["clear"] for r in rows) else "incomplete",
                  round(sum(r["time"] for r in rows),2),[r["time"] for r in rows])
elif __name__=="__main__" and "--duels" in sys.argv:
    for level in (5,15):
        for spacing in (110,410):
            matches=[duel(a,b,spacing,level) for a in server.LOOKS for b in server.LOOKS if a!=b]
            print(level,spacing,"median",statistics.median(m["time"] for m in matches),
                  "wins",{k:sum(r["winner"]==k for r in matches) for k in (*server.LOOKS,None)})
elif __name__=="__main__" and "--raid" in sys.argv:
    for row in raid(1200):print(json.dumps(row))
elif __name__=="__main__":
    report={key:benchmark(key) for key in server.LOOKS}
    if "--json" in sys.argv:
        print(json.dumps(report,indent=2))
    else:
        print("Seconds to kill (median) and 1s damage vs stationary targets. X = dead or unfinished.")
        print("hero       combo strafe early spell behind burst | Basic attack (M2, Bloodfang M1) small, elite, boss (1/8/15)")
        for key,rows in report.items():
            duels = [statistics.median(r["time"] if r["clear"] else 45 for r in runs.values())
                     for style,runs in rows.items() if style!="farm"]
            print(f"{key:9}",*(f"{t:5.2f}" for t in duels),
                  f'{statistics.median(r["burst"] for r in rows["combo"].values()):4} |',
                  *(f'{r["time"]:5.2f}' if r["clear"] else "    X" for r in rows["farm"].values()))
