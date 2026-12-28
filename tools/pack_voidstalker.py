"""Pack the supplied Voidstalker and the reduced bow from reduce_ranger_bow.py.

python -B tools/pack_voidstalker.py archer.glb bow.glb lod.bin
"""
import json
from pathlib import Path
import struct
import sys
from pack_sovereign import OUT, Glb, Rig, animations, b64, point


def weapon(path, lod, joint):
    # Blender coordinates: the grip is left of the origin, the string to
    # the right. Keep the two tips fixed while the nock follows the draw.
    vertices = {}
    indices = bytearray()
    for x, y, z, nx, ny, nz, u, v in struct.iter_unpack("<8f", Path(lod).read_bytes()):
        string = x > .169 and abs(z) < .77
        pull = round(255 * max(0, 1-abs(z)/.77)) if string else 0
        data = struct.pack("<3h3bx2H8B2x",
                           *(round(c*.76*16384) for c in (x+.116, y, z)),
                           *(round(c*127) for c in (nx, ny, nz)),
                           *(round(max(0,min(1,c))*65535) for c in (u,v)),
                           joint, joint+1, 0, 0, 255-pull, pull, 0, 0)
        indices.extend(struct.pack("<H",vertices.setdefault(data,len(vertices))))
    name = "shadowgem-weapon"
    return dict(name=name, vertices=b64(b"".join(vertices)), indices=b64(indices),
                maps=Glb(path).maps(name,1024,1024))


def pack(archer, bow, lod):
    rig = Rig(archer)
    keep = {"Draw_and_Shoot_from_Back", "Running", "Walking", "Roll_Dodge", "Roll_Dodge_3"}
    rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in keep]
    data = dict(anchors={k:point(p) for k,(p,_) in zip(rig.names,rig.rest)},
                skeleton=animations(rig), parts=[rig.body("shadowgem",normal_size=2048),
                                                weapon(bow,lod,len(rig.names))])
    (OUT/"shadowgem.json").write_text(json.dumps(data,separators=(",",":")),encoding="utf-8")


if __name__=="__main__":
    pack(*sys.argv[1:])
