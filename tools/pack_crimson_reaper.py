"""Pack Crimson Shadow Reaper, Celestial Wolfblade and the previous death take.

python -B tools/pack_crimson_reaper.py Crimson_Shadow_Reaper.glb Celestial_Wolfblade.glb Shadowform_Caster_3D.glb
"""
import base64
import json
import struct
import sys

from pack_sovereign import OUT, Glb, Rig, animations, b64, point

GRIP = (-.431, -.116, .038)
SHAFT = (.025, .00168, -.00166)
SCALE = 1.74


def weapon(path, joint):
    model = Glb(path)
    mesh = model.doc["meshes"][0]["primitives"][0]
    pos, normals, uv = [model.read(mesh["attributes"][k]) for k in ("POSITION", "NORMAL", "TEXCOORD_0")]
    # Local -Z points down the blade. Keep the centre of the shaft fixed
    # at the palm pivot, even when the wrist rolls through a slash.
    vertices = bytearray()
    for p, n, tex in zip(pos, normals, uv, strict=True):
        vertices.extend(struct.pack("<3h3bB2H8B2x",
                                    *(round((g + SCALE*(p[i]-SHAFT[i]))*16384)
                                      for g, i in zip(GRIP, (1, 2, 0))),
                                    *(round(n[i]*127) for i in (1, 2, 0)), 64,
                                    *(round(max(0, min(1, x))*65535) for x in tex),
                                    joint, 0, 0, 0, 255, 0, 0, 0))
    indices = b"".join(struct.pack("<H", i) for i, in model.read(mesh["indices"]))
    name = "shadowform-weapon"
    return dict(name=name, vertices=b64(vertices), indices=b64(indices), maps=model.maps(name, 1024, 1024))


def mark_cloth(body):
    # Find disconnected surfaces below the hips, joining UV seams by position.
    # This model has two boots, a front sash and two layered trains. Bake the
    # masks into the spare byte after the normal instead of welding at load.
    data = bytearray(base64.b64decode(body["vertices"]))
    positions = [struct.unpack_from("<3h", data, i) for i in range(0, len(data), 24)]
    seams, parents = {}, {}
    for i, p in enumerate(positions):
        if p[2] < -.18*16384:
            parents[i] = seams.setdefault(p, i)

    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    for face in struct.iter_unpack("<3H", base64.b64decode(body["indices"])):
        group = [i for i in face if i in parents]
        for j in group[1:]:
            parents[root(j)] = root(group[0])
    boots = {root(i) for i in parents if positions[i][2] < -.9*16384}
    sash = {root(i) for i in parents if abs(positions[i][0]) < .05*16384 and positions[i][1] < -.25*16384}
    assert len(boots) == 2 and len(sash) == 1 and not boots & sash
    for i in parents:
        group = root(i)
        if group not in boots:
            data[24*i+9] = 128 if group in sash else 255
    body["vertices"] = b64(data)


def death_take(path, names):
    # Crimson has no death clip. Map the previous captain's rotational
    # channels by Mixamo name, leaving the new cloth chain at rest.
    old = Rig(path)
    old.doc["animations"] = [a for a in old.doc["animations"] if a["name"] == "Dead"]
    clip = base64.b64decode(animations(old)["clips"]["Dead"])
    stride = 12 + 8*len(old.names)
    data = bytearray()
    for k in range(0, len(clip), stride):
        data.extend(clip[k:k+12])
        for name in names:
            if name.startswith("Bone_"):
                data.extend(struct.pack("<4h", 0, 0, 0, 32767))
            else:
                start = k + 12 + 8*old.names.index(name)
                data.extend(clip[start:start+8])
    return b64(data)


def pack(hero, blade, previous):
    rig = Rig(hero)
    keep = {"Running", "Walking", "vila_pose", "Right_Hand_Sword_Slash",
            "mage_soell_cast_5", "mage_soell_cast_6"}
    rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in keep]
    # The idle export includes sub-millimetre jitter in the finger offsets.
    skeleton = animations(rig, offset_tolerance=.00015)
    assert set(skeleton["clips"]) == keep and len(rig.names) == 56
    skeleton["clips"]["Dead"] = death_take(previous, rig.names)
    skeleton.update(grip=GRIP, focus=[*GRIP[:2], GRIP[2] + SCALE*(-.479-SHAFT[0])])
    body = rig.body("shadowform", normal_size=2048)
    mark_cloth(body)
    data = dict(anchors={name: point(p) for name, (p, _) in zip(rig.names, rig.rest)},
                skeleton=skeleton, parts=[body, weapon(blade, len(rig.names))])
    (OUT / "shadowform.json").write_text(json.dumps(data, separators=(",", ":"))+"\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    pack(*sys.argv[1:])
