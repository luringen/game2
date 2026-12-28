"""Blender -b --factory-startup -P tools/reduce_oracle.py -- <input.glb> <oracle.npz>.
Technical LOD pass on the supplied Silver Oracle. Preserve material UV seams.
"""
import bpy
import sys
import numpy as np

src, dest = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objects = [ob for ob in bpy.context.scene.objects if ob.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for ob in objects:
    ob.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
bpy.ops.object.join()
ob = objects[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.00002)
bpy.ops.object.mode_set(mode='OBJECT')
mod = ob.modifiers.new('Gameplay LOD','DECIMATE')
mod.ratio = min(1., 49000 / len(ob.data.polygons))
mod.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=mod.name)
mesh = ob.data
mesh.calc_loop_triangles()
verts = np.array([v.co[:] for v in mesh.vertices])
print(len(verts), len(mesh.loop_triangles), verts.min(0),verts.max(0))
loops = np.array([l.vertex_index for l in mesh.loops])
np.savez(dest, pos=verts[loops], norm=np.array([v.normal[:] for v in mesh.vertices])[loops],
         uv=np.array([l.uv[:] for l in mesh.uv_layers[0].data]), tri=np.array([t.loops[:] for t in mesh.loop_triangles]))
