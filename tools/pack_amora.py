"""Pack the supplied Fortune Teller, keeping her original rig, weights and materials.

python -B tools/pack_amora.py Meshy_AI_Fortune_Teller_Character_20261228_animate.glb
"""
import json
import sys
from pack_sovereign import OUT, Rig, animations, point


def pack(path):
    rig = Rig(path)
    keep = {"Walking", "run_fast_2", "mage_soell_cast", "mage_soell_cast_4"}
    rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in keep]
    skeleton = animations(rig)
    assert set(skeleton["clips"]) == keep and len(rig.names) == 56
    data = dict(anchors={name: point(p) for name, (p, _) in zip(rig.names, rig.rest)},
                skeleton=skeleton, parts=[rig.body("amora", normal_size=2048)])
    (OUT / "amora.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    pack(sys.argv[1])
