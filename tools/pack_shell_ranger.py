"""Pack Runeshell and Shadowgem from the original animated GLBs.

python -B tools/pack_shell_ranger.py Runeshell.glb Shadowgem.glb
"""
import base64
import json
from pathlib import Path
import struct
import sys
from pack_sovereign import OUT, Rig, animations, b64, point


def equip(part, rig):
    # The bow and quiver share the atlas but contain no body triangles.
    # Weld split UV seams for connectivity, never to change the vertex data.
    raw = bytearray(base64.b64decode(part["vertices"]))
    positions = rig.doc["meshes"][0]["primitives"][0]["attributes"]["POSITION"]
    xyz = [point(p) for p in rig.read(positions)]
    roots = list(range(len(xyz)))
    welded = {}

    def root(i):
        while i != roots[i]:
            roots[i] = roots[roots[i]]
            i = roots[i]
        return i

    for i, p in enumerate(xyz):
        roots[i] = welded.setdefault(tuple(round(c,5) for c in p),i)
    for a,b,c in struct.iter_unpack("<3H",base64.b64decode(part["indices"])):
        roots[root(b)] = roots[root(c)] = root(a)
    bow = root(min(range(len(xyz)),key=xyz.__getitem__))
    quiver = root(max(range(len(xyz)),key=xyz.__getitem__))
    groups = [root(i) for i in range(len(xyz))]
    assert len(set(groups)) == 3 and groups.count(bow)==1735 and groups.count(quiver)==3198
    first = len(rig.names)
    for i,(x,y,z) in enumerate(xyz):
        if groups[i] == bow:
            # Leave both tips fixed, pulling only the original string.
            string = -.10<z<.79 and x>-.49
            w = round(255*max(0,1-abs(z-.35)/.48)) if string else 0
            raw[24*i+14:24*i+22] = bytes([first,first+2,0,0,255-w,w,0,0])
        elif groups[i] == quiver:
            raw[24*i+14:24*i+22] = bytes([first+1,0,0,0,255,0,0,0])
    part["vertices"] = b64(raw)


def pack(path, key):
    rig = Rig(path)
    shell = key == "runeshell"
    wanted = {"Roll_Dodge","swing"} if shell else {"Draw_and_Shoot_from_Back"}
    rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in wanted]
    part = rig.body(key, resolution=4096 if shell else 2048, normal_size=2048)
    if not shell:
        equip(part,rig)
    data = dict(anchors={k:point(p) for k,(p,_) in zip(rig.names,rig.rest)},
                skeleton=animations(rig),parts=[part])
    (OUT/(key+".json")).write_text(json.dumps(data,separators=(",",":")),encoding="utf-8")


if __name__=="__main__":
    pack(Path(sys.argv[1]), "runeshell")
    pack(Path(sys.argv[2]), "shadowgem")
