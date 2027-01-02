"""Model Map edits in hundredths of a percent of the square world."""
import json
from math import hypot
from pathlib import Path

FILE = Path(__file__).with_name("model_zones.json")
# Open can remove several earlier blocks. Limit the geometry passed to
# navigation, not the number of edits required to produce it.
MAX_POLYGONS = 1600
UNITS = 10000


def corners(bounds):
    # Four values are opposite corners of a legacy rectangle. An optional
    # fifth value is the full width about the directed centre line.
    x, y, u, v = bounds[:4]
    if len(bounds) == 4:
        return ((x, y), (u, y), (u, v), (x, v))
    dx, dy = u-x, v-y
    scale = bounds[4] / (2*hypot(dx, dy))
    px, py = -dy*scale, dx*scale
    return ((x-px, y-py), (u-px, v-py), (u+px, v+py), (x+px, y+py))


def validate(zone):
    if not isinstance(zone, list) or len(zone) not in (5, 6):
        raise ValueError("Invalid zone")
    mode, x, y, u, v, *width = zone
    if mode not in ("block", "open") or not all(type(n) is int and 0 <= n <= UNITS for n in zone[1:]):
        raise ValueError("Outside map")
    if width:
        if width[0] < 6 or hypot(u-x, v-y) < 6:
            raise ValueError("Drag a longer line or increase the width")
        if any(not 0 <= n <= UNITS for p in corners(zone[1:]) for n in p):
            raise ValueError("Outside map")
    elif u-x < 6 or v-y < 6:
        raise ValueError("Drag a larger rectangle")
    return zone


def load():
    zones = json.loads(FILE.read_text(encoding="utf-8"))
    if not isinstance(zones, list):
        raise ValueError("Invalid zone list")
    return [validate(z) for z in zones]


def save(zones):
    temp = FILE.with_suffix(".json.tmp")
    rows = [json.dumps(validate(z)) for z in zones]
    temp.write_text(("[\n  "+",\n  ".join(rows)+"\n]" if rows else "[]")+"\n", encoding="utf-8")
    temp.replace(FILE)


def split(poly, nx, ny, bound):
    """Split a convex footprint, interpolating the debug height on ramps."""
    keep, cut = [], []
    prev = poly[-1]
    a = nx*prev[0]+ny*prev[1]-bound
    if abs(a) < 1e-8:
        a = 0
    for point in poly:
        b = nx*point[0]+ny*point[1]-bound
        if abs(b) < 1e-8:
            b = 0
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


def opening(points):
    # Opposite cuts first, as in the original axis-aligned editor. The
    # inward normals are unit length so the seam tolerance is in world units.
    planes = []
    for i in (0, 2, 1, 3):
        x, y = points[i-1]
        u, v = points[i]
        length = hypot(u-x, v-y)
        nx, ny = (y-v)/length, (u-x)/length
        planes.append((nx, ny, nx*x+ny*y))
    xs, ys = zip(*points)
    return (min(xs), min(ys), max(xs), max(ys)), planes


def subtract(poly, rect, planes):
    x, y, u, v = rect
    xs, ys, _ = zip(*poly)
    if max(xs)<=x or min(xs)>=u or max(ys)<=y or min(ys)>=v:
        yield poly
        return
    # Don't fragment a wall that only intersects the opening's bounding
    # box. Emit the outside strips only if some interior was actually cut.
    rest = poly
    strips = []
    for plane in planes:
        outside, rest = split(rest, *plane)
        if len(rest)<3:
            yield poly
            return
        if len(outside)>=3:
            strips.append(outside)
    yield from strips


def apply(solids, floors, size, zones, height):
    polygons = []
    for (_, *xy), z in zip(solids, floors):
        zs = z if isinstance(z, list) else [z]*(len(xy)//2)
        polygons.append(list(zip(xy[::2],xy[1::2],zs)))
    for zone in zones:
        kind, *bounds = validate(zone)
        points = corners([v*size/UNITS for v in bounds])
        if kind=="block":
            polygons.append([(a,b,height(a,b)) for a,b in points])
        else:
            cut = opening(points)
            polygons = [part for poly in polygons for part in subtract(poly,*cut)]
        if len(polygons) > MAX_POLYGONS:
            raise ValueError("Too many wall pieces. Undo a cut or open a wider area.")
    solids[:] = [["cliff", *(n for x,y,z in poly for n in (x,y))] for poly in polygons]
    floors[:] = [[z for x,y,z in poly] for poly in polygons]
