"""Game room server. Serves the files and connects browsers over WebSocket.

Use python server.py --local for loopback multiplayer with local accounts.
Use python server.py --tunnel for a separate, guest-only HTTPS tunnel origin.
Use python server.py --hosted for the dedicated dreadwake.cloud origin.
"""

import asyncio
import gzip
import logging
import os
import re
import zlib
from functools import lru_cache
import heroes, harbor, combat
from matchmaking import Matchmaker
from ship_layout import (CABIN, DECK, SHIP, SHIP_PLANES, SHIP_BASES, CAPTAINS_VAULT,
                         CABIN_COVER, DECK_COVER, DECK_NO_HOOK)
import sys
import accounts, secrets, sqlite3
import home_host
import base64
import hashlib
import json
import math
import random
import socket
import struct
import subprocess
import game_clock as time
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from navigation import Navigation
from locomotion import PLAYER, BOT, TUNING, steer
from urllib.parse import unquote, urljoin

LOCAL_ONLY = __name__ == "__main__" and "--local" in sys.argv
HOSTED = __name__ == "__main__" and "--hosted" in sys.argv
TUNNEL = HOSTED or (__name__ == "__main__" and "--tunnel" in sys.argv)
if (LOCAL_ONLY and TUNNEL) or (HOSTED and "--tunnel" in sys.argv):
    raise SystemExit("Choose one of --local, --tunnel or --hosted.")
PORT = home_host.PORT if HOSTED else 8735 if TUNNEL else 8734
HERO_PROTOCOL = 74
ROOT = Path(__file__).resolve().parent
GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
LOOKS = ("jarl","rift","wick","ember","king","rogue","siren","shadowgem","monk")
SPAWNS = ((420, 330), (2020, 1014), (2020, 330), (420, 1014), (1220, 152), (1220, 1192), (320, 672), (2120, 672))
PACK_SPOTS = ((322, 148), (2118, 1196), (2118, 148), (322, 1196))
HUB_CODE = "02"
MODEL_CODE = "model"
MATCH_SIZE = 4
BLUE_BERTH = ((615,170),(786,246),(615,246),(786,170))
TEAM_SPAWNS = {"blue": BLUE_BERTH, "red": tuple((2800-x,1344-y) for x,y in BLUE_BERTH)}

def in_vault(x,y):
    return min(x,FORT_WIDTH-x)<=474 and 390<=y<=954

CTF_SLOW_TIME = 1.8

def vault_crossing(p,old,now):
    crossed_mid = (old[0] < FORT_WIDTH/2) != (p["x"] < FORT_WIDTH/2)
    if crossed_mid or in_vault(*old)!=in_vault(p["x"],p["y"]):
        p["tide_until"]=now+CTF_SLOW_TIME


FLAG_HOME = {"blue": (224, 672), "red": (2576, 672)}
WORLD_W, WORLD_H, WALL, RADIUS = 2440, 1344, 48, 20
INNER_X, INNER_R = 220, 2220
HUB_W, HUB_H = 4320, 1340
MAP_BUTTONS = {"riviera": (2300, 324)}
HUB_PORTAL = (MAP_BUTTONS["riviera"][0]-94, MAP_BUTTONS["riviera"][1]-32, 188, 64)
COINS_ON = False
HUB_SEATS=[(s["x"]+s["w"]/2+(15*s["turn"] if s["turn"] else offset),
            s["y"]+s["h"]/2+(offset if s["turn"] else 15*s["faceY"]))
           for s in CABIN["sofas"] for offset in ([-79,0,79] if s.get("places")==3 else [0])]
# The front of the chart table, centred on the lounge carpet. Fill the
# adjoining spaces from the centre out, keeping the doorway clear.
_table_x,_table_y,_table_w,_table_h,_=CABIN["tables"][0]
HUB_SPAWNS=tuple((_table_x+_table_w//2+dx,_table_y+_table_h+138+dy)
                 for dy in (0,85,170) for dx in (0,-100,100,-200,200,-300,300))
DECK_SPAWNS=tuple(map(tuple,DECK["spawns"]))
SHIP_LEFT=min(x for x,y,nx,ny in SHIP_PLANES)
SHIP_RIGHT=max(x for x,y,nx,ny in SHIP_PLANES)
SHIP_TOP=min(y for x,y,nx,ny in SHIP_PLANES)
SHIP_BOTTOM=max(y for x,y,nx,ny in SHIP_PLANES)


def off_ship(x,y,r):
    if 1030+r<=x<=4320-r and r<=y<=1340-r:return False
    return any((x-u)*nx+(y-v)*ny<r-1e-6 for u,v,nx,ny in SHIP_PLANES)


def ship_contact(x,y,r):
    return off_ship(x,y,r) or any((x-u)**2+(y-v)**2<(s+r)**2 for u,v,s in SHIP_BASES)


GUN_DAMAGE = 34
COMBO_TIME = 3
HEAL = 40
PACK_WAIT = 8.0
GUN_REACH = 1920
KNIFE_REACH = 190
SAFE_TIME = 1.15
MATCH_LEN = 300
STORM_DURATION = 40
BOUNTY_SHIELD = 25
PODIUM_LEN = 8
ULT_TIME = 8
AMMO = {"fire": 1, "shield": 1}
# Damage per projectile, minimum interval, range tolerance, flight time, volley size.
BEACH_GUNS = {
    "arc": (58, .54, 1140, 1.32, 1),
    "coconut": (54, .69, 950, 1.24, 1),
    "ball": (36, .44, 1280, 1.65, 1),
    "starfish": (13, .105, 690, .55, 1),
    "shell": (16, .62, 1160, 1.0, 5),
    "bubble": (28, .34, 660, 1.05, 1),
}
GUNS = ("sniper", "grenade", "board", "laser", "ak", *BEACH_GUNS)
POWER_WAIT = 7.0
MAX_LEVEL = 15
UNLOCKS = {3: "shell", 8: "ak", 12: "arc", 15: "sniper"}
SHIELD_HP = 50
LASER_REACH = 430
LASER_DAMAGE = 13
AK_DAMAGE = 15
VOID_GAP = 1.35
VOID_DAMAGE = 150
FIRE_RELOAD = 1.7
FIRE_DAMAGE = 35
KNIFE_GAP = 1.0
READY, FREEZE, INTRO = 3, 5, 4.286
BITE_RANGE = 86
RESPAWN_DELAY = 0.5
CHASE_IMMUNITY = 2
MONSTER_SPEED, MONSTER_SIZE = BOT["chaseScale"], 1.3
FUSE, THROW_SPEED, BOMB_CD, BOMB_DAMAGE = 1.5, 710, 10, 100
WALL_TIME, WALL_CD = 3, 6
REVEAL, OUTRO = 1.65, 2.25
PLAY_WINDOW = 18.0
FINALS = ("score","highlight","freeze", "reveal", "versus", "chase", "triumph", "outro")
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
    (472, 660, 96, 24),
    (1872, 660, 96, 24),
    (1158, 342, 124, 48),
    (1158, 954, 124, 48),
)
PLATS = (
    ('p0', 'deck', 598, 220, 244, 160, 'both'),
    ('p1', 'deck', 1598, 964, 244, 160, 'both'),
    ('p2', 'deck', 1598, 220, 244, 160, 'both'),
    ('p3', 'deck', 598, 964, 244, 160, 'both'),
)
LAGOONS = (
    (740, 672, 88, 52),
    (1700, 672, 88, 52),
)
PALMS = ()  # Pool flags are decorative.

def plateau_boxes(plats=PLATS,escape=False,*,lip=28,gap=110):
    boxes = []
    for _iid, _kind, x, y, w, h, ramp in plats:
        gx = x + (w - gap) / 2

        def add(ax, ay, aw, ah):
            if aw > 2 and ah > 2:
                boxes.append((ax, ay, aw, ah))

        for edge in (x,x+w-lip):
            if escape:
                for base in (y,y+h-36):add(edge,base,lip,36)
            else:add(edge,y,lip,h)
        add(x, y, gx - x, lip)
        add(gx + gap, y, x + w - (gx + gap), lip)
        add(x, y + h - lip, gx - x, lip)
        add(gx + gap, y + h - lip, x + w - (gx + gap), lip)
    return boxes


def wall_boxes(width=WORLD_W):
    t = WALL
    return (
        (0, 0, width, t),
        (0, WORLD_H - t, width, t),
        (0, 0, t, WORLD_H),
        (width - t, 0, t, WORLD_H),
    )


PORT_MODES = (*harbor.ISLANDS,"trial")
# The timed Trial is part of Hero Challenge, not a standalone lobby option.
MODES = ("harbor","deck","hero","model")
# Combat rules are also exercised by the archived arena simulations.
HERO_MODES = (*PORT_MODES,"deck","dm","dm2","pit")
HALL=json.loads(Path(__file__).with_name("js").joinpath("grand-hall.js").read_text(encoding="utf8").split("=",1)[1].strip().rstrip(";"))
HALL_W,HALL_H=HALL["width"],HALL["height"]
PIT=json.loads(Path(__file__).with_name("js").joinpath("pit.js").read_text(encoding="utf8").split("=",1)[1].strip().rstrip(";"))

def outside_pit(x,y,r):
    cx,cy,rx,ry=PIT["rim"]
    return ((x-cx)/(rx-r))**2+((y-cy)/(ry-r))**2>1

WIDE = ("ctf", "hill")
FORT_WIDTH = 2800
FORT_PACKS = tuple((x if x<1220 else x+FORT_WIDTH-WORLD_W,y) for x,y in PACK_SPOTS)

HILL_PACKS = FORT_PACKS+((1400,982),)
HILL_NORTH = FORT_PACKS+((1400,362),)
def pack_spots(room):
    if room["mode"] in (*PORT_MODES,"dm2","deck","pit"):return ()
    if room["mode"]=="hill":return HILL_NORTH if room.get("north_pack") else HILL_PACKS
    return DM_PACKS if room["mode"]=="dm" else FORT_PACKS if room["mode"] in WIDE else PACK_SPOTS

def arena_x(room):
    if room["mode"]=="deck":return SHIP_LEFT
    return DM_X if room["mode"]=="dm" else 0

def arena_width(room):
    if port:=room.get("portgame"):
        if port.boarded:return harbor.TRIAL["width"]
        return port.chart.size
    if room["mode"] in harbor.ISLANDS:return harbor.ISLANDS[room["mode"]].size
    if room["mode"]=="trial":return harbor.TRIAL["width"]
    if room["mode"]=="pit":return PIT["width"]
    if room["mode"]=="deck":return SHIP_RIGHT-SHIP_LEFT
    if room["mode"]=="dm2":return HALL_W
    if room['mode']=='dm':return DM_W
    return FORT_WIDTH if room["mode"] in WIDE else WORLD_W

HILL_START = ((470,390),(2330,954),(2330,390),(470,954))
HUNT_START = ((1220,672),(480,890),(1960,890),(1220,210))
SLAM_RADIUS = 290
HILL_RADIUS = 226
HILL_CORE = 94

def crown_rush(room, now):
    if room["mode"]!="hill" or room["phase"]!="play" or room.get("overtime") or now>=room["deadline"]:
        return 0
    left=30-(now-room["started"])%30
    return left if left<=6 else 0

def hill_gain(room,leader,now,dt):
    bonus=crown_rush(room,now) and math.dist(position(leader),(1400,672))<=HILL_CORE
    return dt*2 if bonus else dt


HILL_TARGET = 45

def mirrored(*pieces):
    return [(u,v,w,h) for x,y,w,h in pieces for u in (x,FORT_WIDTH-x-w)
            for v in (y,WORLD_H-y-h)]

COVER = {
    "ctf": mirrored(
        (940,48,140,130),
        (940,394,140,166),
        (438,404,36,166),
        (246,390,116,32),
        (130,515,58,40),
        (553,343,210,32),
        (628,521,51,86),
        (1158,365,136,35),
        (1230,529,40,67),
        (765,438,48,80),
        (1300,160,50,53)),
    "hill": mirrored(
        (758,227,166,210),
        (940,212,230,38),
        (940,250,38,215),
        (1080,415,56,56),
        (515,280,42,110),
        (590,558,105,38),
        (290,480,44,88),
        (1248,114,52,54)),
}
BLOCKERS = (*wall_boxes(), *CRATES, *plateau_boxes(escape=True))

