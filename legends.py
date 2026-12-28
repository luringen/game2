"""Server-owned telegraphs, strikes and swept movement for the legends."""
from math import cos, dist
import arcana
import combat
import hitboxes

HEROES = frozenset(("samurai", "kalestra", "aelthira", "drake", "runeshell", "shadowgem", "lyra", "siren"))

# Shape, radius (or line half-width / cone half-angle), windup, hits, spacing.
PATTERNS = {
    "samurai": {"q": ("line", 57, .15, 1, 0), "e": ("ring", 204, .18, 1, 0),
                "r": ("seal", 160, .32, 3, .31)},
    "kalestra": {"q": ("seal", 119, .27, 2, .36), "e": ("seal", 144, .36, 1, 0),
                 "r": ("maelstrom", 142, .35, 5, .42)},
    "aelthira": {"q": ("seal", 134, .38, 1, 0), "e": ("line", 76, .27, 1, 0),
                 "r": ("stars", 171, .46, 3, .32)},
    "runeshell": {"q": ("cone", 1.04, .20, 1, 0), "e": ("seal", 139, .34, 1, 0),
                  "r": ("quake", 250, .25, 4, .45)},
    "lyra": {"q": ("line", 72, .24, 1, 0), "e": ("seal", 135, .30, 1, 0),
             "r": ("quake", 226, .28, 3, .46)},
    "shadowgem": {"q": ("line", 68, .21, 1, 0), "e": ("seal", 129, .32, 1, 0),
                  "r": ("seal", 205, .42, 4, .34)},
    "drake": {"q": ("cone", .95, .15, 1, 0), "e": ("ring", 250, .20, 1, 0),
              "r": ("breath", .56, .26, 6, .29)},
}
STUN = {"samurai": 1.5, "kalestra": 1.3, "aelthira": 1.7, "drake": 1.4,
        "runeshell": 1.35, "shadowgem": 1.55, "lyra": 1.5}
TRAVEL = {"samurai": .18, "kalestra": .22, "aelthira": .29, "drake": .26,
          "runeshell": .36, "shadowgem": .34, "lyra": .23}
# Eclipse Step spends the first part on foot, then blinks along the same ray.
ROLL_FRACTION = .62


def clear(battle, start, end):
    return battle.api.clear_shot(battle.room, start, end) and not battle.magic.crossed(start, end, 0)


def clip(battle, start, a, reach):
    if clear(battle, start, arcana.point(start, a, reach)):
        return reach
    lo, hi = 0, reach
    while hi-lo > 3:
        mid = (lo+hi)/2
        if clear(battle, start, arcana.point(start, a, mid)):
            lo = mid
        else:
            hi = mid
    return lo


def cast(battle, p, button, a, d, damage, reach):
    key, origin = p["look"], arcana.xy(p)
    kit = combat.RULES["variants"].get(key,key)
    if button == "move":
        shape, radius, delay, count, gap = "dash", 0, TRAVEL[kit], 1, 0
        reach = arcana.clamp(d, reach)
        p.update(legend_step=p.get('legend_step',0)+1, legend_until=battle.now+delay)
        p.pop('seat', None)
    else:
        shape, radius, delay, count, gap = PATTERNS[kit][button]
        if shape in ("seal", "maelstrom", "stars"):
            reach = arcana.clamp(d, reach-110 if shape=="stars" else reach)
        if shape in ("ring","quake"):
            reach = 0
    if shape not in ("cone", "breath", "ring"):
        reach = clip(battle, origin, a, reach)
    x, y = origin
    if shape in ("seal", "maelstrom", "stars"):
        x, y = arcana.point(origin, a, reach)
    z = dict(p=p, slot="legend", key=key, button=button, a=a, shape=shape, r=radius,
             x=x, y=y, reach=reach, damage=damage, start=battle.now, delay=delay,
             count=count, gap=gap, index=0, moved=0, end=battle.now+delay+(count-1)*gap)
    battle.zones.append(z)
    battle.emit("legend", id=p["id"], look=key, slot=button, shape=shape, a=a,
                x=x, y=y, reach=reach, radius=radius, delay=delay, count=count, gap=gap)


def tick(battle, z):
    p, key, shape = z["p"], z["key"], z["shape"]
    if not p["alive"] or p["look"]!=key:
        return False
    elapsed = battle.now-z["start"]
    if shape in ("dash", "breath") and p.get("stun_end", 0)>battle.now:
        if shape=="dash":p.pop("legend_until",None)
        return False
    if shape == "dash":
        progress = min(1, elapsed/z["delay"])
        blink = key=="shadowgem"
        travel = z["reach"]*(ROLL_FRACTION*progress if blink else 1-(1-progress)**2)
        blocked = battle.push(p, z["a"], travel-z["moved"], patrol=True)
        z["moved"] = travel
        if blink and not blocked and progress>=1:
            # Sweep the blink in the same substeps as the roll. A moving
            # blocker or an island corner may have closed the destination.
            before = arcana.xy(p)
            battle.push(p, z["a"], z["reach"]-travel, patrol=True)
            if dist(before, arcana.xy(p))>1:
                battle.emit("blink", id=p["id"], x=p["x"], y=p["y"],
                            fromX=before[0], fromY=before[1])
        if blocked or progress>=1:
            p.pop("legend_until",None)
            return False
        return True
    # Keep every beat if a long server frame crosses two strikes.
    while z["index"] < z["count"] and elapsed+1e-8 >= z["delay"]+z["index"]*z["gap"]:
        strike(battle, z)
        z["index"] += 1
    return z["index"] < z["count"]


def strike(battle, z):
    p, key, button, shape, a = (z[k] for k in ("p","key","button","shape","a"))
    kit = combat.RULES["variants"].get(key,key)
    center, radius, i = arcana.xy(z), z["r"], z["index"]
    if shape == "stars":
        offset = max(-z["reach"], (i-1)*110)
        center = arcana.point(center, a, offset)
        if not clear(battle, arcana.xy(z), center):
            return
    elif shape == "maelstrom":
        radius += i*14
    elif shape in ("breath","quake"):
        center = arcana.xy(p)
    for v in list(battle.targets(p)):
        target = arcana.xy(v)
        distance = dist(center, target)
        extra = hitboxes.monster_radius(v)
        if shape == "line":
            if arcana.line(center, a, z["reach"], target)>radius+extra:
                continue
        elif shape in ("cone", "breath"):
            if distance>z["reach"]+extra or arcana.along(center, a, target)<distance*cos(radius)-extra:
                continue
        elif distance>radius+extra:
            continue
        if not clear(battle, center, target):
            continue
        direction = arcana.angle(center, target)
        effect = "legend_ultimate" if button=="r" else button
        if not battle.hit(p, v, z["damage"], effect, direction) or not v["hp"]:
            continue
        if button == "e" and combat.control(v, battle.now, STUN[kit]):
            if key == "drake":
                battle.push(v, direction, 94, patrol=True)
            elif key == "kalestra":
                battle.push(v, arcana.angle(target,center), max(0,distance-24), patrol=True)
            stop = arcana.freeze if kit=="aelthira" else arcana.stop
            stop(v, battle.now+STUN[kit])
        elif shape == "maelstrom" and not combat.stun_immune(v,battle.now):
            battle.push(v, arcana.angle(target,center), min(34,max(0,distance-24)), patrol=True)
