"""Game room server. Serves the files and connects browsers over WebSocket.

Listens on every interface, so anyone who can open this computer's IP on
port 8734 can join a room. Solo play does not need the socket.
"""

import asyncio
import base64
import hashlib
import json
import math
import random
import socket
import struct
import subprocess
import time
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from navigation import Navigation
from urllib.parse import unquote, urljoin

PORT = 8734
ROOT = Path(__file__).resolve().parent
GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
LOOKS = ("ember", "tusch", "pastell", "skiss",
         "ducky", "octo", "melon", "bunny", "pirate",
         "frog", "unicorn", "burger", "viking", "bee",
         "alien", "cat", "cactus", "donut", "robot",
         "bat", "mushroom", "puffer", "wizard", "palm",
)
SPAWNS = ((420, 330), (2020, 1014), (2020, 330), (420, 1014), (1220, 152), (1220, 1192), (320, 672), (2120, 672))
PACK_SPOTS = ((322, 148), (2118, 1196), (2118, 148), (322, 1196))
HUB_SPAWNS = ((780, 640), (680, 720), (900, 700), (740, 800), (980, 760), (620, 640), (1040, 660), (860, 840))
TEAM_SPAWNS = {
    "teal": ((320, 612), (320, 732), (370, 672), (320, 550)),
    "coral": ((2120, 612), (2120, 732), (2070, 672), (2120, 550)),
}
FLAG_HOME = {"teal": (112, 672), "coral": (2306, 672)}
WORLD_W, WORLD_H, WALL, RADIUS = 2440, 1344, 48, 20
INNER_X, INNER_R = 220, 2220
HUB_W, HUB_H = 1560, 1000
MAP_BUTTONS = {"beach": (640, 324), "riviera": (920, 324)}
COINS_ON = False
MATCH_MODE_LEN = 300
GUN_DAMAGE = 34
PARRY_WINDOW = .18
COUNTER_TIME = 2.5
COUNTER_DAMAGE = 18
COMBO_TIME = 4
HEAL = 40
PACK_WAIT = 8.0
GUN_REACH = 1920
KNIFE_REACH = 190
SAFE_TIME = 1.15
MATCH_LEN = 300
HUNTS = (150,)
HUNT_LEN = 15
CLOWN_CAP = 56
CLOWN_START = 40
PODIUM_LEN = 8
ULT_TIME = 8
AMMO = {"fire": 1, "shield": 1}
# Damage per projectile, minimum interval, range tolerance, flight time, volley size.
BEACH_GUNS = {
    "coconut": (54, .69, 950, 1.24, 1),
    "ball": (36, .44, 1280, 1.65, 1),
    "starfish": (13, .105, 690, .55, 1),
    "shell": (19, .62, 510, .44, 3),
    "bubble": (28, .34, 660, 1.05, 1),
}
GUNS = ("sniper", "grenade", "board", "laser", "ak", *BEACH_GUNS)
SPELLS = ("fire",)
SPELL_WAIT = 30.0
SHIELD_HP = 50
POOL = (*GUNS, "fire", "armor")
LASER_REACH = 430
LASER_DAMAGE = 13
AK_DAMAGE = 15
SCOUT_GAP = 1.35
FIRE_RELOAD = 1.7
FIRE_DAMAGE = 35
KNIFE_GAP = 1.35
GRENADE_RADIUS = 160
CRATES = (
    (1000, 514, 114, 28),
    (1326, 802, 114, 28),
    (1326, 514, 114, 28),
    (1000, 802, 114, 28),
    (1000, 542, 28, 68),
    (1412, 734, 28, 68),
    (1412, 542, 28, 68),
    (1000, 734, 28, 68),
    (966, 202, 36, 118),
    (1438, 1024, 36, 118),
    (1438, 202, 36, 118),
    (966, 1024, 36, 118),
    (1158, 342, 124, 48),
    (1158, 954, 124, 48),
)
PLATS = (
    ('p0', 'deck', 598, 220, 244, 160, 'both'),
    ('p1', 'deck', 1598, 964, 244, 160, 'both'),
    ('p2', 'deck', 1598, 220, 244, 160, 'both'),
    ('p3', 'deck', 598, 964, 244, 160, 'both'),
)
CLOWN_SPOTS = (
    (510, 410),
    (1930, 934),
    (1930, 410),
    (510, 934),
    (930, 412),
    (1510, 932),
    (1510, 412),
    (930, 932),
    (810, 521),
    (1630, 823),
    (1630, 521),
    (810, 823),
    (380, 780),
    (2060, 564),
    (2060, 780),
    (380, 564),
    (1120, 600),
    (1320, 744),
    (1320, 600),
    (1120, 744),
    (1090, 335),
    (1350, 1009),
    (1350, 335),
    (1090, 1009),
)
LAGOONS = (
    (740, 672, 88, 52),
    (1700, 672, 88, 52),
)
PALMS = (
    (660, 611, 13),
    (1780, 733, 13),
)

def plateau_boxes():
    boxes = []
    lip, gap = 28, 110
    for _iid, _kind, x, y, w, h, ramp in PLATS:
        gx = x + (w - gap) / 2

        def add(ax, ay, aw, ah):
            if aw > 2 and ah > 2:
                boxes.append((ax, ay, aw, ah))

        add(x, y, lip, h)
        add(x + w - lip, y, lip, h)
        add(x, y, gx - x, lip)
        add(gx + gap, y, x + w - (gx + gap), lip)
        add(x, y + h - lip, gx - x, lip)
        add(gx + gap, y + h - lip, x + w - (gx + gap), lip)
    return boxes


def wall_boxes():
    t = WALL
    return (
        (0, 0, WORLD_W, t),
        (0, WORLD_H - t, WORLD_W, t),
        (0, 0, t, WORLD_H),
        (WORLD_W - t, 0, t, WORLD_H),
    )


BLOCKERS = (*wall_boxes(), *CRATES, *plateau_boxes())


def circle_hits(x, y, r, box):
    bx, by, bw, bh = box
    cx = min(max(x, bx), bx + bw)
    cy = min(max(y, by), by + bh)
    dx = x - cx
    dy = y - cy
    return dx * dx + dy * dy < r * r


def point_blocked(x, y, r=16):
    return any(circle_hits(x, y, r, box) for box in BLOCKERS)


def plat_point(index):
    _iid, _kind, x, y, w, h, _ramp = PLATS[index]
    return x + w / 2, y + h / 2


def make_items(room):
    items = []
    kinds = random.sample(POOL, len(PLATS))
    for n, kind in enumerate(kinds):
        plat = n
        x, y = plat_point(plat)
        items.append({
            "id": f"i{n}",
            "kind": kind,
            "plat": plat,
            "x": x,
            "y": y,
            "holder": "",
            "until": 0.0,
            "parked": True,
        })
    return items


def in_lagoon(x, y):
    for lx, ly, rx, ry in LAGOONS:
        dx = (x - lx) / rx
        dy = (y - ly) / ry
        if dx * dx + dy * dy < 1:
            return True
    return False


def in_palm(x, y):
    return any(math.hypot(x - px, y - py) < pr + 12 for px, py, pr in PALMS)


TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".webp": "image/webp",
    ".json": "application/json",
}

rooms = {}
PUBLIC_IP = ""
LAN_IP = "127.0.0.1"
PORT_OPEN = False


def lan_ip():
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("8.8.8.8", 80))
        return sock.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        sock.close()


def interface_ips():
    found = []
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip.startswith("127.") or ip.startswith("169.254.") or ip in found:
                continue
            found.append(ip)
    except OSError:
        pass
    return found


def home_lan():
    """Address friends can actually reach. Skip the VPN exit interface."""
    egress = lan_ip()
    local = interface_ips()
    for ip in local:
        if ip != egress and (ip.startswith("192.168.") or ip.startswith("172.")):
            return ip
    for ip in local:
        if ip != egress:
            return ip
    return egress


def default_gateway():
    try:
        out = subprocess.check_output(["route", "print", "0.0.0.0"], text=True, errors="replace")
    except (OSError, subprocess.CalledProcessError):
        return ""
    for line in out.splitlines():
        parts = line.split()
        if len(parts) >= 3 and parts[0] == "0.0.0.0" and parts[1] == "0.0.0.0":
            return parts[2]
    return ""


def fetch_public_ip():
    for url in ("https://api.ipify.org", "https://ifconfig.me/ip"):
        try:
            with urllib.request.urlopen(url, timeout=4) as res:
                ip = res.read().decode().strip()
            socket.inet_aton(ip)
            return ip
        except (OSError, ValueError):
            continue
    return ""


def local_name(tag):
    return tag.rsplit("}", 1)[-1]


def ssdp_location():
    probe = "\r\n".join([
        "M-SEARCH * HTTP/1.1",
        "HOST: 239.255.255.250:1900",
        'MAN: "ssdp:discover"',
        "MX: 1",
        "ST: urn:schemas-upnp-org:device:InternetGatewayDevice:1",
        "",
        "",
    ]).encode()
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 2)
        try:
            sock.bind((LAN_IP, 0))
            sock.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_IF, socket.inet_aton(LAN_IP))
        except OSError:
            pass
        sock.settimeout(2)
        sock.sendto(probe, ("239.255.255.250", 1900))
        gateway = default_gateway()
        if gateway:
            sock.sendto(probe, (gateway, 1900))
        data, _ = sock.recvfrom(65535)
    except OSError:
        return ""
    finally:
        sock.close()
    for line in data.decode("utf-8", "replace").split("\r\n"):
        if line.lower().startswith("location:"):
            return line.split(":", 1)[1].strip()
    return ""


