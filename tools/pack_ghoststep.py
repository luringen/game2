"""python -B tools/pack_ghoststep.py <blender> <Crimson_Warlord_animate.glb> <Emberfang_Blade_texture.glb>"""
import json
import math
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

from pack_sovereign import Glb, OUT, Rig, axis, b64, inverse, mul, point, transform


def animations(rig):
    # Rest-relative local quaternions in captain axes. The helper bones
    # are part of the skin even though only 52 joints have keyframes.
    clips = {}
    offsets = None
    for animation in rig.doc["animations"]:
        name = animation["name"]
        data = bytearray()
        for frame in rig.frames(name):
            data.extend(struct.pack("<3f", *point(frame[0][0])))
            skin, local_offsets = [], []
            for i, (p, rotation) in enumerate(frame):
                parent = rig.parents[i]
                q = axis(mul(rotation, inverse(rig.rest[i][1])))
                local = mul(inverse(skin[parent]), q) if i else q
                skin.append(q)
                data.extend(struct.pack("<4h", *(round(32767*x/math.hypot(*local)) for x in local)))
                if i:
                    delta = axis(tuple(x-y for x, y in zip(p, frame[parent][0])))
                    local_offsets.append(transform((0,0,0), inverse(skin[parent]), delta))
            # Meshy keys slightly different hip offsets from the bind pose.
            # Verify they are constant before sharing them across frames.
            if offsets is None:
                offsets = local_offsets
            assert all(math.dist(a, b) < 1e-5 for a, b in zip(offsets, local_offsets))
        clips[name] = b64(data)
    return dict(parents=rig.parents, offsets=[[0,0,0], *offsets], clips=clips, fps=30)


def blade(source, data, joint):
    size, = struct.unpack_from("<I", data)
    verts = bytearray()
    for i in range(4, size+4, 14):
        verts.extend(data[i:i+14])
        verts.extend(bytes([joint,0,0,0,255,0,0,0,0,0]))
    return dict(name="ghoststep-weapon", instances=2, vertices=b64(verts),
                indices=b64(data[4+size:]), maps=Glb(source).maps("ghoststep-weapon", 1024))


def pack(body, weapon, data):
    rig = Rig(body)
    anchors = {name:point(p) for name,(p,_) in zip(rig.names,rig.rest)}
    assert len(anchors) == len(rig.ids) == 128
    asset = dict(anchors=anchors, skeleton=animations(rig),
                 parts=[rig.body("ghoststep-body", float_weights=True), blade(weapon, data, len(anchors))])
    (OUT / "ghoststep.json").write_text(json.dumps(asset,separators=(",",":"))+"\n")


if __name__ == "__main__":
    blender, body, weapon = sys.argv[1:]
    with tempfile.TemporaryDirectory() as temp:
        target = Path(temp)/"blade.bin"
        subprocess.run([blender,"-b","--factory-startup","--python-exit-code","1","-P",
                        Path(__file__).with_name("emberfang.py"),"--",weapon,target], check=True)
        pack(body, weapon, target.read_bytes())
