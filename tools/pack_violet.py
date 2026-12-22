"""Blender -b -P tools/pack_violet.py -- captain_texture.glb scepter_texture.glb"""
import base64
import json
import struct
import sys
from pathlib import Path

import bpy

out = Path(__file__).resolve().parents[1] / "img"


# Rest landmarks in Blender Z-up coordinates. The sculpt is already posed.
anchors = dict(Spine=[0,0,.065], Head=[.055,-.04,.48],
               RightArm=[-.17,.04,.40], RightHand=[-.534,-.09,.308],
               LeftArm=[.217,-.112,.375], LeftHand=[.428,-.25,.211],
               Vortex=[0,0,-.28], Hair=[-.065,.12,.55])


def ramp(a,b,x):
    u = min(1,max(0,(x-a)/(b-a)))
    return u*u*(3-2*u)


def skin(x,y,z):
    # Feather cuffs, hair and the skirt into the torso. Each hand has a rigid core.
    if z < .1:
        return [(6,ramp(.055,-.26,z))]
    if x < -.19 and z < .46:
        arm = ramp(.19,.35,-x)*ramp(.44,.31,z)*ramp(.09,.19,z)*ramp(.15,.06,y)
        hand = ramp(.35,.47,-x)
        return [(2,arm*(1-hand)),(3,arm*hand)]
    if x > .18 and z < .45:
        arm = ramp(.18,.37,x)*ramp(.1,.18,z)*ramp(.01,-.15,y)
        hand = ramp(.32,.44,x)
        return [(4,arm*(1-hand)),(5,arm*hand)]
    head = ramp(.38,.56,z)
    hair = ramp(.06,.14,y)*ramp(.0,-.24,x)*ramp(.34,.55,z)
    return [(1,head*(1-hair)),(7,hair)]


def vertex(position, normal, uv, weapon):
    v = position*(.68 if weapon else 1)
    pairs = [(len(anchors),1)] if weapon else skin(*v)
    ids = [idx for idx,w in pairs]
    weights = [round(w*255) for idx,w in pairs]
    if sum(weights)>255:
        weights[weights.index(max(weights))] -= sum(weights)-255
    weights.append(255-sum(weights))
    return struct.pack("<3h3bx2H4B4Bxx", *(round(x*16384) for x in v),
                       *(round(x*127) for x in normal),
                       *(round(max(0,min(1,x))*65535) for x in (uv[0],1-uv[1])),
                       *ids, *([0]*(4-len(ids))), *weights, *([0]*(4-len(weights))))


def pack(path, name, budget, resolution, encode=vertex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path, import_pack_images=True, merge_vertices=True)
    obj, = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    mesh = obj.data
    print(name, obj.dimensions[:], flush=True)
    dec = obj.modifiers.new("Game resolution", 'DECIMATE')
    dec.ratio = budget / len(mesh.polygons)
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.data
    vertices, indices = {}, []
    for tri in mesh.loop_triangles:
        for i in tri.loops:
            v = mesh.vertices[mesh.loops[i].vertex_index]
            data = encode(v.co, v.normal, uv[i].uv, name.endswith("weapon"))
            indices.append(vertices.setdefault(data,len(vertices)))
    print(name,len(vertices),len(indices)//3,flush=True)
    assert len(vertices)<65536
    # glTF texture roles come from the material, not Blender's node order.
    mat = obj.active_material.node_tree
    bsdf = next(n for n in mat.nodes if n.type == 'BSDF_PRINCIPLED')
    textures = {}
    scene = bpy.context.scene
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 96
    scene.view_settings.view_transform = 'Standard'
    for channel, socket in [('color','Base Color'), ('normal','Normal'), ('metal','Roughness')]:
        node = bsdf.inputs[socket].links[0].from_node
        while node.type != 'TEX_IMAGE':
            node = next(i.links[0].from_node for i in node.inputs if i.is_linked)
        im = node.image
        size = min(im.size[0],resolution if channel != 'metal' else resolution//2)
        im.scale(size,size)
        dest = out/(name+'-'+channel+'.webp')
        im.filepath_raw = str(dest)
        im.file_format = 'WEBP'
        im.save(quality=96)
        textures[channel] = dest.name
    return dict(name=name, maps=textures, vertices=base64.b64encode(b"".join(vertices)).decode(),
                indices=base64.b64encode(struct.pack("<%dH"%len(indices), *indices)).decode())


if __name__ == "__main__":
    captain, staff = sys.argv[sys.argv.index("--")+1:]
    parts = [pack(captain, "tempest-body", 52000, 2048), pack(staff, "tempest-weapon", 9500, 1024)]
    (out/"tempest.json").write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
