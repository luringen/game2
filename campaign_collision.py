"""Campaign movement in world units. Keep the sweep in sync with harbor-collision.js."""
from functools import lru_cache
from math import floor, hypot, sqrt
from navigation import Navigation

CELL = 216
SKIN = .001


def cells(l, t, r, b):
    for i in range(floor(l/CELL), floor(r/CELL)+1):
        for j in range(floor(t/CELL), floor(b/CELL)+1):
            yield i, j


def inside(x, y, ring):
    odd = False
    a, b = ring[-1]
    for u, v in ring:
        if (b > y) != (v > y) and x < a+(y-b)*(u-a)/(v-b):
            odd = not odd
        a, b = u, v
    return odd


class Field(Navigation):
    """The same static geometry serves navigation, motion, and the client's overlay."""

    def __init__(self, boundary, solids, step=44):
        super().__init__(self.walk)
        self.step = step
        self.radius = 20
        self.data = dict(boundary=boundary, solids=solids, radius=self.radius)
        self.grid = {}
        self.interiors = {}
        self.edges = []
        for kind, *coords in solids:
            if len(coords) == 3:
                x, y, r = coords
                self.add(kind, x, y, x, y, r)
            else:
                points = list(zip(coords[::2], coords[1::2]))
                self.ring(kind, points)
                xs, ys = zip(*points)
                for key in cells(min(xs), min(ys), max(xs), max(ys)):
                    self.interiors.setdefault(key, []).append((kind, points))
        self.ring("coast", boundary)
        # Edge membership is immutable after construction. Cache small
        # cell rectangles, never the result of an actual collision test.
        self._candidates = lru_cache(maxsize=1024)(self._candidates)
        # A complete winding test is only needed in cells touched by the
        # coastline. Interior cells are very hot during crew pathfinding.
        xs, ys = zip(*boundary)
        self.shore = {key for key, ids in self.grid.items()
                      if any(self.edges[i][0] == "coast" for i in ids)}
        self.land = {(i,j) for i,j in cells(min(xs),min(ys),max(xs),max(ys))
                     if (i,j) not in self.shore and inside(i*CELL,j*CELL,boundary)}

    def ring(self, kind, points):
        for i, (x, y) in enumerate(points):
            self.add(kind, *points[i-1], x, y, 0)

    def add(self, kind, x, y, u, v, r):
        length = hypot(u-x, v-y)
        if not length and not r:
            return
        i = len(self.edges)
        self.edges.append((kind, x, y, (u-x)/(length or 1), (v-y)/(length or 1), length, r))
        for key in cells(min(x,u)-r, min(y,v)-r, max(x,u)+r, max(y,v)+r):
            self.grid.setdefault(key, []).append(i)

    def _candidates(self, l, t, a, b):
        return tuple(dict.fromkeys(i for x in range(l,a+1) for y in range(t,b+1)
                                   for i in self.grid.get((x,y), ())))

    def nearby(self, x, y, u, v, r):
        l, t = floor((min(x,u)-r)/CELL), floor((min(y,v)-r)/CELL)
        a, b = floor((max(x,u)+r)/CELL), floor((max(y,v)+r)/CELL)
        if l == a and t == b:
            return self.grid.get((l,t), ())
        if a-l>3 or b-t>3:
            return Field._candidates(self,l,t,a,b)
        return self._candidates(l,t,a,b)

    def blocked(self, x, y, r, coast=False, flying=False):
        for i in self.nearby(x,y,x,y,r):
            kind, a, b, tx, ty, length, extra = self.edges[i]
            if kind == "coast" and not coast or flying and kind not in ("coast","cliff"):
                continue
            dx, dy = x-a, y-b
            s = max(0, min(length, dx*tx+dy*ty))
            if (dx-tx*s)**2+(dy-ty*s)**2 < (r+extra)**2-1e-7:
                return True
        return any((not flying or kind == "cliff") and inside(x,y,ring)
                   for kind,ring in self.interiors.get((x//CELL,y//CELL), ()))

    def walk(self, x, y, flying=False):
        key = (x//CELL,y//CELL)
        dry = key in self.land or key in self.shore and inside(x,y,self.data["boundary"])
        return dry and not self.blocked(x,y,self.radius,True,flying)

    def link_clear(self, cell, dest):
        # Both endpoints were validated by the navigation grid. Still
        # sweep the link for narrow fences, posts and diagonal contacts.
        return not self.sweep(cell,dest)

    def sweep(self, start, end, radius=20, *, flying=False, coast=True):
        """First time of impact and contact normal for a disc starting in free space.

        Each segment contributes its parallel sides and the round cap at its
        start. The next segment in the closed ring supplies the other cap.
        """
        x, y = start
        u, v = end
        dx, dy = u-x, v-y
        dd = dx*dx+dy*dy
        if dd < 1e-14:
            return None
        best, hit = 1., None
        for i in self.nearby(x,y,u,v,radius):
            kind, a, b, tx, ty, length, extra = self.edges[i]
            if kind == "coast" and not coast or flying and kind not in ("coast","cliff"):
                continue
            rx, ry = x-a, y-b
            if length:
                nx, ny = -ty, tx
                gap = nx*rx+ny*ry
                if gap < 0:
                    gap, nx, ny = -gap, -nx, -ny
                speed = -(nx*dx+ny*dy)
                if speed > 1e-9 and gap >= radius-1e-7:
                    t = max(0., (gap-radius)/speed)
                    if t < best and 0 <= (rx+t*dx)*tx+(ry+t*dy)*ty <= length:
                        best, hit = t, (t,nx,ny)
            dot = rx*dx+ry*dy
            if dot >= 0:
                continue
            r = radius+extra
            det = dot*dot-dd*(rx*rx+ry*ry-r*r)
            if det > 1e-9:
                t = (-dot-sqrt(det))/dd
                if -1e-8 <= t < best:
                    best = max(t,0.)
                    hit = best, (rx+best*dx)/r, (ry+best*dy)/r
        return hit

    def clear(self, start, end):
        return self.walk(*start) and not self.sweep(start,end)

    def slide(self, start, end, *, flying=False, stop=False):
        x, y = start
        dx, dy = end[0]-x, end[1]-y
        for _ in range(5):
            hit = self.sweep((x,y),(x+dx,y+dy),flying=flying)
            if not hit:
                return x+dx, y+dy
            t, nx, ny = hit
            step = max(0, t-SKIN/hypot(dx,dy))
            x, y = x+step*dx, y+step*dy
            inward = dx*nx+dy*ny
            dx, dy = (dx-inward*nx)*(1-t), (dy-inward*ny)*(1-t)
            if stop or dx*dx+dy*dy < 1e-8:
                break
        return x, y
