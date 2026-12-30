"""Server-owned telegraphs, strikes and swept movement for the legends."""
from math import dist
import arcana
import combat
import hitboxes

HEROES = frozenset(("shadowgem", "siren"))

# Shape, radius (or line half-width), windup, hits, spacing.
PATTERNS = {
    "siren": {"q": ("seal", 134, .38, 1, 0), "e": ("line", 76, .27, 1, 0),
                 "r": ("stars", 171, .46, 3, .32)},
    "shadowgem": {"q": ("line", 68, .21, 1, 0), "e": ("seal", 129, .32, 1, 0),
                  "r": ("seal", 205, .42, 4, .34)},
}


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
        if kit=="shadowgem":
            step=combat.ECLIPSE
            shape, radius, delay, count, gap = "blink", 0, step["delay"], step["hops"], step["gap"]
        else:
            shape, radius, delay, count, gap = "dash", 0, combat.RULES["surf"]["duration"], 1, 0
        p.update(legend_step=p.get('legend_step',0)+1, legend_until=battle.now+delay+(count-1)*gap)
        p.pop('seat', None)
    else:
        shape, radius, delay, count, gap = PATTERNS[kit][button]
        if shape in ("seal", "stars"):
            reach = arcana.clamp(d, reach-110 if shape=="stars" else reach)
    reach = clip(battle, origin, a, reach)
    x, y = origin
    if shape in ("seal", "stars"):
        x, y = arcana.point(origin, a, reach)
    z = dict(p=p, slot="legend", key=key, button=button, a=a, shape=shape, r=radius,
             x=x, y=y, reach=reach, damage=damage, start=battle.now, delay=delay,
             count=count, gap=gap, index=0, moved=0, end=battle.now+delay+(count-1)*gap)
    battle.zones.append(z)
    if shape=="blink":
        # Send each hop only when it actually lands, including a shortened
        # landing against cover. A cancelled hop must never trigger sound.
        return
    battle.emit("legend", id=p["id"], look=key, slot=button, shape=shape, a=a,
                x=x, y=y, reach=reach, radius=radius, delay=delay, count=count, gap=gap)


def tick(battle, z):
    p, key, shape = z["p"], z["key"], z["shape"]
    if not p["alive"] or p["look"]!=key:
        return False
    elapsed = battle.now-z["start"]
    if shape in ("dash","blink") and p.get("stun_end", 0)>battle.now:
        p.pop("legend_until",None)
        return False
    if shape == "blink":
        # Resolve a whole hop in a single tick. The sweep checks newly
        # placed blockers too, without publishing any intermediate poses.
        stride = combat.KITS[key]["move"][2]/z["count"]
        while z["index"] < z["count"]:
            if elapsed+1e-8 < z["delay"]+z["index"]*z["gap"]:
                return True
            origin = arcana.xy(p)
            length = min(stride, z["reach"]-z["moved"])
            blocked = battle.push(p, z["a"], length, patrol=True)
            distance = dist(origin, arcana.xy(p))
            if distance>0:
                battle.previous_targets.pop(p["id"],None)
                battle.emit("legend", id=p["id"], look=key, slot="move", shape=shape,
                            x=origin[0], y=origin[1], tx=p["x"], ty=p["y"],
                            a=z["a"], reach=distance, hop=z["index"])
            if battle.port and battle.port.cross_portal(p,battle.now,origin):
                return False
            z["moved"] += length
            z["index"] += 1
            if blocked or z["moved"]>=z["reach"]-1e-8:
                break
        p.pop("legend_until",None)
        return False
    if shape == "dash":
        progress = min(1, elapsed/z["delay"])
        # Cover truncates travel without slowing down the approach. Surf
        # starts in motion, crests mid-flight and eases into a soft landing.
        fraction = progress*(.72+progress*(1.56-1.28*progress))
        travel = min(z["reach"], combat.KITS[key]["move"][2]*fraction)
        origin = arcana.xy(p)
        blocked = battle.push(p, z["a"], travel-z["moved"], patrol=True)
        if battle.port and battle.port.cross_portal(p,battle.now,origin):
            return False
        z["moved"] = travel
        if blocked or progress>=1-1e-8 or travel>=z["reach"]:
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
    for v in list(battle.targets(p)):
        target = arcana.xy(v)
        distance = dist(center, target)
        extra = hitboxes.monster_radius(v)
        if shape == "line":
            if arcana.line(center, a, z["reach"], target)>radius+extra:
                continue
        elif distance>radius+extra:
            continue
        if not clear(battle, center, target):
            continue
        direction = arcana.angle(center, target)
        effect = "legend_ultimate" if button=="r" else button
        if not battle.hit(p, v, z["damage"], effect, direction) or not v["hp"]:
            continue
        if button == "e" and combat.control(v, battle.now, combat.CC["maxStun"]):
            stop = arcana.freeze if kit=="siren" else arcana.stop
            stop(v, battle.now, combat.CC["maxStun"])