def open_router_port(port, internal_ip):
    location = ssdp_location()
    if not location:
        return False
    try:
        with urllib.request.urlopen(location, timeout=3) as res:
            root = ET.fromstring(res.read())
    except (OSError, ET.ParseError):
        return False
    service = None
    for el in root.iter():
        if local_name(el.tag) != "service":
            continue
        info = {local_name(child.tag): (child.text or "").strip() for child in list(el)}
        kind = info.get("serviceType", "")
        if "WANIPConnection" in kind or "WANPPPConnection" in kind:
            service = info
            break
    if not service or not service.get("controlURL"):
        return False
    control = urljoin(location, service["controlURL"])
    action = service["serviceType"] + "#AddPortMapping"
    body = f"""<?xml version="1.0"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
<s:Body>
<u:AddPortMapping xmlns:u="{service["serviceType"]}">
<NewRemoteHost></NewRemoteHost>
<NewExternalPort>{port}</NewExternalPort>
<NewProtocol>TCP</NewProtocol>
<NewInternalPort>{port}</NewInternalPort>
<NewInternalClient>{internal_ip}</NewInternalClient>
<NewEnabled>1</NewEnabled>
<NewPortMappingDescription>Testrum</NewPortMappingDescription>
<NewLeaseDuration>0</NewLeaseDuration>
</u:AddPortMapping>
</s:Body>
</s:Envelope>"""
    req = urllib.request.Request(
        control,
        data=body.encode(),
        headers={"Content-Type": 'text/xml; charset="utf-8"', "SOAPAction": f'"{action}"'},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=4) as res:
            return 200 <= res.status < 300
    except OSError:
        return False


def share_origin(host_header=""):
    host = (host_header or "").strip()
    lowered = host.lower()
    local = lowered.startswith("localhost") or lowered.startswith("127.0.0.1") or lowered.startswith("[::1]")
    if host and not local:
        return "http://" + host
    # Only advertise an address this computer actually owns. A VPN exit IP
    # accepts the lookup but does not forward players back here.
    if PUBLIC_IP:
        return f"http://{PUBLIC_IP}:{PORT}"
    if LAN_IP and LAN_IP != "127.0.0.1":
        return f"http://{LAN_IP}:{PORT}"
    return f"http://127.0.0.1:{PORT}"


def clean_name(raw):
    name = " ".join(str(raw or "").split())
    return name[:16] or "Spelare"


def clean_chat(raw):
    text = " ".join(str(raw or "").split())
    return text[:80]


def num(value, default=0.0):
    try:
        out = float(value)
    except (TypeError, ValueError):
        return default
    if not math.isfinite(out) or abs(out) > 1_000_000:
        return default
    return out


def clamp(value, low, high):
    return max(low, min(high, value))


def new_code():
    while True:
        code = "".join(random.choice(ALPH) for _ in range(4))
        if code not in rooms:
            return code


def new_id(room):
    while True:
        pid = "p" + "".join(random.choice(ALPH.lower()) for _ in range(4))
        if pid not in room["players"]:
            return pid


def pick_spawn(room):
    best = SPAWNS[0]
    best_score = -1.0
    living = [p for p in room["players"].values() if p["alive"]]
    for spot in SPAWNS:
        if living:
            score = min(math.hypot(p["x"] - spot[0], p["y"] - spot[1]) for p in living)
        else:
            score = 9999.0
        if score > best_score:
            best_score = score
            best = spot
    return best


def held_coins(room, pid):
    return sum(1 for coin in room.get("coins") or [] if coin["holder"] == pid)


def max_hp(room, player):
    return 100 + 10 * held_coins(room, player["id"])


def open_spot(avoid, pad=80):
    for _ in range(48):
        x = random.uniform(WALL + 90, WORLD_W - WALL - 90)
        y = random.uniform(WALL + 90, WORLD_H - WALL - 90)
        if point_blocked(x, y, 18):
            continue
        if any(math.hypot(x - ax, y - ay) < pad for ax, ay in avoid):
            continue
        return x, y
    return WORLD_W / 2, WORLD_H / 2


def place_coins():
    if not COINS_ON:
        return []
    coins = []
    taken = []
    for i in range(4):
        x, y = open_spot(taken, 180)
        taken.append((x, y))
        coins.append({"id": f"g{i}", "x": x, "y": y, "holder": ""})
    return coins


def drop_coins(room, player):
    n = 0
    for coin in room.get("coins") or []:
        if coin["holder"] != player["id"]:
            continue
        coin["holder"] = ""
        ox = player["x"] + (n - 0.5) * 36
        oy = player["y"] + (n % 2) * 22
        if point_blocked(ox, oy, 16):
            ox, oy = open_spot([], 36)
        coin["x"] = max(WALL + 40, min(WORLD_W - WALL - 40, ox))
        coin["y"] = max(WALL + 40, min(WORLD_H - WALL - 40, oy))
        n += 1


def public_player(room, p, ult=False):
    return {
        "id": p["id"],
        "name": p["name"],
        "look": p["look"],
        "armed": p.get("armed", "pistol") if p.get("bot") else None,
        "x": round(p["x"]),
        "y": round(p["y"]),
        "a": round(p["a"], 3),
        "hp": p["hp"],
        "frags": p["frags"],
        "deaths": p["deaths"],
        "streak": p["streak"],
        "counter": round(max(0, p.get("counter_until", 0) - time.monotonic()), 2),
        "dodge": 1 if p["dodge"] else 0,
        "knife": 1 if p["knife"] else 0,
        "laser": 1 if p.get("laser") else 0,
        "kit": p.get("kit") or {},
        "shield": int(p.get("shield") or 0),
        "coins": held_coins(room, p["id"]) if COINS_ON else 0,
        "team": p.get("team") or "",
        "surf": round(max(0.0, p.get("surf_until", 0) - time.monotonic()), 2),
        "ult": 1 if ult else 0,
    }


def public_packs(room):
    return [{"ready": pack["ready"], "timer": round(max(0.0, pack["timer"]), 2)} for pack in room["packs"]]


def public_items(room, now):
    rows = []
    for item in room["items"]:
        wait = max(0.0, item.get("until", 0) - now)
        holder = "" if item["kind"] in SPELLS or wait > 0 else (item.get("holder") or "")
        rows.append({
            "id": item["id"],
            "kind": item["kind"],
            "holder": "",
            "wait": round(wait, 2),
            "x": round(item.get("x", 0)),
            "y": round(item.get("y", 0)),
        })
    return rows


def public_flags(room, now):
    rows = []
    flags = room.get("flags") or {}
    for team, flag in flags.items():
        left = 0.0
        if flag.get("state") == "dropped":
            left = max(0.0, 5 - (now - flag.get("drop", now)))
        rows.append({
            "team": team,
            "state": flag.get("state") or "home",
            "x": round(flag.get("x", 0)),
            "y": round(flag.get("y", 0)),
            "carrier": flag.get("carrier") or "",
            "left": round(left, 2),
        })
    return rows


def match_blob(room):
    now = time.monotonic()
    elapsed = 0 if room.get("place") != "arena" else now - room["started"]
    phase = room.get("phase") or "hub"
    ult_id = room.get("ult") or ""
    ult_left = max(0.0, room.get("ult_until", 0) - now) if ult_id else 0.0
    podium = []
    if phase == "podium":
        ranked = sorted(room["players"].values(), key=lambda p: (-p["frags"], p["deaths"]))
        podium = [{"name": p["name"], "frags": p["frags"]} for p in ranked[:3]]
    return {
        "e": round(elapsed, 2),
        "phase": phase,
        "clowns": [{"id": c["id"], "x": round(c["x"]), "y": round(c["y"]), "hp": c["hp"]} for c in room["clowns"] if c["hp"] > 0],
        "scores": room["scores"],
        "ult": ult_id,
        "ultLeft": round(ult_left, 2),
        "items": public_items(room, now),
        "coins": [{"id": c["id"], "x": round(c["x"]), "y": round(c["y"]), "holder": c["holder"]} for c in room.get("coins") or []] if COINS_ON else [],
        "podium": podium,
        "place": room.get("place") or "hub",
        "mode": room.get("mode") or "",
        "map": room["map"],
        "flags": public_flags(room, now) if room.get("mode") == "ctf" else [],
        "result": room.get("result"),
        "waiting": len(room["pending"]),
        "ctf": room.get("ctf_score") or {"teal": 0, "coral": 0},
    }


def snap_of(room):
    ult_id = room.get("ult") or ""
    now = time.monotonic()
    ult_on = bool(ult_id) and now < room.get("ult_until", 0)
    return {
        "t": "snap",
        "players": [public_player(room, p, ult_on and p["id"] == ult_id) for p in room["players"].values()],
        "packs": public_packs(room),
        "match": match_blob(room),
    }


def encode_frame(text):
    payload = text.encode("utf-8")
    n = len(payload)
    if n < 126:
        header = bytes((0x81, n))
    elif n < 65536:
        header = bytes((0x81, 126)) + struct.pack("!H", n)
    else:
        header = bytes((0x81, 127)) + struct.pack("!Q", n)
    return header + payload


async def send_json(writer, obj):
    writer.write(encode_frame(json.dumps(obj, separators=(",", ":"))))
    await writer.drain()


