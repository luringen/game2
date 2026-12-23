"""Shared ship geometry for Captain's Lounge, Deathmatch and the Harbor."""
import json
import math
from pathlib import Path

def cabin_data(filename):
    source=Path(__file__).with_name("js").joinpath(filename).read_text(encoding="utf8")
    return json.loads(source.split("=",1)[1].strip().rstrip(";"))

CABIN=cabin_data("cabin.js")
DECK=cabin_data("cabin2.js")

def ship_planes(ship):
    # Same two rounding passes as js/ship.js. Convex inward planes also
    # cover the previously unused negative Y coordinates behind the cabin.
    points=ship["rail"]
    ring=points+[[x,2*ship["axis"]-y] for x,y in points[-2:0:-1]]
    for _ in range(2):
        ring=[((k*x+(4-k)*u)/4,(k*y+(4-k)*v)/4)
              for (x,y),(u,v) in zip(ring,ring[1:]+ring[:1]) for k in (3,1)]
    for (x,y),(u,v) in zip(ring,ring[1:]+ring[:1]):
        length=math.hypot(u-x,v-y)
        yield x,y,(y-v)/length,(u-x)/length


SHIP=CABIN["ship"]
SHIP_PLANES=tuple(ship_planes(SHIP))
SHIP_BASES=(SHIP["kraken"],SHIP["krakenBrow"])
CAPTAINS_VAULT=tuple(SHIP["vault"])

# Both maps use the same hull. Derive cover and hook rules from each
# layout so the match has no lingering lounge or training collisions.
def ship_layout(data):
    furniture=tuple((x,y-rise,w,h+rise) for x,y,w,h,rise in data["tables"])
    furniture+=tuple((s["x"],s["y"],s["w"],s["h"]) for s in data.get("sofas",()))
    if "gunCover" in data:
        guns=tuple((x+u,y+v,w,h) for x,y,_ in data["battery"] for u,v,w,h in data["gunCover"])
    else:
        guns=tuple((x-36,v-57,72,114) for x,y in SHIP["guns"] for v in (y,2*SHIP["axis"]-y))
    rise=data.get("freightRise",0)
    cargo=tuple((x,y-rise,w,h+rise) for x,y,w,h in data.get("freight",SHIP["cargo"]))
    walls=tuple(map(tuple,data["range"].values()))
    no_hook=walls+tuple(b for b in furniture if b[0]>=data["range"]["north"][0])+guns+(CAPTAINS_VAULT,)
    cover=(walls+tuple(map(tuple,data["quarter"].values()))+guns+cargo+(CAPTAINS_VAULT,)
           +tuple(map(tuple,data["walls"]))+furniture)
    return cover,no_hook


CABIN_COVER,CABIN_NO_HOOK=ship_layout(CABIN)
DECK_COVER,DECK_NO_HOOK=ship_layout(DECK)
