"""Pack the supplied Corsair Archer for Shadowgem, retaining the existing bow.

python -B tools/pack_corsair_archer.py path/to/corsair.glb [output-directory]
"""
import base64
import json
from pathlib import Path
import struct
import sys

from PIL import Image

import pack_sovereign as captain


def mount_bow(previous, joints):
    # The grip and deforming string occupy two virtual joints after the
    # character skeleton. The new Mixamo rig includes individual fingers.
    bow = next(p for p in previous["parts"] if p["name"] == "shadowgem-weapon")
    data = bytearray(base64.b64decode(bow["vertices"]))
    old = len(previous["anchors"])
    for start in range(0, len(data), 24):
        for slot in range(start + 14, start + 18):
            if data[slot] in (old, old + 1):
                data[slot] += joints - old
            elif data[slot + 4]:
                raise ValueError("Unexpected bow attachment")
    bow["vertices"] = captain.b64(data)
    return bow


def remove_headscarf(body, atlas):
    """Remove the tied ends from the Corsair's continuous head mesh at export."""
    if atlas.size != (2048, 2048) or body.get("index32"):
        raise ValueError("Expected the Corsair 2K atlas and 16-bit indices")
    raw = base64.b64decode(body["vertices"])
    vertices = [bytearray(raw[i:i+24]) for i in range(0, len(raw), 24)]
    positions = [struct.unpack_from("<3h", v) for v in vertices]
    cut = set()
    for i, (x, y, z) in enumerate(positions):
        x, y, z = x/16384, y/16384, z/16384
        # The lower fork passes in front of the arrows. Keep the quiver
        # and braid, and cut across the knot where it meets the crown.
        if (z > .73 or (x < -.23 and y < .113 and z > .66)) and -x+.6*y+1.35*(z-.76) > .198:
            cut.add(i)

    # The attachment spans several UV islands. Join the rim by position
    # so both sides of each texture seam get the same smoothed position.
    rim = {}
    faces = []
    center = len(vertices)
    for face in struct.iter_unpack("<3H", base64.b64decode(body["indices"])):
        triangle = tuple(center if i in cut else i for i in face)
        if triangle.count(center) >= 2:
            continue
        if center in triangle:
            k = triangle.index(center)
            a, b = triangle[k-2], triangle[k-1]
            if positions[a] in rim:
                raise ValueError("Branched Corsair scarf attachment")
            rim[positions[a]] = positions[b]
        faces.append(triangle)
    # Only collapse one closed loop, never an adjacent accessory.
    loop = set()
    p = start = next(iter(rim), None)
    while p in rim and p not in loop:
        loop.add(p)
        p = rim[p]
    if len(loop) < 3 or len(loop) != len(rim) or p != start:
        raise ValueError("Expected one closed Corsair scarf attachment")
    prev = {b: a for a, b in rim.items()}
    # Round off the existing hair at the join and retain the head weights.
    for i, p in enumerate(positions):
        if p in rim:
            q = tuple(round((prev[p][k]+2*p[k]+rim[p][k])/4) for k in range(3))
            struct.pack_into("<3h", vertices[i], 0, *q)
    top = vertices[positions.index(start)].copy()
    # Crown in bind coordinates, with the outward normal of the hair.
    struct.pack_into("<3h3b", top, 0, -590, 459, 14565, -65, 36, 103)
    vertices.append(top)

    # Wrap the crown in the original dark hair material. Reuse its albedo,
    # roughness and normal map together, keeping teal out of the emissive
    # masks without adding a skin-specific shader or a second draw call.
    hair = {center}
    for i, pos in enumerate(positions):
        if i in cut or pos[2] <= .73*16384:
            continue
        u, t = struct.unpack_from("<2H", vertices[i], 10)
        r, g, b = atlas.getpixel((u*atlas.width//65536, t*atlas.height//65536))[:3]
        if min(g, b) > r+13 or pos in rim:
            hair.add(i)
    packed, indices, remap = bytearray(), bytearray(), {}
    for face in faces:
        scalp = any(i in hair for i in face)
        for i in face:
            if (i, scalp) not in remap:
                v = vertices[i].copy()
                if scalp:
                    # Project onto the braid patch around (1512, 739).
                    x, y, _ = struct.unpack_from("<3h", v)
                    struct.pack_into("<2H", v, 10, round(1512*32+.26*x), round(739*32+.16*y))
                remap[i, scalp] = len(packed)//24
                packed.extend(v)
            indices.extend(struct.pack("<H", remap[i, scalp]))
    body.update(vertices=captain.b64(packed), indices=captain.b64(indices))


def pack(source, out):
    previous = json.loads((captain.OUT / "shadowgem.json").read_text())
    rig = captain.Rig(source)
    if len(rig.names) + 2 > 61:
        raise ValueError("Rig exceeds the ranger joint palette")
    # Keep the clips sampled by rangerRig. Corsair uses the same 30 Hz
    # archery take with a different export suffix.
    clips = {"Dead", "Walking", "Run_03", "Draw_and_Shoot_from_Back", "Roll_Dodge", "Roll_Dodge_3"}
    for take in rig.doc["animations"]:
        if take["name"] == "Draw_and_Shoot_from_Back_1":
            take["name"] = "Draw_and_Shoot_from_Back"
    rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in clips]
    skeleton = captain.animations(rig)
    if set(skeleton["clips"]) != clips:
        raise ValueError("Missing archer take")
    anchors = {name: captain.point(p) for name, (p, _) in zip(rig.names, rig.rest)}
    bow = mount_bow(previous, len(anchors))
    out.mkdir(exist_ok=True, parents=True)
    captain.OUT = out
    body = rig.body("shadowgem", normal_size=2048)
    with Image.open(out / body["maps"]["color"]) as atlas:
        remove_headscarf(body, atlas)
    model = dict(anchors=anchors, skeleton=skeleton, parts=[body, bow])
    (out / "shadowgem.json").write_text(json.dumps(model, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    pack(sys.argv[1], Path(sys.argv[2]) if len(sys.argv) > 2 else captain.OUT)