def enqueue(player, obj):
    raw = obj if isinstance(obj, (bytes, bytearray)) else encode_frame(json.dumps(obj, separators=(",", ":")))
    queue = player.get("queue")
    if queue is None:
        return
    queue.put_nowait(raw)


def broadcast(room, obj, skip=None):
    raw = encode_frame(json.dumps(obj, separators=(",", ":")))
    for pid, player in list(room["players"].items()):
        if pid == skip:
            continue
        enqueue(player, raw)


async def pump(player):
    queue = player["queue"]
    try:
        while True:
            raw = await queue.get()
            player["writer"].write(raw)
            await player["writer"].drain()
    except (ConnectionError, OSError, RuntimeError, asyncio.CancelledError):
        try:
            player["writer"].close()
        except (ConnectionError, OSError, RuntimeError):
            pass


def fresh_flags():
    return {
        team: {"state": "home", "x": FLAG_HOME[team][0], "y": FLAG_HOME[team][1], "carrier": "", "drop": 0.0}
        for team in ("teal", "coral")
    }


def fresh_room():
    return {
        "players": {},
        "bot_limit": 3,
        "packs": [{"ready": True, "timer": 0.0} for _ in PACK_SPOTS],
        "started": time.monotonic(),
        "phase": "hub",
        "place": "hub",
        "mode": "",
        "map": "beach",
        "clowns": [],
        "scores": {},
        "ult": "",
        "ult_until": 0.0,
        "alarmed": False,
        "awarded": False,
        "items": [],
        "coins": [],
        "hunt": -1,
        "clown_seq": 0,
        "next_snap": 0.0,
        "chat": [],
        "flags": fresh_flags(),
        "ctf_score": {"teal": 0, "coral": 0},
        "result": None,
        "pending": set(),
        "starting": False,
    }


async def remove_player(code, pid):
    room = rooms.get(code)
    if not room:
        return
    player = room["players"].pop(pid, None)
    if player is None:
        return
    print(f"{player['name']} lämnade {code}", flush=True)
    task = player.get("pump")
    if task:
        task.cancel()
    forget_player(room, pid)
    if not any(not p.get("bot") for p in room["players"].values()):
        rooms.pop(code, None)
        print(f"Rum {code} stängt", flush=True)
        return
    drop_coins(room, player)
    release_items(room, pid)
    fill_bots(room, time.monotonic())
    broadcast(room, {"t": "left", "id": pid})
    broadcast(room, snap_of(room))


async def ensure_packs():
    while True:
        await asyncio.sleep(0.25)
        for room in list(rooms.values()):
            changed = False
            for pack in room["packs"]:
                if pack["ready"]:
                    continue
                pack["timer"] -= 0.25
                if pack["timer"] <= 0:
                    pack["ready"] = True
                    pack["timer"] = 0.0
                    changed = True
            if changed and room["players"]:
                broadcast(room, snap_of(room))


def nearest_spawn(x, y):
    best = SPAWNS[0]
    best_d = 1e9
    for spot in SPAWNS:
        dist = math.hypot(spot[0] - x, spot[1] - y)
        if dist < best_d:
            best_d = dist
            best = spot
    return best, best_d


def new_player(room, pid, name, spot, team=""):
    used = {p["look"] for p in room["players"].values()}
    return {
        "id": pid,
        "name": name,
        "look": random.choice([look for look in LOOKS if look not in used]),
        "x": spot[0],
        "y": spot[1],
        "a": math.atan2(WORLD_H / 2 - spot[1], WORLD_W / 2 - spot[0]),
        "hp": 100,
        "frags": 0,
        "deaths": 0,
        "streak": 0,
        "dodge": False,
        "knife": False,
        "laser": False,
        "alive": True,
        "safe": time.monotonic() + SAFE_TIME,
        "last_gun": 0.0,
        "last_knife": 0.0,
        "last_shot": 0.0,
        "last_state": 0.0,
        "kit": {},
        "shield": 0,
        "team": team,
        "surf_until": 0.0,
        "surf_used": False,
        "smoke_ready": 0.0,
        "hist": [],
        "nova_until": 0.0,
        "last_sniper": 0.0,
    }


def forget_player(room, pid):
    room["pending"].discard(pid)
    room["scores"].pop(pid, None)
    for other in room["players"].values():
        if other.get("target") and other["target"]["id"] == pid:
            other.update(target=None, path=[], think=0)
    if room["ult"] == pid:
        room["ult"] = ""
    room["bot_shots"] = [s for s in room.get("bot_shots", []) if s["owner"] != pid]


def remove_bot(room, pid):
    drop_coins(room, room["players"][pid])
    release_items(room, pid)
    room["players"].pop(pid)
    forget_player(room, pid)


def fill_bots(room, now):
    if room["place"] != "arena" or room["mode"] != "dm":
        return
    bots = [pid for pid, p in room["players"].items() if p.get("bot")]
    humans = len(room["players"]) - len(bots)
    target = min(4, humans + room["bot_limit"])
    while len(room["players"]) > target:
        remove_bot(room, bots.pop())
    for i, name in enumerate(("Koko", "Fenris", "Mango")):
        if len(room["players"]) >= target:
            break
        pid = f"bot{i}"
        if pid in room["players"]:
            continue
        bot = new_player(room, pid, name + " [BOT]", pick_spawn(room))
        bot.update(bot=True, think=0, fire_at=now+.65, strafe=random.choice((-1, 1)),
                   switch=now+1, path=[], dodge_until=0, dodge_ready=now+1, aim_error=0)
        room["players"][pid] = bot
        room["scores"][pid] = 0


async def on_hello(session, writer, msg, host):
    if session["id"]:
        return
    code = "BEACH"
    created = code not in rooms
    if created:
        rooms[code] = fresh_room()
    room = rooms[code]
    replacement = next((p for p in room["players"].values() if p.get("bot")), None)
    if replacement and len(room["players"]) >= 4:
        remove_bot(room, replacement["id"])
    if len(room["players"]) >= 4:
        await send_json(writer, {"t": "error", "msg": "Rummet är fullt"})
        return
    spot = HUB_SPAWNS[len(room["players"]) % len(HUB_SPAWNS)]
    team = ""
    if room.get("place") == "arena":
        mode = room.get("mode") or "dm"
        if mode == "ctf":
            teal = sum(1 for existing in room["players"].values() if existing.get("team") == "teal")
            coral = sum(1 for existing in room["players"].values() if existing.get("team") == "coral")
            team = "teal" if teal <= coral else "coral"
            spots = TEAM_SPAWNS[team]
        else:
            spots = SPAWNS
        spot = pick_spawn(room) if mode == "dm" else spots[len(room["players"]) % len(spots)]
    pid = new_id(room)
    player = new_player(room, pid, clean_name(msg.get("name")), spot, team)
    if msg.get("look") in LOOKS:
        player["look"] = msg["look"]
    player.update(writer=writer, queue=asyncio.Queue())
    player["pump"] = asyncio.create_task(pump(player))
    room["players"][pid] = player
    session["id"] = pid
    session["room"] = code
    origin = share_origin(host)
    enqueue(player, {
        "t": "welcome",
        "id": pid,
        "room": code,
        "share": f"{origin}/?rum={code}",
        "players": [public_player(room, p) for p in room["players"].values()],
        "packs": public_packs(room),
        "place": room.get("place") or "hub",
        "mode": room.get("mode") or "",
        "map": room["map"],
        "phase": room.get("phase") or "hub",
        "chat": [{"name": row["name"], "text": row["text"]} for row in room.get("chat", [])],
    })
    broadcast(room, snap_of(room))
    print(f"{player['name']} gick med i Beach Brawl ({len(room['players'])} spelare)", flush=True)


async def on_state(room, player, msg):
    now = time.monotonic()
    if now - player["last_state"] < 0.03:
        return
    player["last_state"] = now
    if not player["alive"]:
        return
    if room.get("place") == "hub":
        player["x"] = clamp(num(msg.get("x"), player["x"]), 56, HUB_W - 56)
        player["y"] = clamp(num(msg.get("y"), player["y"]), 56, HUB_H - 56)
    else:
        left, right = (INNER_X, INNER_R) if room.get("mode") == "dm" else (WALL, WORLD_W - WALL)
        player["x"] = clamp(num(msg.get("x"), player["x"]), left + RADIUS, right - RADIUS)
        player["y"] = clamp(num(msg.get("y"), player["y"]), WALL + RADIUS, WORLD_H - WALL - RADIUS)
    player["a"] = num(msg.get("a"), player["a"])
    player["dodge"] = bool(msg.get("dodge"))
    player["knife"] = bool(msg.get("knife"))
    player["laser"] = bool(msg.get("laser"))
    broadcast(room, snap_of(room))


def release_items(room, pid):
    for item in room["items"]:
        if item["holder"] == pid:
            item["holder"] = ""
    holder = room["players"].get(pid)
    if holder is not None:
        holder["kit"] = {}


def note_hist(player, now):
    player["hist"].append((now, player["hp"], dict(player["kit"])))
    cut = now - 4.3
    player["hist"] = [row for row in player["hist"] if row[0] >= cut]


def hist_at(player, when):
    best = None
    for row in player["hist"]:
        if row[0] <= when:
            best = row
    return best or (player["hist"][0] if player["hist"] else None)


