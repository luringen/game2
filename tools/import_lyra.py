"""Blender -b --factory-startup --disable-autoexec -P tools/import_lyra.py -- <unzipped FBX folder> <work folder>

Import the supplied meshes/rig and all five actions, without the two weapon
objects. Keep the 159-bone hierarchy (including its two empty sockets).
Bake bind-relative poses for Dreadwake and a portable skinned GLB.
"""
import base64
import json
from pathlib import Path
import struct
import sys
import bpy
from mathutils import Vector

src, out = map(Path, sys.argv[-2:])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def load(path):
    existing = set(scene.objects)
    bpy.ops.import_scene.fbx(filepath=str(path), use_image_search=False)
    added = set(scene.objects) - existing
    arm, = [o for o in added if o.type=="ARMATURE"]
    return arm, added


arm, objects = load(next(src.glob("SK_*.fbx")))
bones = list(arm.data.bones)
names = [b.name for b in bones]
parents = [names.index(b.parent.name) if b.parent else -1 for b in bones]
assert len(names)==159 and all(0<=p<i for i,p in enumerate(parents) if i)
weapons = [o for o in objects if o.type=="MESH" and "_Weapon_" in o.name]
assert len(weapons)==2
for o in weapons:
    bpy.data.objects.remove(o, do_unlink=True)
bpy.context.view_layer.update()
rest = [arm.matrix_world @ b.matrix_local for b in bones]
origin = Vector((rest[0].translation.x, rest[0].translation.y, .95))
anchors = {b.name:list(m.translation-origin) for b,m in zip(bones,rest)}
offsets = [[0,0,0]]+[list(m.translation-rest[parents[i]].translation) for i,m in enumerate(rest) if i]
actions = []
arm.animation_data_create()
clips = {}
pose_offsets = {}
translations = {}
for path in sorted(src.glob("StylizedFemale_*.fbx")):
    rig, extra = load(path)
    assert [b.name for b in rig.data.bones]==names
    action = rig.animation_data.action
    name = path.stem.split("_",1)[1]
    action.name = name
    action.use_fake_user = True
    arm.animation_data.action = action
    arm.animation_data.action_slot = action.slots[0]
    for o in extra:
        bpy.data.objects.remove(o, do_unlink=True)
    lo, hi = map(int,action.frame_range)
    assert scene.render.fps==30
    packed = bytearray()
    err = 0
    deltas = {}
    for frame in range(lo,hi+1):
        scene.frame_set(frame)
        world = [arm.matrix_world @ arm.pose.bones[n].matrix for n in names]
        packed.extend(struct.pack("<3f", *(world[0].translation-origin)))
        rotations = []
        for i,m in enumerate(world):
            q = (m @ rest[i].inverted()).to_quaternion().normalized()
            rotations.append(q)
            if i:
                inv = rotations[parents[i]].inverted()
                q = inv @ q
                d = inv @ (m.translation-world[parents[i]].translation)
                ref = pose_offsets.setdefault(i,d)
                err = max(err,(d-ref).length)
                deltas.setdefault(i,bytearray()).extend(struct.pack("<3h",*(round(x*16384) for x in d-ref)))
            packed.extend(struct.pack("<4h",*(round(32767*x) for x in (q.x,q.y,q.z,q.w))))
    clips[name]=base64.b64encode(packed).decode()
    translations[name]={i:base64.b64encode(v).decode() for i,v in deltas.items() if any(v)}
    print("Baked",name,lo,hi,"maximum offset",round(err,5), "root",tuple(round(c,3) for c in world[0].translation))
    arm.animation_data.action = None
    actions.append(action)

assert len(clips)==5
offsets = [[0,0,0]]+[list(pose_offsets[i]) for i in range(1,len(names))]
(out/"lyra-poses.json").write_text(json.dumps(dict(origin=list(origin),anchors=anchors,skeleton=dict(
    clips=clips,translations=translations,parents=parents,offsets=offsets,fps=30))),encoding="utf-8")
scene.frame_start=1
scene.frame_end=max(int(a.frame_range[1]) for a in actions)
scene.frame_set(1)
for mat in bpy.data.materials:
    if mat.node_tree:
        mat.node_tree.nodes.clear()
arm.animation_data.action=actions[0]
arm.animation_data.action_slot=actions[0].slots[0]
bpy.ops.export_scene.gltf(filepath=str(out/"lyra-source.glb"),export_format="GLB",
    export_animations=True, export_animation_mode="ACTIONS",export_force_sampling=True,
    export_frame_range=False,export_all_influences=True,export_skins=True,
    export_leaf_bone=False,export_def_bones=False,export_normals=True,export_texcoords=True,
    export_materials="EXPORT",export_image_format="NONE",export_yup=True)
