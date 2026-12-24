"""Blender -b --factory-startup -P tools/pack_tidebound.py -- path/to/Meshy_AI_Tidebound_Monsters_20261224_generate.glb

The sculpt has five connected shells, one white material and no UVs or joints.
Bake crevice shading, paint regions and limb masks into a compact runtime VBO.
"""
import math
import base64
import json
from pathlib import Path
import struct
import sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parents[1] / 'img/harbor/tidebound.json'


def pieces(mesh):
    p = np.empty((len(mesh.vertices), 3), dtype='f')
    mesh.vertices.foreach_get("co", p.ravel())
    faces = np.empty((len(mesh.polygons), 3), dtype='i')
    mesh.polygons.foreach_get("vertices", faces.ravel())
    # The mage's staff and the shark's left blade overlap along X.
    roots = np.arange(len(p), dtype='i')
    for _ in range(50):
        current = roots[faces]
        low = current.min(1)
        if np.all(current == low[:, None]):
            break
        for j in range(3):
            np.minimum.at(roots, current[:, j], low)
        roots = roots[roots[roots]]
    ids = sorted(np.unique(roots), key=lambda k: p[roots == k, 0].mean())
    assert len(ids) == 5
    for key in ids:
        mask = roots == key
        tri = faces[mask[faces[:, 0]]]
        yield p[mask], (mask.cumsum()-1)[tri]


def simplify(points, faces, budget):
    mesh = bpy.data.meshes.new("Tidebound")
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("Game mesh", 'DECIMATE')
    mod.ratio = budget / len(faces)
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = obj.data
    pos = np.empty((len(mesh.vertices), 3), dtype='f')
    norm = np.empty_like(pos)
    tri = np.empty((len(mesh.polygons), 3), dtype='i')
    mesh.vertices.foreach_get("co", pos.ravel())
    mesh.vertices.foreach_get("normal", norm.ravel())
    mesh.polygons.foreach_get("vertices", tri.ravel())
    return pos, norm, tri


def occlusion(p, normals, faces):
    tree = BVHTree.FromPolygons(p.tolist(), faces.tolist(), all_triangles=True)
    rays = []
    for i in range(38):
        y = 2*(i+.5)/38-1
        s = math.sqrt(1-y*y)
        rays.append(Vector((s*math.cos(2.4*i), s*math.sin(2.4*i), y)))
    shade = []
    for point, normal in zip(p, normals):
        n = Vector(normal)
        pos = Vector(point)+n*.002
        loss = 0
        for ray in rays:
            dot = ray.dot(n)
            if dot < .08:
                continue
            distance = tree.ray_cast(pos, ray, .22)[3]
            if distance is not None:
                loss += dot*(1-distance/.22)
        shade.append(max(.23, 1-loss*.091))
    return np.array(shade)