def kill_player(room, victim, attacker):
    victim.update(counter_until=0, combo=0, combo_until=0)
    victim["alive"] = False
    if victim.get("bot"):
        victim["respawn_at"] = time.monotonic() + 2.2
    victim["hp"] = 0
    victim["deaths"] += 1
    victim["streak"] = 0
    victim["beach_shots"] = {}
    victim["kit"] = {}
    victim["shield"] = 0
    victim["surf_until"] = 0.0
    victim["surf_used"] = False
    drop_flag(room, victim, time.monotonic())
    drop_coins(room, victim)
    release_items(room, victim["id"])
    if attacker is not None and attacker is not victim:
        attacker["frags"] += 1
        attacker["streak"] += 1
        now = time.monotonic()
        attacker["combo"] = attacker["combo"] + 1 if now < attacker.get("combo_until", 0) else 1
        attacker["combo_until"] = now + COMBO_TIME
        if room.get("mode") == "dm" and attacker["streak"] >= 7 and not attacker.get("surf_used"):
            attacker["surf_used"] = True
            attacker["surf_until"] = time.monotonic() + 10


def absorb(victim, amount):
    shield = int(victim.get("shield") or 0)
    soaked = min(shield, max(0, int(amount)))
    victim["shield"] = shield - soaked
    left = max(0, int(amount) - soaked)
    victim["hp"] = max(0, victim["hp"] - left)
    return soaked


def hurt_player(room, victim, attacker, amount, knife=False):
    now = time.monotonic()
    if now < victim.get("guard_until", 0):
        # A burst or shotgun volley can trigger just one reward per guard.
        if attacker and now < victim.get("parry_until", 0):
            victim["parry_until"] = 0
            victim["counter_until"] = now + COUNTER_TIME
            broadcast(room, {"t": "parry", "id": victim["id"], "duration": COUNTER_TIME})
        return
    counter = bool(attacker and now < attacker.get("counter_until", 0))
    if counter:
        amount += COUNTER_DAMAGE
        attacker["counter_until"] = 0
    soaked = absorb(victim, amount)
    if victim["hp"] <= 0:
        kill_player(room, victim, attacker)
    broadcast(room, {
        "t": "hurt",
        "counter": counter,
        "combo": attacker["combo"] if attacker and victim["hp"] <= 0 else 0,
        "id": victim["id"],
        "hp": victim["hp"],
        "shield": int(victim.get("shield") or 0),
        "soaked": soaked,
        "attacker": attacker["id"] if attacker else "",
        "knife": knife,
        "frags": attacker["frags"] if attacker else 0,
        "streak": attacker["streak"] if attacker else 0,
        "deaths": victim["deaths"],
    })


async def on_shoot(room, player, msg):
    now = time.monotonic()
    if room.get("place") != "arena" or not player["alive"]:
        return
    weapon = str(msg.get("w") or "pistol")
    ult = room.get("ult") == player["id"] and now < room.get("ult_until", 0)
    gap = 0.1 if ult else 0.28
    if weapon in BEACH_GUNS:
        gap = BEACH_GUNS[weapon][1] * (.5 if ult else 1)
    elif weapon == "sniper":
        gap = 0.42 if ult else SCOUT_GAP
    elif weapon == "grenade":
        gap = 0.2 if ult else 0.55
    elif weapon == "ak":
        gap = 0.07 if ult else 0.1
    elif weapon == "fire":
        if player["kit"].get("fire", 0) < 1 or now < player.get("fire_reload", 0):
            return
        mag = player.get("fire_mag", 6)
        if mag <= 0:
            mag = 6
        if now - player.get("last_fire", 0) < (0.12 if ult else 0.16):
            return
        mag -= 1
        player["fire_mag"] = mag
        player["last_fire"] = now
        player["fire_until"] = now + 2.5
        if mag <= 0:
            player["fire_reload"] = now + FIRE_RELOAD
        gap = 0
    if now - player["last_shot"] < gap:
        return
    if weapon in GUNS:
        if player["kit"].get(weapon, 0) <= 0:
            return
    if weapon in BEACH_GUNS:
        _, _, _, life, count = BEACH_GUNS[weapon]
        shots = player.setdefault("beach_shots", {})
        shots[weapon] = [end for end in shots.get(weapon, []) if end > now] + [now + life + .25] * count
    player["armed"] = weapon
    player["last_shot"] = now
    broadcast(room, {
        "t": "shot",
        "id": player["id"],
        "x": round(clamp(num(msg.get("x"), player["x"]), 0, WORLD_W)),
        "y": round(clamp(num(msg.get("y"), player["y"]), 0, WORLD_H)),
        "a": round(num(msg.get("a"), player["a"]), 3),
        "w": weapon,
    }, skip=player["id"])


async def on_hit(room, player, msg):
    if room.get("place") != "arena" or not player["alive"]:
        return
    now = time.monotonic()
    knife = bool(msg.get("knife"))
    weapon = str(msg.get("w") or ("knife" if knife else "pistol"))
    target_id = str(msg.get("target") or "")
    if weapon in BEACH_GUNS:
        shots = player.get("beach_shots", {}).get(weapon, [])
        while shots and shots[0] < now:
            shots.pop(0)
        if knife or not shots or not player["kit"].get(weapon):
            return
        shots.pop(0)
    if target_id.startswith("c"):
        clown = next((c for c in room["clowns"] if c["id"] == target_id and c["hp"] > 0), None)
        if not clown:
            return
        dist = math.hypot(clown["x"] - player["x"], clown["y"] - player["y"])
        reach = KNIFE_REACH if knife else (1400 if weapon == "sniper" else 1200 if weapon == "fire" else 900 if weapon == "ak" else 760)
        if weapon in BEACH_GUNS:
            reach = BEACH_GUNS[weapon][2]
        if dist > reach:
            return
        clown["hp"] = 0
        if clown["hp"] <= 0:
            room["scores"][player["id"]] = room["scores"].get(player["id"], 0) + 1
            room["clowns"] = [c for c in room["clowns"] if c["hp"] > 0]
        return
    target = room["players"].get(target_id)
    if not target or target is player or not target["alive"]:
        return
    if room.get("mode") == "ctf" and target.get("team") and target["team"] == player.get("team"):
        return
    dist = math.hypot(target["x"] - player["x"], target["y"] - player["y"])
    if weapon == "grenade":
        return
    if knife:
        if dist > KNIFE_REACH:
            return
        player["last_knife"] = now
        amount = target["hp"]
    elif weapon in BEACH_GUNS:
        amount, _, reach, _, _ = BEACH_GUNS[weapon]
        if dist > reach:
            return
    elif weapon == "sniper":
        if player.get("armed") != "sniper" or dist > 1400 or now - player["last_sniper"] < (0.38 if room.get("ult") == player["id"] and now < room.get("ult_until", 0) else SCOUT_GAP):
            return
        player["last_sniper"] = now
        amount = 50
    elif weapon == "fire":
        if player.get("armed") != "fire" or now > player.get("fire_until", 0) or dist > 2100:
            return
        amount = FIRE_DAMAGE
    elif weapon == "laser":
        if player["kit"].get("laser", 0) < 1 or dist > LASER_REACH or now - player.get("last_laser", 0) < 0.16:
            return
        player["last_laser"] = now
        amount = LASER_DAMAGE
    elif weapon == "ak":
        ult = room.get("ult") == player["id"] and now < room.get("ult_until", 0)
        if player["kit"].get("ak", 0) < 1 or dist > 2280 or now - player.get("last_ak", 0) < (0.07 if ult else 0.1):
            return
        player["last_ak"] = now
        amount = AK_DAMAGE
    elif weapon == "board":
        if player["kit"].get("board", 0) < 1 or dist > 1800:
            return
        key = (str(msg.get("bid") or ""), target_id, str(msg.get("leg") or "out"))
        seen = player.setdefault("board_hits", set())
        if key in seen:
            return
        seen.add(key)
        amount = 55
    else:
        gun_gap = 0.1 if room.get("ult") == player["id"] and now < room.get("ult_until", 0) else 0.28
        if dist > GUN_REACH or now - player["last_gun"] < gun_gap:
            return
        player["last_gun"] = now
        amount = GUN_DAMAGE
    if target["dodge"] or now < target["safe"]:
        return
    hurt_player(room, target, player, amount, knife)


async def on_boom(room, player, msg):
    if room.get("phase") == "podium" or not player["alive"]:
        return
    x = clamp(num(msg.get("x"), player["x"]), 0, WORLD_W)
    y = clamp(num(msg.get("y"), player["y"]), 0, WORLD_H)
    if math.hypot(x - player["x"], y - player["y"]) > 520:
        return
    radius = GRENADE_RADIUS
    now = time.monotonic()
    victims = []
    for other in list(room["players"].values()):
        if not other["alive"] or other["dodge"] or now < other["safe"]:
            continue
        if other is player:
            continue
        if room.get("mode") == "ctf" and other.get("team") and other["team"] == player.get("team"):
            continue
        dist = math.hypot(other["x"] - x, other["y"] - y)
        if dist > radius:
            continue
        amount = min(100, max(18, round(100 * (1 - dist / radius))))
        victims.append((other, amount))
    for other, amount in victims:
        hurt_player(room, other, player, amount, False)
    gained = 0
    for clown in room["clowns"]:
        if clown["hp"] <= 0:
            continue
        if math.hypot(clown["x"] - x, clown["y"] - y) <= radius:
            clown["hp"] = 0
            gained += 1
    if gained:
        room["scores"][player["id"]] = room["scores"].get(player["id"], 0) + gained
    room["clowns"] = [c for c in room["clowns"] if c["hp"] > 0]


