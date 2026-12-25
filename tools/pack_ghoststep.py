"""python -B tools/pack_ghoststep.py <blender> <Crimson_Warlord_animate.glb> <Crimson_Tide_Reaver.glb> <Warlord_20261224_animate_2.glb>"""
import json
import math
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

from pack_sovereign import Glb, OUT, Rig, animations, axis, b64, inverse, mul, point


def blade(source, data, joint):
    size, = struct.unpack_from("<I", data)
    verts = bytearray()
    for i in range(4, size+4, 14):
        verts.extend(data[i:i+14])
        verts.extend(bytes([joint,0,0,0,255,0,0,0,0,0]))
    return dict(name="ghoststep-weapon", instances=2, vertices=b64(verts),
                indices=b64(data[4+size:]), maps=Glb(source).maps("ghoststep-weapon", 1024))


def supplemental(rig, previous):
    # Keep the older stretch, reverse step and dash takes. Only transfer
    # rotations on matching chains, never the older proportions or helpers.
    joints = [previous.names.index(n) for n in rig.names]
    for i, j in enumerate(joints):
        if i:
            assert previous.parents[j] == joints[rig.parents[i]]
    delta = [a-b for a,b in zip(point(rig.rest[0][0]), point(previous.rest[0][0]))]
    clips = {}
    for name in ("Idle_15", "BackLeft_run_inplace", "run_fast_6_inplace", "run_fast_10_inplace"):
        data = bytearray()
        for frame in previous.frames(name):
            root = point(frame[0][0])
            data.extend(struct.pack("<3f", *(a+b for a,b in zip(root,delta))))
            skin = []
            for i,j in enumerate(joints):
                q = axis(mul(frame[j][1], inverse(previous.rest[j][1])))
                local = mul(inverse(skin[rig.parents[i]]), q) if i else q
                skin.append(q)
                data.extend(struct.pack("<4h", *(round(32767*x/math.hypot(*local)) for x in local)))
        clips[name] = b64(data)
    return clips


def pack(body, weapon, data, previous):
    rig = Rig(body)
    anchors = {name:point(p) for name,(p,_) in zip(rig.names,rig.rest)}
    assert len(anchors) == len(rig.ids) == 52
    asset = dict(anchors=anchors, skeleton=animations(rig),
                 parts=[rig.body("ghoststep-body", float_weights=True), blade(weapon, data, len(anchors))])
    asset['skeleton']['supplement'] = supplemental(rig, Rig(previous))
    (OUT / "ghoststep.json").write_text(json.dumps(asset,separators=(",",":"))+"\n")


if __name__ == "__main__":
    blender, body, weapon, previous = sys.argv[1:]
    with tempfile.TemporaryDirectory() as temp:
        target = Path(temp)/"blade.bin"
        subprocess.run([blender,"-b","--factory-startup","--python-exit-code","1","-P",
                        Path(__file__).with_name("emberfang.py"),"--",weapon,target], check=True)
        pack(body, weapon, target.read_bytes(), previous)
