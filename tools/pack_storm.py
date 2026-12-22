"""Pack the Blender Storm-Pilot.glb for Dreadwake. Run with the GLB path.
The old storm-v3 asset supplies only the pistol and extendable barrel.
"""
import base64
import json
import struct
import sys
from pathlib import Path

assets = Path(__file__).resolve().parents[1] / "img"
source = Path(sys.argv[1]).read_bytes()
assert source[:4] == b"glTF"
size = struct.unpack_from("<I", source, 12)[0]
doc = json.loads(source[20:20+size])
binary = memoryview(source)[28+size:]


def view(index):
    desc = doc["bufferViews"][index]
    offset = desc.get("byteOffset", 0)
    return binary[offset:offset+desc["byteLength"]]


def values(index, fmt):
    desc = doc["accessors"][index]
    buf = view(desc["bufferView"])
    assert len(buf) == struct.calcsize("<"+fmt)*desc["count"]
    return struct.iter_unpack("<"+fmt, buf)


bones = [doc["nodes"][i]["name"] for i in doc["skins"][0]["joints"]]
assert bones == ["Spine", "Arm.L", "Wrist.L", "Hand.L", "Arm.R", "Wrist.R", "Hand.R", "Head", "Mist"]
vertices = bytearray()
indices = []
for part in doc["meshes"][0]["primitives"]:
    attrs = part["attributes"]
    side = part["material"]
    offset = len(vertices)//18
    inputs = [values(attrs[key], fmt) for key, fmt in [
        ("POSITION", "3f"), ("NORMAL", "3f"), ("TEXCOORD_0", "2f"),
        ("JOINTS_0", "4B"), ("WEIGHTS_0", "4f")]]
    for (x,z,front), (nx,nz,nf), (u,v), joints, weights in zip(*inputs, strict=True):
        w = [0.0]*9
        for bone, weight in zip(joints, weights):
            w[bone] += weight
        # The two arms share an animation channel, mirrored by local X.
        skin = [w[7], w[8], sum(w[1:7]), w[2]+w[3]+w[5]+w[6]]
        # In the relaxed pose the fingertips and coat hem overlap in height.
        # Keep each fingertip fully bound when the gun arm lifts.
        if z < .48:
            edge = .411 - .48*z
            width = max(.013, min(.095, z*.36))
            arm = max(0, min(1, .5+(abs(x)-edge)/(2*width)))
            arm = arm*arm*(3-2*arm)
            lift = max(0, min(1, (.33-z)/.23))
            arm *= lift*lift*(3-2*lift)
            wrist = max(0, min(1, (.18-z)/.165))
            skin[2:] = [arm, arm*wrist*wrist*(3-2*wrist)]
        vertices.extend(struct.pack("<3h3bB2H4B", *[round(t*16384) for t in (x,-front,z)],
            *[round(t*127) for t in (nx,-nf,nz)], side, round(u*65535), round(v*65535),
            *[round(t*255) for t in skin]))
    indices.extend(offset+i for i, in values(part["indices"], "H"))
    texture = doc["materials"][side]["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    image = doc["images"][doc["textures"][texture]["source"]]
    assert image["mimeType"] == "image/png"
    (assets / ("storm-rear.png" if side else "storm-front.png")).write_bytes(view(image["bufferView"]))

old = json.loads((assets/"storm-v3.json").read_text())
remap = {}
for i, (x,y,z,nx,ny,nz,b,m,_) in enumerate(struct.iter_unpack("<3h3b3B",base64.b64decode(old["vertices"]))):
    if b == 8 or (b == 5 and m in (9,10,2,17)):
        remap[i] = len(vertices)//18
        _, color, finish = old["materials"][m]
        vertices.extend(struct.pack("<3h3bB2H4B", x,y,z,nx,ny,nz,b,0,0,*bytes.fromhex(color),finish))
for tri in struct.iter_unpack("<3H",base64.b64decode(old["indices"])):
    if tri[0] in remap:
        indices.extend(remap[i] for i in tri)
assert max(indices)<65536
data = dict(credit=doc["nodes"][next(i for i,n in enumerate(doc["nodes"]) if "mesh" in n)]["extras"]["credit"],
            vertices=base64.b64encode(vertices).decode(),
            indices=base64.b64encode(struct.pack("<%dH"%len(indices),*indices)).decode())
(assets/"storm-captain.json").write_text(json.dumps(data,separators=(",",":")))
print(len(vertices)//18,"vertices", len(indices)//3, "triangles including weapon")