async def on_nova(room, player, msg):
    if room.get("phase") == "podium" or not player["alive"]:
        return
    if player["kit"].get("fire", 0) < 1:
        return
    player["kit"].pop("fire", None)
    player["nova_until"] = time.monotonic() + 1.4
    broadcast(room, {"t": "nova", "id": player["id"]}, skip=player["id"])


async def on_shield(room, player, msg):
    if room.get("phase") == "podium" or not player["alive"]:
        return
    if player["kit"].get("shield", 0) < 1:
        return
    player["kit"].pop("shield", None)
    player["shield"] = SHIELD_HP
    broadcast(room, snap_of(room))


def on_take(room, player, msg):
    if room.get("place") != "arena" or not player["alive"]:
        return
    item_id = str(msg.get("id") or "")
    item = next((entry for entry in room["items"] if entry["id"] == item_id), None)
    if not item:
        return
    now = time.monotonic()
    if now < item.get("until", 0):
        return
    if math.hypot(item["x"] - player["x"], item["y"] - player["y"]) > 80:
        return
    kind = item["kind"]
    if kind == "armor":
        player["shield"] = SHIELD_HP
    else:
        player["kit"][kind] = 1
        if kind == "fire":
            player["fire_mag"] = 6
            player["fire_reload"] = 0.0
    enqueue(player, {"t": "powerup"})
    item["until"] = now + SPELL_WAIT
    item["holder"] = ""
    item["parked"] = False
    broadcast(room, snap_of(room))


def clown_spot(room):
    living = [(p["x"], p["y"]) for p in room["players"].values() if p["alive"]]
    for _ in range(30):
        spot = random.choice(CLOWN_SPOTS)
        x = spot[0] + random.uniform(-50, 50)
        y = spot[1] + random.uniform(-36, 36)
        if point_blocked(x, y, 16) or in_lagoon(x, y) or in_palm(x, y):
            continue
        if any(math.hypot(x - px, y - py) < 120 for px, py in living):
            continue
        return x, y
    spot = random.choice(CLOWN_SPOTS)
    return spot[0], spot[1]


def spawn_clown(room, x=None, y=None):
    if x is None:
        x, y = clown_spot(room)
    room["clown_seq"] = room.get("clown_seq", 0) + 1
    room["clowns"].append({
        "id": f"c{room['clown_seq']}",
        "x": x,
        "y": y,
        "hp": 1,
        "swing": 0.0,
    })


def spawn_clowns(room):
    room["clowns"] = []
    room["scores"] = {pid: 0 for pid in room["players"]}
    for i in range(CLOWN_START):
        spot = CLOWN_SPOTS[i % len(CLOWN_SPOTS)]
        x = spot[0] + (i % 3 - 1) * 28
        y = spot[1] + (i % 2) * 18
        if in_lagoon(x, y) or in_palm(x, y) or point_blocked(x, y, 16):
            x, y = clown_spot(room)
        spawn_clown(room, x, y)


def active_hunt(elapsed):
    for index, start in enumerate(HUNTS):
        if start <= elapsed < start + HUNT_LEN:
            return index
    return -1


def move_clowns(room, dt, now):
    living = [p for p in room["players"].values() if p["alive"]]
    for clown in room["clowns"]:
        if clown["hp"] <= 0 or not living:
            continue
        target = min(living, key=lambda p: math.hypot(p["x"] - clown["x"], p["y"] - clown["y"]))
        dx = target["x"] - clown["x"]
        dy = target["y"] - clown["y"]
        dist = math.hypot(dx, dy) or 1
        step = 350 * dt
        nx = clown["x"] + (dx / dist) * step
        ny = clown["y"] + (dy / dist) * step
        if INNER_X + 14 <= nx <= INNER_R - 14 and not point_blocked(nx, clown["y"], 14):
            clown["x"] = nx
        if not point_blocked(clown["x"], ny, 14):
            clown["y"] = ny
        if dist < 42 and now - clown["swing"] > 0.8:
            clown["swing"] = now
            if not target["dodge"] and now >= target["safe"]:
                hurt_player(room, target, None, 10, False)


def award_ult(room, now):
    best = ""
    score = 0
    for pid, n in room["scores"].items():
        if n > score and pid in room["players"]:
            score = n
            best = pid
    room["clowns"] = []
    if best:
        room["ult"] = best
        room["ult_until"] = now + ULT_TIME


def reset_match(room, now):
    room["started"] = now
    room["phase"] = "play"
    room["clowns"] = []
    room["scores"] = {}
    room["ult"] = ""
    room["ult_until"] = 0.0
    room["alarmed"] = False
    room["awarded"] = False
    room["items"] = make_items(room)
    room["coins"] = place_coins()
    room["hunt"] = -1
    room["clowns"] = []
    room["clown_seq"] = 0
    for i, player in enumerate(room["players"].values()):
        spot = SPAWNS[i % len(SPAWNS)]
        player["x"], player["y"] = spot
        player["hp"] = 100
        player["alive"] = True
        player["frags"] = 0
        player["deaths"] = 0
        player["streak"] = 0
        player["kit"] = {}
        player["shield"] = 0
        player["hist"] = []
        player["dodge"] = False
        player["knife"] = False
        player["safe"] = now + 0.4
        enqueue(player, {"t": "reset", "x": spot[0], "y": spot[1]})
    broadcast(room, snap_of(room))


def nearest_open(x, y):
    for ring in range(0, 8):
        for ang in range(8):
            px = x + math.cos(ang) * ring * 36
            py = y + math.sin(ang) * ring * 36
            if in_lagoon(px, py) or in_palm(px, py) or point_blocked(px, py, 14):
                continue
            return px, py
    return x, y


def drop_flag(room, victim, now):
    for team, flag in (room.get("flags") or {}).items():
        if flag.get("carrier") != victim["id"]:
            continue
        x, y = nearest_open(victim["x"], victim["y"])
        flag["state"] = "dropped"
        flag["carrier"] = ""
        flag["x"], flag["y"] = x, y
        flag["drop"] = now


def bring_back_item(room, item):
    visible = {
        other["kind"]
        for other in room["items"]
        if other is not item and other.get("until", 0) <= 0
    }
    # Keep other pickups stationary while rerolling this deck.
    choices = [kind for kind in POOL if kind not in visible and kind != item["kind"]]
    item["kind"] = random.choice(choices)
    item["x"], item["y"] = plat_point(item["plat"])
    item["until"] = 0.0
    item["holder"] = ""
    item["parked"] = True


def tick_items(room, now):
    for item in room.get("items") or []:
        if item.get("parked"):
            continue
        if item.get("until", 0) > 0 and now >= item["until"]:
            bring_back_item(room, item)


def tick_flags(room, now):
    for team, flag in room["flags"].items():
        if flag.get("state") == "dropped" and now - flag.get("drop", now) >= 5:
            flag["state"] = "home"
            flag["carrier"] = ""
            flag["x"], flag["y"] = FLAG_HOME[team]
        if flag.get("state") == "carried":
            carrier = room["players"].get(flag.get("carrier") or "")
            if carrier and carrier["alive"]:
                flag["x"], flag["y"] = carrier["x"], carrier["y"]


# Bot projectiles use the same speeds, lifetimes and hit radii as the client.
# Each profile has speed, lifetime, radius, damage and seconds between shots.
BOT_WEAPONS = {
    "pistol": (830, 1.5, 5, GUN_DAMAGE, .42),
    "ak": (880, 1.2, 3.5, AK_DAMAGE, .14),
    "sniper": (1500, .85, 3, 50, 1.55),
    "starfish": (1000, .55, 5, 13, .13),
    "shell": (850, .44, 5, 19, .7),
    "bubble": (480, 1.05, 17, 28, .39),
    "coconut": (650, 1.24, 10, 54, .76),
}


def walkable(x, y):
    if not (INNER_X+RADIUS <= x <= INNER_R-RADIUS and WALL+RADIUS <= y <= WORLD_H-WALL-RADIUS):
        return False
    if any(((x-a)/(rx+13))**2 + ((y-b)/(ry+13))**2 < 1 for a,b,rx,ry in LAGOONS):
        return False
    if any(math.hypot(x-a, y-b) < r+RADIUS for a,b,r in PALMS):
        return False
    return not point_blocked(x, y, RADIUS)


navigation = Navigation(walkable)


def clear_shot(room, start, end):
    # Clip the sight line against each rectangular blocker.
    x, y = start
    dx, dy = end[0]-x, end[1]-y
    for cx, cy, _ in room["smoke"]:
        t = clamp(((cx-x)*dx+(cy-y)*dy)/max(1,dx*dx+dy*dy),0,1)
        if math.hypot(x+t*dx-cx,y+t*dy-cy) < 60:
            return False
    for a, b, w, h in BLOCKERS:
        lo, hi = 0, 1
        for offset, delta, size in ((a-x, dx, w), (b-y, dy, h)):
            if abs(delta) < .001:
                if not -size-4 <= offset <= 4:
                    break
            else:
                u, v = (offset-4)/delta, (offset+size+4)/delta
                lo, hi = max(lo, min(u,v)), min(hi, max(u,v))
                if hi < lo:
                    break
        else:
            return False
    return True


def position(p):
    return p["x"], p["y"]


