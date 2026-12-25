"""Blender background step for the Titan hammer and Emberfang. Preserve UVs."""
import bpy
import struct
import sys
from pathlib import Path


source, target, *options = sys.argv[sys.argv.index("--")+1:]
blade = options == ["emberfang"]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source, merge_vertices=True, import_shading="SMOOTH")
obj, = [o for o in bpy.context.scene.objects if o.type == "MESH"]
mod = obj.modifiers.new("Weapon game mesh", "DECIMATE")
mod.ratio = min(1., (10500 if blade else 20500) / len(obj.data.polygons))
mod.use_collapse_triangulate = True
mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
uv = mesh.uv_layers.active.data
verts, indices, seen = bytearray(), bytearray(), {}
for tri in mesh.loop_triangles:
    for loop in tri.loops:
        v = mesh.vertices[mesh.loops[loop].vertex_index]
        u, t = uv[loop].uv
        key = (v.index, round(u*65535), round((1-t)*65535))
        if key not in seen:
            seen[key] = len(seen)
            # Blender has already converted glTF Y up to Z up.
            x, y, z = v.co
            nx, ny, nz = v.normal
            if blade:
                # The blade points down in the export. Rotate about X so
                # +Z runs from the middle of the wrapped grip to the tip.
                y, z, ny, nz = -y, -z+.675, -ny, -nz
                scale = .51
            else:
                # Hammer head centre at Z=.95, striking along X.
                z += .31
                scale = .95
            verts.extend(struct.pack("<3h3bx2H", *(round(x*16384*scale) for x in (x,y,z)),
                *(round(x*127) for x in (nx,ny,nz)),
                *(max(0,min(65535,x)) for x in key[1:])))
        indices.extend(struct.pack("<H", seen[key]))
print("Emberfang:" if blade else "Rift Warhammer:", len(seen), "vertices,", len(indices)//6, "triangles")
Path(target).write_bytes(struct.pack("<I", len(verts))+verts+indices)
