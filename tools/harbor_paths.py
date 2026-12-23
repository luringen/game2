"""Blender -b --factory-startup -P tools/harbor_paths.py

Bake the moonlit trail material. The wrapped Voronoi cells include an
overscan for light and contact shadows at the repeat boundaries.
"""
from math import hypot
from pathlib import Path
from random import Random
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from harbor_camps import setup, surface, stone, render


def cut(poly, dx, dy):
    # Clip to the nearer half-plane of the perpendicular bisector.
    out = []
    limit = (dx*dx + dy*dy)*.5
    x, y = poly[-1]
    d = dx*x + dy*y - limit
    for u, v in poly:
        f = dx*u + dy*v - limit
        if (d < 0) != (f < 0):
            out.append((x+(u-x)*d/(d-f), y+(v-y)*d/(d-f)))
        if f < 0:
            out.append((u, v))
        x, y, d = u, v, f
    return out


def sett(material, x, y, cell, rand):
    move = rand.uniform
    pts = []
    scale = move(.895, .987)
    for i, (u, v) in enumerate(cell):
        for a, b in (cell[i-1], cell[(i+1) % len(cell)]):
            k = min(.29, move(.3, 1.05)/max(.001, hypot(a-u, b-v)))
            pts.append((x+scale*(u+(a-u)*k), y+scale*(v+(b-v)*k)))
    n = len(pts)
    z = move(.15, .55)
    verts = [(a,b,-1) for a,b in pts] + [(a,b,z+move(-.105,.105)) for a,b in pts]
    sides = [(i,(i+1)%n,(i+1)%n+n,n+i) for i in range(n)]
    surface(material, verts, sides+[range(n-1,-1,-1), range(n,n*2)], move(.12,.33))


def pave():
    scene = setup(192,192,8)
    scene.camera.location = (0,0,500)
    scene.camera.rotation_euler = (0,0,0)
    stonework = [stone("Weathered slate",v,(1,.976,1.05)) for v in (.105,.127,.148,.166,.183,.212)]
    stonework += [stone("Limestone",.17,(1.13,1,.91)), stone("Gneiss",.124,(.87,1.05,1))]
    soil = stone("Soil",.065,(1,.86,.72))
    surface(soil,[(-130,-130,0),(130,-130,0),(130,130,0),(-130,130,0)],[(0,1,2,3)])
    # Slightly offset rows keep the pattern between laid setts and irregular flagstone.
    def seed(i,j):
        return Random(93 + i%22 + (j%25)*22)
    def site(i,j):
        rng = seed(i,j)
        return ((i+.5+rng.uniform(-.36,.36))*192/22-96, (j+.5+rng.uniform(-.36,.36))*192/25-96)

    for i in range(-2,24):
        for j in range(-2,27):
            x,y = site(i,j)
            cell = [(-12,-12),(12,-12),(12,12),(-12,12)]
            for a in range(i-2,i+3):
                for b in range(j-2,j+3):
                    if (a,b)!=(i,j):
                        u,v = site(a,b)
                        cell = cut(cell,u-x,v-y)
            rng = seed(i,j)
            if rng.randrange(32):
                sett(rng.choice(stonework),x,y,cell,rng)
    render(scene, "moonstone")


pave()
