"""Convert the supplied Meshy Siren Mage, Shadowform Caster, Magma Titan and Soulkeeper GLBs.
python -B tools/pack_mages.py --juggernaut Armored_Behemoth_Juggernaut.glb
python -B tools/pack_mages.py --soulkeeper Emerald_Hellforged_Colossus.glb
python -B tools/pack_mages.py Siren_animate.glb Shadowform_animate.glb [Magma_Titan.glb]
"""
import base64
from collections import defaultdict
import json
import math
from pathlib import Path
import struct
import sys

from pack_sovereign import OUT, Rig, animations, b64, point


def split_staff(rig, part):
    # The artist's staff is fused to the glove, with the ferrule skinned to
    # the boot. Flood from each end, across duplicated UV seam vertices.
    mesh = rig.doc["meshes"][0]["primitives"][0]
    keys = [tuple(round(x, 5) for x in p) for p in rig.read(mesh["attributes"]["POSITION"])]
    triangles = list(struct.iter_unpack("<3H", base64.b64decode(part["indices"])))
    links = defaultdict(set)
    for tri in triangles:
        a, b, c = [keys[i] for i in tri]
        links[a].update((b, c))
        links[b].update((a, c))
        links[c].update((a, b))
    staff = set()
    crown = max(keys, key=lambda p:p[1])
    foot = min((p for p in keys if p[0] > .246 and p[2] > .038), key=lambda p:p[1])
    for seed, direction, limit in [(crown, 1, 1.255), (foot, -1, 1.089)]:
        queue = [seed]
        while queue:
            p = queue.pop()
            if p in staff or (p[1]-limit)*direction < 0:
                continue
            staff.add(p)
            queue.extend(links[p])
    assert sum(p in staff for p in keys) == 2781, "Unexpected staff topology"
    src = base64.b64decode(part["vertices"])
    hand = rig.names.index("LeftHand")
    grip = (.304, 1.172, .05)
    out = []
    for weapon in (False, True):
        table, vb, ib = {}, bytearray(), bytearray()
        edge = {}
        def put(i):
            if i not in table:
                table[i] = len(vb)//24
                row = bytearray(src[i*24:i*24+24])
                x,y,z = keys[i]
                if weapon:
                    row[14:22] = bytes([len(rig.ids),0,0,0,255,0,0,0])
                elif keys[i] in staff or (1.09 < y < 1.25 and x > .225 and z > -.013):
                    # Keep the original closed fingers around the new handle.
                    row[14:22] = bytes([hand,0,0,0,255,0,0,0])
                    if keys[i] in staff:
                        y = max(1.104,min(1.24,y))
                        struct.pack_into("<3h",row,0,*(round(a*16384) for a in point((x,y,z))))
                vb.extend(row)
            return table[i]
        for tri in triangles:
            if all(keys[i] in staff for i in tri) != weapon:
                continue
            ib.extend(struct.pack("<3H", *map(put, tri)))
            for i,j in zip(tri,tri[1:]+tri[:1]):
                if (keys[j],keys[i]) in edge:
                    del edge[keys[j],keys[i]]
                else:
                    edge[keys[i],keys[j]] = i,j
        # Extend the actual cut shaft edges into the grip. Seal the two
        # glove openings independently for the unarmed pose.
        for (a,b),(i,j) in edge.items():
            if not (a in staff and b in staff):
                continue
            assert .95 < a[1] < 1.34
            start = len(vb)//24
            for k in (i,j) if weapon else (i,):
                row = bytearray(vb[table[k]*24:table[k]*24+24])
                x,y,z = keys[k]
                p = (x+.038*(grip[1]-y),grip[1],z) if weapon else (grip[0],1.107 if y<1.17 else 1.236,grip[2])
                struct.pack_into("<3h",row,0,*(round(q*16384) for q in point(p)))
                vb.extend(row)
            ib.extend(struct.pack("<3H", table[j], table[i], start))
            if weapon:
                ib.extend(struct.pack("<3H", table[j], start, start+1))
        out.append(dict(name="siren-weapon" if weapon else "siren",vertices=b64(vb),
                        indices=b64(ib),maps=part["maps"]))
    return out, point(grip)


