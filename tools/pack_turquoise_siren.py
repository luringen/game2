"""Pack Turquoise Tempest with the separate Arabian Sorcerer staff.

python -B tools/pack_turquoise_siren.py Turquoise_Tempest.glb Arabian_Sorcerer_Staff.glb Idle_11.glb
"""
import io
import json
import math
import struct
import sys
from PIL import Image
from pack_sovereign import OUT, Glb, Rig, animations, axis, b64, point

# Grip in the open left palm of this bind pose. The rigid shaft shares
# its pivot while the wrist and fingers curl around it at runtime.
GRIP = (.385, -.052, -.007)
SHAFT = (.002, .034, 0)
SCALE = 1.82


def staff_point(p):
    return [g + SCALE * d for g, d in zip(GRIP, axis(tuple(x-y for x, y in zip(p, SHAFT))))]


def weapon(path, joint):
    model = Glb(path)
    mesh = model.doc["meshes"][0]["primitives"][0]
    pos, normals, uv = [model.read(mesh["attributes"][k]) for k in ("POSITION", "NORMAL", "TEXCOORD_0")]
    vertices = bytearray()
    for p, n, tex in zip(pos, normals, uv, strict=True):
        vertices.extend(struct.pack("<3h3bx2H8B2x",
                                    *(round(x*16384) for x in staff_point(p)),
                                    *(round(x*127) for x in axis(n)),
                                    *(round(max(0, min(1, x))*65535) for x in tex),
                                    joint, 0, 0, 0, 255, 0, 0, 0))
    indices = b"".join(struct.pack("<H", i) for i, in model.read(mesh["indices"]))
    # The prop supplies only a base colour map. Keep it independent of the body.
    mat = model.doc["materials"][mesh["material"]]["pbrMetallicRoughness"]
    image = model.doc["images"][model.doc["textures"][mat["baseColorTexture"]["index"]]["source"]]
    color = Image.open(io.BytesIO(model.view(image["bufferView"])))
    color.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    name = "siren-weapon-color.webp"
    color.save(OUT / name, quality=94, method=5)
    return dict(name="siren-weapon", vertices=b64(vertices), indices=b64(indices), maps=dict(color=name))


def pack(body, staff, idle):
    rig = Rig(body)
    keep = {"Walking", "Running", "Dead", "mage_soell_cast", "mage_soell_cast_2",
            "mage_soell_cast_3", "mage_soell_cast_4", "mage_soell_cast_7"}
    rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in keep]
    skeleton = animations(rig)
    assert set(skeleton["clips"]) == keep and len(rig.names) == 60
    # Only import the idle take from the second export of the same model.
    rest = Rig(idle)
    assert (rest.names, rest.parents, rest.rest) == (rig.names, rig.parents, rig.rest)
    take = animations(rest)
    assert all(math.dist(a, b) < 1e-5 for a, b in zip(take["offsets"], skeleton["offsets"], strict=True))
    skeleton["clips"]["Idle_11"] = take["clips"]["Idle_11"]
    skeleton.update(grip=GRIP, focus=staff_point((0, .401, 0)))
    data = dict(anchors={name: point(p) for name, (p, _) in zip(rig.names, rig.rest)},
                skeleton=skeleton, parts=[rig.body("siren", normal_size=2048), weapon(staff, len(rig.names))])
    (OUT / "siren.json").write_text(json.dumps(data, separators=(",", ":"))+"\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    pack(*sys.argv[1:])
