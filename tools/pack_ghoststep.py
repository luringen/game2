"""python -B tools/pack_ghoststep.py <blender> <Crimson_Warlord_animate.glb> <Emberfang_Blade_texture.glb>"""
import json
import struct
import subprocess
import sys
import tempfile
from collections import defaultdict
from pathlib import Path

from pack_sovereign import Glb, OUT, Rig, b64, point


def compact(rig):
    # SmartRig attaches extra, static branches to the Mixamo joints. They
    # have identical skin matrices to their animated ancestors at all times.
    # Keep six coat joints for secondary motion and fold the rest into
    # their parents to fit both swords in WebGL's 61-matrix palette.
    animated = {ch["target"]["node"] for anim in rig.doc["animations"] for ch in anim["channels"]}
    cloth = {"Bone_016":"RightFlap", "Bone_015":"RightHem",
             "Bone_018":"LeftFlap", "Bone_017":"LeftHem",
             "Bone_024":"BackFlap", "Bone_023":"BackHem"}
    keep = [i for i, j in enumerate(rig.ids) if j in animated or rig.names[i] in cloth]
    remap = []
    for i, parent in enumerate(rig.parents):
        remap.append(keep.index(i) if i in keep else remap[parent])
    assert len(keep) == 58 and all(rig.parents[i] in keep for i in keep[1:])
    rig.ids = [rig.ids[i] for i in keep]
    rig.names = [cloth.get(rig.names[i], rig.names[i]) for i in keep]
    rig.rest = [rig.rest[i] for i in keep]
    rig.parents = [-1] + [remap[rig.parents[i]] for i in keep[1:]]
    def skin(pos, joints, weights, faces):
        # Meshy's coat is partly painted to the shins. Smooth the abrupt
        # weight boundaries across the connected hem, including UV seams.
        joint_weights = defaultdict(lambda: defaultdict(float))
        for p, js, ws in zip(pos, joints, weights):
            for j, w in zip(js, ws):
                joint_weights[p][remap[j]] += w
        neighbours = defaultdict(set)
        for i in range(0,len(faces),3):
            corners = [pos[f[0]] for f in faces[i:i+3]]
            for p in corners:
                if .23 < p[1] < .86:
                    neighbours[p].update(corners)
        def normalize(row):
            top = sorted(row.items(), key=lambda pair:-pair[1])[:4]
            scale = sum(v for _,v in top)
            return {k:v/scale for k,v in top}
        rows = {p:normalize(row) for p,row in joint_weights.items()}
        for _ in range(4):
            new = rows.copy()
            for p, around in neighbours.items():
                row = defaultdict(float)
                for other in around:
                    for j, w in rows[other].items():
                        row[j] += w
                new[p] = normalize(row)
            rows = new
        return ([(list(rows[p])+[0]*4)[:4] for p in pos],
                [(list(rows[p].values())+[0]*4)[:4] for p in pos])
    return skin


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
    skin = compact(rig)
    anchors = {name:[round(x,7) for x in point(p)] for name,(p,_) in zip(rig.names,rig.rest)}
    clips = dict(walk=rig.clip("Walking"), run=rig.clip("Run_03"),
                 rush=rig.clip("run_fast_10_inplace"),
                 combo=rig.clip("Triple_Combo_Attack", (0, 76)),
                 jump=rig.clip("Basic_Jump", (44, 80)),
                 slam=rig.clip("Axe_Spin_Attack", (22, 46)))
    asset = dict(anchors=anchors, skeleton=dict(parents=rig.parents, clips=clips),
                 parts=[rig.body("ghoststep-body", skin), blade(weapon, data, len(anchors))])
    (OUT / "ghoststep.json").write_text(json.dumps(asset,separators=(",",":"))+"\n")


if __name__ == "__main__":
    blender, body, weapon = sys.argv[1:]
    with tempfile.TemporaryDirectory() as temp:
        target = Path(temp)/"blade.bin"
        subprocess.run([blender,"-b","--factory-startup","--python-exit-code","1","-P",
                        Path(__file__).with_name("emberfang.py"),"--",weapon,target], check=True)
        pack(body, weapon, target.read_bytes())
