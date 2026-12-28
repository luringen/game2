"""Blender -b --factory-startup -P tools/reduce_ranger_bow.py -- bow.glb lod.bin
Reduce the supplied high-poly bow only, keeping its painted UV islands.
"""
import bpy
import sys
import struct

src, dest = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obj, = [ob for ob in bpy.context.scene.objects if ob.type == "MESH"]
bpy.context.view_layer.objects.active = obj
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.000025)
bpy.ops.object.mode_set(mode="OBJECT")
mod = obj.modifiers.new("Bow LOD", "DECIMATE")
mod.ratio = min(1., 8800 / len(obj.data.polygons))
mod.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=mod.name)
mesh = obj.data
mesh.calc_loop_triangles()
uv = mesh.uv_layers.active.data
with open(dest, "wb") as stream:
    for tri in mesh.loop_triangles:
        for i in tri.loops:
            v = mesh.vertices[mesh.loops[i].vertex_index]
            u, t = uv[i].uv
            stream.write(struct.pack("<8f", *v.co, *v.normal, u, 1-t))
print("Reduced bow", len(mesh.vertices), len(mesh.loop_triangles))
