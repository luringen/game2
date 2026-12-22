"""blender -b --factory-startup -P tools/pack_rift.py -- Rift-Power.glb"""
import bpy
import base64
import mathutils
import json
import struct
import sys
from pathlib import Path

out = Path(__file__).resolve().parents[1] / "img"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 60
bpy.ops.import_scene.gltf(filepath=str(Path(sys.argv[-1]).resolve()))
rig = next(ob for ob in scene.objects if ob.type == "ARMATURE")
bones = list(rig.pose.bones)
assert len(bones) <= 16
for track in rig.animation_data.nla_tracks:
    track.mute = True


def encode(data):
    return base64.b64encode(data).decode()


# Bake only joint transforms. Mesh deformation and interpolation run on the GPU.
clips = {}
for act in bpy.data.actions:
    rig.animation_data.action = act
    rig.animation_data.action_slot = act.slots[0]
    frames = bytearray()
    for frame in range(round(act.frame_range[1])+1):
        scene.frame_set(frame)
        for bone in bones:
            matrix = bone.matrix @ bone.bone.matrix_local.inverted()
            frames.extend(struct.pack("<16f", *(x for row in matrix.transposed() for x in row)))
    clips[act.name] = encode(frames)

parts = []
for ob in scene.objects:
    if ob.type != "MESH" or ob.name not in ("Rift","Voidcleaver"):
        continue
    mesh = ob.data
    image = next(n.image for mat in mesh.materials for n in mat.node_tree.nodes if n.type == "TEX_IMAGE")
    image.filepath_raw = str(out / ("rift-" + ob.name.lower() + ".png"))
    image.file_format = "PNG"
    image.save()
    vertices, indices, seen = bytearray(), bytearray(), {}
    for tri in mesh.loop_triangles:
        mat = mesh.materials[tri.material_index]
        shade = mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"]
        color = [0]*4 if shade.is_linked else [round(255*c**.455) for c in shade.default_value]
        for i in tri.loops:
            v = mesh.vertices[mesh.loops[i].vertex_index]
            uv = mesh.uv_layers.active.data[i].uv
            key = (v.index, tri.material_index, *uv)
            if key not in seen:
                groups = sorted(v.groups, key=lambda g: -g.weight)[:4]
                ids = [rig.pose.bones.find(ob.vertex_groups[g.group].name) for g in groups]
                weights = [round(255*g.weight/sum(h.weight for h in groups)) for g in groups]
                seen[key] = len(seen)
                vertices.extend(struct.pack("<3h3bB2H4B4B4B2x",
                    *(round(t*16384) for t in v.co), *(round(t*127) for t in v.normal), 0,
                    *(round(t*65535) for t in uv), *color,
                    *(ids+[0]*(4-len(ids))), *(weights+[0]*(4-len(weights)))))
            indices.extend(struct.pack("<H", seen[key]))
    parts.append(dict(name=ob.name.lower(), vertices=encode(vertices), indices=encode(indices)))
(out/"rift.json").write_text(json.dumps(dict(parts=parts, joints=len(bones), bones=[b.name for b in bones], clips=clips),separators=(",",":")))
rig.animation_data.action = bpy.data.actions["Idle"]
scene.frame_set(0)
scene.render.engine = "CYCLES"
scene.cycles.samples = 8
scene.render.resolution_x = scene.render.resolution_y = 840
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (.15,.19,.3)
bpy.ops.object.camera_add(location=(1.35,-8,1.58))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 2.66
for xyz,w in [((-4,-5,6),720),((4,-3,2),240),((0,3,4),850)]:
    bpy.ops.object.light_add(type="AREA",location=xyz)
    lamp = bpy.context.object
    lamp.data.energy = w
    lamp.data.size = 4
    lamp.rotation_euler = (-lamp.location).to_track_quat("-Z","Y").to_euler()
scene.camera.rotation_euler = (mathutils.Vector((-.37,0,0))-scene.camera.location).to_track_quat("-Z","Y").to_euler()
scene.render.filepath = str(out/"rift-portrait.png")
bpy.ops.render.render(write_still=True)
