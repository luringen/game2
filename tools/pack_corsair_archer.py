"""Pack the supplied Corsair Archer for Shadowgem, retaining the existing bow.

python -B tools/pack_corsair_archer.py path/to/corsair.glb [output-directory]
"""
import base64
import json
from pathlib import Path
import sys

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
    model = dict(anchors=anchors, skeleton=skeleton, parts=[body, bow])
    (out / "shadowgem.json").write_text(json.dumps(model, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    pack(sys.argv[1], Path(sys.argv[2]) if len(sys.argv) > 2 else captain.OUT)