# Extend Riviera around its centre, keeping weapons, hitboxes and lanes at 1:1 scale.
DM_X, DM_W, DM_H, DM_EDGE, DM_PAD = -203, 3292, WORLD_W, 231, 728
DM_CENTER=(WORLD_H//2+DM_PAD,DM_H//2)

# Ship artwork uses transverse, longitudinal coordinates. World +X points to the bow.
def deck_point(u,v):
    return v,DM_H-u

def deck_box(u,v,w,h):
    return v,DM_H-u-w,h,w

def outer_point(x,y):
    # Match Math.round in map.js, including negative stern coordinates.
    return tuple(math.floor(c+(v-c)*1.15+.5) for c,v in zip(DM_CENTER,(x,y)))

# Inner face of the port rail. Starboard is its mirror (see js/map.js).
DM_SIDE=((662,-155),(421,32),(231,434),(231,2424),(275,2650),(477,2830),(820,2980),(1080,3041))
DM_PLANES=tuple((x,y,(u-x)/(v-y),math.hypot(u-x,v-y)/(v-y))
                for (x,y),(u,v) in zip(DM_SIDE,DM_SIDE[1:]) if x!=u)

def outside_hull(x,y,r):
    x,y=DM_H-y,x
    margin=min(x,DM_H-x)
    if margin<DM_EDGE+r or y<DM_X+WALL+r or y>DM_X+DM_W-WALL-r:return True
    if DM_SIDE[2][1]+r<y<DM_SIDE[3][1]-r:return False
    return any(margin<a+(y-b)*slope+r*scale-1e-6 for a,b,slope,scale in DM_PLANES)

DM_SPAWNS=tuple(outer_point(*p) for p in ((780,1900),(2020,540),(2020,1900),(780,540),(940,1220),
           (1860,1220),(1400,1860),(1400,580),(305,1220),(2460,1220)))
DM_PACKS=DM_HEALS=((32,1220),(2859,1220),(1400,415),(1400,2025),
                   (190,470),(2610,470),(190,1970),(2610,1970))

def dm_corners(*boxes):
    return tuple(deck_box(u,v,w,h) for x,y,w,h in boxes for u in (x,WORLD_W-x-w) for v in (y,WORLD_H+2*DM_PAD-y-h))

DM_TIMBER = dm_corners((1030,1234,80,32))
# Oriented boxes store centre, dimensions and a precomputed unit direction.
DM_HOOK_WALLS=tuple((x,y,192,24,math.cos(math.radians(a)),math.sin(math.radians(a)))
                    for x,y,a in ((180,1220,90),(2706,1220,90),(1400,566,0),(1400,1874,0),
                                  (280,560,-45),(2520,560,45),(280,1880,45),(2520,1880,-45)))
CARGO=tuple((x-30,y-30,60,60) for x,y in (
    (480,445),(1199,358),(2320,445),(480,1995),(1613,2100),(2320,1995)))
CARGO_HP = 90
# Mirrored pairs leave the centre open and a route around either end.
DM_BASTIONS=tuple((x,y,w,48,math.cos(math.radians(a)),math.sin(math.radians(a)))
                  for sx in (-1,1) for sy in (-1,1) for x,y,w,a in (
                      (1400+sx*356,1220+sy*414,216,-sx*sy*49),
                      (1400+sx*1080,1220+sy*320,224,sx*sy*32)))
DM_LANDING=(296,240,36,208)  # width, height, rail, stair opening in js/map.js
DM_PLATS=((700,800,True),(2100,800,True),(700,1640,True),(2100,1640,True))
DM_CENTERS=[(x,y) for x,y,_ in DM_PLATS]

def platform_walls():
    width,height,lip,gap=DM_LANDING
    local=plateau_boxes((("","deck",-width//2,-height//2,width,height,"both"),),lip=lip,gap=gap)
    for cx,cy,vertical in DM_PLATS:
        for x,y,w,h in local:
            if vertical:
                yield cx+x,cy+y,w,h
            else:
                yield cx-y-h,cy+x,h,w

DM_FIXED = ((DM_X,0,DM_W,DM_EDGE),(DM_X,DM_H-DM_EDGE,DM_W,DM_EDGE),
            (DM_X,0,WALL,DM_H),(DM_X+DM_W-WALL,0,WALL,DM_H),
            *DM_TIMBER,*DM_HOOK_WALLS,*DM_BASTIONS,*platform_walls())

def arena_height(room):
    if port:=room.get("portgame"):
        return harbor.TRIAL["height"] if port.boarded else port.chart.size
    if room["mode"]=="trial":return harbor.TRIAL["height"]
    if room["mode"]=="pit":return PIT["height"]
    if room["mode"]=="deck":return SHIP_BOTTOM-SHIP_TOP
    if room["mode"]=="dm2":return HALL_H
    if room["mode"] in harbor.ISLANDS:return harbor.ISLANDS[room["mode"]].size
    return DM_H if room["mode"]=="dm" else WORLD_H

def spawns(room):
    if room["mode"]=="trial":return harbor.TRIAL_SPAWNS
    if room["mode"]=="pit":return PIT["spawns"]
    if room["mode"]=="deck":return DECK_SPAWNS
    if room["mode"]=="dm2":return HALL["spawns"]
    return DM_SPAWNS if room["mode"]=="dm" else SPAWNS

def horizontal_limits(mode):
    if mode=="trial":return 0,harbor.TRIAL["width"]
    if mode=="pit":return 0,PIT["width"]
    if mode=="deck":return SHIP_LEFT,SHIP_RIGHT
    if mode=="dm2":return WALL,HALL_W-WALL
    if mode in harbor.ISLANDS:return 0,harbor.ISLANDS[mode].size
    if mode=="dm":
        return DM_X+WALL,DM_X+DM_W-WALL
    return (WALL,FORT_WIDTH-WALL) if mode in WIDE else (INNER_X,INNER_R)



def circle_hits(x, y, r, box):
    if len(box)==6:
        cx,cy,bw,bh,c,s=box
        dx,dy=x-cx,y-cy
        x,y=dx*c+dy*s,dy*c-dx*s
        if abs(x)>bw/2+r or abs(y)>bh/2+r:return False
        bx,by=-bw/2,-bh/2
    else:
        bx, by, bw, bh = box
    cx = min(max(x, bx), bx + bw)
    cy = min(max(y, by), by + bh)
    dx = x - cx
    dy = y - cy
    return dx * dx + dy * dy < r * r


FIELDS = {mode: (*wall_boxes(FORT_WIDTH), *pieces) for mode,pieces in COVER.items()}

FIELDS["deck"]=DECK_COVER
FIELDS["pit"]=tuple((x,y,w,h,math.cos(math.radians(a)),math.sin(math.radians(a)))
                    for x,y,a,w,h in PIT["walls"])
FIELDS["dm"]=DM_FIXED+CARGO
FIELDS["dm2"]=((0,0,HALL_W,WALL),(0,HALL_H-WALL,HALL_W,WALL),
               (0,0,WALL,HALL_H),(HALL_W-WALL,0,WALL,HALL_H),
               HALL["kraken"],*HALL["walls"],*HALL["sofas"],*HALL["tables"],*HALL["trees"])

def blockers(room):
    return room.get("deck") or FIELDS.get(room["mode"],BLOCKERS)

def room_blocked(room,x,y,r):
    if port:=room.get("portgame"):
        return port.nav.blocked(x,y,r)
    if room["mode"]=="pit" and outside_pit(x,y,r):return True
    if room["mode"]=="deck" and ship_contact(x,y,r):return True
    if room["mode"]=="dm" and outside_hull(x,y,r):return True
    return any(circle_hits(x,y,r,b) for b in blockers(room))

def refresh_deck(room):
    room["deck"]=DM_FIXED+tuple(b for i,b in enumerate(CARGO) if room["cargo"][i])

def break_cover(room,i,damage,now):
    if not room["cargo"][i]:
        return
    room["cargo"][i]=max(0,room["cargo"][i]-damage)
    if not room["cargo"][i]:
        room["repairs"][i]=now+15
        refresh_deck(room)
        if room.get("battle") and room["mode"]=="dm":
            x,y,w,h=CARGO[i]
            lifesteal=random.random()<.10
            room["battle"].coins.append(dict(x=x+w//2,y=y+h//2,at=now,expires=now+15,
                                             drain=lifesteal,crate=i))

def collect_doubloons(room,now):
    drops=room["doubloons"]
    for i,(x,y,expiry) in list(drops.items()):
        if now>=expiry:
            del drops[i]
            continue
        candidates=[p for p in room["players"].values() if p["alive"] and math.dist(position(p),(x,y))<=43]
        if candidates:
            p=min(candidates,key=lambda q:math.dist(position(q),(x,y)))
            p.update(drain_end=now+15,drain_credit=0)
            del drops[i]
            broadcast(room,dict(t="doubloon",id=p["id"],x=x,y=y))


def repair_deck(room,now):
    for i,at in list(room["repairs"].items()):
        if now<at or any(p["alive"] and circle_hits(*position(p),30,CARGO[i]) for p in room["players"].values()):
            continue
        del room["repairs"][i]
        room["cargo"][i]=CARGO_HP
        refresh_deck(room)

def point_blocked(x, y, r=16, mode="monster"):
    if mode=="pit" and outside_pit(x,y,r):return True
    if mode=="deck" and ship_contact(x,y,r):return True
    if mode=="dm" and outside_hull(x,y,r):return True
    return any(circle_hits(x, y, r, box) for box in FIELDS.get(mode,BLOCKERS))


def plat_point(index):
    _iid, _kind, x, y, w, h, _ramp = PLATS[index]
    return x + w / 2, y + h / 2


# Paired supply runs. The Crown Hall itself has no level pickups.
SUPPLIES = {
    "ctf": [(x,y) for x in (520,2280) for y in (275,1069)]
           +[(x,y) for x in (1010,1790) for y in (282,1062)]
           +[(846,672),(1954,672),(1400,440),(1400,904),(1400,672)],
    "hill": [(x,y) for a,b in ((400,330),(695,197),(860,526),(1110,134))
             for x in (a,2800-a) for y in (b,1344-b)]+[(616,672),(2184,672)]
}

def make_items(room):
    room["drop_seq"] = 0
    if room["mode"] in SUPPLIES:
        return [dict(id=f"i{i}",kind="power",x=x,y=y,until=0.0,holder="")
                for i,(x,y) in enumerate(SUPPLIES[room["mode"]])]
    items = []
    for i in range(len(PLATS)):
        x,y = DM_CENTERS[i] if room["mode"]=="dm" else plat_point(i)
        items.append(dict(id=f"i{i}", kind="power", x=x, y=y, until=0.0, holder=""))
    cx,cy = DM_CENTER if room["mode"]=="dm" else (arena_width(room)/2,arena_height(room)/2)
    items.append(dict(id="center", kind="power", x=cx, y=cy, until=0.0, holder=""))
    return items


def level_weapon(level):
    return next((gun for rank,gun in reversed(UNLOCKS.items()) if rank<=level), "pistol")


def set_level(player, level):
    if player.get("hero_key"):
        player.update(level=level,armed=heroes.KITS[player["look"]][1],kit={})
        return
    player["level"] = level
    player["kit"] = {gun: 1 for rank, gun in UNLOCKS.items() if rank <= level}
    player["armed"] = level_weapon(level)


def in_lagoon(x, y, r=0,mode="monster"):
    if mode in ("dm","dm2","deck","pit"):return False
    for lx, ly, rx, ry in LAGOONS:
        dx = (x - lx) / (rx+r*.65)
        dy = (y - ly) / (ry+r*.65)
        if dx * dx + dy * dy < 1:
            return True
    return False


def in_palm(x, y, r=12):
    return any(math.hypot(x - px, y - py) < pr + r for px, py, pr in PALMS)


TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".woff2": "font/woff2",
    ".css": "text/css; charset=utf-8",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".webp": "image/webp",
    ".bin": "application/octet-stream",
    ".json": "application/json",
}

rooms = {}
active_sessions = {}
bot_roster = {}
visits = None
menu_players = {}
ffa = Matchmaker(MATCH_SIZE)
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
    if HOSTED:
        return "https://" + home_host.DOMAIN
    host = (host_header or "").strip()
    lowered = host.lower()
    local = lowered.startswith("localhost") or lowered.startswith("127.0.0.1") or lowered.startswith("[::1]")
    if host and not local:
        return ("https://" if TUNNEL else "http://") + host
    # Only advertise an address this computer actually owns. A VPN exit IP
    # accepts the lookup but does not forward players back here.
    if PUBLIC_IP:
        return f"http://{PUBLIC_IP}:{PORT}"
    if LAN_IP and LAN_IP != "127.0.0.1":
        return f"http://{LAN_IP}:{PORT}"
    return f"http://127.0.0.1:{PORT}"


def clean_name(raw):
    name = " ".join(str(raw or "").split())
    return name[:16] or "Player"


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



def new_id(room):
    while True:
        pid = "p" + "".join(random.choice(ALPH.lower()) for _ in range(4))
        if pid not in room["players"]:
            return pid


def pick_spawn(room):
    best = spawns(room)[0]
    best_score = -1.0
    living = [p for p in room["players"].values() if p["alive"]]
    for spot in spawns(room):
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
    if player.get("hero_key"):return heroes.cap(player)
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


# Only the combat clock slows. Transport, score and replay deadlines use real time.
def combat_time(room,real=None):
    if real is None:real=time.monotonic()
    if room["phase"]!="play":return real
    if port:=room.get("portgame"):return port.clock(real)
    if room.get("overtime"):return real-2.25
    return real-.75*clamp(real-room["deadline"],0,3)

def storm_tick(room,now):
    if room["mode"] in (*PORT_MODES,"dm2","deck","pit"):return
    remaining=room["deadline"]-now
    duration=75 if room["mode"]=="dm" else STORM_DURATION
    start=150 if room["mode"]=="dm" else (180 if remaining>duration else duration)
    age=start-remaining
    if room["overtime"] or room["started"]+start>room["deadline"] or not 0<=age<duration:
        room["weather"]=None
        return
    if not room.get("weather") or room.get("storm_start")!=start:
        room["storm_start"]=start
        room.update(slams=[],next_wave=5,paths=[])
        # Sweep separate lanes with different phases, leaving room to dodge.
        for i in range(3):
            room["paths"].append((random.uniform(.26,.74),random.random()*math.tau))
    slams=room["slams"]
    if room["next_wave"]<=age<duration-4:
        room["next_wave"]=age+2.35
        targets=[p for p in room["players"].values() if p["alive"] and now>=p.get("vortex_safe",0)]
        for p in random.sample(targets,min(2,len(targets))):
            a=random.random()*math.tau
            x,y=round(p["x"]+40*math.cos(a)),round(p["y"]+40*math.sin(a))
            if not walkable(x,y,room["mode"]):x,y=map(round,position(p))
            if all(math.hypot(x-u,y-v)>200 for u,v,*_ in slams):
                slams.append([x,y,age+1.25,False])
    room["slams"]=slams=[s for s in slams if age-s[2]<1.05]
    lo,hi=horizontal_limits(room["mode"])
    vortices=[]
    if age>=4.5:
        for i,(base,phase) in enumerate(room["paths"]):
            x=round(lo+(hi-lo)*(.18+.32*i+.105*math.sin(age*.65+phase)))
            y=round(arena_height(room)*(base+.16*math.cos(age*.78+phase)))
            vortices.append([x,y])
    room["weather"]=[round(age,3),[[x,y,round(at,3)] for x,y,at,_ in slams],vortices,duration]
    def vulnerable(p):
        return p["alive"] and not p["dodge"] and not heroes.shadowstep(p,now) and now>=max(p["safe"],p["wall_end"],p.get("stun_end",0))
    for slam in slams:
        x,y,at,done=slam
        if done or age<at:continue
        slam[3]=True
        for p in room["players"].values():
            if vulnerable(p) and math.hypot(p["x"]-x,p["y"]-y)<93:
                if room["mode"]!="hill":
                    p["brine"]=now+(CTF_SLOW_TIME if room["mode"]=="ctf" else 1.6)
                hurt_player(room,p,None,12,source="kraken")
    if 6.5<=age<duration-3:
        for p in room["players"].values():
            if not vulnerable(p) or combat.stun_immune(p,now) or now<max(p.get("vortex_safe",0),p.get("hook_until",0)):continue
            if any(math.hypot(p["x"]-x,p["y"]-y)<41 for x,y in vortices):
                end=combat.stun(p,now,combat.CC["maxStun"])
                p.update(pull=None,vortex_end=end,vortex_safe=now+6,dodge=False,rope=None)



def score_profile(p):
    # A disconnected player's stand-in never inherits their account.
    return p.get("bot_account",{}) if p.get("bot") else p.get("session",{})


def public_player(room, p, ult=False):
    now=combat_time(room)
    def left(p,key):return round(max(0,p.get(key,0)-now),3)
    return {
        **({**{k:left(p,k) for k in ("tired","slam","slam_at","scan_at","vision","haste","ward","charge","fury")},
            "energy":round(p["energy"],1),"lives":p["lives"],"cap":p["cap"],"recharges":p["recharges"]}
            if room["phase"] in ("chase","triumph") else {}),
        "id": p["id"],
        "name": p["name"],
        "look": p["look"],
        "skin": selected_skin(p),
        "hero":heroes.public(p,now),
        **({"party":sorted(p["party"])} if room["phase"]=="hub" and p.get("party") else {}),
        "ack":p.get("state_ack",0),
        "armed": p.get("armed", "pistol"),
        "rating": score_profile(p).get("rating"),
        "level": p["level"],
        "special":p.get("special"),"specialCd":left(p,"skill_at"),"active":left(p,"active"),
        "drain":left(p,"drain_end") if room["phase"]=="play" else 0,
        "tide":left(p,"tide_until") if room["mode"]=="ctf" else 0,
        "boost":left(p,"boost_end"),"boostCd":left(p,"boost_at"),
        "rope":p.get("rope"),
        "seat":p.get("seat") if room["phase"]=="hub" else None,
        "brine":left(p,"brine"),"stun":left(p,"stun_end"),
        "root":left(p,"root"),"gold":p.get("gold",False),
        "wall": left(p,"wall_end"), "wallCd": left(p,"wall_ready"),
        "bombCd": left(p,"bomb_ready"), "safe": left(p,"safe"),
        "x": p["x"] if room.get("portgame") else round(p["x"]),
        "y": p["y"] if room.get("portgame") else round(p["y"]),
        "a": round(p["a"], 3),
        "hp": p["hp"],
        "eaten": not p["alive"] and room["phase"] in ("chase","triumph","outro"),
        "life":p.get("life",0),
        "frags": p["frags"],
        "bounties": p["bounties"],
        "powerups": p.get("wallet",0), "objective":round(p.get("objective",0),2),
        "deaths": p["deaths"],
        "streak": p["streak"],
        "nemeses": [pid for pid,n in p.get("losses",{}).items() if n>=3] if room["mode"]=="dm" and room["phase"]=="play" else [],
        "dodge": 1 if p["dodge"] else 0,
        "knife": 1 if p["knife"] else 0,
        "laser": 1 if p.get("laser") else 0,
        "kit": p.get("kit") or {},
        "shield": int(p.get("shield") or 0),
        "coins": held_coins(room, p["id"]) if COINS_ON else 0,
        "team": p.get("team") or "",
        "surf": round(max(0.0, p.get("surf_until", 0) - combat_time(room)), 2),
        "ult": 1 if ult else 0,
    }


def public_packs(room):
    rows=[{"ready": pack["ready"], "timer": round(max(0.0, pack["timer"]), 2)} for pack in room["packs"]]
    if room["mode"]=="hill" and len(rows)==5:
        rows[4]["y"]=pack_spots(room)[4][1]
    return rows


def public_items(room, now):
    rows = []
    for item in room["items"]:
        wait = max(0.0, item.get("until", 0) - now)
        rows.append({
            "id": item["id"],
            "kind": item["kind"],
            "expires": round(max(0, item.get("expires", 0) - now), 2),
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


def bounty_target(room):
    if room["phase"] in FINALS or room["place"] != "arena" or room["mode"] != "dm":
        return ""
    ranked = sorted(room["players"].values(), key=lambda p: -p["frags"])
    if len(ranked) < 2 or ranked[0]["frags"] == ranked[1]["frags"]:
        return ""
    return ranked[0]["id"] if ranked[0]["alive"] else ""


def vault_open(room):
    p=room["players"].get(room.get("vault_user"))
    return bool(p and p["alive"] and circle_hits(*position(p),130,CAPTAINS_VAULT))


def match_blob(room):
    real=time.monotonic()
    now=combat_time(room,real)
    elapsed = 0 if room.get("place") != "arena" else now - room["started"]
    phase = room.get("phase") or "hub"
    port=room["portgame"].snapshot(real) if room.get("portgame") else None
    if port and phase=="score" and room["locked"].get("test"):
        # Stop any active summoning or music without switching the underlying map.
        port.update(phase="victory",locked=True,winner=room["locked"]["winners"][0])
    ult_id = room.get("ult") or ""
    ult_left = max(0.0, room.get("ult_until", 0) - now) if ult_id else 0.0
    podium = []
    if phase == "podium":
        ranked = sorted(room["players"].values(), key=lambda p: (-p["frags"], p["deaths"]))
        podium = [{"name": p["name"], "frags": p["frags"]} for p in ranked[:3]]
    return {
        "e": round(elapsed, 3),
        "port":port,
        **({"loading":room["loading"],"loaded":sorted(room["loaded"]),"progress":room["load_progress"]} if room.get("loading") else {}),
        "layout":room["portgame"].layout() if room.get("portgame") and phase=="ready" else None,
        "rush":round(crown_rush(room,now),2) if phase=="play" else 0,
        "practiceClock":round(now-room["started"],3) if phase=="hub" else None,
        **({"vaultOpen":True} if phase=="hub" and vault_open(room) else {}),
        "proposal":room.get("proposal",""),"control":room.get("control",""),
        "invite":round(max(0,room.get("invite",0)-real),3),"ready":list(room.get("ready",())),
        "remaining":round(max(0,room.get("deadline",0)-real),3),
        "slow":round(clamp(real-room["deadline"],0,3),3) if phase=="play" and not room.get("overtime") and not room.get("portgame") else 0,
        "weather":room.get("weather") if phase=="play" else None,
        "score":room.get("locked") if phase=="score" else None,
        "treasure":{k:v for k,v in room["treasure"].items() if k!="until"} if phase=="play" and room.get("treasure") else None,
        "overtime": room.get("overtime",False) and phase=="play",
        "selected": room.get("monster","") if phase=="reveal" else "",
        "monster": room.get("monster","") if phase in ("versus","chase","triumph","outro") else "",
        "scale":MONSTER_SIZE, "speed":MONSTER_SPEED*(1.22 if phase=="chase" and room["players"].get(room.get("monster"),{}).get("hunting") else 1),
        "supplies":hunt_items(room,now) if phase=="chase" else [],
        "bombs": [dict(owner=g["owner"],x=g["x"],y=g["y"],vx=g["vx"],vy=g["vy"],life=g["end"]-g["updated"]) for g in room.get("bombs",[])],
        "bounty": bounty_target(room),
        "phase": phase,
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
        "doubloons":[[x,y,round(end-now,2)] for x,y,end in room.get("doubloons",{}).values()] if phase=="play" else [],
        "cargo":room.get("cargo") if room["mode"]=="dm" else None,
        "ctf": room.get("ctf_score") or {"blue": 0, "red": 0},
    }


def snap_of(room):
    ult_id = room.get("ult") or ""
    now = combat_time(room)
    ult_on = bool(ult_id) and now < room.get("ult_until", 0)
    return {
        "t": "snap",
        "tick": tick_stats["tick"],
        "battle":room["battle"].snapshot() if room.get("battle") and room["phase"] in ("hub","play","ready") else None,
        "players": [public_player(room, p, ult_on and p["id"] == ult_id) for p in room["players"].values()],
        "packs": public_packs(room),
        "match": match_blob(room),
    }


def encode_frame(text):
    return encode_payload(text.encode("utf-8"))


def encode_payload(payload, first=0x81):
    n = len(payload)
    if n < 126:
        header = bytes((first, n))
    elif n < 65536:
        header = bytes((first, 126)) + struct.pack("!H", n)
    else:
        header = bytes((first, 127)) + struct.pack("!Q", n)
    return header + payload


async def send_json(writer, obj):
    writer.write(encode_frame(json.dumps(obj, separators=(",", ":"))))
    await writer.drain()


class Outbox(asyncio.Queue):
    """Coalesce consecutive snapshots without crossing reliable events."""
    LIMIT = 4 * 1024 * 1024
    def __init__(self, *, deflate=False):
        super().__init__(maxsize=512)
        self.bytes = 0
        self.overloaded = False
        self.pending = None
        self.compressor = zlib.compressobj(2, zlib.DEFLATED, 15, 6) if deflate else None

    def send(self, raw, snapshot):
        if self.overloaded:
            return
        replace = snapshot and self.pending is not None
        size = self.bytes + len(raw) - (len(self.pending[0]) if replace else 0)
        if size > self.LIMIT or (not replace and self.full()):
            self.overloaded = True
            raise asyncio.QueueFull
        self.bytes = size
        if replace:
            self.pending[0] = raw
            return
        entry = [raw, snapshot]
        self.pending = entry if snapshot else None
        self.put_nowait(entry)

    def get_nowait(self):
        entry = super().get_nowait()
        if entry is self.pending:
            self.pending = None
        raw, snapshot = entry
        self.bytes -= len(raw)
        # Compress after coalescing so the stream only references delivered frames.
        # Keep credentials, resume tokens and reliable events out of the stream.
        if self.compressor and snapshot and len(raw) >= 512:
            header = 10 if raw[1] == 127 else 4
            # Flush each JSON line immediately. Binary frames survive proxies
            # that strip WebSocket compression extensions.
            data = self.compressor.compress(raw[header:] + b"\n")
            return encode_payload(data + self.compressor.flush(zlib.Z_SYNC_FLUSH), 0x82)
        return raw


def enqueue(player, obj, snapshot=False):
    raw = obj if isinstance(obj, (bytes, bytearray)) else encode_frame(json.dumps(obj, separators=(",", ":")))
    queue = player.get("queue")
    if queue is None:
        return
    if isinstance(queue, Outbox):
        try:
            queue.send(raw, snapshot)
        except asyncio.QueueFull:
            # Interrupt this stalled stream only. Rejoin using a complete
            # snapshot, never splice reliable combat events out of the stream.
            if writer := player.get("writer"):
                writer.transport.abort()
    else:
        queue.put_nowait(raw)


def broadcast(room, obj, skip=None):
    if not room.get("portgame") and room.get("phase") in ("play","chase") and obj.get("t") in PLAY_EVENTS:
        save_moment(room,combat_time(room),obj)
    raw = encode_frame(json.dumps(obj, separators=(",", ":")))
    for pid, player in list(room["players"].items()):
        if pid == skip:
            continue
        # Never coalesce the only copy of the immutable Campaign layout.
        enqueue(player, raw, obj.get("t") == "snap" and not obj.get("match",{}).get("layout"))


async def pump(player):
    queue,writer = player["queue"],player["writer"]
    try:
        while True:
            raw = await queue.get()
            writer.write(raw)
            if writer.transport.get_write_buffer_size():
                async with asyncio.timeout(10):
                    await writer.drain()
            else:
                await writer.drain()
            queue.task_done()
    except TimeoutError:
        writer.transport.abort()
    except (ConnectionError, OSError, RuntimeError, asyncio.CancelledError):
        if player.get("writer") is not writer:
            return  # The authenticated connection returned to the main menu.
        try:
            writer.close()
        except (ConnectionError, OSError, RuntimeError):
            pass


def fresh_flags():
    return {
        team: {"state": "home", "x": FLAG_HOME[team][0], "y": FLAG_HOME[team][1], "carrier": "", "drop": 0.0}
        for team in ("blue", "red")
    }


def fresh_room():
    return {
        "players": {},
        "bot_limit": 3,
        "packs": [],  # begin_match supplies packs only for the selected PvP map.
        "started": time.monotonic(),
        "phase": "hub",
        "place": "hub",
        "mode": "",
        "map": "riviera",
        "ult": "",
        "ult_until": 0.0,
        "items": [],
        "coins": [],
        "next_snap": 0.0,
        "chat": [],
        "flags": fresh_flags(),
        "ctf_score": {"blue": 0, "red": 0},
        "result": None,
        "pending": set(),
        "starting": False,
    }


def room_members(room):
    # Loading captains own a connection but have no body in the simulation.
    return room["players"] | room["joining"] if room.get("joining") else room["players"]


async def remove_player(code, pid, keep_party=False):
    cancel_search(pid)
    room = rooms.get(code)
    if not room:
        return
    player=room_members(room).get(pid)
    if room.get("portgame") and room["phase"]=="play" and player and player.get("resume"):
        # Keep the same slot and identity. The session token never appears
        # in a public snapshot. The bot uses the same body, even mid-trial.
        player["pump"].cancel()
        player.update(queue=None,bot=True,absent=time.monotonic(),path=[],think=0,fire_at=0,
                      aim_error=0,strafe=1,dodge_ready=0,dodge_until=0)
        if room.get("loading"):
            room["loaded"].add(pid)
            room["load_progress"][pid]=100
        return
    if code==MODEL_CODE and player:
        if player.get("pump"):player["pump"].cancel()
        leave_party(player)
        remove_model_player(room,player)
        return
    player = room["players"].pop(pid, None)
    if player is None:
        return
    if not keep_party:
        leave_party(player)
    print(f"{player['name']} left {code}", flush=True)
    task = player.get("pump")
    if task:
        task.cancel()
    if room["phase"]=="chase" and pid!=room["monster"] and len(room["players"])>1:
        boss=room["players"].get(room["monster"])
        if boss and player.get("lives"):
            room["crew_size"]-=1
            cap=BOSS_HP[room["crew_size"]]
            boss.update(hp=math.ceil(boss["hp"]*cap/boss["cap"]),cap=cap)
    drop_flag(room,player,combat_time(room))
    forget_player(room, pid)
    if not any(not p.get("bot") for p in room["players"].values()):
        rooms.pop(code, None)
        print(f"Room {code} closed", flush=True)
        return
    drop_coins(room, player)
    release_items(room, pid)
    if room["phase"] not in FINALS:
        fill_bots(room, combat_time(room))
    broadcast(room, {"t": "left", "id": pid})
    broadcast(room, snap_of(room))


async def ensure_packs():
    while True:
        await asyncio.sleep(0.25)
        for room in list(rooms.values()):
            if room["mode"] in HERO_MODES:continue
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


def new_player(room, pid, name, spot, team="", look=None):
    used = {p["look"] for p in room["players"].values()}
    return {
        "id": pid,
        "name": name,
        "look": look or random.choice([key for key in LOOKS if key not in used] or LOOKS),
        "x": spot[0],
        "y": spot[1],
        "a": math.atan2(WORLD_H / 2 - spot[1], WORLD_W / 2 - spot[0]),
        "hp": 100,
        "level": 1,
        "frags": 0,
        "bounties": 0,
        "powerups": 0,
        "deaths": 0,
        "streak": 0,
        "dodge": False,
        "knife": False,
        "laser": False,
        "alive": True,
        "safe": time.monotonic() + SAFE_TIME,
        "last_knife": 0.0,
        "last_state": 0.0,
        "kit": {},
        "shield": 0,
        "team": team,
        "surf_until": 0.0,
        "surf_used": False,
        "wall_end": 0, "wall_ready": 0, "bomb_ready": 0,
        "nova_until": 0.0,
        "shot_ready": 0.0,
    }


def forget_player(room, pid):
    room["pending"].discard(pid)
    room.get("ready",set()).discard(pid)
    room.get("runs",{}).pop(pid,None)
    for other in room["players"].values():
        other.get("helpers",{}).pop(pid,None)
        other.get("losses",{}).pop(pid,None)
        if other.get("target") and other["target"]["id"] == pid:
            other.update(target=None, path=[], think=0)
    if room["ult"] == pid:
        room["ult"] = ""
    room["bot_shots"] = [s for s in room.get("bot_shots", []) if s["owner"] != pid]


def prepare_fighter(p):
    p.update(brine=0,stun_end=0,vortex_safe=0,gate_at=0)
    p.update(drain_end=0,tide_until=0,skill_at=0,active=0,gold=False,pull=None,root=0,wall_end=0,wall_ready=0,bomb_ready=0,safe=0,dodge=False,knife=False)
    p.update(damage=0,damageTaken=0,assists=0,helpers={},losses={},bestRun=0,combo=0, combo_until=0,blade_ready=0,orbit_ready=0,last_knife=0)
    p["pending_shots"] = {}
    p["shot_ready"] = 0


def detach_fighter(room, pid):
    p=room["players"][pid]
    if room.get("battle"):
        room["battle"].clear_attacks(p)
        p.update(alive=False,hp=0)
    if room.get("portgame"):
        room["portgame"].remove_player(pid)
        room.get("loaded",set()).discard(pid)
        room.get("load_progress",{}).pop(pid,None)
    drop_flag(room,p,combat_time(room))
    drop_coins(room,p)
    release_items(room, pid)
    room["players"].pop(pid)
    forget_player(room, pid)


def fill_bots(room, now):
    if room["phase"] in FINALS or room["place"] != "arena" or room["mode"]=="model":
        return
    bots = [pid for pid, p in room["players"].items() if p.get("bot") and not p.get("absent")]
    humans = len(room["players"]) - len(bots)
    target = min(MATCH_SIZE, humans + room["bot_limit"])
    while len(room["players"]) > target:
        detach_fighter(room, bots.pop())
    if len(room["players"])>=target:return
    names={p["name"].casefold() for p in room["players"].values()}
    profiles=[]
    if bot_roster and room["mode"] in ("hero","deck","trial"):
        busy={p["bot_account"]["user"] for r in rooms.values() for p in r["players"].values()
              if p.get("bot_account")}
        exclude=busy|names
        needed=target-len(room["players"])
        if len(bot_roster.keys()-exclude)<needed:
            for key,profile in accounts.bot_profiles(len(exclude)+needed).items():
                bot_roster.setdefault(key,profile)
        profiles=[profile for key,profile in bot_roster.items() if key not in exclude]
        random.shuffle(profiles)
    for i, name in enumerate(("Koko", "Fenris", "Mango")):
        if len(room["players"]) >= target:
            break
        pid = f"bot{i}"
        if pid in room["players"]:
            continue
        profile=profiles.pop() if profiles else None
        if profile:name=profile["account"]
        base=name
        suffix=2
        while name.casefold() in names:
            name=f"{base}{suffix}"
            suffix+=1
        names.add(name.casefold())
        bot = new_player(room, pid, name, (0,0) if room["mode"] in PORT_MODES else pick_spawn(room))
        if profile:bot["bot_account"]=profile
        bot.update(bot=True, think=0, fire_at=now+.65, strafe=random.choice((-1, 1)),
                   switch=now+1, path=[], dodge_until=0, dodge_ready=now+1, aim_error=0)
        if room["mode"]=="ctf":
            team=min(TEAM_SPAWNS,key=lambda t:sum(p["team"]==t for p in room["players"].values()))
            bot.update(team=team)
            bot["x"],bot["y"]=respawn_spot(room,bot)
        elif room["mode"]=="hill":
            bot["x"],bot["y"]=respawn_spot(room,bot)
        room["players"][pid] = bot
        prepare_fighter(bot)
        bot.update(objective=0)
        if room.get("portgame"):
            room["portgame"].add_player(bot)
            if room.get("loading"):
                room["loaded"].add(pid)
                room["load_progress"][pid]=100
        else:heroes.reset(bot)


def below_deck():
    if HUB_CODE not in rooms:
        rooms[HUB_CODE]=fresh_room()
    return rooms[HUB_CODE]


def hub_spawn(room):
    players=room["players"]
    for spot in HUB_SPAWNS:
        if all(math.dist(position(p),spot)>=80 for p in players.values()):
            return spot
    return HUB_SPAWNS[len(players)%len(HUB_SPAWNS)]


HERO_SKINS = {
    "monk": ("eclipse_monk",),
    "wick": ("obsidian_inferno", "void_emperor", "frost_tyrant"),
    "ember": ("inferna_void_emperor", "jade_dragon", "celestial_wrath"),
    "siren": ("abyssal_tide", "pearl_empress", "jade_current"),
    "rift": ("eclipse_fang", "celestial_bronze"),
    "rogue": ("suncoil",),
    "shadowgem": ("netherwing", "emerald_sovereign", "crimson_sovereign", "lime_sovereign",
                  "azure_sovereign", "violet_sovereign"),
}


def selected_skin(msg):
    look = msg.get("look")
    skin = msg.get("skin")
    return skin if isinstance(look,str) and skin in HERO_SKINS.get(look,()) else ""


def already_playing(session):
    return any((not q.get("bot") or q.get("absent")) and q["name"].casefold()==session["account"].casefold() and
               bool(q.get("session",{}).get("user"))==bool(session.get("user"))
               for r in rooms.values() for q in room_members(r).values())


def board(session, writer, msg, code, room, spot):
    pid=session.pop("menu_id",None) or secrets.token_hex(8)
    peer=menu_players.pop(pid,None)
    player=new_player(room,pid,session["account"],spot,look=msg["look"])
    player.update(session=session,special=msg.get("special","hand"),skin=selected_skin(msg),resume=secrets.token_urlsafe(32))
    if peer:
        player.update(queue=peer["queue"],pump=peer["pump"],writer=writer,party=peer.get("party"))
        # The pump checks this object on cancellation, including leave_lobby.
        peer.clear()
        peer.update(player)
        player=peer
    else:
        player.update(writer=writer, queue=Outbox(deflate=TUNNEL and msg.get("snapshots") == "zlib1"))
        player["pump"] = asyncio.create_task(pump(player))
    room["players"][pid] = player
    session.update(id=pid,room=code)
    return player


def welcome(player,room,host):
    origin = share_origin(host)
    enqueue(player, {
        "t": "welcome","resume":player["resume"],
        "heroProtocol": HERO_PROTOCOL,
        "id": player["id"],"party":sorted(player.get("party") or ()),
        "room": player["session"]["room"],
        "share": f"{origin}/",
        "players": [public_player(room, p) for p in room["players"].values()],
        "packs": public_packs(room),
        "place": room.get("place") or "hub",
        "mode": room.get("mode") or "",
        "map": room["map"],
        "phase": room.get("phase") or "hub",
        "chat": [{"name": row["name"], "text": row["text"]} for row in room.get("chat", [])],
    })


async def on_hello(session, writer, msg, host):
    if session["id"]:
        return
    if msg.get("heroProtocol")!=HERO_PROTOCOL:
        await send_json(writer,dict(t="error",msg="Game version changed. Reload this page before joining."))
        return
    name=session.get("account")
    special=msg.get("special")
    if not isinstance(msg.get("look"),str) or msg["look"] not in LOOKS or not name or not isinstance(special,str) or special not in SPECIALS:
        return
    if already_playing(session):
        await send_json(writer,dict(t="error",msg="Account already playing."))
        return
    code=HUB_CODE
    room=below_deck()
    cancel_search(session.get("menu_id"))
    player=board(session,writer,msg,code,room,hub_spawn(room))
    welcome(player,room,host)
    refresh_menu()
    broadcast(room, snap_of(room))
    print(f"{player['name']} joined Rogue Seas ({len(room['players'])} players)", flush=True)


def hall_portal(room,p,now):
    if heroes.stationary(p,now) or heroes.disoriented(p,now):return
    if room["mode"]!="dm2" or room["phase"]!="play" or room["place"]!="arena":return
    if not p["alive"] or p.get("caught") or p.get("pull"):return
    if any(p.get(key,0)>now for key in ("gate_at","root","stun_end","dash_end","hook_until","rift_busy")):return
    origin=position(p)
    for i,(gx,gy,_) in enumerate(HALL["gates"]):
        if math.hypot(gx-origin[0],gy-origin[1])>HALL["gateRadius"]:continue
        # The paired exit is always on the opposite wall. Leave space for a pursuit.
        x,y,_=HALL["gates"][i^1]
        for offset in (0,58,-58,110,-110):
            tx,ty=(x+offset,y) if i<2 else (x,y+offset)
            if room_blocked(room,tx,ty,RADIUS):continue
            if any(q is not p and q["alive"] and math.dist(position(q),(tx,ty))<2*RADIUS
                   for q in room["players"].values()):continue
            p.update(x=tx,y=ty,last_pos=(tx,ty),rope=None,travel=0,gate_at=now+HALL["gateCooldown"])
            room["battle"].emit("hallGate",id=p["id"],x=origin[0],y=origin[1],tx=tx,ty=ty)
            return
        return


async def on_state(room, player, msg):
    if (port:=room.get("portgame")) and port.locked and port.phase!="gate":return
    now = time.monotonic()
    if now - player["last_state"] < 0.03:
        return
    elapsed=min(.2,now-player["last_state"])
    player["last_state"] = now
    if not player["alive"]:
        return
    now=combat_time(room,now)
    if player.get("root",0)>now or heroes.disoriented(player,now):return
    if player["look"]=="monk":
        action=player.get("monk",{}).get("cast")
        if action and action["slot"]=="s" and msg.get("monkMove") is True:
            heroes.monk.interrupt(room["battle"],player)
            action=None
        if player.get("monk_step",0)!=msg.get("legendStep",0) or (action and action["slot"]!="q"):return
    # Ignore stale movement in transit from before a server-driven leap or blink.
    if player["look"] in heroes.legends.HEROES:
        if player.get("legend_until",0)>now or player.get("legend_step",0)!=msg.get("legendStep",0):return
    if player["look"]=="rogue":
        if player.get("veil_step",0)!=msg.get("veilStep",0):return
        aims=msg.get("echoAim")
        if isinstance(aims,dict) and not player.get("veil_action"):
            for clone in player.get("doubles",()):
                clone["a"]=num(aims.get(str(clone["id"])),clone["a"])
    if heroes.channeling(player,now):
        player["beam_goal"]=num(msg.get("a"),player["beam_goal"])
        return
    if heroes.scoped(player,now):
        # Stationary casts still allow aim updates.
        player["a"]=num(msg.get("a"),player["a"])
        return
    old=position(player)
    if room.get("portgame") and (msg.get("voyage")!=room["portgame"].revision
                                 or msg.get("life",0)!=player.get("life",0)):
        return  # Movement sent before boarding or returning to shore.
    # Discard in-flight movement packets reporting the old side of the hall.
    if (room["mode"]=="dm2" and player.get("gate_at",0)>now and
        math.dist(old,(num(msg.get("x"),old[0]),num(msg.get("y"),old[1])))>900):return
    if room["phase"]=="chase" and msg.get("life")!=player["life"]:
        return  # Ignore stale movement in transit from a previous spawn.
    if room.get("place") == "hub":
        x,y=num(msg.get("x"),old[0]),num(msg.get("y"),old[1])
        # Sent positions are rounded to the closest unit. Leave that subpixel
        # tolerance for sliding against a curve without losing state updates.
        r=RADIUS-1
        if heroes.flying(player,now):
            blocked=off_ship(x,y,r)
        else:
            blocked=ship_contact(x,y,r) or any(circle_hits(x,y,r,b) for b in CABIN_COVER)
        if not blocked:
            player["x"],player["y"]=x,y
        # The vault is scenery. Only the case has a collision footprint.
        if room.get("vault_user")==player["id"] and not vault_open(room):
            room.pop("vault_user",None)
        if type(msg.get("useVault")) is bool and circle_hits(*position(player),95,CAPTAINS_VAULT):
            room["vault_user"]=player["id"] if msg["useVault"] else None
        seat=msg.get("seat")
        if type(seat) is int and 0<=seat<len(HUB_SEATS) and math.dist(position(player),HUB_SEATS[seat])<110 and not any(
                other is not player and other.get("seat")==seat for other in room["players"].values()):
            player["seat"]=seat
        else:
            player.pop("seat",None)
    else:
        left, right = (0,arena_width(room)) if room.get("portgame") else horizontal_limits(room["mode"])
        radius=RADIUS*(MONSTER_SIZE if player["id"]==room.get("monster") else 1)
        player["x"] = clamp(num(msg.get("x"), player["x"]), left + radius, right - radius)
        top,bottom=(SHIP_TOP,SHIP_BOTTOM) if room["mode"]=="deck" else (WALL,arena_height(room)-WALL)
        player["y"] = clamp(num(msg.get("y"), player["y"]), top + radius, bottom - radius)
    if room["phase"]=="play":
        # Token bucket absorbs packet jitter but only server-approved mobility
        # can exceed running speed for sustained movement.
        speed=(PLAYER["speed"]+PLAYER["validationMargin"])*heroes.movement(player,now)*(.63 if player.get("brine",0)>now else 1)
        if player.get("hook_until",0)>now:speed=heroes.hook_speed(player["level"])+20
        elif player.get("dash_end",0)>now:speed=BOT["dodge"]*1.18+PLAYER["validationMargin"]
        elif (port:=room.get("portgame")) and port.terrain and not port.boarded and not heroes.flying(player,now):
            speed*=port.nav.walk_factor(*old)
        budget=min(66+elapsed*speed,player.get("travel",66)+elapsed*speed)
        d=math.dist(old,position(player))
        if d>budget:
            player["x"]=old[0]+(player["x"]-old[0])*budget/d
            player["y"]=old[1]+(player["y"]-old[1])*budget/d
        player["travel"]=max(0,budget-d)
        if heroes.flying(player,now):
            if room.get("portgame"):
                player["x"],player["y"]=room["portgame"].nav.slide(old,position(player),flying=True)
            elif room["mode"]=="deck" and off_ship(*position(player),RADIUS):
                player["x"],player["y"]=old
            elif room["mode"]=="pit" and outside_pit(*position(player),RADIUS):
                player["x"],player["y"]=old
            elif room["mode"]=="dm" and outside_hull(*position(player),RADIUS):
                player["x"],player["y"]=old
        elif room.get("portgame"):
            if d:player["x"],player["y"]=room["portgame"].nav.slide(old,position(player))
        elif d>0 and not deck_clear(room,old,position(player),RADIUS-3):
            player["x"],player["y"]=old
    if room.get("battle") and room["battle"].magic.crossed(old,position(player),19):
        player["x"],player["y"]=old
        player["root"]=now+.09
    seq=msg.get("seq")
    if type(seq) is int and 0<seq<2**31:
        player["state_ack"]=seq
    if room["mode"]=="ctf" and room["phase"]=="play":vault_crossing(player,old,now)
    player["a"] = num(msg.get("a"), player["a"])
    if player["look"] in ("rift","monk"):
        # A dropped connection must not keep the primary firing.
        player["fang_hold"]=now+.2 if msg.get("fangHeld") is True else 0
    rope=msg.get("rope")
    if (room.get("place")=="hub" or room["mode"]=="deck") and isinstance(rope,list) and len(rope)==2:
        tip=[num(v) for v in rope]
        player["rope"]=None if off_ship(*tip,0) else tip
    else:
        player["rope"]=[clamp(num(v,0),0,HUB_W) for v in rope] if isinstance(rope,list) and len(rope)==2 else None
    if room["phase"]=="chase":
        player["dodge"] = player["id"]!=room["monster"] and bool(msg.get("dodge"))
        player["knife"]=player["laser"]=False
        return  # Finale snapshots go out once per server tick.
    player["dodge"]=now<player.get("dash_end",0)
    if room["phase"]=="play" and (port:=room.get("portgame")) and (port.terrain or position(player)!=old):
        port.cross_portal(player,now,previous=old)
    if not player["rope"]:player["hook_until"]=0


def release_items(room, pid):
    for item in room["items"]:
        if item["holder"] == pid:
            item["holder"] = ""
    holder = room["players"].get(pid)
    if holder is not None:
        holder["kit"] = {}


def rivalry(room,victim,attacker):
    if room["mode"]!="dm" or room["phase"]!="play":
        return ""
    # Pairwise, so fighting a third pirate cannot erase an outstanding rivalry.
    aid,vid=attacker["id"],victim["id"]
    revenge=attacker.setdefault("losses",{}).pop(vid,0)>=3
    losses=victim.setdefault("losses",{})
    losses[aid]=losses.get(aid,0)+1
    attacker["bestRun"]=max(attacker.get("bestRun",0),attacker["streak"])
    if not room.get("firstBlood"):
        room["firstBlood"]=True
        return "first"
    if revenge:return "revenge"
    return "nemesis" if losses[aid]==3 else ""


def kill_player(room, victim, attacker):
    if victim.get("god"):return ""
    if room.get("portgame"):
        port=room["portgame"]
        if not victim["alive"] or port.locked:return ""
        port.fallen(victim,combat_time(room),attacker)
        room["battle"].refund_hook(victim,combat_time(room))
    # Check the lead before applying the frag, including a kill that ties the score.
    if attacker and attacker is not victim and attacker["alive"] and bounty_target(room) == victim["id"]:
        attacker["bounties"] += 1
        bonus = min(BOUNTY_SHIELD, max(0, SHIELD_HP - attacker["shield"]))
        attacker["shield"] += bonus
        broadcast(room, {"t":"bounty", "id":attacker["id"], "bonus":bonus, "shield":attacker["shield"]})
    if room["mode"]=="dm" and room["phase"]=="play" and victim["level"]>=3 and room.get("battle"):
        now=combat_time(room)
        room["battle"].coins.append(dict(x=victim["x"],y=victim["y"],at=now,expires=now+8))
    if victim.get("hero_key") and room["mode"] in HERO_MODES:
        heroes.lose(victim)
        heroes.combat.clear_life(victim)
    victim.update(barrage=0,air=0,shadow=0,steps=0,ram=0,iron=0,heat=0,dance=0)
    if victim.get("timeline"):victim["timeline"].clear()
    victim.update(rewind=None,storm_end=0,brine=0,stun_end=0,vortex_safe=0,combo=0, combo_until=0,drain_end=0)
    lower_wall(victim,combat_time(room))
    victim.update(active=0,gold=False,pull=None,root=0)
    heroes.clear_darkness(victim)
    victim.update(alive=False,scope_end=0,rounds=0,wrath_end=0)
    if room.get("portgame") and room["portgame"].phase in ("last","sudden"):
        victim["respawn_at"]=0
    elif victim.get("bot") or room["mode"] in ("hill",*HERO_MODES):
        victim["respawn_at"] = combat_time(room) + (harbor.RESPAWN if room.get("portgame") else 5.0 if room["mode"]=="hill" else RESPAWN_DELAY)
    victim["hp"] = 0
    victim["deaths"] += 1
    victim["streak"] = 0
    victim["pending_shots"] = {}
    victim["kit"] = {}
    victim["shield"] = 0
    victim["surf_until"] = 0.0
    victim["surf_used"] = False
    drop_flag(room, victim, combat_time(room))
    drop_coins(room, victim)
    release_items(room, victim["id"])
    if attacker is not None and attacker is not victim:
        killer=score_profile(attacker).get("user")
        killed=score_profile(victim).get("user")
        if killer and killed:
            room["duels"].append((killer,killed))
        if port:=room.get("portgame"):
            port.record_kill(attacker["id"],victim["id"],time.monotonic())
        attacker["frags"] += 1
        if attacker.get("look")=="rift" and "cd" in attacker:
            attacker["cd"].pop("move",None)
        attacker["streak"] += 1
        now = combat_time(room)
        attacker["combo"] = attacker["combo"] + 1 if now < attacker.get("combo_until", 0) else 1
        attacker["combo_until"] = now + COMBO_TIME
        if room.get("mode") == "dm" and attacker["streak"] >= 7 and not attacker.get("surf_used"):
            attacker["surf_used"] = True
            attacker["surf_until"] = combat_time(room) + 10
        return rivalry(room,victim,attacker)


def absorb(victim, amount):
    shield = int(victim.get("shield") or 0)
    soaked = min(shield, max(0, int(amount)))
    victim["shield"] = shield - soaked
    left = max(0, int(amount) - soaked)
    victim["hp"] = max(0, victim["hp"] - left)
    return soaked


def allies(a,b):
    return a.get("team") and a["team"]==b.get("team")


# Compact immutable samples for a rolling window plus the current winning cut.
# Only public gameplay data is retained. Never copy a player/session object.
PLAY_EVENTS={"shot","hurt","special","blast","blade","deflect","arc","nova","loot","launch","wave","pulse_hit","supply","bite"}

def save_moment(room,now,event=None):
    if event:
        row=(now,event)
        key="events"
    else:
        actors={}
        for pid,p in room["players"].items():
            room["cast"][pid]=[p["name"],p["look"],p.get("special"),p.get("team"),heroes.cap(p)]
            if not p["alive"]:continue
            bits=sum(1<<i for i,v in enumerate((p["dodge"],p["knife"],False,  # Reserved replay bit.
                p.get("gold"),p["safe"]>now,p.get("active",0)>now,p.get("drain_end",0)>now)) if v)
            # Bits 7–8 store Tempest's form. Older recordings decode as white.
            if p["look"] in combat.STORM_MAGES:bits|=(p.get("tempest_form",1)-1)<<7
            actors[pid]=[round(p["x"]),round(p["y"]),round(p["a"],3),p["hp"],p["level"],
                         p.get("armed") or "pistol",bits,p.get("rope"),round(max(0,p["wall_end"]-now),2),p["deaths"]]
            if room["phase"]=="chase":
                actors[pid].extend((p["boost_end"]>now,p["tired"]>now,round(max(0,p["slam"]-now),2),p["ward"]>now))
            elif now<p.get("stun_end",0):
                actors[pid].extend((0,0,0,0,round(p["stun_end"]-now,3)))
        bombs=[[g["owner"],round(g["x"]),round(g["y"]),round(g["end"]-now,2),round(g["vx"]),round(g["vy"])] for g in room["bombs"]]
        items=[[round(i["x"]),round(i["y"]),round(max(0,i["until"]-now),1)] for i in room["items"]]
        chest=room.get("treasure")
        row=(now,actors,room["cargo"][:],bounty_target(room),bombs,items,
             {k:chest[k] for k in ("x","y","progress","owner")} if chest else None,
             public_flags(room,now) if room["mode"]=="ctf" else room["control"] if room["mode"]=="hill" else
             hunt_items(room,now) if room["phase"]=="chase" else None,room.get("weather"),room["battle"].snapshot() if room.get("battle") else None,
             room["portgame"].snapshot(now) if room.get("portgame") else None)
        key="history"
    rows=room[key]
    rows.append(row)
    while rows and rows[0][0]<now-PLAY_WINDOW-9:rows.pop(0)
    clip=room.get("clip")
    if clip and now<=clip["end"]:clip[key].append(row)


def record_highlight(room,killer,victim,weapon):
    now=combat_time(room)
    pid=killer["id"]
    save_moment(room,now)
    run=[r for r in room["runs"].get(pid,[]) if now-r[0]<=PLAY_WINDOW]
    if run and now-run[-1][0]>7:run=[]
    run.append((now,victim["id"],weapon))
    room["runs"][pid]=run
    span=now-run[0][0]
    start=run[0][0]-max(4.5,8.5-span)
    frames=[r for r in room["history"] if r[0]>=start]
    # Start on the featured life, even if a respawn falls in the lead-in.
    first=next((i for i,(_,actors,*_) in enumerate(frames)
                if pid in actors and actors[pid][9]==killer["deaths"]),0)
    frames=frames[first:]
    events=[r for r in room["events"] if r[0]>=frames[0][0]]
    # Reward a fast chain, different victims and setup moves near a finish.
    rapid=sum(b[0]-a[0]<=2.5 for a,b in zip(run,run[1:]))
    actions={k[2] for k in run if k[2] in ("blast","blade","golden","grenade")}
    for stamp,m in events:
        if m.get("id")==pid and m["t"] in ("special","deflect","blade") and any(0<=k[0]-stamp<=2.5 for k in run):
            if m.get("key")!="hand" or m.get("target"):
                actions.add(m.get("key",m["t"]))
    for stamp,actors,*_ in frames:
        p=actors.get(pid)
        if p and p[9]==killer["deaths"] and any(0<=k[0]-stamp<=1.8 for k in run):
            if p[7]:actions.add("hook")
            if p[6]&1 and any(q!=pid and math.dist(v[:2],p[:2])<330 for q,v in actors.items()):
                actions.add("evade")
    style=min(3,len(actions))+min(2,len({r[2] for r in run})-1)
    score=(10*len(run)+3*rapid+2*style+len({r[1] for r in run}),-span,math.dist(position(killer),position(victim)))
    if score<=room["best_play"]:return
    room["best_play"]=score
    room["clip"]=dict(hero=pid,count=len(run),span=round(span,1),start=frames[0][0],finish=now,
                      end=max(now+1.5,min(now+4,frames[0][0]+9)),history=frames,events=events)


def moment(room,p,value,title):
    if (value,)<=room["best_play"]:return
    now=combat_time(room)
    save_moment(room,now)
    frames=[r for r in room["history"] if r[0]>=now-11]
    start=frames[0][0]
    room["best_play"]=(value,)
    room["clip"]=dict(hero=p["id"],count=0,title=title,span=0,start=start,finish=now,end=now+2,
                      history=frames,events=[r for r in room["events"] if r[0]>=start])

def finish_reel(room,now):
    clip=room["clip"]
    if not clip:return None
    start=clip["start"]
    # Give particles and the frag cue time to finish even at the buzzer.
    length=max(clip["finish"]+.65,min(now,clip["end"]))-start
    def relative(rows):
        return [[round(t-start,3),*data] for t,*data in rows]
    # Preserve real time except for a short slow-motion finish.
    return dict(mode=room["mode"],monster=room.get("monster"),title=clip.get("title",""),hero=clip["hero"],count=clip["count"],span=clip["span"],cast=room["cast"],
                frames=relative(clip["history"]),events=relative(clip["events"]),
                offset=round(start-room["started"],3),length=length,finish=clip["finish"]-start,
                intro=3,duration=3+max(10,length+1.1))


def apply_lifesteal(room,attacker,lost,now):
    if attacker["alive"] and heroes.draining(attacker,now):
        # Carry fractions across pellets.
        heal,attacker["drain_credit"]=divmod(attacker.get("drain_credit",0)+lost,4)
        limit=heroes.cap(attacker) if attacker.get("practice") else max_hp(room,attacker)
        gain=min(heal,limit-attacker["hp"])
        if gain>0:
            attacker["hp"]+=gain
            broadcast(room,dict(t="healed",id=attacker["id"],hp=attacker["hp"],gain=gain,drain=True))


def hurt_player(room, victim, attacker, amount, knife=False, source=None, origin=None, *, impact=None):
    if victim.get("god"):return
    if room.get("portgame") and room["portgame"].locked:return
    if attacker and victim is not attacker and allies(victim,attacker):return
    if not victim["alive"] or heroes.shadowstep(victim,combat_time(room)):return
    if heroes.active(victim,"astra",combat_time(room)):return
    if knife and heroes.active(victim,"echo",combat_time(room)):return
    if victim.get("look") in combat.STORM_MAGES and heroes.active(victim,victim["look"],combat_time(room)):amount=max(1,round(amount*.65))
    now=combat_time(room)
    if victim.get("look")=="monk" and amount>0:
        if attacker and attacker is not victim and heroes.monk.active(victim,now)=="flip":return
        amount=heroes.monk.mitigate(victim,amount,now)
    before=victim["hp"]
    soaked = absorb(victim, amount)
    if (attacker and attacker is not victim and victim.get("learning") and attacker.get("learning")
            and (soaked or victim["hp"]<before)):
        attacker["pvp_until"]=victim["pvp_until"]=now+harbor.RECOVERY["combat"]
    if soaked or victim["hp"]<before:
        if room.get("portgame"):
            victim["damageTaken"]=victim.get("damageTaken",0)+before-victim["hp"]+soaked
        if attacker is not victim and room.get("portgame"):
            room["portgame"].interrupt_bank(victim,now)
    if victim.get("training_bot"):
        apply_lifesteal(room,attacker,before-victim["hp"],combat_time(room))
        return  # Arena handles practice respawns without match stats or rewards.
    source=source or ("knife" if knife else "pistol")
    if attacker and victim is not attacker and room["phase"]=="play":
        now=combat_time(room)
        if room["mode"] in HERO_MODES:
            heroes.credit(room,attacker,victim,before-victim["hp"],now,not victim["hp"] and bounty_target(room)==victim["id"])
        attacker["damage"]=attacker.get("damage",0)+before-victim["hp"]+soaked
        apply_lifesteal(room,attacker,before-victim["hp"],now)
        helpers=victim.setdefault("helpers",{})
        helpers[attacker["id"]]=now
        if not victim["hp"]:
            for pid,at in helpers.items():
                helper=room["players"].get(pid)
                if helper and helper is not attacker and now-at<=5:
                    helper["assists"]=helper.get("assists",0)+1
            if not room.get("portgame"):record_highlight(room,attacker,victim,source)
            if room["mode"]=="ctf" and any(f.get("carrier")==victim["id"] for f in room["flags"].values()):
                moment(room,attacker,49,"LAST LINE OF DEFENCE")
            if room["mode"]=="hill" and min(math.dist(position(q),(1400,672)) for q in (attacker,victim))<=HILL_RADIUS:
                moment(room,attacker,36+10*len(room["runs"][attacker["id"]]),"FORTRESS GUARD")
    if not victim["hp"]:
        victim["helpers"]={}
        room.get("runs",{}).pop(victim["id"],None)
    event=kill_player(room,victim,attacker) if victim["hp"]<=0 else ""
    if impact is None and origin:
        impact=heroes.hitboxes.impact_code(math.atan2(victim["y"]-origin[1],victim["x"]-origin[0]))
    broadcast(room, {
        "t": "hurt", "rivalry":event,"source":source,
        **({"fx":impact} if impact is not None and before>victim["hp"] and not soaked else {}),
        "combo": attacker["combo"] if attacker and victim["hp"] <= 0 else 0,
        "id": victim["id"],
        "hp": victim["hp"],
        "shield": int(victim.get("shield") or 0),
        "soaked": soaked, "dealt": before-victim["hp"],
        "attacker": attacker["id"] if attacker else "",
        "knife": knife,
        "frags": attacker["frags"] if attacker else 0,
        "streak": attacker["streak"] if attacker else 0,
        "deaths": victim["deaths"],
    })


# Track each volley from its firing position. Close-together impacts are valid
# even when the shooter moved or switched weapons during the flight.
PROJECTILES = {"pistol": (1.5, 1), "ak": (1.2, 1), "sniper": (.85, 1),
               **{name: spec[3:] for name,spec in BEACH_GUNS.items()}}


def consume_projectile(player,msg,weapon,now):
    shots=player.get("pending_shots",{}).get(weapon,[])
    for shot in shots:
        if shot["expires"] < now or shot["id"] != msg.get("shot"):
            continue
        shot["left"]-=1
        if not shot["left"]:
            shots.remove(shot)
        return shot["origin"]
    return None


async def on_shoot(room, player, msg):
    now = combat_time(room)
    if room["phase"]=="hub":
        weapon=msg.get("w")
        if weapon==level_weapon(player["level"]) and now>=player.get("practice_shot",0):
            player["practice_shot"]=now+.06
            a=num(msg.get("a"),player["a"])
            x,y=position(player)
            broadcast(room,dict(t="shot",id=player["id"],w=weapon,a=a,
                x=x+20*math.cos(a),y=y+20*math.sin(a)),skip=player["id"])
        return
    if room.get("place") != "arena" or not player["alive"]:
        return
    weapon = str(msg.get("w") or "pistol")
    if weapon!=level_weapon(player["level"]):
        return
    ult = room.get("ult") == player["id"] and now < room.get("ult_until", 0)
    gap = 0.1 if ult else (.28 if player["level"] >= 2 else .36)
    if weapon in BEACH_GUNS:
        gap = (.29 if weapon == "shell" and player["level"] >= 6 else BEACH_GUNS[weapon][1]) * (.5 if ult else 1)
    elif weapon == "sniper":
        gap = 0.42 if ult else VOID_GAP
    elif weapon == "grenade":
        gap = 0.2 if ult else 0.55
    elif weapon == "ak":
        gap = (.038 if player["level"] >= 14 else .044) if ult else (.09 if player["level"] >= 14 else .10)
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
    # Allow short network jitter, carrying early time forward instead of
    # reducing the sustained cooldown. Never rate-limit arrival times of hits.
    ready=player["shot_ready"]
    if now+.055 < ready or (weapon in GUNS and player["kit"].get(weapon,0)<=0):
        return
    if weapon in PROJECTILES:
        life,count=PROJECTILES[weapon]
        shots=player.setdefault("pending_shots",{})
        live=[s for s in shots.get(weapon,[]) if s["expires"]>now]
        live.append(dict(id=msg.get("shot"),origin=position(player),expires=now+life+.3,left=count))
        shots[weapon]=live
    player["armed"] = weapon
    player["shot_ready"] = max(now,ready) + gap
    broadcast(room, {
        "t": "shot",
        "pierce":player.get("special")=="pierce" and player.get("active",0)>now,
        "id": player["id"],
        "x": round(clamp(num(msg.get("x"), player["x"]), arena_x(room), arena_x(room)+arena_width(room))),
        "y": round(clamp(num(msg.get("y"), player["y"]), 0, arena_height(room))),
        "a": round(num(msg.get("a"), player["a"]), 3),
        "w": weapon,
    }, skip=player["id"])


def projectile_distance(room, target, origin, impact, now):
    # Compare against a recent position only when it matches the reported
    # contact better. Never rewind across a death, shield, dash or spawn.
    closest = position(target)
    error = math.dist(impact, closest)
    for stamp, actors, *_ in reversed(room.get("history", ())):
        if now-stamp > .14:
            break
        row = actors.get(target["id"])
        if not row or row[9]!=target["deaths"] or row[6]&17 or row[8]:
            break
        point = row[:2]
        gap = math.dist(impact, point)
        if gap < error and gap <= RADIUS+12:
            error, closest = gap, point
    return math.dist(origin, closest)


async def on_hit(room, player, msg):
    if room.get("place") != "arena" or not player["alive"]:
        return
    now = combat_time(room)
    knife = bool(msg.get("knife"))
    weapon = str(msg.get("w") or ("knife" if knife else "pistol"))
    target_id = str(msg.get("target") or "")
    origin=position(player)
    if weapon in PROJECTILES:
        if knife or (weapon!="pistol" and not player["kit"].get(weapon)):
            return
        origin=consume_projectile(player,msg,weapon,now)
        if origin is None:
            return
    if "cargo" in msg and room["mode"]=="dm" and room["phase"]=="play" and weapon in PROJECTILES:
        i=msg["cargo"]
        if type(i) is not int or not 0<=i<len(CARGO) or not room["cargo"][i]:
            return
        hit=(num(msg.get("x"),-100),num(msg.get("y"),-100))
        reach=BEACH_GUNS[weapon][2] if weapon in BEACH_GUNS else 1350
        if (circle_hits(*hit,22,CARGO[i]) and math.dist(origin,hit)<=reach
                and clear_shot(room,origin,hit,ignore=CARGO[i])):
            damage=BEACH_GUNS[weapon][0] if weapon in BEACH_GUNS else AK_DAMAGE if weapon=="ak" else GUN_DAMAGE
            break_cover(room,i,damage,now)
        return
    target = room["players"].get(target_id)
    if not target or target is player or not target["alive"]:
        return
    if room.get("mode") == "ctf" and target.get("team") and target["team"] == player.get("team"):
        return
    dist = math.dist(origin,position(target))
    if weapon in PROJECTILES and "x" in msg and "y" in msg and now>=target["wall_end"]:
        impact=(num(msg["x"],target["x"]),num(msg["y"],target["y"]))
        dist=min(dist,projectile_distance(room,target,origin,impact,now))
    if weapon == "grenade":
        return
    if knife:
        if now-player["last_knife"] < KNIFE_GAP or dist > KNIFE_REACH + (24 if player["level"]>=10 else 0):
            return
        player["last_knife"] = now
        amount = target["hp"]
    elif weapon in BEACH_GUNS:
        amount, _, reach, _, _ = BEACH_GUNS[weapon]
        if dist > reach:
            return
    elif weapon == "sniper":
        if dist > 1750:
            return
        amount = VOID_DAMAGE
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
        if dist > 2280:
            return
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
    elif weapon=="pistol" and dist<=GUN_REACH:
        amount = GUN_DAMAGE
    else:
        return
    if target["dodge"] or now < target["safe"]:
        return
    if not knife and blocks_shot(room,target,num(msg.get("angle"), math.atan2(target["y"]-player["y"],target["x"]-player["x"])),amount,msg.get("x"),msg.get("y")):
        return
    hurt_player(room,target,player,amount,knife,"knife" if knife else weapon,origin if not knife else None)
    if weapon=="arc":
        arc_jump(room,player,target,now)


def arc_jump(room,owner,hit,now,arena=None):
    targets=arena.targets(owner) if arena else (p for p in room["players"].values()
            if p is not owner and p["alive"] and not p["dodge"] and now>=p["safe"])
    nearby=[p for p in targets if p is not hit
            and not (owner.get("team") and p.get("team")==owner["team"])
            and math.dist(position(p),position(hit))<=205 and clear_shot(room,position(hit),position(p))]
    if nearby:
        q=min(nearby,key=lambda p:math.dist(position(p),position(hit)))
        x,y=position(hit)
        broadcast(room,dict(t="arc",x=x,y=y,tx=q["x"],ty=q["y"]))
        if q.get("npc"):
            arena.hit(owner,q,26,"arc",0)
        elif not blocks_shot(room,q,math.atan2(q["y"]-y,q["x"]-x),26,x,y):
            hurt_player(room,q,owner,26,source="arc",origin=position(hit))



async def on_boom(room, player, msg):
    if room.get("phase") == "podium" or not player["alive"]:
        return
    x = clamp(num(msg.get("x"), player["x"]), arena_x(room), arena_x(room)+arena_width(room))
    y = clamp(num(msg.get("y"), player["y"]), 0, arena_height(room))
    if math.hypot(x - player["x"], y - player["y"]) > 520:
        return
    radius = GRENADE_RADIUS
    now = combat_time(room)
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
        hurt_player(room,other,player,amount,source="grenade")


async def on_nova(room, player, msg):
    if room.get("phase") == "podium" or not player["alive"]:
        return
    if player["kit"].get("fire", 0) < 1:
        return
    player["kit"].pop("fire", None)
    player["nova_until"] = combat_time(room) + 1.4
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
    now = combat_time(room)
    if now < item["until"] or now >= item.get("expires", math.inf) or player["level"] >= MAX_LEVEL:
        return
    if math.hypot(item["x"] - player["x"], item["y"] - player["y"]) > 80:
        return
    if "expires" in item:
        room["items"].remove(item)
    else:
        item["until"] = now + POWER_WAIT
    grant_power(player,room)
    broadcast(room, snap_of(room))


def grant_power(player,room):
    player["powerups"] += 1
    level = player["level"] + 1
    set_level(player, level)
    if level == 4:
        player["shield"] = min(SHIELD_HP, player["shield"] + 15)
    if level >= 7:
        player["hp"] = min(max_hp(room, player), player["hp"] + 8)
    enqueue(player, {"t": "powerup", "level": level})


def treasure_tick(room,now):
    chest=room["treasure"]
    if not chest and room["drops"] and now-room["started"]>=room["drops"][0][0]:
        _,y=room["drops"].pop(0)
        if room["deadline"]-now<18:return
        chest=room["treasure"]=dict(x=1220,y=y,until=now+18,owner="",progress=0)
    if not chest:return
    chest["left"]=round(chest["until"]-now,1)
    if now>=chest["until"]:
        room["treasure"]=None
        return
    inside=[p for p in room["players"].values() if p["alive"] and math.dist(position(p),position(chest))<=85]
    if len(inside)!=1:
        chest.update(owner="contested" if inside else "",progress=0)
        return
    p=inside[0]
    if chest["owner"]!=p["id"]:
        chest.update(owner=p["id"],progress=0)
        room["hold_since"]=now
    elapsed=now-room["hold_since"]
    chest["progress"]=round(elapsed/2,3)
    if elapsed>=2:
        room["treasure"]=None
        if p["level"]<MAX_LEVEL:grant_power(p,room)
        p["hp"]=min(max_hp(room,p),p["hp"]+20)
        broadcast(room,dict(t="loot",id=p["id"],x=1220,y=chest["y"]))
        broadcast(room,snap_of(room))


def reset_match(room, now):
    room["started"] = now
    room["phase"] = "play"
    room["ult"] = ""
    room["ult_until"] = 0.0
    room["items"] = [] if room["mode"] in HERO_MODES else make_items(room)
    room["coins"] = place_coins()
    for i, player in enumerate(room["players"].values()):
        spot = spawns(room)[i % len(spawns(room))]
        player["x"], player["y"] = spot
        player["hp"] = 100
        player["alive"] = True
        player["bounties"] = 0
        player["powerups"] = 0
        player["frags"] = 0
        player["deaths"] = 0
        player["streak"] = 0
        set_level(player, 1)
        player["shield"] = 0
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
        x,y=position(victim)
        flag["state"] = "dropped"
        flag["carrier"] = ""
        flag["x"], flag["y"] = x, y
        flag["drop"] = now


def tick_items(room, now):
    room["items"][:] = [item for item in room["items"] if now < item.get("expires", math.inf)]


def tick_orbits(room, now):
    elapsed = now - room["started"]
    radius = 122 - 70*math.cos(elapsed*2.4)
    leader = bounty_target(room)
    for owner in room["players"].values():
        if owner["id"] != leader or now < owner["safe"]:
            continue
        count = 3 if owner["level"] == MAX_LEVEL else 2 if owner["level"] >= 6 else 1
        angle = elapsed * 3.2
        for target in room["players"].values():
            if target is owner or not target["alive"] or target["dodge"] or now < target["safe"]:
                continue
            if now < target.get("orbit_ready", 0) or abs(math.dist(position(owner), position(target)) - radius) > RADIUS+9:
                continue
            if not clear_shot(room, position(owner), position(target)):
                continue
            for i in range(count):
                a = angle + math.tau*i/count
                x, y = owner["x"] + radius*math.cos(a), owner["y"] + radius*math.sin(a)
                if math.hypot(target["x"]-x, target["y"]-y) <= RADIUS+9:
                    target["orbit_ready"] = now + .8
                    hurt_player(room,target,owner,7,source="orbit")
                    break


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
    "arc": heroes.ARC,
    "sniper": heroes.VOID,
    "starfish": (1000, .55, 5, 13, .13),
    "shell": (850, 1.0, 5, BEACH_GUNS["shell"][0], .7),
    "bubble": (480, 1.05, 17, 28, .39),
    "coconut": (650, 1.24, 10, 54, .76),
}


def walkable(x, y, mode="dm"):
    if mode in ("deck","pit"):return not point_blocked(x,y,RADIUS,mode)
    lo,hi=horizontal_limits(mode)
    if not (lo+RADIUS <= x <= hi-RADIUS and WALL+RADIUS <= y <= arena_height({"mode":mode})-WALL-RADIUS):
        return False
    if mode not in WIDE and in_lagoon(x,y,RADIUS,mode):
        return False
    if any(math.hypot(x-a, y-b) < r+RADIUS for a,b,r in PALMS):
        return False
    return not point_blocked(x, y, RADIUS, mode)


navigation = Navigation(walkable)
routes = {mode:Navigation(lambda x,y,m=mode:walkable(x,y,m)) for mode in (*WIDE,"dm2","deck","pit")}


def beast_path(x,y,mode="monster"):
    radius=RADIUS*MONSTER_SIZE
    lo,hi=horizontal_limits(mode)
    return (lo+radius<x<hi-radius and WALL+radius<y<(DM_H if mode=="dm" else WORLD_H)-WALL-radius
            and not point_blocked(x,y,radius,mode) and not in_lagoon(x,y,radius,mode))

beast_routes={m:Navigation(lambda x,y,mode=m:beast_path(x,y,mode)) for m in ("monster","dm")}


def clear_shot(room, start, end, ignore=None):
    if port:=room.get("portgame"):
        return not port.nav.sweep(start,end,4,coast=False)
    # Clip the sight line against each rectangular blocker.
    x, y = start
    dx, dy = end[0]-x, end[1]-y
    if room.get("phase")=="hub" or room.get("mode")=="deck":
        if off_ship(*start,0) or off_ship(*end,0):return False
        for u,v,r in SHIP_BASES:
            t=clamp(((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy or 1),0,1)
            if (x+t*dx-u)**2+(y+t*dy-v)**2<r*r:return False
    for box in (CABIN_COVER if room.get('phase')=='hub' else blockers(room)):
        if box is ignore:continue
        if len(box)==6:
            cx,cy,w,h,c,s=box
            u,v=cx-x,cy-y
            axes=((u*c+v*s-w/2,dx*c+dy*s,w),(v*c-u*s-h/2,dy*c-dx*s,h))
        else:
            a,b,w,h=box
            axes=((a-x,dx,w),(b-y,dy,h))
        lo, hi = 0, 1
        for offset, delta, size in axes:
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


def deck_clear(room,start,end,radius):
    # The cached grid avoids all cargo. Test shortcuts against this room's
    # surviving cover so bots can follow a player through a freshly opened gap.
    steps=max(1,math.ceil(math.dist(start,end)/10))
    for n in range(1,steps+1):
        x=start[0]+(end[0]-start[0])*n/steps
        y=start[1]+(end[1]-start[1])*n/steps
        if room_blocked(room,x,y,radius) or in_lagoon(x,y,radius,"dm"):
            return False
    return True


def plan_bot(room, bot, now):
    pos = position(bot)
    enemies = [p for p in room["players"].values() if p is not bot and p["alive"] and p.get("hidden",0)<=now and not allies(p,bot)]
    enemies.sort(key=lambda p: math.dist(pos, position(p)))
    if room["mode"]=="ctf":
        carrier=room["flags"][bot["team"]]["carrier"]
        enemies.sort(key=lambda p:p["id"]!=carrier)
    elif room["mode"]=="hill":
        enemies.sort(key=lambda p:math.dist(position(p),(1400,672))>HILL_RADIUS)
    target = next((p for p in enemies if math.dist(pos, position(p)) < 520
                   and clear_shot(room, pos, position(p))), None)
    if bot.get("target") is not target:
        bot["fire_at"] = max(bot["fire_at"], now+random.uniform(.60,.88))
        bot["target"] = target
    bot["think"] = now+random.uniform(.24,.38)
    distance = math.dist(pos, position(target)) if target else math.inf
    if now >= bot["switch"]:
        bot["switch"] = now+random.uniform(.52,1.05)
        bot["strafe"] *= -1
    bot["aim_error"] = random.gauss(0,.165)
    bot["armed"] = heroes.KITS[bot["look"]][1]
    if target and distance < 300 and now >= bot["dodge_ready"] and random.random() < .04:
        bot["dodge_until"] = now+.17
        bot["dodge_ready"] = now+heroes.dash_cd(bot["level"],bot["look"])

    supplies = []
    if room["mode"] in ("dm","dm2","deck","pit"):
        for item in room["battle"].coins:
            if now<item["at"] or now>=item.get("expires",now+1):continue
            if item.get("heal"):
                wanted=bot["hp"]<=55
            elif item.get("drain"):
                wanted=bot.get("drain_end",0)<=now
            else:
                wanted=distance>290 and bot["level"]<MAX_LEVEL
            if wanted:supplies.append(position(item))
    elif bot["hp"] <= 55:
        supplies = [spot for spot, pack in zip(pack_spots(room), room["packs"]) if pack["ready"]]
    if not supplies and distance > 290 and bot["level"] < MAX_LEVEL:
        supplies = [position(item) for item in room["items"] if now >= item["until"]]
    goal = min(supplies, key=lambda spot: math.dist(pos,spot), default=None)
    if goal and math.dist(pos,goal) > (1050 if bot["hp"] <= 55 else 480):
        goal = None
    if goal is None and target is None and enemies:
        goal = position(enemies[0])
    if goal is None and not enemies:
        goal = (WORLD_W/2, WORLD_H/2)
    if room.get("treasure") and math.dist(pos,position(room["treasure"]))<850:
        goal=position(room["treasure"])
    if room["mode"]=="hill":
        distance_to_zone=math.dist(pos,(1400,672))
        medicine=pack_spots(room)[4]
        if bot["hp"]<45 and room["packs"][4]["ready"] and math.dist(pos,medicine)<400:
            goal=medicine
        elif not (distance_to_zone>520 and supplies and goal and math.dist(pos,goal)<175):
            goal=(1400,672) if distance_to_zone>(55 if crown_rush(room,now) else 125) else None
    if room["mode"]=="ctf":
        own=room["flags"][bot["team"]]
        enemy=room["flags"]["blue" if bot["team"]=="red" else "red"]
        mate=next((p for p in room["players"].values() if p!=bot and p["team"]==bot["team"] and p["alive"]),None)
        # One runner, one flank guard. Escort a returning carrier from the home side.
        if own["state"]!="home":
            goal=position(own)
        elif enemy["carrier"]==bot["id"]:
            goal=FLAG_HOME[bot["team"]]
        elif mate and enemy["carrier"]==mate["id"]:
            goal=(clamp(mate["x"]+(-125 if bot["team"]=="blue" else 125),224,2576),mate["y"])
        elif mate and (not mate.get("bot") or mate["id"]<bot["id"]) and math.dist(position(mate),FLAG_HOME[bot["team"]])>490:
            goal=(635 if bot["team"]=="blue" else 2165,300 if target and target["y"]<470 else 1044 if target and target["y"]>874 else 672)
        else:
            goal=position(enemy)
    if goal is None:
        bot["path"] = []
    elif room.get("repairs") and math.dist(pos,goal)<350 and deck_clear(room,pos,goal,RADIUS):
        bot["path"]=[goal]
    elif not bot["path"] or math.dist(bot["path"][-1], goal) > 85:
        port=room.get("portgame")
        nav=port.nav if port else routes.get(room["mode"],navigation)
        bot["path"] = nav.smooth(pos,nav.route(pos,goal,connected=bool(port)))


def move_bot(room, bot, dt, now):
    x,y = pos = position(bot)
    path, target = bot["path"], bot.get("target")
    if not room.get("portgame"):bot["dodge"] = bot["dodge_until"] > now
    while path and math.dist(pos,path[0]) < 15:
        path.pop(0)
    if path and not bot["dodge"]:
        angle = math.atan2(path[0][1]-y,path[0][0]-x)
    elif target:
        dx,dy = target["x"]-x,target["y"]-y
        spacing=bot.get("duel_range",96 if bot["look"]=="rift" else 106 if bot["look"]=="rook" else 290)
        radial = 0 if bot["dodge"] else clamp((math.hypot(dx,dy)-spacing)/115,-1,1)
        angle = math.atan2(dy,dx) + math.atan2(.82*bot["strafe"],radial)
    else:
        return
    speed = BOT["dodge"] if bot["dodge"] else BOT["speed"]*heroes.movement(bot,now)
    if room["ult"] == bot["id"] and not bot["dodge"]:
        speed *= 1.45
    if room["mode"]=="ctf" and now<bot.get("tide_until",0) and not bot["dodge"]:speed*=.64
    if now<bot.get("brine",0) and not bot["dodge"]:speed*=.63
    if not bot["dodge"]:
        if (port:=room.get("portgame")) and port.terrain and not port.boarded and not heroes.flying(bot,now):
            speed*=port.nav.walk_factor(x,y)
        angle,travel=steer(bot,angle,speed,dt,now,BOT)
    else:
        travel=speed*dt
    for offset in (0,.62,-.62,1.35,-1.35):
        dx,dy=math.cos(angle+offset),math.sin(angle+offset)
        nx,ny=x+dx*travel,y+dy*travel
        if room.get("battle") and room["battle"].magic.crossed(pos,(nx,ny),19):continue
        if room.get("repairs"):
            if not deck_clear(room,pos,(nx,ny),RADIUS):continue
        elif port:=room.get("portgame"):
            if not port.nav.clear(pos,(nx,ny)):
                # Project oblique steps onto the wall like player movement.
                # A head-on hit still needs the alternate steering angles.
                nx,ny=port.nav.slide(pos,(nx,ny))
                if math.dist(pos,(nx,ny))<travel*.25 or not port.nav.clear(pos,(nx,ny)):continue
                if room.get("battle") and room["battle"].magic.crossed(pos,(nx,ny),19):continue
        elif not routes.get(room["mode"],navigation).clear(pos,(nx,ny)):
            continue
        if any(other is not bot and other["alive"] and math.dist((nx,ny),position(other)) < 39
               and math.dist(pos,position(other)) >= math.dist((nx,ny),position(other))
               for other in room["players"].values()):
            continue
        bot["x"],bot["y"] = nx,ny
        if room["mode"]=="ctf":vault_crossing(bot,pos,now)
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
    if weapon == "pistol" and bot["level"] >= 2:
        gap = .34
    elif weapon == "shell" and bot["level"] >= 6:
        gap = .35
    elif weapon == "ak" and bot["level"] >= 14:
        gap = .12
    x,y = position(bot)
    dx,dy = target["x"]-x,target["y"]-y
    lead = min(.55, math.hypot(dx,dy)/speed)*.30
    angle = math.atan2(dy+target.get("vy",0)*lead,dx+target.get("vx",0)*lead)
    bot["a"] = angle = angle+bot["aim_error"]
    if now < bot["fire_at"] or not clear_shot(room, (x,y),position(target)):
        return
    bot["fire_at"] = now + gap*(.45 if room["ult"] == bot["id"] else 1.7)
    muzzle = RADIUS
    x,y = x+math.cos(angle)*muzzle,y+math.sin(angle)*muzzle
    broadcast(room, {"t":"shot","id":bot["id"],"x":round(x),"y":round(y),"a":angle,"w":weapon})
    for spread in ((-.17,-.085,0,.085,.17) if weapon == "shell" else (0,)):
        room["bot_shots"].append(dict(owner=bot["id"], origin=position(bot), x=x, y=y, radius=radius,
            vx=math.cos(angle+spread)*speed, vy=math.sin(angle+spread)*speed,
            muzzle_time=((70 if weapon=="sniper" else 46)-muzzle)/speed,
            weapon=weapon, damage=damage, life=life, pierce=weapon=="sniper"))


def advance_bot_shot(room, shot, dt, now):
    owner = room["players"].get(shot["owner"])
    if not owner:
        return False
    dt = min(dt,shot["life"])
    shot["life"] -= dt
    dt+=shot.pop("muzzle_time",0)
    steps = math.ceil(math.hypot(shot["vx"],shot["vy"])*dt/12)
    r = shot["radius"]
    for _ in range(steps):
        px,py=position(shot)
        shot["x"] += shot["vx"]*dt/steps
        shot["y"] += shot["vy"]*dt/steps
        x,y = position(shot)
        if not shot["pierce"] and room_blocked(room,x,y,r):
            if room["mode"]=="dm":
                for i,b in enumerate(CARGO):
                    if room["cargo"][i] and circle_hits(x,y,r,b):
                        break_cover(room,i,shot["damage"],now)
                        break
            return False
        for p in room["players"].values():
            if p is owner or allies(p,owner) or not p["alive"] or p["dodge"] or p["id"] in shot.get("hits",()):
                continue
            if p["wall_end"]>now:
                nx,ny=math.cos(p["a"]),math.sin(p["a"])
                depth=(x-p["x"])*nx+(y-p["y"])*ny
                if 22<=depth<=34 and blocks_shot(room,p,math.atan2(shot["vy"],shot["vx"]),shot["damage"],x,y):
                    return False
            # Closest point on the traveled segment, including grazing shots.
            dx,dy=x-px,y-py
            u=clamp(((p["x"]-px)*dx+(p["y"]-py)*dy)/max(.000001,dx*dx+dy*dy),0,1)
            if math.hypot(px+u*dx-p["x"],py+u*dy-p["y"]) <= RADIUS*(MONSTER_SIZE if room["phase"]=="chase" else 1)+r:
                if room["phase"]=="chase":
                    boss_hit(room,p,owner,shot["damage"],now)
                    return False
                if now >= p["safe"] and not blocks_shot(room,p,math.atan2(shot["vy"],shot["vx"]),shot["damage"],x,y):
                    hurt_player(room,p,owner,shot["damage"],source=shot.get("weapon","blade"),origin=shot.get("origin"))
                    if shot.get("weapon")=="arc":
                        arc_jump(room,owner,p,now)
                if "hits" in shot:
                    shot["hits"].add(p["id"])
                    continue
                return False
    return shot["life"] > 0


def respawn_spot(room,p):
    if room.get("portgame"):return room["portgame"].spawn(p)
    mode=room["mode"]
    spots=TEAM_SPAWNS[p["team"]] if mode=="ctf" else HILL_START if mode=="hill" else spawns(room)
    living=[q for q in room["players"].values() if q is not p and q["alive"]]
    def safety(spot):
        # Prefer cover against nearby opponents, but never stack teammates.
        score=1200
        for q in living:
            distance=math.dist(spot,position(q))
            if distance<85:return distance-1000
            if allies(p,q):continue
            if distance<620 and clear_shot(room,spot,position(q)):
                distance-=165
            score=min(score,distance)
        return score
    if mode=="pit":
        safe=[spot for spot in spots if safety(spot)>=540]
        if safe:return random.choice(safe)
    return max(random.sample(spots,len(spots)),key=safety)


def tick_bots(room, dt, now):
    if not room["bot_shots"] and not any(p.get("bot") for p in room["players"].values()):
        return
    players = room["players"].values()
    for p in players:
        x,y = p.get("previous", position(p))
        p["previous"] = position(p)
        for axis, delta in (("vx",p["x"]-x),("vy",p["y"]-y)):
            p[axis] = .55*p.get(axis,0)+.45*clamp(delta/max(dt,.001),-PLAYER["speed"],PLAYER["speed"])
    for bot in players:
        if not bot.get("bot"):
            continue
        if not bot["alive"]:
            if room.get("portgame"):continue
            if now < bot["respawn_at"]:
                continue
            x,y = respawn_spot(room,bot)
            set_level(bot,bot["level"])
            if room["mode"] in HERO_MODES:heroes.boost_respawn(bot,now)
            bot.update(weapon=heroes.best(bot),x=x,y=y,hp=heroes.cap(bot),xp_budget=heroes.cap(bot),alive=True,tide_until=0,safe=now+SAFE_TIME,path=[],think=0,
                       target=None,fire_at=now+.45,dodge_until=0)
        if now<max(bot.get("root",0),bot.get("stun_end",0)) or heroes.disoriented(bot,now):continue
        if now >= bot["think"]:
            if port:=room.get("portgame"):port.plan(bot,now)
            else:plan_bot(room,bot,now)
        if (not bot.get('hold') or bot['dodge']) and not heroes.stationary(bot,now):move_bot(room,bot,dt,now)
        for i, spot in enumerate(() if room["mode"] in HERO_MODES else pack_spots(room)):
            if bot["hp"] < 88 and room["packs"][i]["ready"] and math.dist(position(bot),spot)<42:
                on_pack(room,bot,{"i":i})
        if bot["level"] < MAX_LEVEL:
            for item in room["items"]:
                if now >= item["until"] and math.dist(position(bot),position(item)) < 48:
                    on_take(room,bot,item)
                    break
        target=bot.get("target")
        if target and target.get("hidden",0)<=now and target.get("alive",True) and now>=bot["fire_at"]:
            dx,dy=target["x"]-bot["x"],target["y"]-bot["y"]
            d=math.hypot(dx,dy)
            aim=math.atan2(dy,dx)+bot["aim_error"]*(1 if room["mode"]=="hero" else .46)
            if heroes.channeling(bot,now):
                bot["beam_goal"]=aim
                continue
            bot["a"]=aim
            priority=("r","q","e","thunder","s","a")
            if bot["look"]=="wick":
                priority=("r","e","q","s","a")
            elif bot["look"]=="corsair":
                priority=("round",) if heroes.scoped(bot,now) else ("r","s","a")
            elif bot["look"]=="monk":priority=("s","q","r","e","move","a") if bot["hp"]<60 else ("q","r","e","move","a")
            elif bot["look"]=="rift":priority=("move","r","q","e","s")
            for slot in priority:
                if bot["look"]=="rift" and slot=="move" and (d<=100 or bot["dodge"]):continue
                if bot["look"]=="rift" and (slot=="thunder" or d>heroes.spec(bot,slot)[2]):continue
                if slot in ("r","round") and d>heroes.spec(bot,slot)[2]:continue
                if slot=="thunder" and (bot["look"] not in combat.STORM_MAGES or d>heroes.spec(bot,slot)[2]):continue
                if slot=="a" and d>heroes.spec(bot,"a")[2]:continue
                if slot=="q" and bot["look"] not in ("king","monk") and d>heroes.spec(bot,"q")[2]:continue
                if slot=="e" and bot["look"]=="rogue" and heroes.rogue.return_clone(bot,now):continue
                if slot=="e" and bot["look"] in ("ember","king") and d>heroes.spec(bot,"e")[2]:continue
                if bot["look"]=="monk" and slot in ("q","e","move"):
                    reach=heroes.spec(bot,slot)[2]
                    if (abs(d-reach)>60 if slot=="move" else d>reach):continue
                if bot["look"]=="wick":
                    if slot=="e" and not 125<d<=heroes.spec(bot,"e")[2]:continue
                    hook_age=now-(bot["cd"].get("e",0)-heroes.spec(bot,"e")[1])
                    if slot=="q" and d>125 and (target.get("caught") or hook_age<1.25):continue
                if bot["cd"].get(slot,0)<=now and heroes.rank(bot,slot):
                    # A guided volley needs the target in screen bounds. A failed
                    # ability (e.g. behind a pillar) may fall back to a normal attack.
                    view=None
                    if slot=="a" and bot["look"] in heroes.HOMING:
                        x,y=position(bot)
                        mx,my=position(target)
                        if room["mode"]=="hero":mx,my=x+d*math.cos(aim),y+d*math.sin(aim)
                        view=(x-850,y-650,x+850,y+650,mx,my,1)
                    room["battle"].cast(bot,slot,bot["a"],d,fire_view=view)
                    if slot!="move" and bot["cd"].get(slot,0)<=now:continue
                    bot["fire_at"]=now+(random.uniform(.16,.29) if room["mode"]=="hero" else .17)
                    break
    room["bot_shots"] = [s for s in room["bot_shots"] if advance_bot_shot(room,s,dt,now)]


def now_stats(p):
    now=time.monotonic()
    if now<p.get("stats_at",0):
        return False
    p["stats_at"]=now+1
    return True


def send_model_loading(room,p):
    # Only the joining client gets a loading screen and the full terrain.
    # A private loading revision snaps its camera to the live spawn on entry.
    port=room["portgame"]
    snap=snap_of(room)
    snap["players"].append(public_player(room,p))
    match=snap["match"]
    match.update(layout=port.layout(),loading=p["model_ticket"],loaded=list(room["players"]),progress={})
    match["port"]["ships"].append(port.ship(p,combat_time(room)))
    match["port"].update(phase="loading",locked=True,revision=-1)
    p["model_revision"]=(port.revision,port.zone_version)
    enqueue(p,snap)


def join_model(hub,players,now):
    room=rooms.get(MODEL_CODE)
    if room is None:
        room=rooms[MODEL_CODE]=fresh_room()
        room.update(return_to=HUB_CODE,joining={})
        begin_match(room,"model",now)
    if room["phase"]!="play":return
    for p in players:
        pid=p["id"]
        if hub.get("battle"):hub["battle"].clear_attacks(p)
        hub["players"].pop(pid)
        forget_player(hub,pid)
        p["session"]["room"]=MODEL_CODE
        p.pop("seat",None)
        prepare_fighter(p)
        p.update(alive=True,team="",shield=0,objective=0,frags=0,deaths=0,streak=0,
                 bounties=0,powerups=0,surf_until=0,surf_used=False,laser=False)
        room["portgame"].add_player(p)
        # Fixed starting level. The comeback XP bonus must not depend on
        # how long the other captains have been in this world.
        p.update(level=5,peak=5,xp=heroes.thresholds(p)[4])
        combat.unlock(p)
        p.update(model_ticket=secrets.token_hex(8),model_deadline=now+harbor.RULES["loadTimeout"])
        room["joining"][pid]=p
        send_model_loading(room,p)
    broadcast(hub,snap_of(hub))


def enter_model(room,p,now):
    port=room["portgame"]
    pid=p["id"]
    room["joining"].pop(pid)
    p.pop("model_ticket")
    p.pop("model_deadline")
    changed=p.pop("model_revision")!=(port.revision,port.zone_version)
    if port.start is None:
        port.preparation(now)
        room.update(deadline=port.until,next_snap=0)
        room["battle"].now=now
    port.move(p,port.spawn(p))
    p["safe"]=now+heroes.CAMPAIGN["spawnShield"]
    room["players"][pid]=p
    room["participants"].add(pid)
    snap=snap_of(room)
    broadcast(room,snap,skip=pid)
    # A local terrain edit can land while this player's assets are loading.
    if changed:snap["match"]["layout"]=port.layout()
    enqueue(p,snap)


def remove_model_player(room,p):
    pid=p["id"]
    if not room["joining"].pop(pid,None):
        detach_fighter(room,pid)
        room["participants"].discard(pid)
        broadcast(room,snap_of(room))
    if not room["players"] and not room["joining"]:
        rooms.pop(MODEL_CODE,None)


def resolve_invite(room,now):
    mode=room["proposal"]
    players=room["players"]
    ready=room["ready"] & players.keys()
    if now<room["invite"] and len(ready)<min(MATCH_SIZE,len(players)):
        return
    room.update(invite=0,ready=set())
    if not ready or mode not in MODES:
        broadcast(room,snap_of(room))
        return
    if mode=="model":
        join_model(room,[p for pid,p in players.items() if pid in ready],now)
        return
    if room is rooms.get(HUB_CODE) or len(ready)<len(players):
        code=secrets.token_hex(6)
        arena=rooms[code]=fresh_room()
        arena["bot_limit"]=room["bot_limit"]
        arena["return_to"]=next(iter(players.values()))["session"]["room"]
        for pid in list(players):
            if pid in ready:
                # Detach training effects before the same player enters combat.
                if room.get("battle"):
                    room["battle"].clear_attacks(players[pid])
                arena["players"][pid]=players.pop(pid)
                arena["players"][pid]["session"]["room"]=code
        broadcast(room,snap_of(room))
        room=arena
    begin_match(room,mode,now)


def begin_match(room, mode, now):
    if mode not in MODES:return
    _setup_match(room,mode,now)


def _setup_match(room,mode,now):
    room["practice_commands"]=any(p.get("god") for p in room["players"].values())
    room.pop("loading",None)
    room.pop("portgame",None)
    room.update(weather=None,locked=None,reel=None,shots=[],boss_won=False,history=[],events=[],cast={},clip=None,runs={},best_play=(),treasure=None,drops=[] if mode in ("dm2","deck","pit","trial") else [(45,235),(110,1243)],firstBlood=False,control="",duels=[],participants={p["id"] for p in room["players"].values() if not p.get("bot")})
    room["place"] = "arena"
    room["mode"] = mode
    room["north_pack"]=False
    room["packs"]=[dict(ready=True,timer=0.) for _ in pack_spots(room)]
    room.update(deck=None,cargo=[],repairs={},doubloons={})
    if mode=="dm":
        room["cargo"]=[CARGO_HP]*len(CARGO)
        refresh_deck(room)
    room["bot_shots"] = []
    room.update(overtime=False,control="",invite=0,ready=set(),pending=set(),phase="ready",deadline=now+READY,bombs=[],monster="",eaten=0,standings=None)
    if mode=="model":room["bot_limit"]=0
    else:fill_bots(room, now)
    room["started"] = now+READY
    room["ult"] = ""
    room["ult_until"] = 0.0
    room["items"] = [] if room["mode"] in HERO_MODES else make_items(room)
    room["ctf_score"] = {"blue": 0, "red": 0}
    room["flags"] = fresh_flags()
    room["result"] = None
    room["starting"] = False
    players = list(room["players"].values())
    if mode=="pit":
        # Pick one of three berths per quadrant. No adjacent starts.
        pit_starts=[random.choice(PIT["spawns"][i:i+3]) for i in range(0,12,3)]
        random.shuffle(pit_starts)
    for i, p in enumerate(players):
        p.pop("seat",None)
        prepare_fighter(p)
        if p.get("bot"):
            p.update(think=0,path=[],target=None,fire_at=now+READY+.5,dodge_until=0,dodge_ready=now+READY+1)
        p["team"] = ("blue" if i % 2 == 0 else "red") if mode == "ctf" else ""
        spots = pit_starts if mode=="pit" else TEAM_SPAWNS[p["team"]] if mode == "ctf" else HILL_START if mode=="hill" else spawns(room)
        spot = spots[i//2 if mode=="ctf" else i % len(spots)]
        p["x"], p["y"] = spot
        p["hp"] = 100
        p["alive"] = True
        p["shield"] = 0
        set_level(p, 1)
        p["bounties"] = 0
        p["powerups"] = 0
        p["objective"] = 0
        p["frags"] = 0
        p["deaths"] = 0
        p["streak"] = 0
        p["surf_until"] = 0.0
        p["surf_used"] = False
    if mode in PORT_MODES:
        room["edit_model"]=mode=="model" and LOCAL_ONLY
        room["portgame"]=harbor.Harbor(room,LOOKS,now)
        room.update(phase="play",started=now,deadline=now+harbor.GATE_TIME)
        if any(p.get("session") for p in players):
            bots={p["id"] for p in players if p.get("bot") or not p.get("session")}
            room.update(loading=secrets.token_hex(8),loaded=bots,
                        load_progress={p["id"]:100 if p["id"] in bots else 0 for p in players},
                        load_deadline=now+harbor.RULES["loadTimeout"])
        elif players or mode!="model":room["portgame"].preparation(now)
    else:
        for p in players:p["harbor"]=False
    room["battle"]=heroes.Arena(sys.modules[__name__],room)
    if mode=="model":
        # All five actions are available even during a solo terrain survey.
        for p in players:heroes.award(room,p,heroes.thresholds(p)[4])
    if mode=="trial":room["portgame"].equip_trial()
    for pack in room["packs"]:pack["ready"]=False
    if mode=="monster":
        room.update(phase="freeze",deadline=now+FREEZE,items=[],standings=ranking(room))
    snap=snap_of(room)
    if mode in PORT_MODES:
        snap["match"]["layout"]=room["portgame"].layout()
    for pid,host in room.pop("direct_arrivals",{}).items():
        welcome(room["players"][pid],room,host)
    broadcast(room,snap)


pending_saves=set()


async def save_scores(entries,duels,teams=False):
    scores=[(session["user"],int(won),points) for session,_,won,points,_ in entries]
    try:
        async with accounts.writes:
            totals=await asyncio.to_thread(accounts.record,scores,duels,teams)
    except (sqlite3.Error,OSError,ValueError):
        print("Could not save match",flush=True)
        totals={}
    for session,player,won,base,place in entries:
        saved=totals.get(session["user"])
        if player.get("bot_account"):
            if saved:session["rating"]=saved[0]
            continue
        if not saved:
            enqueue(player,dict(t="rating",total=None,points=0))
            continue
        total,played,games,wins=saved
        opening=1<played<=accounts.OPENING_GAMES
        previous=session.get("rating")
        points=0 if played==1 else total-previous if previous is not None else (
            accounts.opening_change(base) if opening else base)
        session["rating"]=total
        session.pop("briefing_cache",None)
        enqueue(player,dict(t="rating",total=total,points=points,placement=played==1,
                            opening=opening,place=place,games=games,wins=wins,won=won))


def end_match(room,now,*,test_winner=None):
    phase=room["phase"]
    if phase=="result":return
    if phase not in ("score","highlight","outro"):
        if not room.get("portgame") and not room["clip"] and room["history"] and room["players"]:
            moment(room,max(room["players"].values(),key=lambda p:p["damage"]),1,"ON THE HIGH SEAS")
        room["reel"]=None if room.get("portgame") else finish_reel(room,now)
        room.update(runs={},history=[],events=[],cast={},clip=None,standings=ranking(room),bot_shots=[],ult="",ult_until=0)
        room["locked"]=final_score(room,test_winner=test_winner)
        room.update(phase="score",deadline=time.monotonic()+4,result=None,weather=None)
        broadcast(room,snap_of(room))
        return
    if now<room["deadline"]:return
    if phase=="score":
        replay=room.pop("reel",None)
        if replay:
            room.update(phase="highlight",deadline=now+replay["duration"])
            snap=snap_of(room)
            snap["match"]["highlight"]=replay
            broadcast(room,snap)
            return
    publish_result(room)


def final_score(room,*,test_winner=None):
    standings=room["standings"]
    if test_winner is not None:
        # Preview victory without fabricating kills, gold or damage.
        standings.sort(key=lambda row:row["id"]!=test_winner)
    comeback=room.get("boss_won",False)
    mode=room["mode"]
    monster=room.get("monster")
    if mode=="monster":
        standings=sorted(standings,key=lambda p:((p["id"]==monster)!=comeback,p["deaths"]))
    title = standings[0]["name"] if standings else ""
    winners={standings[0]["id"]} if standings else set()
    detail=""
    draw=False
    if test_winner is None and mode in ("dm","dm2","deck","pit") and len(standings)>1 and all(standings[0][k]==standings[1][k] for k in ("frags","deaths")):
        title,winners,draw="Draw",set(),True
    if mode=="ctf":
        scores=room["ctf_score"]
        draw=scores["blue"]==scores["red"]
        team=max(scores,key=scores.get)
        title="Draw" if draw else team.title()+" Crew"
        winners={p["id"] for p in standings if p["team"]==team and not draw}
        detail=f'Blue {scores["blue"]}  Â·  {scores["red"]} Red'
    elif mode=="trial":
        detail="Demon’s Champion"
    elif mode in harbor.ISLANDS and standings:
        detail=f'{standings[0]["objective"]} gold secured'
    elif mode=="hill" and standings:
        detail=f'{standings[0]["objective"]:.2f} control points'
        draw=len(standings)>1 and standings[0]["objective"]==standings[1]["objective"]
        if draw:title,winners="Draw",set()
    elif mode=="monster":
        winners={p["id"] for p in standings if (p["id"]==monster)==comeback}
        title=title if comeback else "Survivors"
        detail=f'{room["eaten"]} lives taken'
    result=dict(title=title,mode=mode,hunter=monster,detail=detail,draw=draw,winners=list(winners),
                        comeback=comeback,rows=standings)
    if test_winner is not None:result["test"]=True
    if port:=room.get("portgame"):
        # Keep the gameplay ranking untouched. Only merge stats for display.
        standings=result["rows"]=[dict(row,damageTaken=room["players"][row["id"]].get("damageTaken",0))
                                   for row in standings]
        port.finish_report(standings)
        result["killFeed"]=port.kill_feed.copy()
    awards=[]
    if mode!="monster":
        # Medal ties are shared. They never affect the team or solo win conditions.
        for key,label in (("damage","DAMAGE MVP"),("assists","SUPPORT MVP"),("bestRun","STREAK MVP")):
            best=max((r[key] for r in standings),default=0)
            if best:
                names=[r["name"] for r in standings if r[key]==best]
                awards.append([label," & ".join(names),best,key])
    result["awards"]=awards
    if mode=="ctf":
        result["scores"]=dict(scores)
    return result


def publish_result(room):
    result=room["result"]=room.pop("locked")
    mode,standings,winners,draw=(result[k] for k in ("mode","rows","winners","draw"))
    room.update(bombs=[],deadline=0,monster="")
    participants=room.get("participants",())
    # A stand-in keeps the original slot in the standings but cannot earn SR.
    # Only matches with a connected finisher may advance the ladder.
    finished=any(pid in participants and not p.get("bot") and not p.get("absent")
                 for pid,p in room["players"].items())
    eligible=mode not in harbor.ISLANDS or (mode=="hero" and (HOSTED or LOCAL_ONLY))
    ranked=(eligible and finished and len(standings)>=2 and not draw
            and not result.get("test") and not room.get("practice_commands"))
    room["result"]["ranked"]=ranked
    if ranked:
        # All slots contribute to placement and the third-place damage bonus.
        teams=mode in ("ctf","monster")
        average=sum(row.get("damage",0) for row in standings)/len(standings)
        entries=[]
        for place,row in enumerate(standings,1):
            p=room["players"].get(row["id"])
            if not p or p.get("absent") or (p["id"] not in participants and not p.get("bot_account")):continue
            profile=score_profile(p)
            if not profile.get("user"):continue
            won=p["id"] in winners
            points=(30 if won else -10) if teams else accounts.placement_change(row,place,len(standings),won,average)
            entries.append((profile,p,won,points,None if teams else place))
        if entries:
            task=asyncio.create_task(save_scores(entries,room["duels"],teams))
            pending_saves.add(task)
            task.add_done_callback(pending_saves.discard)
    for pid, p in list(room["players"].items()):
        if p.get("bot"):
            detach_fighter(room, pid)
    room["phase"] = "result"
    room["place"] = "hub"
    room["packs"] = []
    room.pop("battle",None)
    room.pop("portgame",None)
    room["pending"] = set(room["players"])
    room["ult"] = ""
    room["ult_until"] = 0
    room["items"] = []
    for i, p in enumerate(room["players"].values()):
        spot = HUB_SPAWNS[i%len(HUB_SPAWNS)]
        p.update(stun_end=0,vortex_safe=0,brine=0,skill_at=0,active=0,gold=False,pull=None,root=0,dodge=False, knife=False, laser=False, streak=0, safe=0,wall_end=0,wall_ready=0,bomb_ready=0)
        p["x"], p["y"] = spot
        p["hp"] = 100
        p["alive"] = True
        p["shield"] = 0
        p["harbor"]=False
        if "lobby_look" in p:p["look"]=p.pop("lobby_look")
        heroes.reset(p)
        p["team"] = ""
        p["surf_until"] = 0.0
    broadcast(room, snap_of(room))


def return_player_to_lobby(player):
    home=below_deck()
    pid=player["id"]
    fresh=new_player(home,pid,player["name"],hub_spawn(home),look=player.get("lobby_look",player["look"]))
    fresh.update({key:player[key] for key in ("session","special","skin","writer","queue","pump","resume") if key in player},party=player.get("party"))
    player.clear()
    player.update(fresh,resetting=True)
    player["session"]["room"]=HUB_CODE
    home["players"][pid]=player
    enqueue(player,{**snap_of(home),"t":"lobby_reset"})


def update_match(room, dt, now):
    if room.get("repairs") and room["place"]=="arena":repair_deck(room,now)
    if room.get("invite"):
        resolve_invite(room,now)
    if room.get("place") != "arena":
        if room["phase"]=="hub":
            if not room.get("battle") or not room["battle"].practice:
                room["battle"]=heroes.Arena(sys.modules[__name__],room,True)
            room["battle"].tick(dt,now)
        for p in room["players"].values():
            if 0<p["wall_end"]<=now:lower_wall(p,now)
        if room.get("phase") == "result" and not room["pending"]:
            room["phase"] = "hub"
            room["mode"] = ""
            if room.get("return_to"):
                return_to_deck(room)
                return
        if now >= room.get("next_snap", 0):
            room["next_snap"] = now + 0.045
            broadcast(room, snap_of(room))
        return
    if "joining" in room:
        # A failed load or a lost connection only releases that slot. The
        # usual reconnect window stays bounded even if the world never ends.
        for p in list(room_members(room).values()):
            if p.get("absent"):
                if now-p["absent"]>30:
                    leave_party(p)
                    remove_model_player(room,p)
            elif "model_deadline" in p and (now>=p["model_deadline"] or room["phase"]!="play"):
                remove_model_player(room,p)
                return_player_to_lobby(p)
        if not room["players"] or all(p.get("bot") for p in room["players"].values()):return
    elif room.get("portgame") and all(p.get("bot") for p in room["players"].values()):
        if all(now-p.get("absent",0)>30 for p in room["players"].values()):
            for code,entry in list(rooms.items()):
                if entry is room:rooms.pop(code)
        return
    if room.get("loading"):
        waiting=room["players"].keys()-room["loaded"]
        # Never turn a slow client's timeout into a false ready signal.
        if waiting:
            if now>=room["load_deadline"]:
                restart_lobby(room)
            return
        room.pop("loading")
        room["portgame"].preparation(now)
        room.update(deadline=room["portgame"].until,next_snap=0)
    if room["phase"] in FINALS:
        finale(room,dt,now)
        return
    real=now
    if room["phase"]=="play":
        now=combat_time(room,real)
        dt=max(0,now-combat_time(room,real-dt))
        if room.get("portgame"):
            port=room["portgame"]
            port.tick(real)
            now=combat_time(room,real)
            if port.finished:
                end_match(room,real)
                return
            if port.locked:
                if real>=room.get("next_snap",0):
                    room["next_snap"]=real+.05
                    broadcast(room,snap_of(room))
                return
        if not room.get("portgame") and not room["overtime"] and real>=room["deadline"]+(0 if room["mode"]=="pit" else 3):
            rows=ranking(room)
            if room["mode"]=="hill" and len(rows)>1 and round(rows[0]["objective"],2)==round(rows[1]["objective"],2):
                room.update(overtime=True,deadline=real+3600)
            else:
                end_match(room,now)
                return
        storm_tick(room,now)
    if room["phase"]=="play" and room["mode"]=="ctf":
        tick_flags(room,now)
        for p in room["players"].values():
            if p["alive"] and p["team"]:
                flag_contact(room,p,now)
                if max(room["ctf_score"].values())>=3:break
        if max(room["ctf_score"].values() or [0])>=3 and now<room["deadline"]:
            end_match(room, now)
            return
    if room["phase"] == "ready":
        if now >= room["deadline"]:
            room.update(phase="play", deadline=room["started"]+{"ctf":180,"hill":150,"harbor":600,"pit":PIT["seconds"]}.get(room["mode"],MATCH_LEN))
            storm_tick(room,now)
            if room.get("portgame"):room["battle"].now=now
            else:save_moment(room,now)
            broadcast(room,snap_of(room))
        return
    history=room["history"]
    if not room.get("portgame") and (not history or now-history[-1][0]>=.045):
        save_moment(room,now)
    if room["mode"] in HERO_MODES:room["battle"].tick(dt,now)
    tick_combat(room,dt,now)
    if room.get("ult") and now > room.get("ult_until", 0):
        room["ult"] = ""
    tick_items(room, now)
    if room["mode"]=="hill":
        inside=[p for p in room["players"].values() if p["alive"] and math.dist(position(p),(1400,672))<=HILL_RADIUS]
        room["control"]="contested" if len(inside)>1 else inside[0]["id"] if inside else ""
        if len(inside)==1:
            leader=inside[0]
            gain=hill_gain(room,leader,now,dt)
            leader["objective"]+=gain
            if int(leader["objective"]/4)!=int((leader["objective"]-gain)/4) or room["overtime"]:
                moment(room,leader,65 if room["overtime"] else 18+leader["objective"]*.45,"KING OF THE KEEP")
            if not room.get("overtime"):
                leader["objective"]=min(HILL_TARGET,leader["objective"])
            if leader["objective"]>=HILL_TARGET and now<room["deadline"] and not room.get("overtime"):
                end_match(room,now)
                return
        if room.get("overtime"):
            scores=sorted((round(p["objective"],2) for p in room["players"].values()),reverse=True)
            if len(scores)<2 or scores[0]>scores[1]:
                end_match(room,now)
                return
    tick_bots(room, dt, now)

    if real >= room.get("next_snap", 0):
        room["next_snap"] = real + 0.045
        broadcast(room, snap_of(room))


async def on_mode(room, player, msg):
    if room.get("phase") != "hub" or room.get("place") == "arena":
        return
    mode = str(msg.get("mode") or "")
    if mode not in MODES or room.get("starting"):
        return
    if mode=="model" and msg.get("direct") is True:
        join_model(room,[player],time.monotonic())
        return
    if room.get("invite"):
        return
    map_id = msg.get("map", "riviera")
    if not isinstance(map_id, str) or map_id not in MAP_BUTTONS:
        return
    x, y = MAP_BUTTONS[map_id]
    if math.hypot(player["x"] - x, player["y"] - y) > 160:
        return
    room["map"] = map_id
    room.update(invite=time.monotonic()+20,proposal=mode,ready={player["id"]})
    broadcast(room,snap_of(room))


def flag_contact(room, player, now):
    if room.get("place") != "arena" or room.get("mode") != "ctf" or not player["alive"]:
        return
    team = player.get("team") or ""
    if team not in ("blue", "red"):
        return
    flags = room["flags"]
    carried = next(((name, flag) for name, flag in flags.items() if flag.get("carrier") == player["id"]), None)
    home = FLAG_HOME[team]
    if carried and math.hypot(player["x"] - home[0], player["y"] - home[1]) < 90:
        if flags[team]["state"] != "home":
            return
        room["ctf_score"][team] += 1
        player["objective"] += 1
        for name, flag in flags.items():
            flag["state"] = "home"
            flag["carrier"] = ""
            flag["x"], flag["y"] = FLAG_HOME[name]
        escapes=sum(1 for _,actors,*_ in room["history"][-160:]
                    if (pose:=actors.get(player["id"])) and (pose[6]&1 or pose[7]))
        moment(room,player,70+player["objective"]*3+min(12,100-player["hp"])+min(12,escapes),"PLUNDER RUN")
        broadcast(room, snap_of(room))
        return
    for name, flag in flags.items():
        if math.hypot(player["x"] - flag["x"], player["y"] - flag["y"]) > 74:
            continue
        if flag["state"] == "home" and name != team:
            flag["state"] = "carried"
            flag["carrier"] = player["id"]
            moment(room,player,22,"FLAG HEIST")
            broadcast(room, snap_of(room))
            return
        if flag["state"] == "dropped":
            if name == team:
                flag["state"] = "home"
                flag["carrier"] = ""
                flag["x"], flag["y"] = FLAG_HOME[name]
                moment(room,player,44,"SAVED THE COLOURS")
            else:
                flag["state"] = "carried"
                flag["carrier"] = player["id"]
            broadcast(room, snap_of(room))
            return


SPECIALS=dict(hand=18,boots=14,heal=22,golden=35,blast=90,pierce=25)


def special_move(room,p,msg,now):
    key=p["special"]
    if now<p.get("skill_at",0) or p.get("gold"):
        return
    a=num(msg.get("a"),p["a"])
    dx,dy=math.cos(a),math.sin(a)
    event=dict(t="special",id=p["id"],key=key,x=p["x"],y=p["y"],a=a)
    others=[q for q in room["players"].values() if q is not p and q["alive"] and not allies(q,p)]
    if key=="heal":
        if p["hp"]>=100:
            return
        p["hp"]=min(100,p["hp"]+HEAL)
    elif key=="hand":
        for d in range(24,651,10):
            x,y=p["x"]+dx*d,p["y"]+dy*d
            event.update(tx=x,ty=y)
            if room_blocked(room,x,y,5):
                break
            q=next((q for q in others if math.dist((x,y),position(q))<65 and now>=q["safe"]),None)
            if q and now>=q.get("stun_end",0):
                x,y=p["x"]+dx*44,p["y"]+dy*44
                if room_blocked(room,x,y,20) or (room["mode"] not in WIDE and in_lagoon(x,y,20,room["mode"])) or in_palm(x,y,20):
                    x,y=position(p)
                q.update(pull=(now,*position(q),p["id"],x-p["x"],y-p["y"]),root=now+1.15,dodge=False)
                event.update(target=q["id"],tx=x,ty=y,d=d)
                break
    elif key=="golden":
        p["gold"]=True
    elif key=="blast":
        for q in others:
            if math.dist(position(p),position(q))<=270:
                hurt_player(room,q,p,500,source="blast")
        p["hp"]=100
    else:
        p["active"]=now+(1 if key=="boots" else 6)
    p["skill_at"]=now+SPECIALS[key]
    broadcast(room,event)
    broadcast(room,snap_of(room))


def shield_command(room,player,msg,now):
    if msg.get("up") and now>=player["wall_ready"] and not player["wall_end"]:
        player.update(a=num(msg.get("a"),player["a"]),wall_end=now+WALL_TIME,dodge=False,knife=False)
    elif not msg.get("up"):
        lower_wall(player,now)
    enqueue(player,dict(t="wall_ack",up=bool(msg.get("up"))))
    broadcast(room,snap_of(room))


def lower_wall(p,now):
    if p["wall_end"]:
        p["wall_ready"] = min(now,p["wall_end"])+WALL_CD
        p["wall_end"] = 0


def blocks_shot(room,p,angle,amt,x=None,y=None):
    if p.get("wall_end",0) <= combat_time(room):
        return False
    # Trace the actual projectile line back to the finite shield plane.
    delta = angle + math.pi - p["a"]
    if math.cos(delta) <= .001:
        return False
    dx = num(x,p["x"])-p["x"]
    dy = num(y,p["y"])-p["y"]
    if math.hypot(dx,dy)>65:
        dx=dy=0
    nx,ny=math.cos(p["a"]),math.sin(p["a"])
    offset = dy*nx-dx*ny+(34-dx*nx-dy*ny)*math.tan(delta)
    if abs(offset)>43:
        return False
    broadcast(room,dict(t="deflect",id=p["id"],offset=offset,heavy=amt>=100))
    return True


def advance_bomb(room,g,dt):
    left,right=horizontal_limits(room["mode"])
    # Sweep the barrel as well as the flight so a close wall still deflects it.
    steps=max(1,math.ceil(dt*THROW_SPEED/6))
    for _ in range(steps):
        top,bottom=(SHIP_TOP,SHIP_BOTTOM) if room["mode"]=="deck" else (WALL,arena_height(room)-WALL)
        for axis,lo,hi in (("x",left,right),("y",top,bottom)):
            v="v"+axis
            old=g[axis]
            g[axis]+=g[v]*dt/steps
            if (not lo+8 <= g[axis] <= hi-8 or room_blocked(room,g["x"],g["y"],8)
                    or in_palm(g["x"],g["y"],8) or (room["mode"] not in WIDE and in_lagoon(g["x"],g["y"],8,room["mode"]))):
                g[axis]=old
                g[v]*=-.86


def tick_combat(room,dt,now):
    for p in room["players"].values():
        if p.get("pull"):
            start,x,y,owner_id,ox,oy=p["pull"]
            owner=room["players"].get(owner_id)
            if not owner or not owner["alive"]:
                p.update(pull=None,root=0,x=x,y=y)
                continue
            tx,ty=owner["x"]+ox,owner["y"]+oy
            if room_blocked(room,tx,ty,20) or (room["mode"] not in WIDE and in_lagoon(tx,ty,20,room["mode"])) or in_palm(tx,ty,20):
                tx,ty=position(owner)
            t=clamp((now-start-.14)/.46,0,1)
            k=t*t*(3-2*t)
            p.update(x=x+(tx-x)*k,y=y+(ty-y)*k)
            if t>=1:
                p.pop("pull")

    for p in room["players"].values():
        if 0 < p["wall_end"] <= now:
            lower_wall(p,now)
    for g in room["bombs"][:]:
        until=min(now,g["end"])
        advance_bomb(room,g,until-g["updated"])
        g["updated"]=until
        if now < g["end"]:
            continue
        room["bombs"].remove(g)
        if room["mode"]=="dm":
            for i,b in enumerate(CARGO):
                if circle_hits(g["x"],g["y"],GRENADE_RADIUS,b):
                    break_cover(room,i,BOMB_DAMAGE,now)
        broadcast(room,dict(t="blast",owner=g["owner"],x=g["x"],y=g["y"],r=GRENADE_RADIUS))
        owner=room["players"].get(g["owner"])
        for p in room["players"].values():
            d=math.dist(position(g),position(p))
            if owner and p is not owner and p["alive"] and not p["dodge"] and now>=p["safe"] and d<GRENADE_RADIUS:
                hurt_player(room,p,owner,max(1,round(BOMB_DAMAGE*(1-d/GRENADE_RADIUS))),source="grenade")


def ranking(room):
    port=room.get("portgame")
    def order(p):
        if port and port.standalone:
            # Final Stand rewards survival, even if a fallen pirate got more kills.
            return (p["id"]!=port.champion,not p["alive"],-p["hp"],-p["damage"],-p["frags"])
        team_score=room["ctf_score"].get(p["team"],0)
        return (-team_score,-p.get("objective",0),-p["frags"],p["deaths"])
    rows=sorted(room["players"].values(),key=order)
    return [{k:(p.get("wallet",0) if k=="powerups" else p.get(k,0)) for k in ("id","look","name","team","frags","deaths","bounties","powerups","objective","bestRun","assists","damage")} for p in rows]


# Hunt combat is authoritative. Both bot and human shots use the same sweep.
BOSS_HP=(0,900,3400,6200)
HUNT_DROPS=(("Heal",360,672,16),("Heal",2080,672,16),("Haste",740,260,18),
            ("Haste",1700,1084,18),("Fury",1700,260,22),("Fury",740,1084,22),
            ("Ward",1220,170,24),("Ward",1220,1174,24),("Overcharge",1220,672,32),
            ("Dash",370,890,12),("Dash",2070,454,12))

def hunt_setup(room,boss,now):
    n=len(room["players"])-1
    room.update(deadline=0,standings=None,phase="chase",supplies=[0]*len(HUNT_DROPS),shots=[],crew_size=n,last_contact=now)
    for p in room["players"].values():
        beast=p is boss
        hp=BOSS_HP[n] if beast else 100
        p.update(lives=1 if beast else 3,hp=hp,cap=hp,team="beast" if beast else "crew",
                 armed="pistol" if beast else "ak",energy=100,regen=0,tired=0,vision=0,scan_at=0,
                 slam=0,slam_at=0,safe=0,fire_at=0,ward=0,haste=0,fury=0,charge=0,recharges=0,
                 push_until=0,pressure=0,chain=0,last_kill=0,evaded=0,last_hit=now,rope=None)
    save_moment(room,now)

def hunt_loss(room,boss,q,now):
    q.update(alive=False,hp=0,respawn_at=now+2,dodge=False,lives=q["lives"]-1,
             deaths=q["deaths"]+1,ward=0,haste=0,fury=0,charge=0,rope=None)
    boss["objective"]+=1
    boss["frags"]+=1
    room["eaten"]+=1
    room["last_contact"]=now
    a,b=[p.get("session",{}).get("user") for p in (boss,q)]
    if a and b:room["duels"].append((a,b))
    boss["chain"]=boss.get("chain",0)+1 if now-boss.get("last_kill",0)<9 else 1
    boss["last_kill"]=now
    moment(room,boss,20*boss["chain"]+5*(not q["lives"]),"TERROR OF THE DEEP")

def exposed(p,now):
    return p["alive"] and not p["dodge"] and now>=max(p["safe"],p["ward"])

def hunt_action(room,p,key,now):
    if not p["alive"] or not p["hp"] or now<p["root"] or p["slam"]:return
    if key=="bite":
        if now<p["bite_at"]:return
        targets=[q for q in room["players"].values() if q is not p and exposed(q,now)
                 and math.dist(position(p),position(q))<=BITE_RANGE and clear_shot(room,position(p),position(q))]
        if not targets:return
        q=min(targets,key=lambda q:math.dist(position(p),position(q)))
        p.update(a=math.atan2(q["y"]-p["y"],q["x"]-p["x"]),root=now+2,bite_at=now+2,boost_end=0,hp=min(p["cap"],p["hp"]+round(p["cap"]*.024)))
        hunt_loss(room,p,q,now)
        broadcast(room,dict(t="bite",id=p["id"],victim=q["id"]))
        return
    if now<p["tired"]:return
    if key=="vision" and now>=p["scan_at"]:
        p.update(vision=now+4,scan_at=now+11)
        return
    if key=="boost" and now>=p["boost_at"]:
        p.update(boost_end=now+1.25,boost_at=now+2.6)
        cost=38
    elif key=="slam" and now>=p["slam_at"]:
        p.update(slam=now+.65,root=now+.65,slam_at=now+6,boost_end=0)
        cost=55
    else:return
    p["energy"]=max(0,p["energy"]-cost)
    p["regen"]=now+2.4
    if not p["energy"]:
        p.update(tired=now+3.6,boost_end=0,vision=0,regen=now+3.6)

def slam_wave(room,boss,now):
    boss["slam"]=0
    x,y=position(boss)
    broadcast(room,dict(t="wave",x=x,y=y))
    for q in room["players"].values():
        if q is boss or not exposed(q,now) or math.dist(position(q),(x,y))>SLAM_RADIUS or not clear_shot(room,(x,y),position(q)):continue
        q["hp"]=max(0,q["hp"]-42-5*room["crew_size"])
        if not q["hp"]:
            hunt_loss(room,boss,q,now)
            continue
        a=math.atan2(q["y"]-y,q["x"]-x)
        q.update(push_until=now+.22,root=now+.22,impulse=a,rope=None)

def pulse(room,p,a,now):
    if not p["alive"] or now<p["fire_at"] or now<p["root"]:return
    charged=now<p["charge"]
    p.update(fire_at=now+(.14 if charged else .225),a=a)
    x,y=position(p)
    damage=(22 if charged else 16)*(1.45 if now<p["fury"] else 1)
    room["shots"].append(dict(owner=p["id"],x=x,y=y,vx=880*math.cos(a),vy=880*math.sin(a),
                              radius=4,life=1.2,muzzle_time=26/880,damage=damage,pierce=False,weapon="ak"))
    broadcast(room,dict(t="shot",id=p["id"],x=x,y=y,a=a,w="ak"))

def boss_hit(room,boss,p,damage,now):
    if boss["hp"]<=0:return
    hit=min(boss["hp"],round(damage*(1.55 if now<boss["tired"] else 1)))
    boss["hp"]-=hit
    room["last_contact"]=now
    p["damage"]+=hit
    p["objective"]+=hit
    p["pressure"]=(p["pressure"] if now-p["last_hit"]<2 else 0)+hit
    p["last_hit"]=now
    broadcast(room,dict(t="pulse_hit",id=p["id"],damage=hit,x=boss["x"],y=boss["y"]))
    if not boss["hp"]:
        boss["deaths"]=1
        boss["lives"]=0
        a,b=[q.get("session",{}).get("user") for q in (p,boss)]
        if a and b:room["duels"].append((a,b))
        p["frags"]+=1
        moment(room,p,57+min(18,p["pressure"]/12),"KRAKEN SLAYER")
    elif p["alive"] and p["pressure"]>=60:
        moment(room,p,min(52,p["pressure"]/5)+(14 if boss["tired"]>now else 0),"BREAKER OF CHAINS")

def hunt_tick(room,boss,dt,now):
    # Close idle chases without putting the fight on a timer.
    boss["hunting"]=now-room["last_contact"]>15
    if boss["slam"] and now>=boss["slam"]:slam_wave(room,boss,now)
    if now>=boss["regen"] and now>=boss["root"]:
        boss["energy"]=min(100,boss["energy"]+dt*13)
    for p in room["players"].values():
        if p is boss or not p["alive"]:continue
        if p["push_until"]>now:
            for _ in range(8):
                x=p["x"]+math.cos(p["impulse"])*dt*70
                y=p["y"]+math.sin(p["impulse"])*dt*70
                if walkable(x,y,"monster"):p.update(x=x,y=y)
            continue
        if (p["dodge"] or p["rope"]) and math.dist(position(p),position(boss))<165 and now>=p.get("evaded",0):
            p["evaded"]=now+1
            moment(room,p,12+min(28,p["pressure"]/6),"ESCAPE ARTIST")
        for i,(name,x,y,delay) in enumerate(HUNT_DROPS):
            if now<room["supplies"][i] or math.dist(position(p),(x,y))>42:continue
            if name=="Heal":
                if p["hp"]>=100:continue
                p["hp"]=min(100,p["hp"]+45)
            elif name=="Dash":
                p["recharges"]+=1
                p["evade_at"]=0
            elif name=="Ward":p["ward"]=now+2.5
            elif name=="Haste":p["haste"]=now+4
            elif name=="Overcharge":p["charge"]=now+5
            else:p["fury"]=now+6
            p["powerups"]+=1
            room["supplies"][i]=now+delay
            broadcast(room,dict(t="supply",id=p["id"],name=name,x=x,y=y))
    room["shots"]=[s for s in room["shots"] if advance_bot_shot(room,s,dt,now)]
    if now-room["history"][-1][0]>=.045:save_moment(room,now)


def hunt_items(room,now):
    return [[name,x,y] for i,(name,x,y,_) in enumerate(HUNT_DROPS) if now>=room["supplies"][i]]

def finale(room,dt,now):
    players=room["players"]
    if room["phase"] in ("score","highlight","triumph","outro"):
        if now>=room["deadline"]:
            end_match(room,now)
        return
    if room["phase"] in ("reveal","versus") and room["monster"] not in players:
        room.update(phase="freeze",monster="",deadline=now+FREEZE)
        broadcast(room,snap_of(room))
    if room["phase"]=="freeze":
        if now<room["deadline"]:
            return
        eligible=list(players)
        if len(eligible)<2:
            restart_lobby(room)
            return
        room.update(phase="reveal",monster=random.choice(eligible),deadline=now+REVEAL)
        broadcast(room,snap_of(room))
        return
    if room["phase"]=="reveal":
        if now<room["deadline"]:
            return
        room.update(phase="versus",deadline=now+INTRO)
        order=list(players.values())
        order.sort(key=lambda p:p["id"]!=room["monster"])
        for i,p in enumerate(order):
            x,y=HUNT_START[i]
            p.update(active=0,root=0,pull=None,gold=False,x=x,y=y,alive=True,hp=100,safe=0,shield=0,wall_end=0,
                     dodge=False,knife=False,surf_until=0,bite_at=0,boost_at=0,boost_end=0,rope=None,evade_at=0,evade_end=0,route_at=0,life=1)
            set_level(p,1)
    monster=players.get(room["monster"])
    if not monster or len(players)<2:
        room["boss_won"]=bool(monster)
        end_match(room,now)
        return
    if room["phase"]=="versus" and now<room["deadline"]:
        if room.get("intro_deadline")!=room["deadline"]:
            room["intro_deadline"]=room["deadline"]
            broadcast(room,snap_of(room))
        return
    if room["phase"]=="versus" and now>=room["deadline"]:
        hunt_setup(room,monster,now)
    if room["phase"]=="chase":
        beast_nav=beast_routes[room["mode"]]
        def crew_alive():return any(p["lives"] for p in players.values() if p is not monster)
        if crew_alive():hunt_tick(room,monster,dt,now)
        if monster["hp"]<=0 or not crew_alive():
            room.update(phase="triumph",deadline=now+2,boss_won=monster["hp"]>0)
            broadcast(room,snap_of(room))
            return
        for p in players.values():
            if not p["alive"] and p["lives"] and now>=p["respawn_at"]:
                # Separate survivors without respawning one beside the beast.
                def escape(spot):
                    gap=math.dist(spot,position(monster))
                    spacing=min((math.dist(spot,position(q)) for q in players.values() if q["alive"]),default=0)
                    return min(gap,1000)+min(spacing,370)
                x,y=max(spawns(room),key=escape)
                p.update(x=x,y=y,alive=True,hp=100,safe=now+CHASE_IMMUNITY,dodge=False,life=p["life"]+1)
            if not p["alive"] or not p.get("bot"):
                continue
            if now<p.get("root",0):continue
            beast=p is monster
            prey=[q for q in players.values() if q is not p and q["alive"] and not allies(q,p)]
            if not prey:
                continue
            target=min(prey,key=lambda q:math.dist(position(q),position(p))) if beast else monster
            a=math.atan2(target["y"]-p["y"],target["x"]-p["x"])+(0 if beast else math.pi)
            if beast:
                pos,goal=position(p),position(target)
                plan=now>=p["route_at"] or p.get("quarry")!=target["id"]
                boost=now>=p.get("boost_at",0) and math.dist(pos,goal)>350
                if plan or boost:
                    direct=deck_clear(room,pos,goal,RADIUS*MONSTER_SIZE) if room.get("repairs") else beast_nav.clear(pos,goal)
                if boost and direct:
                    hunt_action(room,p,"boost",now)
                if 105<math.dist(pos,goal)<SLAM_RADIUS-21 and now>=p["slam_at"] and now>=p["tired"]:
                    hunt_action(room,p,"slam",now)
                    continue
                if plan:
                    p.update(route_at=now+.28,quarry=target["id"],
                             path=[] if direct else beast_nav.smooth(pos,beast_nav.route(pos,goal)))
                path=p["path"]
                while path and math.dist(pos,path[0])<18:
                    path.pop(0)
                if path and math.dist(pos,goal)>BITE_RANGE:
                    a=math.atan2(path[0][1]-p["y"],path[0][0]-p["x"])
            else:
                distance=math.dist(position(p),position(monster))
                if distance<850 and now>=p["fire_at"] and clear_shot(room,position(p),position(monster)):
                    pulse(room,p,a-math.pi+random.uniform(-.135,.135),now)
                    p["fire_at"]+=.15
                if distance>550:a+=math.pi
                elif distance>320:a+=1.4*p["strafe"]
                if now>=p["evade_at"] and math.dist(position(p),position(monster))<150:
                    p.update(evade_at=now+2.6,evade_end=now+.17,evade_angle=a+random.choice((-1.15,1.15)))
                p["dodge"]=now<p["evade_end"]
                if p["dodge"]:
                    a=p["evade_angle"]
            r=RADIUS*(MONSTER_SIZE if beast else 1)
            for turn in (0,.8,-.8,1.56,-1.56,math.pi):
                step=dt*(BOT["chaseBaseSpeed"]*MONSTER_SPEED*(1.22 if p["hunting"] else 1)*(1.65 if now<p["boost_end"] else .48 if now<p["tired"] else 1) if beast else BOT["dodge"] if p['dodge'] else PLAYER["speed"]*(1.24 if now<p['haste'] else 1))
                x,y=p["x"]+step*math.cos(a+turn),p["y"]+step*math.sin(a+turn)
                lo,hi=horizontal_limits(room["mode"])
                if (lo+r<x<hi-r and WALL+r<y<arena_height(room)-WALL-r and not room_blocked(room,x,y,r)
                    and not in_lagoon(x,y,r,room["mode"]) and not in_palm(x,y,r)):
                    p.update(x=x,y=y,a=a+turn if beast else math.atan2(monster["y"]-y,monster["x"]-x))
                    break
            if beast and math.dist(position(p),position(target))<=BITE_RANGE:
                hunt_action(room,p,"bite",now)
                if room["phase"]!="chase":
                    return
    broadcast(room,snap_of(room))


async def warm_routes():
    # Build navigation caches in small batches before the first chase.
    for mode,nav in beast_routes.items():
        lo,hi=horizontal_limits(mode)
        for x in range((lo//32)*32,hi,nav.step):
            for y in range(64,DM_H if mode=="dm" else WORLD_H,nav.step):
                if nav.valid((x,y)):nav.neighbors((x,y))
            await asyncio.sleep(.01)


tick_stats = dict(tick=0, ms=0, late=0, overruns=0, skipped=0)


async def world_tick():
    asyncio.create_task(warm_routes())
    timer = time.TickTimer()
    try:
        await run_ticks(timer)
    finally:
        timer.close()


async def run_ticks(timer):
    # Anchor 20 Hz simulation to monotonic deadlines, not tick processing time.
    # Limit catch-up to two steps after a stall to avoid a snapshot burst.
    step = TUNING["tick"]
    due = time.monotonic()+step
    while True:
        await timer.wait(due)
        now = time.monotonic()
        if now-due >= 2*step:
            tick_stats["skipped"] += int((now-due)/step)-1
            due = now-step
        while due <= now:
            start = time.monotonic()
            tick_stats["tick"] += 1
            tick_stats["late"] = round((start-due)*1000, 3)
            if due>=ffa.next_event:
                launch_searches(due)
            for room in list(rooms.values()):
                if not (room["players"] or room.get("joining")) or due < room.get("retry_tick_at", 0):
                    continue
                try:
                    update_match(room, step, due)
                except Exception:
                    # A bad room must not stop snapshots for every other room.
                    # Back off so a persistent fault cannot flood the log at 20 Hz.
                    room["retry_tick_at"] = due + 1
                    logging.getLogger(__name__).exception("Tick failed in %s", room.get("mode") or "hub")
                else:
                    room.pop("retry_tick_at", None)
            elapsed = time.monotonic()-start
            tick_stats["ms"] = round(elapsed*1000, 3)
            if elapsed > step:
                tick_stats["overruns"] += 1
                tick_stats["lastOverrun"] = dict(tick=tick_stats["tick"], ms=tick_stats["ms"],
                                                 at=round(start*1000, 3))
            due += step


def on_pack(room, player, msg):
    try:
        index = int(msg.get("i"))
    except (TypeError, ValueError):
        return
    if room["place"]!="arena" or index < 0 or index >= len(room["packs"]):
        return
    pack = room["packs"][index]
    dist = math.dist(pack_spots(room)[index],position(player))
    cap = max_hp(room, player)
    if not player["alive"] or not pack["ready"] or player["hp"] >= cap or dist > 90:
        enqueue(player, {"t": "packno", "i": index, "ready": pack["ready"]})
        return
    before = player["hp"]
    player["hp"] = min(cap, player["hp"] + HEAL)
    pack["ready"] = False
    pack["timer"] = PACK_WAIT
    if room["mode"]=="hill" and index==4:
        # Only one active infirmary. The next one opens across the hall.
        room["north_pack"]=not room["north_pack"]
        pack["timer"]=18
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


def available_captains():
    return menu_players | rooms.get(HUB_CODE,{}).get("players",{})


def refresh_menu():
    if not menu_players:return
    roster=[dict(id=p["id"],name=p["name"],look=p["look"],skin=p["skin"],
                 registered=bool(p["session"].get("user")),grouped=bool(p.get("party")),queued=p["id"] in ffa)
            for p in menu_players.values()]
    for pid,p in menu_players.items():
        enqueue(p,dict(t="dock",id=pid,crew=roster,party=sorted(p.get("party") or ())))


def enter_menu(session,writer,host,msg,previous=None):
    pid=previous["id"] if previous else secrets.token_hex(8)
    session["menu_id"]=pid
    p=menu_players[pid]=dict(id=pid,name=session["account"],look=msg["look"],skin=selected_skin(msg),
        session=session,writer=writer,host=host,party=previous.get("party") if previous else None,
        queue=Outbox(deflate=TUNNEL and msg.get("snapshots")=="zlib1"))
    p["pump"]=asyncio.create_task(pump(p))
    refresh_menu()


def exit_menu(session):
    pid=session.pop("menu_id",None)
    if not pid:return
    cancel_search(pid)
    peer=menu_players.pop(pid,None)
    if peer:
        leave_party(peer)
        peer["pump"].cancel()
        refresh_menu()


def search_update():
    for pid,count in ffa.searching.items():
        p=menu_players.get(pid) or rooms.get(HUB_CODE,{}).get("players",{}).get(pid)
        if p:enqueue(p,dict(t="search",count=count))
    refresh_menu()


def cancel_search(pid):
    if pid not in ffa:return
    peers=available_captains()
    for member in ffa.cancel(pid,time.monotonic()):
        if member in peers:enqueue(peers[member],dict(t="search",cancelled=True))
    search_update()


def find_match(player,now):
    pid=player["id"]
    if pid in ffa:return
    if now<player.get("search_at",0):
        enqueue(player,dict(t="search",error="Please wait a moment before searching again."))
        return
    player["search_at"]=now+.5
    peers=available_captains()
    ids=sorted(player.get("party") or {pid})
    for member in ids:
        p=peers.get(member)
        if (not p or p.get("choosing") or p.get("resetting") or member in ffa
                or member in rooms.get(HUB_CODE,{}).get("ready",())):
            enqueue(player,dict(t="search",error="Wait for your party to be ready."))
            return
        if member in menu_players and already_playing(p["session"]):
            enqueue(player,dict(t="search",error="A party member is already playing."))
            return
    # Prevent a second connection from queuing the same account twice.
    seen=set()
    for member in (*ffa.searching,*ffa.picking,*ids):
        p=peers[member]
        identity=(bool(p["session"].get("user")),p["name"].casefold())
        if identity in seen:
            enqueue(player,dict(t="search",error="A captain with this name is already in the queue."))
            return
        seen.add(identity)
    if ffa.enter(ids,now):search_update()


def launch_searches(now):
    ready=ffa.pop_ready(now)
    peers=available_captains()
    hub=rooms.get(HUB_CODE)
    for ids in ready:
        ids=[pid for pid in ids if pid in peers]
        if not ids:continue
        match=ffa.start_selection(ids,now)
        for pid in ids:
            enqueue(peers[pid],dict(t="search",count=MATCH_SIZE,pick=match.token,seconds=round(match.deadline-now)))
    for match in ffa.take_selections(now):
        ids=match.ids
        if any(pid not in peers or (pid in menu_players and already_playing(peers[pid]["session"])) for pid in ids):
            for pid in ids:
                if pid in peers:enqueue(peers[pid],dict(t="search",error="A captain left. Search again."))
            continue
        code=secrets.token_hex(6)
        arena=rooms[code]=fresh_room()
        arena.update(return_to=HUB_CODE,direct_arrivals={})
        for pid in ids:
            p=peers[pid]
            if pid not in menu_players and hub.get("battle"):hub["battle"].clear_attacks(p)
            if pid in match.choices:p["look"],p["skin"]=match.choices[pid]
            enqueue(p,dict(t="search",count=MATCH_SIZE,found=True))
            if pid in menu_players:
                arena["direct_arrivals"][pid]=p["host"]
                board(p["session"],p["writer"],p,code,arena,(0,0))
            else:
                forget_player(hub,pid)
                arena["players"][pid]=hub["players"].pop(pid)
                p["session"]["room"]=code
        begin_match(arena,"hero",now)
    if hub and hub["players"]:broadcast(hub,snap_of(hub))
    search_update()


async def on_say(room, player, msg):
    text = clean_chat(msg.get("text"))
    if not text:
        return
    now = time.monotonic()
    if now - player.get("last_say", 0) < 0.35:
        return
    player["last_say"] = now
    channel=msg.get("channel","room")
    if channel in ("party","whisper"):
        # Never put private messages in the room log, speech bubbles or replay.
        peers=room["players"]
        if room["phase"]=="hub":peers=available_captains()
        target=msg.get("id")
        if channel=="party":
            recipients=player.get("party") or set()
        else:
            recipients={target,player["id"]} if isinstance(target,str) else set()
        audience=[peers[pid] for pid in recipients if pid in peers and not peers[pid].get("bot")]
        if len(audience)<2 or player["id"] not in recipients:
            enqueue(player,dict(t="say",channel="notice",name="Chat",text="No one available on this channel."))
            return
        for peer in audience:
            enqueue(peer,dict(t="say",channel=channel,id=player["id"],name=player["name"],text=text,
                to=target if channel=="whisper" else None))
        return
    if channel!="room" or player["id"] in menu_players:return
    row = {"name": player["name"], "text": text}
    log = room.setdefault("chat", [])
    log.append(row)
    del log[:-8]
    broadcast(room, {"t": "say", "id": player["id"], "name": row["name"], "text": row["text"]})


async def on_spawn(room, player, msg):
    if room.get("portgame"):return  # Harbor owns its respawn clock, including sudden death.
    if room["mode"] in ("hill",*HERO_MODES) and combat_time(room) < player.get("respawn_at", 0):
        return
    if player["alive"] and player["hp"] > 0:
        return
    x = num(msg.get("x"), player["x"])
    y = num(msg.get("y"), player["y"])
    if room["mode"] in (*WIDE,*HERO_MODES):
        spot=respawn_spot(room,player)
    else:
        spot, dist = nearest_spawn(x, y)
        if dist > 140:
            spot = pick_spawn(room)
    player["x"], player["y"] = spot
    player["tide_until"]=0
    player["weapon"]=heroes.best(player)
    player["hp"] = player["xp_budget"] = heroes.cap(player)
    player["alive"] = True
    player["dodge"] = False
    player["knife"] = False
    set_level(player, player["level"])
    now=combat_time(room)
    player["safe"] = now + SAFE_TIME
    if room["mode"] in HERO_MODES:heroes.boost_respawn(player,now)
    enqueue(player, {"t": "spawned", "x": spot[0], "y": spot[1], "level":player["level"]})
    broadcast(room, snap_of(room))


def return_to_deck(room):
    lobby=below_deck()
    for p in room["players"].values():
        rooms.pop(p["session"]["room"],None)
        p["session"]["room"]=HUB_CODE
        heroes.reset(p,True)
        lobby["players"][p["id"]]=p
    if room.get("result"):
        lobby["result"]=room["result"]
    broadcast(lobby,snap_of(lobby))


def restart_lobby(room):
    # Keep each live WebSocket and its outbound queue, but discard round state.
    humans = [p for p in room["players"].values() if not p.get("bot")]
    bot_limit = room["bot_limit"]
    home=room.get("return_to")
    room.clear()
    room.update(fresh_room())
    room["bot_limit"] = bot_limit
    for i, old in enumerate(humans):
        pid = old["id"]
        player = new_player(room, pid, old["name"], HUB_SPAWNS[i%len(HUB_SPAWNS)],look=old["look"])
        player.update(session=old["session"],special=old["special"],look=old["look"],skin=old.get("skin",""), writer=old["writer"], queue=old["queue"],
                      pump=old["pump"], resetting=True,party=old.get("party"),resume=old.get("resume"))
        old.clear()
        old.update(player)
        room["players"][pid] = old
    broadcast(room, {**snap_of(room), "t": "lobby_reset"})
    if home:return_to_deck(room)


CONSOLE_COMMANDS = {"lobby": restart_lobby}


def console_message(room, player, msg):
    name = msg.get("command")
    if not LOCAL_ONLY:
        enqueue(player,dict(t="console",text="Test commands are only available on localhost."))
        return
    if name=="end":
        port=room.get("portgame")
        if (room["place"]!="arena" or room["phase"]!="play" or room.get("loading")
                or port and (port.finished or port.winner is not None or port.standalone and port.phase=="prize")):
            enqueue(player,dict(t="console",text="End requires an active match."))
            return
        end_match(room,time.monotonic(),test_winner=player["id"])
        enqueue(player,dict(t="console",text="Test victory. No SR awarded.",close=True))
        return
    if name in ("bot0", "bot1", "bot2", "bot3"):
        limit = room["bot_limit"] = int(name[-1])
        if HUB_CODE in rooms:rooms[HUB_CODE]["bot_limit"]=limit
        if room["place"] == "arena" and room["phase"] in ("ready","play"):
            room["practice_commands"]=True
            fill_bots(room, combat_time(room))
            broadcast(room, snap_of(room))
            count = sum(1 for p in room["players"].values() if p.get("bot") and not p.get("absent"))
            text = f"Bots in match: {count}."
            if count < limit:
                text += f" Max {limit} when more slots open."
        else:
            text = f"Next match allows up to {limit} bots."
        enqueue(player, {"t": "console", "text": text})
        return
    if name=="god":
        room["practice_commands"]=True
        player["god"]=not player.get("god")
        enqueue(player,dict(t="console",text="God mode "+("ON" if player["god"] else "OFF")))
        return
    if name in ("demon","chest"):
        port=room.get("portgame")
        if not port or port.model or port.standalone or room["phase"]!="play" or port.phase not in ("gate","islands"):
            enqueue(player,dict(t="console",text="Only available on the Campaign island."))
            return
        room["practice_commands"]=True
        now=time.monotonic()
        if port.phase=="gate":port.start_forest(now)
        if name=="demon":port.lift(now)
        else:port.warn_chest(now)
        broadcast(room,snap_of(room))
        if name=="chest":enqueue(player,dict(t="console",text="Treasure chest in 30 seconds!"))
        return
    if room.get("portgame"):return
    command = CONSOLE_COMMANDS.get(name) if isinstance(name, str) else None
    if command is None:
        enqueue(player, {"t": "console", "text": "Unknown command."})
        return
    command(room)
    enqueue(player, {"t": "console", "text": "Practice Range reset for everyone."})


def leave_party(player):
    group=player.pop("party",None)
    if group:
        group.discard(player["id"])
        if len(group)<2:group.clear()


def party_action(room,player,msg,now):
    """Invitations in the main menu and on the practice ship."""
    if room["phase"]!="hub":return
    action=msg.get("action")
    pid=player["id"]
    if pid in ffa:
        return
    if action=="leave":
        leave_party(player)
        return
    if action=="decline":
        player.pop("party_offer",None)
        return
    target=msg.get("id")
    other=room["players"].get(target) if isinstance(target,str) else None
    if not other or other is player or other.get("bot"):return
    if target in ffa:return
    if action=="invite":
        if now<player.get("next_party",0) or other.get("party") or len(player.get("party") or ())>=MATCH_SIZE:return
        if other.get("party_offer",(None,0))[1]>now:return
        player["next_party"]=now+1
        other["party_offer"]=(pid,now+30)
        enqueue(other,dict(t="party",id=pid,name=player["name"]))
    elif action=="accept" and not player.get("party"):
        sender,expiry=player.pop("party_offer",(None,0))
        if sender!=target or now>=expiry:return
        group=other.get("party") or {target}
        if len(group)>=MATCH_SIZE:return
        group.add(pid)
        player["party"]=other["party"]=group


async def contact_message(session, writer, msg):
    user=session.get("user")
    op=msg.get("action","list")
    label=msg.get("name","")
    if (not user or not (HOSTED or not TUNNEL) or op not in ("list","search","request","accept","remove")
            or not isinstance(label,str) or len(label)>16 or not accounts.available()):
        return
    gate="contacts_"+op
    now=time.monotonic()
    if now<session.get(gate,0):
        return
    session[gate]=now+(.14 if op=="search" else .4 if op=="list" else .2)

    async def deliver(sock,client,data):
        if not client["id"]:
            await send_json(sock,data)
        else:
            player=session_player(client)
            if player and player.get("session") is client:
                enqueue(player,data)

    try:
        async with accounts.gate:
            result=await asyncio.to_thread(accounts.contacts,user,op,label.strip())
            if not isinstance(result,dict) or not all(k in result for k in ("links","found","changed")):
                raise ValueError("Invalid contact response")
    except (OSError,ValueError,sqlite3.Error):
        await deliver(writer,session,dict(t="contacts",error="Friend service unavailable."))
        return
    online={}
    for client in active_sessions.values():
        key=client.get("user")
        if not key:
            continue
        player=session_player(client)
        if player and not player.get("absent"):
            hub=client["room"]==HUB_CODE
            online[key]=["Practice Range" if hub else "In match",player["look"],client["id"] if hub else None]
        elif peer:=menu_players.get(client.get("menu_id")):
            online.setdefault(key,["Main menu",peer["look"],peer["id"]])
        else:
            online.setdefault(key,["Online",None,None])
    links=[[friend,state,*(online.get(friend.casefold(),[]) if state=="friend" else [])]
           for friend,state in result["links"]]
    changed=result["changed"]
    await deliver(writer,session,dict(t="contacts",links=links,action=op,query=label,
                                      found=result["found"],changed=changed))
    if changed:
        for sock,client in list(active_sessions.items()):
            if client is not session and client.get("user") in (user,label.strip().casefold()):
                try:
                    await deliver(sock,client,dict(t="contacts",refresh=True))
                except (ConnectionError,OSError):
                    pass


def session_player(session):
    room=rooms.get(session["room"])
    if room:
        pid=session["id"]
        return room["players"].get(pid) or room.get("joining",{}).get(pid)


async def handle_message(session, writer, host, raw):
    try:
        msg = json.loads(raw)
    except json.JSONDecodeError:
        return
    if not isinstance(msg, dict):
        return
    kind = msg.get("t")
    if visits and visits.paused and kind in ("account","guest") and not session.get("account"):
        await send_json(writer,dict(t="error",msg="Maintenance in progress. Please try again shortly."))
        return
    peer=menu_players.get(session.get("menu_id"))
    pid=session.get("menu_id") or session.get("id")
    if pid in ffa.picking:
        if kind=="search":
            look=msg.get("look")
            if isinstance(look,str) and look in LOOKS:
                ffa.lock(pid,msg.get("pick"),look,selected_skin(msg),time.monotonic())
        if kind in ("search","hello","dock","party","leave_lobby","mode","ready","outfit"):return
    if peer and kind in ("account","guest","resume"):return
    if kind=="dock" and not session["id"] and session.get("account"):
        if msg.get("heroProtocol")!=HERO_PROTOCOL or not isinstance(msg.get("look"),str) or msg["look"] not in LOOKS:
            return
        if not peer:
            enter_menu(session,writer,host,msg)
        elif peer["id"] not in ffa:
            peer["choosing"]=msg.get("choosing") is True
            outfit=(msg["look"],selected_skin(msg))
            now=time.monotonic()
            if outfit!=(peer["look"],peer["skin"]) and now>=peer.get("outfit_at",0):
                peer["outfit_at"]=now+.2
                peer["look"],peer["skin"]=outfit
                refresh_menu()
        return
    if kind=="search":
        captain=peer or (session_player(session) if session.get("room")==HUB_CODE else None)
        if captain:
            if msg.get("cancel") is True:cancel_search(captain["id"])
            elif msg.get("mode")=="hero":find_match(captain,time.monotonic())
        return
    if peer and kind in ("party","say"):
        dock=dict(phase="hub",players=menu_players)
        if kind=="say":await on_say(dock,peer,msg)
        else:
            before=set(peer.get("party") or ())
            party_action(dock,peer,msg,time.monotonic())
            if before!=(peer.get("party") or set()):refresh_menu()
        return
    if kind=="contacts":
        await contact_message(session,writer,msg)
        return
    if kind=="resume" and not session["id"] and msg.get("heroProtocol")==HERO_PROTOCOL:
        token=msg.get("token")
        for code,room in rooms.items():
            if not room.get("portgame") or room["phase"]!="play":continue
            for pid,p in room_members(room).items():
                if not token or not p.get("absent") or p.get("resume")!=token:continue
                session.update((k,v) for k,v in p["session"].items() if k!="address")
                p.update(session=session,writer=writer,bot=False,travel=0,state_ack=0,
                         queue=Outbox(deflate=TUNNEL and msg.get("snapshots") == "zlib1"))
                p.pop("absent")
                p["pump"]=asyncio.create_task(pump(p))
                if p.get("model_ticket"):
                    send_model_loading(room,p)
                    return
                if room.get("loading"):
                    room["loaded"].discard(pid)
                    room["load_progress"][pid]=0
                snap=snap_of(room)
                snap["match"]["layout"]=room["portgame"].layout()
                enqueue(p,snap)
                return
        await send_json(writer,dict(t="no_resume"))
        return
    if kind=="guest" and not session["id"]:
        session.update(user=None,rating=None)
        session["account"]=clean_name(msg.get("name")) if str(msg.get("name") or "").strip() else "Guest-"+secrets.token_hex(3)
        await send_json(writer,dict(t="account",name=session["account"]))
        return
    if kind=="account" and not session["id"]:
        if (TUNNEL and not HOSTED) or not accounts.available():
            await send_json(writer,dict(t="error",msg="Account storage unavailable. Reload for guest mode."))
            return
        if (time.monotonic()<session.get("retry",0) or
                (HOSTED and (not home_host.logins.allow(session["address"]) or
                 (msg.get("create") is True and not home_host.registrations.allow(session["address"]))))):
            await send_json(writer,dict(t="error",msg="Too many attempts. Please wait before trying again."))
            return
        session["retry"]=time.monotonic()+1
        try:
            async with accounts.gate:
                account=await asyncio.to_thread(accounts.login,msg.get("name"),msg.get("password"),msg.get("create") is True)
        except (OSError,sqlite3.Error,ValueError):
            await send_json(writer,dict(t="error",msg="Account service unavailable. Try guest mode."))
            return
        name,rating=account or (None,None)
        session.update(account=name,user=name.casefold() if name else None,rating=rating)
        await send_json(writer,dict(t="account",name=name) if name else dict(t="error",msg="Name taken or incorrect credentials."))
        return
    # The signed-in menu has no fighter, spot or snapshot stream. Only return
    # the public lobby roster and the same records available after boarding.
    if kind=="briefing" and not session["id"] and session.get("account"):
        now=time.monotonic()
        cooldown="board_at" if msg.get("board") else "briefing_at"
        if now<session.get(cooldown,0):
            return
        session[cooldown]=now+1
        data=dict(t="briefing",crew=[[p["name"],p["look"]]
            for p in rooms.get(HUB_CODE,{}).get("players",{}).values()
            if not p.get("bot") and not p.get("absent")])
        if (HOSTED or not TUNNEL) and accounts.available() and (msg.get("board") or session.get("user")):
            try:
                cached=session.get("briefing_cache")
                if not cached or cached[0]!=session.get("user") or now>=cached[1]:
                    async with accounts.gate:
                        stats=await asyncio.to_thread(accounts.stats,session.get("user") or "")
                    session["briefing_cache"]=cached=(session.get("user"),now+30,stats)
                data["records"]=cached[2] if msg.get("board") else dict(personal=cached[2]["personal"])
            except (OSError,sqlite3.Error,ValueError):
                data["records"]=dict(error="Records temporarily unavailable.")
        await send_json(writer,data)
        return
    if kind == "hello":
        await on_hello(session, writer, msg, host)
        return
    code = session["room"]
    player = session_player(session) if code else None
    if not player:
        return
    room = rooms[code]
    if kind == "diag":
        now = time.monotonic()
        echo = msg.get("echo")
        if (type(echo) in (float,int) and 0 <= echo < 2**53
                and now >= session.get("probe_at",0)):
            session["probe_at"] = now + .75
            queue = player.get("queue")
            enqueue(player,dict(t="diag",echo=echo,server=round(now*1000,3),
                                backlog=queue.qsize() if queue else 0,**tick_stats))
        return
    if player.get("model_ticket"):
        if kind=="assets_ready" and msg.get("token")==player["model_ticket"] and room["phase"]=="play":
            enter_model(room,player,time.monotonic())
        elif kind=="leave_harbor":
            remove_model_player(room,player)
            return_player_to_lobby(player)
        return
    if kind=="leave_lobby":
        if room["phase"]!="hub" or room.get("starting") or code!=HUB_CODE:return
        # Stop the room's snapshot pump before handing the same socket back
        # to briefing. A later hello creates a fresh player and deflate stream.
        player.pop("writer",None)
        if room.get("battle"):room["battle"].clear_attacks(player)
        await remove_player(code,player["id"],keep_party=msg.get("menu") is True)
        session.update(id=None,room=None)
        session.pop("briefing_at",None)
        await send_json(writer,dict(t="lobby_left"))
        if msg.get("menu") is True:
            enter_menu(session,writer,host,dict(look=player["look"],skin=player.get("skin"),
                       snapshots=msg.get("snapshots")),player)
        return
    if kind=="party":
        party_action(room,player,msg,time.monotonic())
        return
    if player["id"] in ffa and kind in ("mode","ready","outfit"):return
    if room.get("loading"):
        if kind in ("asset_progress","assets_ready") and msg.get("token")==room["loading"]:
            pid=player["id"]
            percent=100 if kind=="assets_ready" else min(99,int(num(msg.get("progress"))))
            if percent>room["load_progress"].get(pid,0):
                room["load_progress"][pid]=percent
                if percent==100:room["loaded"].add(pid)
                broadcast(room,snap_of(room))
        if kind not in ("leave_harbor","say","console_command"):return
    if kind=="outfit":
        if (room["phase"]=="hub" and not room.get("invite")
                and isinstance(msg.get("look"),str) and msg["look"] in LOOKS
                and isinstance(msg.get("special"),str) and msg["special"] in SPECIALS):
            player.update(look=msg["look"],special=msg["special"],skin=selected_skin(msg),gold=False,active=0)
            broadcast(room,snap_of(room))
        return
    if kind=="stats" and room["phase"]=="hub" and (HOSTED or not TUNNEL) and accounts.available():
        if not now_stats(player):
            enqueue(player,player.get("recent_stats",dict(t="stats",error="Try again in one second.")))
            return
        try:
            async with accounts.gate:
                data=await asyncio.to_thread(accounts.stats,session.get("user") or "")
            player["recent_stats"]=data
            enqueue(player,data)
        except (OSError,sqlite3.Error,ValueError):
            enqueue(player,dict(t="stats",error="Leaderboard unavailable."))
        return
    if kind=="ready" and room.get("invite") and msg.get("mode")==room["proposal"] and time.monotonic()<room["invite"]:
        room["ready"].add(player["id"])
        resolve_invite(room,time.monotonic())
        return
    # Ignore arena updates already in transit when the lobby was reset.
    if player.get("resetting"):
        if kind == "lobby_ready":
            player["resetting"] = False
        return
    if kind=="leave_harbor" and room.get("portgame") and room["phase"] in ("ready","play"):
        # Detach just this explorer without ending the session for friends.
        code=player["session"]["room"]
        if code==MODEL_CODE:
            remove_model_player(room,player)
            return_player_to_lobby(player)
            return
        # Voluntary departure hands the slot to a permanent bot.
        replacement=player.copy()
        for key in ("writer","pump","queue","session","party","resume","god"):replacement.pop(key,None)
        replacement.update(bot=True,think=0,fire_at=0,path=[],aim_error=0,strafe=1,dodge_ready=0,dodge_until=0)
        room["players"][player["id"]]=replacement
        if room.get("loading"):
            room["loaded"].add(player["id"])
            room["load_progress"][player["id"]]=100
        room["battle"].clear_attacks(player)
        if any(not q.get("bot") or q.get("absent") for q in room["players"].values()):
            fill_bots(room,combat_time(room))
            broadcast(room,snap_of(room))
        else:rooms.pop(code,None)
        return_player_to_lobby(player)
        return
    if kind == "console_command":
        if room["phase"] in FINALS and msg.get("command") not in ("lobby","restart","monster","10"):
            return
        console_message(room, player, msg)
        return
    if kind == "continue":
        room["pending"].discard(player["id"])
        return
    if player["id"] in room["pending"]:
        return
    now=time.monotonic()
    if room.get("portgame"):
        port=room["portgame"]
        if kind=="model_zone":
            if not (LOCAL_ONLY and session.get("local_editor") and port.model and port.phase=="islands"):return
            try:
                port.edit_zone(msg)
            except (ValueError,OSError) as exc:
                enqueue(player,dict(t="model_zone",error=str(exc) if isinstance(exc,ValueError) else "Save failed"))
                return
            broadcast(room,dict(t="model_zone",collision=port.nav.data,floors=port.chart.model["floors"],
                                state=port.zone_state(),saved=msg.get("action")=="save"))
            return
        if kind=="model_terrain":
            if (not LOCAL_ONLY or not port.model or port.phase!="islands"
                    or not isinstance(msg.get("values"),dict)
                    or now<getattr(port,"next_edit",0)):return
            port.next_edit=now+.06
            try:port.change_model(msg["values"])
            except ValueError as exc:
                enqueue(player,dict(t="model_zone",error=str(exc)))
                return
            snap=snap_of(room)
            snap["match"]["layout"]=port.layout()
            broadcast(room,snap)
            return
        if kind=="harbor":
            if room["phase"]=="play":
                port.interact(player,msg,port.clock(now))
            return
        if port.locked and kind!="say" and not (kind in ("state","train") and port.phase=="gate"):return
        if kind=="cast" and msg.get("voyage")!=port.revision:return
        now=port.clock(now)
    if room["phase"] in ("ready","score","highlight","freeze","reveal","versus","triumph","outro") and kind!="say":
        return
    if room["phase"]=="chase":
        if player["id"]==room["monster"] and kind in ("boost","bite","vision","slam"):
            hunt_action(room,player,kind,now)
        elif kind=="pulse" and player["id"]!=room["monster"]:
            pulse(room,player,num(msg.get("a"),player["a"]),now)
        if kind not in ("state","say"):
            return
    if room["phase"] in ("play","hub"):
        if kind=="hallGate":
            hall_portal(room,player,combat_time(room))
            return
        if kind=="train":
            battle=room.get("battle")
            if not battle or player.get("hero_key")!=player["look"]:return
            if battle.practice and room["phase"]=="hub":
                area=CABIN["range"]
                x,y=position(player)
                if not (area["north"][0]<=x<=area["east"][0] and
                        area["north"][1]+area["north"][3]<=y<=area["south"][1]):return
            elif (not battle.port or battle.port.phase not in ("gate","islands")
                  or msg.get("voyage")!=battle.port.revision or not player.get("learning")):return
            heroes.combat.train(player,msg.get("slot"),msg.get("rank"),msg.get("step",1))
            return
        if kind=="cast":
            battle=room.get("battle")
            if battle and player.get("hero_key")==player["look"] and battle.practice==(room["phase"]=="hub"):
                battle.now=combat_time(room)
                slot=msg.get("slot")
                a,d=num(msg.get("a")),num(msg.get("d"),300)
                if slot=="s" or (slot=="move" and (player["look"]=="rogue" or player["look"] in heroes.legends.HEROES)):
                    # Rebase a shared world-space aim on the authoritative origin.
                    x,y=num(msg.get("aimX"),None),num(msg.get("aimY"),None)
                    if x is not None and y is not None:
                        dx,dy=x-player["x"],y-player["y"]
                        d=math.hypot(dx,dy)
                        if d>.001:a=math.atan2(dy,dx)
                view=None
                if slot=="a" and player["look"] in heroes.HOMING:
                    raw_view=msg.get("fireView")
                    if isinstance(raw_view,list) and len(raw_view)==7:
                        view=tuple(num(n,None) for n in raw_view)
                        if None in view:view=None
                battle.request_cast(player,slot,a,d,num(msg.get("drag"),a),fire_view=view)
            return
        if kind not in ("state","spawn","mode","say"):return
        if kind=="spawn" and room["phase"]!="play":return
    if kind=="wall":
        clock=combat_time(room)
        if player["alive"] and player.get("root",0)<=clock and player.get("barrage",0)<=clock:
            shield_command(room,player,msg,clock)
        else:enqueue(player,dict(t="wall_ack",up=bool(msg.get("up"))))
        return
    if kind == "state":
        await on_state(room, player, msg)
    elif kind == "spawn":
        await on_spawn(room, player, msg)
    elif kind == "say":
        await on_say(room, player, msg)
    elif kind == "mode":
        await on_mode(room, player, msg)


async def read_headers(reader, data=b""):
    while b"\r\n\r\n" not in data and len(data) < 65536:
        chunk = await reader.read(1024)
        if not chunk:
            break
        data += chunk
    head, sep, rest = data.partition(b"\r\n\r\n")
    if not sep or len(head)>65536:
        return "", b""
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


async def websocket(reader, writer, headers, rest, address=None):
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
    session = {"id": None, "room": None, "address": address}
    if LOCAL_ONLY and headers.get("origin") in (f"http://127.0.0.1:{PORT}",f"http://localhost:{PORT}"):
        session["local_editor"]=True
    active_sessions[writer]=session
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
                if visits and session.get("account") and writer not in visits.live:
                    visits.observe(writer,session,rooms,menu_players,ffa.searching)
    except (ConnectionError, OSError, asyncio.IncompleteReadError, RuntimeError):
        pass
    finally:
        active_sessions.pop(writer,None)
        if visits and writer in visits.live:
            visits.observe(writer,session,rooms,menu_players,ffa.searching)
            visits.close(writer)
        exit_menu(session)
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
    if TUNNEL and ("\\" in raw or ":" in raw or "\0" in raw or ".." in raw.split("/")):
        return None
    target = (ROOT / raw.lstrip("/")).resolve()
    if not target.is_relative_to(ROOT) or not target.is_file():
        return None
    if TUNNEL:
        parts = target.relative_to(ROOT).parts
        if parts != ("index.html",) and parts[0] not in {"js", "css", "img", "sfx"}:
            return None
        if any(part.startswith(".") for part in parts):
            return None
    if target.suffix.lower() not in TYPES:
        return None
    return target


@lru_cache(maxsize=128)
def compressed_asset(target, modified, size):
    # The modification time and size invalidate cached representations.
    return gzip.compress(target.read_bytes(), compresslevel=2, mtime=0)


def accepts_gzip(value):
    for entry in value.lower().split(","):
        coding, _, options = entry.strip().partition(";")
        if coding.strip() == "gzip":
            try:
                return not options or float(options.strip().removeprefix("q=")) > 0
            except ValueError:
                return False
    return False


def public_index(target, zipped):
    # Edge caches can give individual JS files different lifetimes. Version
    # the whole module graph, including lazy imports, on each page load.
    # Only changed files get new URLs. Scandir provides mtimes on Windows.
    source = target.read_text(encoding="utf-8")
    modules = {}
    with os.scandir(ROOT / "js") as entries:
        for entry in entries:
            if not entry.name.startswith(".") and entry.name.endswith(".js") and entry.is_file():
                path = "./js/" + entry.name
                modules[path] = f"{path}?v={entry.stat().st_mtime_ns:x}"
    mapping = json.dumps({"imports": modules}, sort_keys=True).replace("<", "\\u003c")
    head, start, tail = source.partition('<script type="importmap">')
    _, end, tail = tail.partition("</script>")
    def stylesheet(match):
        path = match[1]
        return f'href="{path}?v={(ROOT / path).stat().st_mtime_ns:x}"'
    head = re.sub(r'href="(css/[\w./-]+\.css)(?:\?[^"]*)?"', stylesheet, head)
    body = (head + start + mapping + end + tail).encode()
    return gzip.compress(body, compresslevel=2, mtime=0) if zipped else body


async def serve_static(writer, url_path, headers=None, keep=False):
    if url_path=="/storage":
        info={"accounts":(HOSTED or not TUNNEL) and accounts.available(),"heroProtocol":HERO_PROTOCOL,"deckHeight":DM_H}
        if HOSTED:info["instance"]=home_host.INSTANCE
        body=json.dumps(info).encode()
        writer.write(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"+body)
        await writer.drain()
        return
    if url_path.split("?", 1)[0] == "/whoami":
        origin = share_origin((headers or {}).get("host", "") if TUNNEL else "")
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
    headers = headers or {}
    stat = target.stat()
    ext = target.suffix.lower()
    local_index = LOCAL_ONLY and target.name == "index.html"
    live_index = TUNNEL and target.name == "index.html"
    zipped = (not local_index and stat.st_size >= 1024 and
              ext in (".json",".js",".css",".svg",".html") and
              accepts_gzip(headers.get("accept-encoding","")))
    tag = f'"{stat.st_mtime_ns:x}-{stat.st_size:x}-{int(zipped)}-{int(local_index)}"'
    cache = "no-cache" if ext in (".html",".js",".css",".json") else "max-age=3600"
    if live_index:
        body = await asyncio.to_thread(public_index, target, zipped)
        tag = f'"{hashlib.sha256(body).hexdigest()}"'
        cache = "no-store"
    connection = "keep-alive" if keep else "close"
    common = (f"ETag: {tag}\r\nVary: Accept-Encoding\r\nCache-Control: {cache}\r\n"
              f"Connection: {connection}\r\n\r\n")
    if headers.get("if-none-match") == tag:
        writer.write(("HTTP/1.1 304 Not Modified\r\n"+common).encode())
        await writer.drain()
        return keep
    encoding = ""
    if live_index:
        encoding = "Content-Encoding: gzip\r\n" if zipped else ""
    elif zipped:
        body = await asyncio.to_thread(compressed_asset,target,stat.st_mtime_ns,stat.st_size)
        encoding = "Content-Encoding: gzip\r\n"
    else:
        body = await asyncio.to_thread(target.read_bytes)
    if local_index:
        body = b"".join(line for line in body.splitlines(True) if b"https://fonts." not in line)
    head = (f"HTTP/1.1 200 OK\r\nContent-Type: {TYPES[ext]}\r\n"
            f"Content-Length: {len(body)}\r\n{encoding}{common}")
    writer.write(head.encode())
    # Give WebSocket traffic a turn during multi-MB downloads.
    view = memoryview(body)
    for start in range(0,len(view),65536):
        writer.write(view[start:start+65536])
        await writer.drain()
        if len(view)>65536:
            await asyncio.sleep(0)
    return keep


async def handle(reader, writer):
    rest = b""
    try:
        for index in range(100):
            head, rest = await asyncio.wait_for(read_headers(reader,rest),timeout=12)
            if not head:
                return
            request, headers = header_map(head)
            parts = request.split()
            if len(parts) != 3:
                return
            method, path, version = parts
            upgrade=headers.get("upgrade","").lower()=="websocket" and path.split("?",1)[0]=="/ws"
            address=None
            if HOSTED:
                status,address=home_host.access(headers,upgrade)
                if status==308:
                    writer.write(b"HTTP/1.1 308 Permanent Redirect\r\nLocation: https://dreadwake.cloud/\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                    await writer.drain()
                    return
                if status!=200 or (upgrade and not home_host.connections.allow(address)):
                    error=b"403 Forbidden" if status!=200 else b"429 Too Many Requests"
                    writer.write(b"HTTP/1.1 "+error+b"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                    await writer.drain()
                    return
            if upgrade:
                await websocket(reader, writer, headers, rest, address)
                return
            if method != "GET":
                writer.write(b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                await writer.drain()
                return
            keep = (version=="HTTP/1.1" and index<99 and
                    "close" not in headers.get("connection","").lower() and
                    "transfer-encoding" not in headers and "content-length" not in headers)
            if not await serve_static(writer,path,headers,keep):
                return
    except (ConnectionError, OSError, asyncio.IncompleteReadError, RuntimeError, ValueError):
        pass
    finally:
        writer.close()
        try:
            await writer.wait_closed()
        except (ConnectionError, OSError, RuntimeError):
            pass


async def discover_sharing():
    global PUBLIC_IP, LAN_IP, PORT_OPEN
    egress = await asyncio.to_thread(lan_ip)
    LAN_IP = await asyncio.to_thread(home_lan)
    print(f"LAN address: http://{LAN_IP}:{PORT}/", flush=True)
    looked_up = await asyncio.to_thread(fetch_public_ip)
    interfaces = set(await asyncio.to_thread(interface_ips))
    PUBLIC_IP = looked_up if looked_up and (looked_up in interfaces or egress == LAN_IP) else ""
    PORT_OPEN = await asyncio.to_thread(open_router_port, PORT, LAN_IP)
    print(f"Server address: {share_origin()}/", flush=True)
    if PORT_OPEN:
        print(f"Router accepted the TCP {PORT} mapping. External access is unverified.", flush=True)
    elif PUBLIC_IP and PUBLIC_IP not in interfaces:
        print(f"Forward TCP {PORT} to {LAN_IP} if {PUBLIC_IP} is unavailable.", flush=True)
    elif not PUBLIC_IP:
        print("No public address detected. Local play is available.", flush=True)


async def main():
    global visits
    harbor.preload_charts()
    host = "127.0.0.1" if LOCAL_ONLY or TUNNEL else "0.0.0.0"
    if HOSTED:
        home_host.prepare()
        if "--managed" in sys.argv:
            from host_activity import Visits
            visits = Visits(accounts.directory)
    elif LOCAL_ONLY:
        accounts.cloud = False
        accounts.url = accounts.api_key = accounts.token = ""
    if HOSTED or LOCAL_ONLY:
        bot_roster.update(accounts.bot_profiles())
    print(f"Starting Hero Arena on {host}:{PORT} ...", flush=True)
    try:
        server = await asyncio.start_server(handle, host, PORT)
    except OSError as error:
        raise SystemExit(f"Cannot listen on {host}:{PORT}. Check for another running server. {error}") from error
    print(f"Hero Arena v{HERO_PROTOCOL} | Deathmatch & Campaign", flush=True)
    print(f"Listening on {host}:{PORT}", flush=True)
    print(f"Local game: http://127.0.0.1:{PORT}/", flush=True)
    if not LOCAL_ONLY and not TUNNEL:
        print("Checking public address and router in the background ...", flush=True)
        asyncio.create_task(discover_sharing())
    asyncio.create_task(ensure_packs())
    world=asyncio.create_task(world_tick())
    async with server:
        if HOSTED and "--managed" in sys.argv:
            stopping=asyncio.Event()
            monitor=asyncio.create_task(home_host.monitor(visits,rooms,menu_players,active_sessions,ffa,stopping))
            stop=asyncio.create_task(home_host.wait_for_stop(visits,stopping,active_sessions,rooms))
            done,pending=await asyncio.wait((world,stop,monitor),return_when=asyncio.FIRST_COMPLETED)
            server.close()
            stopping.set()
            for task in pending:
                if task is not monitor:task.cancel()
            await monitor
            if pending_saves:await asyncio.gather(*list(pending_saves))
            for task in done:task.result()
        else:
            # start_server is already accepting connections. Surface a failed
            # simulation instead of serving a frozen world indefinitely.
            await world


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