def paint(index, pos):
    # Landmarks in a common orthographic front plane of the source sculpture.
    x = 950+pos[:, 0]*936
    y = 275-pos[:, 2]*936
    front = -pos[:, 1]*936
    mid = [207, 509, 802, 1156, 1609][index]
    u = abs(x-mid)
    mat = np.zeros(len(x), dtype='u1')
    def coat(mask, pigment):
        mat[mask] = pigment
    def oval(cx, cy, w, h):
        return ((x-cx)/w)**2+((y-cy)/h)**2 < 1

    # 0 sea skin, 1 clan colour, 2 brass, 3 bone, 4 enamel glow, 5 iron,
    # 6 deep cloth, 7 mouth, 8 leather.
    if index == 0:
        coat((y < 339) | (y > 430), 1)
        coat((y < 282) | ((y > 448) & (y < 463)), 2)
        coat((x < 165) & (y > 290), 5)
        coat((x < 172) & (y > 295) & ((y < 351) | (front > 83)), 2)
        coat(oval(105, 404, 27, 24) & (front > 38), 7)
        coat((y > 329) & (y < 339) & (u < 40) & (front > 16), 3)
        coat((oval(187,313,10,9) | oval(230,313,9,10)) & (front > 10), 4)
        arm = (u-42)/22
    elif index == 1:
        coat(y > 0, 1)
        coat((y > 282) & (u < 32) | (y > 385), 6)
        coat(oval(505,219,47,38) & (front > 8), 7)
        coat((u > 49) & (y < 265) | (y < 186), 2)
        coat((x > 571) & (y > 204), 2)
        coat((x < 426) & (y > 281), 3)
        coat(oval(518,281,21,21) & (front > 0), 2)
        coat(oval(518,281,11,11) & (front > 20) | oval(434,163,19,24) |
             oval(619,216,25,40) | ((u < 25) & (y > 205) & (y < 221) & (front > 19)), 4)
        arm = (u-50)/27
    elif index == 2:
        coat((y < 228) | (u > 91), 1)
        coat((y > 340) & (u < 104), 8)
        coat((y > 375) & (u < 33), 1)
        coat((u > 106) & (y > 302), 5)
        coat((u > 107) & (y > 398) | (y > 481) | (u < 50) & (y > 275) & (y < 340), 3)
        coat(oval(804,268,36,19) & (front > 5), 7)
        coat((y > 350) & (y < 365) & (u < 54) | oval(774,380,19,18), 2)
        coat((oval(779,242,8,9) | oval(830,242,8,9)) & (front > 6), 4)
        arm = (u-60)/34
    elif index == 3:
        coat(y > 0, 1)
        coat((u < 130) & (y > 333), 5)
        coat((y < 254) & (x > 1162) & (x < 1260), 6)
        coat((u < 62) & (y > 305) & (y < 390), 3)
        coat((y > 293) & (y < 318) & (u > 42) | ((u > 110) & (y > 369) & (y < 390)), 2)
        coat((u > 108) & (y > 472), 3)
        coat((y > 328) & (y < 345) & (u > 16) & (u < 38) & (front > 24), 4)
        arm = (u-54)/45
    else:
        coat(y > 0, 5)
        coat((u > 98) & (y < 269) | (y > 348) & (u < 57), 1)
        coat((y > 294) & (y < 334) | (y > 430) & (y < 450), 8)
        coat((y < 118) | ((u > 91) & (y > 312) & (y < 342)), 2)
        coat((u < 57) & (y > 137) & (y < 243) & (front > 14), 3)
        coat((u < 60) & (y > 222) & (y < 313) & (front > 46), 2)
        coat((u < 23) & (y > 129) & (y < 151) & (front > 8) | oval(1609,226,9,9) & (front > 45), 4)
        arm = (u-87)/48
    arm = np.clip(arm, 0, 1)*np.clip((y-[290,204,256,300,214][index])/50, 0, 1)
    if index == 1:
        arm[x > 580] = 1
    return mat, arm, mid


def bake(i, p, faces):
    pos, n, tri = simplify(p, faces, [13000, 13700, 13500, 14000, 20600][i])
    mat, arm, mid = paint(i, pos)
    pos -= np.array([(mid-950)/936, (pos[:, 1].min()+pos[:, 1].max())*.5, pos[:, 2].min()])
    pos /= pos[:, 2].max()
    # Normalized signed shorts, 4 signed bytes, 4 material bytes, 2 padding.
    ao = occlusion(pos, n, tri)
    vertices = np.zeros(len(pos), dtype=[('p','<i2',3), ('n','i1',4), ('ink','u1',4), ('pad','u1',2)])
    vertices['p'] = np.round(pos*30000)
    vertices['n'][:, :3] = np.round(n*127)
    vertices['ink'][:, 0] = mat
    vertices['ink'][:, 1] = np.round(ao*255)
    vertices['ink'][:, 2] = np.round(arm*255)
    print(i, len(pos), len(tri), np.bincount(mat), flush=True)
    assert len(pos) < 65536 and abs(pos).max() < 1.09
    return struct.pack('<II',len(pos),tri.size)+vertices.tobytes()+tri.astype('<u2').tobytes()


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
parts = list(pieces(bpy.context.object.data))
packed = b'TIDE'+b''.join(bake(i,p,f) for i,(p,f) in enumerate(parts))
OUT.write_text(json.dumps({'mesh':base64.b64encode(packed).decode('ascii')})+'\n',encoding='ascii')
