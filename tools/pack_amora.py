"""Pack the supplied Amethyst Desert Princess, keeping her original rig, weights and materials.

python -B tools/pack_amora.py Meshy_AI_Amethyst_Desert_Princess_20261228_animate.glb
"""
import json
import sys
from pack_sovereign import OUT, Rig, animations, point


def pack(path):
    rig = Rig(path)
    keep = {"Idle_12", "Walking", "Running", "RunFast", "Roll_Dodge_1",
            "mage_soell_cast_4", "mage_soell_cast_5"}
    rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in keep]
    skeleton = animations(rig)
    assert set(skeleton["clips"]) == keep and len(rig.names) == 52
    data = dict(anchors={name: point(p) for name, (p, _) in zip(rig.names, rig.rest)},
                skeleton=skeleton, parts=[rig.body("amora", normal_size=2048)])
    (OUT / "amora.json").write_text(json.dumps(data, separators=(",", ":"))+"\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    pack(sys.argv[1])