def plan_bot(room, bot, now):
    pos = position(bot)
    enemies = [p for p in room["players"].values() if p is not bot and p["alive"]]
    if room["hunt"] >= 0:
        enemies += [c for c in room["clowns"] if c["hp"] > 0]
    enemies.sort(key=lambda p: math.dist(pos, position(p)))
    target = next((p for p in enemies if math.dist(pos, position(p)) < 690
                   and clear_shot(room, pos, position(p))), None)
    if bot.get("target") is not target:
        bot["fire_at"] = max(bot["fire_at"], now+random.uniform(.23,.36))
        bot["target"] = target
    bot["think"] = now+random.uniform(.13,.21)
    distance = math.dist(pos, position(target)) if target else math.inf
    if now >= bot["switch"]:
        bot["switch"] = now+random.uniform(.52,1.05)
        bot["strafe"] *= -1
    bot["aim_error"] = random.gauss(0,.055)
    # Choose a weapon for this distance rather than always using the last pickup.
    preferred = ["shell","bubble"] if distance < 215 else []
    if distance > 425:
        preferred.append("sniper")
    if distance < 470:
        preferred.append("starfish")
    preferred += ["ak","coconut","sniper"]
    bot["armed"] = next((w for w in preferred if w in bot["kit"]), "pistol")
    if target and distance < 360 and now >= bot["dodge_ready"] and random.random() < .14:
        bot["dodge_until"] = now+.17
        bot["dodge_ready"] = now+random.uniform(2.2,3.8)

    supplies = []
    if bot["hp"] <= 55:
        supplies = [spot for spot, pack in zip(PACK_SPOTS, room["packs"]) if pack["ready"]]
    if not supplies and distance > 290:
        supplies = [position(item) for item in room["items"] if item["parked"] and
                    (item["kind"] == "armor" and not bot["shield"] or
                     item["kind"] in BOT_WEAPONS and item["kind"] not in bot["kit"])]
    goal = min(supplies, key=lambda spot: math.dist(pos,spot), default=None)
    if goal and math.dist(pos,goal) > (1050 if bot["hp"] <= 55 else 480):
        goal = None
    if goal is None and target is None and enemies:
        goal = position(enemies[0])
    if goal is None and not enemies:
        goal = (WORLD_W/2, WORLD_H/2)
    if goal is None:
        bot["path"] = []
    elif not bot["path"] or math.dist(bot["path"][-1], goal) > 85:
        bot["path"] = navigation.route(pos,goal)


def move_bot(room, bot, dt, now):
    x,y = pos = position(bot)
    path, target = bot["path"], bot.get("target")
    bot["dodge"] = bot["dodge_until"] > now
    while path and math.dist(pos,path[0]) < 15:
        path.pop(0)
    if path and not bot["dodge"]:
        angle = math.atan2(path[0][1]-y,path[0][0]-x)
    elif target:
        dx,dy = target["x"]-x,target["y"]-y
        radial = 0 if bot["dodge"] else clamp((math.hypot(dx,dy)-290)/115,-1,1)
        angle = math.atan2(dy,dx) + math.atan2(.82*bot["strafe"],radial)
    else:
        return
    speed = 740 if bot["dodge"] else 310
    if room["ult"] == bot["id"] and not bot["dodge"]:
        speed *= 1.45
    for offset in (0,.62,-.62,1.35,-1.35):
        nx = x + math.cos(angle+offset)*speed*dt
        ny = y + math.sin(angle+offset)*speed*dt
        if not navigation.clear(pos,(nx,ny)):
            continue
        if any(other is not bot and other["alive"] and math.dist((nx,ny),position(other)) < 39
               and math.dist(pos,position(other)) >= math.dist((nx,ny),position(other))
               for other in room["players"].values()):
            continue
        bot["x"],bot["y"] = nx,ny
        if not target:
            bot["a"] = angle+offset
        return
    bot["path"] = []
    bot["strafe"] *= -1


def fire_bot(room, bot, now):
    target = bot.get("target")
    if not target or target["hp"] <= 0 or bot["dodge"]:
        return
    weapon = bot["armed"]
    speed, life, radius, damage, gap = BOT_WEAPONS[weapon]
    x,y = position(bot)
    dx,dy = target["x"]-x,target["y"]-y
    lead = min(.55, math.hypot(dx,dy)/speed)*.77
    angle = math.atan2(dy+target.get("vy",0)*lead,dx+target.get("vx",0)*lead)
    bot["a"] = angle = angle+bot["aim_error"]
    if now < bot["fire_at"] or not clear_shot(room, (x,y),position(target)):
        return
    bot["fire_at"] = now + gap*(.45 if room["ult"] == bot["id"] else 1)
    muzzle = 70 if weapon == "sniper" else 46
    x,y = x+math.cos(angle)*muzzle,y+math.sin(angle)*muzzle
    broadcast(room, {"t":"shot","id":bot["id"],"x":round(x),"y":round(y),"a":angle,"w":weapon})
    for spread in ((-.17,0,.17) if weapon == "shell" else (0,)):
        room["bot_shots"].append(dict(owner=bot["id"], x=x, y=y, radius=radius,
            vx=math.cos(angle+spread)*speed, vy=math.sin(angle+spread)*speed,
            damage=damage, life=life, pierce=weapon=="sniper"))


def advance_bot_shot(room, shot, dt, now):
    owner = room["players"].get(shot["owner"])
    if not owner:
        return False
    dt = min(dt,shot["life"])
    shot["life"] -= dt
    steps = math.ceil(math.hypot(shot["vx"],shot["vy"])*dt/12)
    r = shot["radius"]
    for _ in range(steps):
        shot["x"] += shot["vx"]*dt/steps
        shot["y"] += shot["vy"]*dt/steps
        x,y = position(shot)
        if not shot["pierce"] and point_blocked(x,y,r):
            return False
        for clown in room["clowns"]:
            if clown["hp"] > 0 and math.dist((x,y),position(clown)) <= 26+r:
                clown["hp"] = 0
                room["scores"][owner["id"]] += 1
                return False
        for p in room["players"].values():
            if p is owner or not p["alive"] or p["dodge"]:
                continue
            if math.dist((x,y),position(p)) <= RADIUS+r:
                if now >= p["safe"]:
                    hurt_player(room,p,owner,shot["damage"])
                return False
    return shot["life"] > 0


def tick_bots(room, dt, now):
    room["smoke"] = [cloud for cloud in room["smoke"] if cloud[2] > now]
    if not any(p.get("bot") for p in room["players"].values()):
        return
    players = room["players"].values()
    for p in players:
        x,y = p.get("previous", position(p))
        p["previous"] = position(p)
        for axis, delta in (("vx",p["x"]-x),("vy",p["y"]-y)):
            p[axis] = .55*p.get(axis,0)+.45*clamp(delta/max(dt,.001),-330,330)
    for bot in players:
        if not bot.get("bot"):
            continue
        if not bot["alive"]:
            if now < bot["respawn_at"]:
                continue
            x,y = pick_spawn(room)
            bot.update(x=x,y=y,hp=100,alive=True,safe=now+SAFE_TIME,path=[],think=0,
                       target=None,fire_at=now+.45,dodge_until=0)
        if now >= bot["think"]:
            plan_bot(room,bot,now)
        move_bot(room,bot,dt,now)
        for i, spot in enumerate(PACK_SPOTS):
            if bot["hp"] < 88 and room["packs"][i]["ready"] and math.dist(position(bot),spot)<42:
                on_pack(room,bot,{"i":i})
        for item in room["items"]:
            if item["parked"] and math.dist(position(bot),position(item)) < 48 and (
                    (item["kind"] in BOT_WEAPONS and item["kind"] not in bot["kit"]) or
                    (item["kind"] == "armor" and bot["shield"] < SHIELD_HP)):
                on_take(room,bot,item)
        fire_bot(room,bot,now)
    room["bot_shots"] = [s for s in room["bot_shots"] if advance_bot_shot(room,s,dt,now)]


def begin_match(room, mode, now):
    room["place"] = "arena"
    room["phase"] = "play"
    room["mode"] = mode
    room["bot_shots"] = []
    room["smoke"] = []
    fill_bots(room, now)
    room["started"] = now
    room["hunt"] = -1
    room["clowns"] = []
    room["scores"] = {pid: 0 for pid in room["players"]}
    room["ult"] = ""
    room["ult_until"] = 0.0
    room["items"] = make_items(room)
    room["ctf_score"] = {"teal": 0, "coral": 0}
    room["flags"] = fresh_flags()
    room["result"] = None
    room["starting"] = False
    players = list(room["players"].values())
    for i, p in enumerate(players):
        p["guard_ready"] = p["guard_until"] = 0
        p.update(parry_until=0, counter_until=0, combo=0, combo_until=0)
        p["beach_shots"] = {}
        p["team"] = ("teal" if i % 2 == 0 else "coral") if mode == "ctf" else ""
        spots = TEAM_SPAWNS[p["team"]] if mode == "ctf" else SPAWNS
        spot = spots[i % len(spots)]
        p["x"], p["y"] = spot
        p["hp"] = 100
        p["alive"] = True
        p["shield"] = 0
        p["kit"] = {}
        p["frags"] = 0
        p["deaths"] = 0
        p["streak"] = 0
        p["surf_until"] = 0.0
        p["surf_used"] = False
    broadcast(room, snap_of(room))