def juggernaut_skin(body, rig):
    # The export assigns part of the blade and the hanging links to the boots.
    # Preserve the shape and UVs, binding both pieces rigidly to their grips.
    raw = bytearray(base64.b64decode(body["vertices"]))
    # Boots overlap the weapon in rest pose. Weld UV seams for connectivity
    # only, then exclude the entire connected lower armour from grip edits.
    roots = list(range(len(raw)//24))
    def root(i):
        while roots[i] != i:
            roots[i] = roots[roots[i]]
            i = roots[i]
        return i

    positions = rig.doc["meshes"][0]["primitives"][0]["attributes"]["POSITION"]
    welded = {}
    for i,pos in enumerate(rig.read(positions)):
        roots[i] = welded.setdefault(tuple(round(v,5) for v in pos),i)
    heights = [struct.unpack_from("<h",raw,24*i+4)[0]/16384 for i in range(len(roots))]
    for a,b,c in struct.iter_unpack("<3I",base64.b64decode(body["indices"])):
        # Cut below the hip where the hands separate from the body.
        if max(heights[a],heights[b],heights[c]) > -.265:
            continue
        roots[root(b)] = roots[root(c)] = root(a)
    boots = {root(i) for i,h in enumerate(heights) if h < -.94}
    assert len(boots) == 2
    heels = defaultdict(list)
    for i in range(len(raw)//24):
        start = i*24
        x,y,z = [v/16384 for v in struct.unpack_from("<3h",raw,start)]
        on_leg = root(i) in boots
        chain = not on_leg and x>.61 and y<-.19 and z<-.255
        axe = not on_leg and (x<-.53 and y<-.065 and z<.315 or x<-.40 and z<-.10)
        if chain or axe:
            bone = rig.names.index("LeftHand" if chain else "RightHand")
            struct.pack_into("<8B",raw,start+14,bone,0,0,0,255,0,0,0)
        elif raw[start+14] in (34,35,39,40) and z<-.73:
            heels[raw[start+14]].append((x,y,z,i))
    body["vertices"] = b64(raw)
    # The extreme points of each toe/heel stay cheap to evaluate during skinning.
    soles = set()
    for points in heels.values():
        for j in range(24):
            angle = j*math.pi/12
            for slope in (0,.12,.43,1,2.4):
                a,b = slope*math.cos(angle),slope*math.sin(angle)
                soles.add(min(points,key=lambda v:v[2]+a*v[0]+b*v[1])[3])
    return sorted(soles)


def pack(path, name):
    rig = Rig(path)
    hd = name == "juggernaut"
    if hd:
        wanted = {"Walking", "Idle_02", "Run_03",
                  "mage_soell_cast_5", "mage_soell_cast_6"}
        rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in wanted]
    body = rig.body(name, resolution=4096, normal_size=2048) if hd else rig.body(name)
    data = dict(anchors={k:point(p) for k,(p,_) in zip(rig.names,rig.rest)},
                skeleton=animations(rig),parts=[body])
    if name == "siren":
        data["parts"], data["skeleton"]["grip"] = split_staff(rig,body)
    if name == "colossus" or hd:
        # Reference the same packed vertices as the GPU. Sampled extrema
        # of both boots over Walk, Run and blended strides, plus the axe tip.
        if hd:
            hd_soles = juggernaut_skin(body, rig)
        raw = base64.b64decode(body["vertices"])
        def socket(index):
            start = index*24
            p = [v/16384 for v in struct.unpack_from("<3h",raw,start)]
            joints = raw[start+14:start+18]
            return [p,[[j,w/255] for j,w in zip(joints,raw[start+18:start+22]) if w]]
        soles = [6325,11470,8435,6342,6975,5854,30316,34122,34685,34538,34082,34431,32628,28976]
        blade = 389
        if hd:
            blade = 137869
            soles = hd_soles
        data["skeleton"].update(soles=list(map(socket,soles)),blade=socket(blade))
        if hd:
            data["skeleton"]["bladeIndex"] = blade
    (OUT/(name+".json")).write_text(json.dumps(data,separators=(",",":"))+"\n")


if __name__ == "__main__":
    if sys.argv[1] == "--juggernaut":
        pack(Path(sys.argv[2]), "juggernaut")
        sys.exit(0)
    if sys.argv[1] == "--soulkeeper":
        pack(Path(sys.argv[2]), "colossus")
        sys.exit(0)
    pack(Path(sys.argv[1]), "siren")
    pack(Path(sys.argv[2]), "shadowform")
    if len(sys.argv)>3:
        pack(Path(sys.argv[3]), "magma")
