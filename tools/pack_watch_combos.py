"""Merge the supplied guard idle and punch takes into the original rigs.

python -B tools/pack_watch_combos.py <downloads>
"""
import json
import math
import sys
from pathlib import Path

from pack_sovereign import OUT, Rig, animations, point


def merge(folder, name, stem, take, clip):
    source = folder / f"Meshy_AI_{stem}_20261230_animate ({take}).glb"
    rig = Rig(source)
    path = OUT / "harbor" / f"{name}.json"
    packed = json.loads(path.read_text())
    old = packed["skeleton"]
    new = animations(rig)
    if rig.names != list(packed["anchors"]) or new["parents"] != old["parents"] or new["fps"] != old["fps"]:
        raise ValueError(f"{name}: incompatible skeleton")
    for i, joint in enumerate(rig.names):
        if (math.dist(point(rig.rest[i][0]), packed["anchors"][joint]) > 1e-5 or
                math.dist(new["offsets"][i], old["offsets"][i]) > 1e-5):
            raise ValueError(f"{name}: different bind pose at {joint}")
    old["clips"][clip] = new["clips"][clip]
    path.write_text(json.dumps(packed, separators=(",", ":")) + "\n", newline="\n")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    for name, stem in (("jade", "Jade_Guardian_of_the_Garden"),
                       ("frostguard", "Frostguard_Werewolf_Knight")):
        merge(folder, name, stem, 1, "Punch_Combo")
        merge(folder, name, stem, 2, "Idle")
    merge(folder, "feline", "Glacial_Feline_Ranger", 1, "Idle")
    merge(folder, "lizard", "Green_and_Blue_Cartoon_Lizard_Warrior", 1, "Idle")
