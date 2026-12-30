"""Model Map edits in hundredths of a percent of the square world."""
import json
from pathlib import Path

FILE = Path(__file__).with_name("model_zones.json")
LIMIT = 128
UNITS = 10000


def validate(zone):
    if not isinstance(zone, list) or len(zone) != 5:
        raise ValueError("Invalid zone")
    mode, x, y, u, v = zone
    if mode not in ("block", "open") or not all(type(n) is int and 0 <= n <= UNITS for n in zone[1:]):
        raise ValueError("Outside map")
    if u-x < 6 or v-y < 6:
        raise ValueError("Drag a larger rectangle")
    return zone


def load():
    zones = json.loads(FILE.read_text(encoding="utf-8"))
    if not isinstance(zones, list) or len(zones) > LIMIT:
        raise ValueError("Invalid zone list")
    return [validate(z) for z in zones]


def save(zones):
    temp = FILE.with_suffix(".json.tmp")
    rows = [json.dumps(validate(z)) for z in zones]
    temp.write_text(("[\n  "+",\n  ".join(rows)+"\n]" if rows else "[]")+"\n", encoding="utf-8")
    temp.replace(FILE)


def split(poly, axis, bound, sign):
    """Split a convex footprint, interpolating the debug height on ramps."""
    keep, cut = [], []
    prev = poly[-1]
    a = (prev[axis]-bound)*sign
    for point in poly:
        b = (point[axis]-bound)*sign
        if a*b < 0:
            hit = tuple(p+(q-p)*a/(a-b) for p,q in zip(prev,point))
            keep.append(hit)
            cut.append(hit)
        if b <= 0:
            keep.append(point)
        if b >= 0:
            cut.append(point)
        prev, a = point, b
    return keep, cut


def subtract(poly, rect):
    # Emit only the outside strips. Adjacent clips still use the ordinary
    # swept-disc solver, including the player's radius at exposed corners.
    x,y,u,v = rect
    xs,ys,_ = zip(*poly)
    if max(xs)<=x or min(xs)>=u or max(ys)<=y or min(ys)>=v:
        yield poly
        return
    for axis,bound,sign in ((0,x,1),(0,u,-1),(1,y,1),(1,v,-1)):
        outside, poly = split(poly, axis, bound, sign)
        if len(outside)>=3:
            yield outside
        if len(poly)<3:
            break


def apply(solids, floors, size, zones, height):
    if len(zones)>LIMIT:
        raise ValueError("Zone limit reached")
    polygons = []
    for (_, *xy), z in zip(solids, floors):
        zs = z if isinstance(z, list) else [z]*(len(xy)//2)
        polygons.append(list(zip(xy[::2],xy[1::2],zs)))
    for zone in zones:
        kind, *bounds = validate(zone)
        rect = [v*size/UNITS for v in bounds]
        if kind=="block":
            x,y,u,v = rect
            polygons.append([(a,b,height(a,b)) for a,b in ((x,y),(u,y),(u,v),(x,v))])
        else:
            polygons = [part for poly in polygons for part in subtract(poly,rect)]
        if len(polygons)>1600:
            raise ValueError("Too many wall cuts")
    solids[:] = [["cliff", *(n for x,y,z in poly for n in (x,y))] for poly in polygons]
    floors[:] = [[z for x,y,z in poly] for poly in polygons]