def end_match(room, now):
    if room.get("phase") == "result":
        return
    # Freeze all four scores and costumes before removing the bots.
    standings = sorted(room["players"].values(), key=lambda p: (-p["frags"], p["deaths"]))
    title = standings[0]["name"] if standings else ""
    if room.get("mode") == "ctf":
        teal, coral = room["ctf_score"]["teal"], room["ctf_score"]["coral"]
        title = "OAVGJORT" if teal == coral else ("TURKOS" if teal > coral else "KORALL")
    room["result"] = {
        "title": title,
        "rows": [dict(id=p["id"], name=p["name"], look=p["look"], frags=p["frags"],
                      deaths=p["deaths"], clowns=room["scores"].get(p["id"], 0))
                 for p in standings],
    }
    for pid, p in list(room["players"].items()):
        if p.get("bot"):
            remove_bot(room, pid)
    room["phase"] = "result"
    room["place"] = "hub"
    room["pending"] = set(room["players"])
    room["ult"] = ""
    room["ult_until"] = 0
    room["clowns"] = []
    room["items"] = []
    for i, p in enumerate(room["players"].values()):
        # Clear both the map buttons and the front edge of the sofas.
        spot = ((728, 412), (832, 412), (612, 412), (948, 412))[i]
        p.update(dodge=False, knife=False, laser=False, streak=0, counter_until=0)
        p["x"], p["y"] = spot
        p["hp"] = 100
        p["alive"] = True
        p["shield"] = 0
        p["kit"] = {}
        p["team"] = ""
        p["surf_until"] = 0.0
    broadcast(room, snap_of(room))


def update_match(room, dt, now):
    if room.get("place") != "arena":
        if room.get("phase") == "result" and not room["pending"]:
            room["phase"] = "hub"
            room["mode"] = ""
        if now >= room.get("next_snap", 0):
            room["next_snap"] = now + 0.2
            broadcast(room, snap_of(room))
        return
    if room.get("mode") == "ctf":
        tick_flags(room, now)
        if max(room["ctf_score"].values() or [0]) >= 3:
            end_match(room, now)
            return
    elapsed = now - room["started"]
    if elapsed >= MATCH_LEN:
        end_match(room, now)
        return
    hunt = active_hunt(elapsed) if room.get("mode") == "dm" else -1
    room["phase"] = "alarm" if hunt >= 0 else "play"
    prev = room.get("hunt", -1)
    if hunt != prev:
        if prev >= 0:
            award_ult(room, now)
        if hunt >= 0:
            spawn_clowns(room)
            room["clown_at"] = now + 0.45
        room["hunt"] = hunt
    elif hunt >= 0:
        move_clowns(room, dt, now)
        alive = [c for c in room["clowns"] if c["hp"] > 0]
        room["clowns"] = alive
        if now >= room.get("clown_at", 0) and len(alive) < CLOWN_CAP:
            spawn_clown(room)
            room["clown_at"] = now + 0.45
    if room.get("ult") and now > room.get("ult_until", 0):
        room["ult"] = ""
    tick_items(room, now)
    if room["mode"] == "dm":
        tick_bots(room, dt, now)
    for player in room["players"].values():
        note_hist(player, now)
    if now >= room.get("next_snap", 0):
        room["next_snap"] = now + 0.2
        broadcast(room, snap_of(room))


async def on_mode(room, player, msg):
    if room.get("phase") != "hub" or room.get("place") == "arena":
        return
    mode = str(msg.get("mode") or "")
    if mode != "dm" or room.get("starting"):
        return
    map_id = msg.get("map", "beach")
    if not isinstance(map_id, str) or map_id not in MAP_BUTTONS:
        return
    x, y = MAP_BUTTONS[map_id]
    if math.hypot(player["x"] - x, player["y"] - y) > 160:
        return
    room["map"] = map_id
    room["starting"] = True
    begin_match(room, "dm", time.monotonic())


async def on_use(room, player, msg):
    if room.get("place") != "arena" or room.get("mode") != "ctf" or not player["alive"]:
        return
    team = player.get("team") or ""
    if team not in ("teal", "coral"):
        return
    now = time.monotonic()
    flags = room["flags"]
    carried = next(((name, flag) for name, flag in flags.items() if flag.get("carrier") == player["id"]), None)
    home = FLAG_HOME[team]
    if carried and math.hypot(player["x"] - home[0], player["y"] - home[1]) < 90:
        if flags[team]["state"] != "home":
            enqueue(player, {"t": "notice", "text": "Din flagga måste vara hemma"})
            return
        room["ctf_score"][team] += 1
        for name, flag in flags.items():
            flag["state"] = "home"
            flag["carrier"] = ""
            flag["x"], flag["y"] = FLAG_HOME[name]
        broadcast(room, snap_of(room))
        if room["ctf_score"][team] >= 3:
            end_match(room, now)
        return
    for name, flag in flags.items():
        if math.hypot(player["x"] - flag["x"], player["y"] - flag["y"]) > 74:
            continue
        if flag["state"] == "home" and name != team:
            flag["state"] = "carried"
            flag["carrier"] = player["id"]
            for other in room["players"].values():
                if other.get("team") == name:
                    enqueue(other, {"t": "notice", "text": "VÅR FLAGGA ÄR TAGEN!"})
            broadcast(room, snap_of(room))
            return
        if flag["state"] == "dropped":
            if name == team:
                flag["state"] = "home"
                flag["carrier"] = ""
                flag["x"], flag["y"] = FLAG_HOME[name]
            else:
                flag["state"] = "carried"
                flag["carrier"] = player["id"]
            broadcast(room, snap_of(room))
            return


async def on_smoke(room, player, msg):
    if room.get("place") != "arena" or not player["alive"]:
        return
    now = time.monotonic()
    if now < player.get("smoke_ready", 0):
        return
    player["smoke_ready"] = now + 60
    room.setdefault("smoke", []).append((player["x"], player["y"], now+4))
    broadcast(room, {"t": "smoke", "x": round(player["x"]), "y": round(player["y"]), "id": player["id"]}, skip=player["id"])


async def world_tick():
    last = time.monotonic()
    while True:
        await asyncio.sleep(0.05)
        now = time.monotonic()
        dt = min(0.1, now - last)
        last = now
        for room in list(rooms.values()):
            if room["players"]:
                update_match(room, dt, now)


def on_pack(room, player, msg):
    try:
        index = int(msg.get("i"))
    except (TypeError, ValueError):
        return
    if index < 0 or index >= len(room["packs"]):
        return
    pack = room["packs"][index]
    dist = math.hypot(PACK_SPOTS[index][0] - player["x"], PACK_SPOTS[index][1] - player["y"])
    cap = max_hp(room, player)
    if not player["alive"] or not pack["ready"] or player["hp"] >= cap or dist > 90:
        enqueue(player, {"t": "packno", "i": index, "ready": pack["ready"]})
        return
    before = player["hp"]
    player["hp"] = min(cap, player["hp"] + HEAL)
    pack["ready"] = False
    pack["timer"] = PACK_WAIT
    broadcast(room, {"t": "healed", "id": player["id"], "hp": player["hp"], "i": index, "gain": player["hp"] - before})


async def on_coin(room, player, msg):
    if room.get("phase") == "podium" or not player["alive"]:
        return
    cid = str(msg.get("id") or "")
    coin = next((c for c in room.get("coins") or [] if c["id"] == cid), None)
    if not coin or coin["holder"]:
        return
    if math.hypot(coin["x"] - player["x"], coin["y"] - player["y"]) > 70:
        return
    coin["holder"] = player["id"]
    player["hp"] = min(max_hp(room, player), player["hp"] + 10)
    broadcast(room, snap_of(room))


async def on_say(room, player, msg):
    text = clean_chat(msg.get("text"))
    if not text:
        return
    now = time.monotonic()
    if now - player.get("last_say", 0) < 0.35:
        return
    player["last_say"] = now
    row = {"name": player["name"], "text": text}
    log = room.setdefault("chat", [])
    log.append(row)
    del log[:-8]
    broadcast(room, {"t": "say", "id": player["id"], "name": row["name"], "text": row["text"]})


async def on_spawn(room, player, msg):
    if player["alive"] and player["hp"] > 0:
        return
    x = num(msg.get("x"), player["x"])
    y = num(msg.get("y"), player["y"])
    spot, dist = nearest_spawn(x, y)
    if dist > 140:
        spot = pick_spawn(room)
    player["x"], player["y"] = spot
    player["hp"] = 100
    player["alive"] = True
    player["dodge"] = False
    player["knife"] = False
    player["safe"] = time.monotonic() + SAFE_TIME
    enqueue(player, {"t": "spawned", "x": spot[0], "y": spot[1]})
    broadcast(room, snap_of(room))


def restart_lobby(room):
    # Keep each live WebSocket and its outbound queue, but discard round state.
    humans = [p for p in room["players"].values() if not p.get("bot")]
    bot_limit = room["bot_limit"]
    room.clear()
    room.update(fresh_room())
    room["bot_limit"] = bot_limit
    for i, old in enumerate(humans):
        pid = old["id"]
        player = new_player(room, pid, old["name"], HUB_SPAWNS[i])
        player.update(look=old["look"], writer=old["writer"], queue=old["queue"],
                      pump=old["pump"], resetting=True)
        old.clear()
        old.update(player)
        room["players"][pid] = old
    broadcast(room, {**snap_of(room), "t": "lobby_reset"})


