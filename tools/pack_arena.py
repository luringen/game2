"""Blender -b --factory-startup -P tools/pack_arena.py -- <Meshy Battle Arena.glb>
Build the arena geometry and extract the embedded maps. Then run the same
script with system Python + Pillow and no arguments to encode WebP.
"""
from pathlib import Path
import json
import struct
import sys
import tempfile

out = Path(__file__).resolve().parents[1] / "img" / "pit"
out.mkdir(exist_ok=True)
scratch = Path(tempfile.gettempdir()) / "dreadwake-pit"
scratch.mkdir(exist_ok=True)
maps = ("stone", "metal", "normal")

if "--" not in sys.argv:
    from PIL import Image
    for name in maps:
        with Image.open(scratch / (name + ".source")) as tex:
            tex.convert("RGB").save(out / (name + ".webp"), quality=93, method=5)
    sys.exit()

import bpy
import numpy as np

glb = Path(sys.argv[sys.argv.index("--") + 1]).read_bytes()
length, = struct.unpack_from("<I", glb, 12)
doc = json.loads(glb[20:20+length])
def view(index):
    v = doc["bufferViews"][index]
    offset = 28 + length + v.get("byteOffset", 0)
    return memoryview(glb)[offset:offset+v["byteLength"]]

def data(index, columns):
    acc = doc["accessors"][index]
    dtype = {5126:"<f", 5125:"<I", 5123:"<H"}[acc["componentType"]]
    return np.frombuffer(view(acc["bufferView"]), dtype).reshape(-1, columns)

for name, image in zip(maps, doc["images"]):
    (scratch / (name + ".source")).write_bytes(view(image["bufferView"]))

primitive, = doc["meshes"][0]["primitives"]
attr = primitive["attributes"]
position = data(attr["POSITION"], 3)
uv = data(attr["TEXCOORD_0"], 2)
index = data(primitive["indices"], 3).astype(np.int32)
# Weld the split normal/UV islands before reducing. Keep the corner UVs.
bpy.ops.wm.read_factory_settings(use_empty=True)
mesh = bpy.data.meshes.new("Pit")
mesh.vertices.add(len(position))
mesh.vertices.foreach_set("co", position.ravel())
mesh.loops.add(index.size)
mesh.loops.foreach_set("vertex_index", index.ravel())
mesh.polygons.add(len(index))
mesh.polygons.foreach_set("loop_start", np.arange(0, index.size, 3, dtype=np.int32))
mesh.update()
mesh.uv_layers.new().uv.foreach_set("vector", uv[index].ravel())
obj = bpy.data.objects.new("Pit", mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.000002)
bpy.ops.object.mode_set(mode="OBJECT")
modifier = obj.modifiers.new("Game", "DECIMATE")
modifier.ratio = 0.125
modifier.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=modifier.name)
mesh = obj.data
mesh.calc_loop_triangles()
def read(collection, field, size, dtype=np.float32):
    array = np.empty((len(collection), size), dtype)
    collection.foreach_get(field, array.ravel())
    return array

loops = read(mesh.loop_triangles, "loops", 3, np.int32)
points = read(mesh.vertices, "co", 3)
normals = read(mesh.vertices, "normal", 3)
ids = read(mesh.loops, "vertex_index", 1, np.int32)[:,0][loops]
coords = read(mesh.uv_layers.active.uv, "vector", 2)[loops]
# Drop underside, order triangles by tile for coarse view culling.
xyz = points[ids]
keep = xyz[:,:,1].max(axis=1) > -.157
ids, coords, xyz = ids[keep], coords[keep], xyz[keep]
center = xyz.mean(axis=1)
tiles = np.clip(np.floor((center[:,[0,2]] + 1)*4), 0, 7).astype(int)
tile = tiles[:,1]*8 + tiles[:,0]
order = np.argsort(tile, kind="stable")
tiles = []
for k in np.unique(tile):
    group = xyz[tile==k].reshape(-1, 3)
    tiles.append([int(len(group)), *group.min(axis=0).tolist(), *group.max(axis=0).tolist()])
v = ids[order].ravel()
# Packed SNORM positions, normal and UNORM UV. Preserve UV seams.
vertex = np.empty((len(v),8), np.int16)
vertex[:,:3] = np.rint(points[v]*32767)
vertex[:,3:6] = np.rint(normals[v]*32767)
vertex[:,6:] = np.rint(coords[order].reshape(-1,2).clip(0,1)*65535).astype(np.uint16)
_, first, remap = np.unique(vertex.view("V16").ravel(),return_index=True,return_inverse=True)
header = json.dumps(dict(count=len(first),tiles=tiles),separators=(",",":")).encode()
header += b' '*(-len(header)%4)
with open(out / "arena.bin", "wb") as file:
    file.write(struct.pack("<I", len(header)))
    file.write(header)
    file.write(vertex[first].tobytes())
    file.write(remap.astype("<I").tobytes())
print("Arena:", len(first), "vertices,",len(ids),"triangles")
