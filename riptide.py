"""Riptide's aimed kit. All positions, hit tests and deadlines are owned by Arena."""
from duels import BODY, touches_fan
from math import atan2, ceil, cos, hypot, sin

CD = {"a": 1.5, "m": 7, "q": 6, "e": 10, "r": 19}
# Radius, placement range and time until release
FIELDS = {"m": ("undertow", 116, 490, 1.6),
          "q": ("breakwater", 148, 0, .48),
          "r": ("maw", 142, 620, 1.05)}


def fx(sim, p, kind, x, y, a, **extra):
    sim.emit("surf", id=p["id"], effect=kind, x=x, y=y, a=a, **extra)


def cast(sim, p, slot, a, d):
    now = sim.now
    if not isinstance(slot, str) or slot not in CD or now < p["dash_end"]:
        return
    if slot == "m" and now < p.get("pull_until", 0):
        for z in sim.zones:
            if z["p"] is p and z["slot"] == "undertow" and now >= p["pull_ready"]:
                z["end"] = min(z["end"], now + .23)
                p["pull_until"] = 0
                fx(sim, p, "snap", z["x"], z["y"], a)
                return
    if now < p["cd"].get(slot, 0) or now < p.get("recover", 0):
        return
    p["cd"][slot] = now + CD[slot]
    p["recover"] = now + {"a": .18, "m": .16, "q": .48, "e": .25, "r": .38}[slot]
    x, y = p["x"], p["y"]
    fx(sim, p, slot, x, y, a)
    if slot == "a":
        sim.projectile(p, a, "fang", 23, 755, 865, 11)
    elif slot == "e":
        sim.launch_wave(p, a)
    else:
        kind, radius, reach, delay = FIELDS[slot]
        # Trace from the caster rather than allowing placement through cover.
        distance = min(reach, max(0, d))
        for i in range(ceil(distance / 6)):
            step = min(6, distance - i * 6)
            nx, ny = x + step*cos(a), y + step*sin(a)
            if sim.blocked(nx, ny, 5):
                break
            x, y = nx, ny
        sim.zones.append(dict(p=p, slot=kind, x=x, y=y, a=a, r=radius,
                              end=now+delay, charged=False))
        if slot == "m":
            p["pull_ready"] = now + .32
            p["pull_until"] = now + delay - .23


def strike(sim, p, v, kind, damage, a):
    if sim.api.allies(p, v):
        return False
    # Salt marks belong to the attacker. A different move cashes one in.
    key = (p["id"], v["id"])
    previous, end = sim.salt.get(key, ("", 0))
    burst = end > sim.now and kind != previous
    if not sim.hit(p, v, damage + (8 if burst else 0), kind, a):
        return False
    if burst or not v["hp"]:
        sim.salt.pop(key, None)
    else:
        sim.salt[key] = (kind, sim.now + 3)
    fx(sim, p, "rupture" if burst else "spray", v["x"], v["y"], a)
    return True


def intercept(sim, b):
    for z in sim.zones:
        if z["slot"] != "breakwater" or z["end"] < sim.now:
            continue
        p, a = z["p"], z["a"]
        if not p["alive"] or b["p"] is p or sim.api.allies(p, b["p"]) or cos(b["a"]-a) >= 0:
            continue
        dx, dy = b["x"]-z["x"], b["y"]-z["y"]
        if abs(dx*cos(a)+dy*sin(a)-44) <= 5+b["r"] and abs(dy*cos(a)-dx*sin(a)) <= 72+b["r"]:
            z["charged"] = True
            fx(sim, p, "parry", b["x"], b["y"], a)
            return True
    return False


def resolve(sim, z):
    p, kind = z["p"], z["slot"]
    if not p["alive"]:
        return False
    if sim.now < z["end"]:
        return True
    x, y, a = z["x"], z["y"], z["a"]
    fx(sim, p, kind, x, y, a, radius=z["r"], charged=z["charged"])
    for v in list(sim.targets(p)):
        dx, dy = v["x"]-x, v["y"]-y
        length = hypot(dx, dy)
        if length > z["r"]+BODY:
            continue
        if kind == "breakwater" and not touches_fan(dx*cos(a)+dy*sin(a),dy*cos(a)-dx*sin(a),z["r"]):
            continue
        n = max(1, ceil(length/6))
        if any(sim.blocked(x+dx*i/n, y+dy*i/n, 3) for i in range(1, n)):
            continue
        damage = {"undertow": 9, "breakwater": 32 if z["charged"] else 16, "maw": 46}[kind]
        direction = atan2(dy, dx) if length else a
        if not strike(sim, p, v, kind, damage, direction) or not v["hp"]:
            continue
        if kind == "undertow" and length > 6:
            sim.push(v, atan2(-dy, -dx), min(94, length-6))
        elif kind == "breakwater" and z["charged"]:
            sim.push(v, a, 78)
    return False