CONSOLE_COMMANDS = {"lobby": restart_lobby}


def console_message(room, player, msg):
    name = msg.get("command")
    if name in ("bot0", "bot1", "bot2", "bot3"):
        limit = room["bot_limit"] = int(name[-1])
        if room["place"] == "arena" and room["mode"] == "dm":
            fill_bots(room, time.monotonic())
            broadcast(room, snap_of(room))
            count = sum(bool(p.get("bot")) for p in room["players"].values())
            text = f"Antal bottar i matchen: {count}."
            if count < limit:
                text += f" Max {limit} när fler platser blir lediga."
        else:
            text = f"Nästa match får upp till {limit} bottar."
        enqueue(player, {"t": "console", "text": text})
        return
    command = CONSOLE_COMMANDS.get(name) if isinstance(name, str) else None
    if command is None:
        enqueue(player, {"t": "console", "text": "Okänt kommando."})
        return
    command(room)
    enqueue(player, {"t": "console", "text": "Lobbyn har startats om för alla."})


async def handle_message(session, writer, host, raw):
    try:
        msg = json.loads(raw)
    except json.JSONDecodeError:
        return
    if not isinstance(msg, dict):
        return
    kind = msg.get("t")
    if kind == "hello":
        await on_hello(session, writer, msg, host)
        return
    code = session["room"]
    player = rooms.get(code, {}).get("players", {}).get(session["id"]) if code else None
    if not player:
        return
    room = rooms[code]
    # Ignore arena updates already in transit when the lobby was reset.
    if player.get("resetting"):
        if kind == "lobby_ready":
            player["resetting"] = False
        return
    if kind == "console_command":
        console_message(room, player, msg)
        return
    if kind == "continue":
        room["pending"].discard(player["id"])
        return
    if player["id"] in room["pending"]:
        return
    if kind == "dance" and room["place"] == "hub":
        now = time.monotonic()
        if now >= player.get("dance_ready", 0):
            player["dance_ready"] = now + 2
            broadcast(room, {"t":"dance", "id":player["id"]})
    elif kind == "state":
        await on_state(room, player, msg)
    elif kind == "guard":
        now = time.monotonic()
        if room.get("place") == "arena" and player["alive"] and now >= player.get("guard_ready", 0):
            player["guard_until"] = now + .45
            player["parry_until"] = now + PARRY_WINDOW
            player["guard_ready"] = now + 8
            broadcast(room, {"t": "guard", "id": player["id"]})
    elif kind == "shoot":
        await on_shoot(room, player, msg)
    elif kind == "hit":
        await on_hit(room, player, msg)
    elif kind == "pack":
        on_pack(room, player, msg)
    elif kind == "spawn":
        await on_spawn(room, player, msg)
    elif kind == "boom":
        await on_boom(room, player, msg)
    elif kind == "nova":
        await on_nova(room, player, msg)
    elif kind == "shield":
        await on_shield(room, player, msg)
    elif kind == "take":
        on_take(room, player, msg)
    elif kind == "say":
        await on_say(room, player, msg)
    elif kind == "coin":
        if COINS_ON:
            await on_coin(room, player, msg)
    elif kind == "mode":
        await on_mode(room, player, msg)
    elif kind == "use":
        await on_use(room, player, msg)
    elif kind == "smoke":
        await on_smoke(room, player, msg)


async def read_headers(reader):
    data = b""
    while b"\r\n\r\n" not in data and len(data) < 65536:
        chunk = await reader.read(1024)
        if not chunk:
            break
        data += chunk
    head, _, rest = data.partition(b"\r\n\r\n")
    return head.decode("latin1", "replace"), rest


def header_map(text):
    lines = text.split("\r\n")
    request = lines[0] if lines else ""
    headers = {}
    for line in lines[1:]:
        if ":" in line:
            key, value = line.split(":", 1)
            headers[key.strip().lower()] = value.strip()
    return request, headers


async def read_frame(reader, buf):
    async def take(n):
        while len(buf) < n:
            chunk = await reader.read(max(4096, n - len(buf)))
            if not chunk:
                raise ConnectionError
            buf.extend(chunk)
        out = bytes(buf[:n])
        del buf[:n]
        return out

    first = await take(2)
    opcode = first[0] & 0x0F
    masked = (first[1] & 0x80) != 0
    length = first[1] & 0x7F
    if length == 126:
        length = struct.unpack("!H", await take(2))[0]
    elif length == 127:
        length = struct.unpack("!Q", await take(8))[0]
    if length > 16384:
        raise ConnectionError
    mask = await take(4) if masked else b""
    payload = await take(length) if length else b""
    if masked:
        payload = bytes(byte ^ mask[i % 4] for i, byte in enumerate(payload))
    return opcode, payload


async def websocket(reader, writer, headers, rest):
    key = headers.get("sec-websocket-key", "")
    if not key:
        writer.close()
        return
    accept = base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()
    writer.write((
        "HTTP/1.1 101 Switching Protocols\r\n"
        "Upgrade: websocket\r\n"
        "Connection: Upgrade\r\n"
        f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
    ).encode())
    await writer.drain()
    sock = writer.get_extra_info("socket")
    if sock is not None:
        sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
    session = {"id": None, "room": None}
    buf = bytearray(rest)
    host = headers.get("host", "")
    try:
        while True:
            opcode, payload = await read_frame(reader, buf)
            if opcode == 8:
                break
            if opcode == 9:
                writer.write(bytes((0x8A, len(payload))) + payload)
                await writer.drain()
                continue
            if opcode == 1:
                await handle_message(session, writer, host, payload.decode("utf-8", "replace"))
    except (ConnectionError, OSError, asyncio.IncompleteReadError, RuntimeError):
        pass
    finally:
        if session["room"] and session["id"]:
            await remove_player(session["room"], session["id"])
        writer.close()
        try:
            await writer.wait_closed()
        except (ConnectionError, OSError, RuntimeError):
            pass


def safe_file(url_path):
    raw = unquote(url_path.split("?", 1)[0])
    if raw in ("", "/"):
        raw = "/index.html"
    target = (ROOT / raw.lstrip("/")).resolve()
    if not target.is_relative_to(ROOT) or not target.is_file():
        return None
    if target.suffix.lower() not in TYPES:
        return None
    return target


async def serve_static(writer, url_path):
    if url_path.split("?", 1)[0] == "/whoami":
        origin = share_origin()
        body = json.dumps({
            "ip": PUBLIC_IP,
            "port": PORT,
            "url": origin + "/",
            "open": PORT_OPEN,
        }).encode()
        head = (
            "HTTP/1.1 200 OK\r\n"
            "Content-Type: application/json; charset=utf-8\r\n"
            "Cache-Control: no-store\r\n"
            f"Content-Length: {len(body)}\r\n"
            "Connection: close\r\n\r\n"
        ).encode()
        writer.write(head + body)
        await writer.drain()
        return
    target = safe_file(url_path)
    if target is None:
        body = b"404"
        writer.write(b"HTTP/1.1 404 Not Found\r\nContent-Length: 3\r\nConnection: close\r\n\r\n" + body)
        await writer.drain()
        return
    body = target.read_bytes()
    kind = TYPES[target.suffix.lower()]
    head = (
        "HTTP/1.1 200 OK\r\n"
        f"Content-Type: {kind}\r\n"
        "Cache-Control: no-cache\r\n"
        f"Content-Length: {len(body)}\r\n"
        "Connection: close\r\n\r\n"
    ).encode()
    writer.write(head + body)
    await writer.drain()


async def handle(reader, writer):
    try:
        head, rest = await read_headers(reader)
        if not head:
            writer.close()
            return
        request, headers = header_map(head)
        parts = request.split(" ")
        if len(parts) < 2:
            writer.close()
            return
        method, path = parts[0], parts[1]
        upgrade = headers.get("upgrade", "").lower()
        if upgrade == "websocket" and path.split("?", 1)[0] == "/ws":
            await websocket(reader, writer, headers, rest)
            return
        if method == "GET":
            await serve_static(writer, path)
        else:
            writer.write(b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            await writer.drain()
        writer.close()
        await writer.wait_closed()
    except (ConnectionError, OSError, asyncio.IncompleteReadError, RuntimeError):
        try:
            writer.close()
        except (ConnectionError, OSError, RuntimeError):
            pass


async def main():
    global PUBLIC_IP, LAN_IP, PORT_OPEN
    egress = lan_ip()
    LAN_IP = home_lan()
    looked_up = await asyncio.to_thread(fetch_public_ip)
    # A VPN exit is not this computer. A normal router address is, once the port is open.
    PUBLIC_IP = looked_up if looked_up and (looked_up in set(interface_ips()) or egress == LAN_IP) else ""
    PORT_OPEN = await asyncio.to_thread(open_router_port, PORT, LAN_IP)
    server = await asyncio.start_server(handle, "0.0.0.0", PORT)
    origin = share_origin()
    print(f"Lyssnar på 0.0.0.0:{PORT}", flush=True)
    print(f"Din adress: {origin}/", flush=True)
    if PORT_OPEN:
        print(f"Port {PORT} är öppen mot din ip.", flush=True)
    elif PUBLIC_IP and PUBLIC_IP not in set(interface_ips()):
        print(f"Vidarebefordra TCP {PORT} till {LAN_IP} om {PUBLIC_IP} inte svarar.", flush=True)
    asyncio.create_task(ensure_packs())
    asyncio.create_task(world_tick())
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
