"""Merge the two supplied Punch_Combo takes after packing the original rigs.

python -B tools/pack_watch_combos.py <downloads>
"""
import json
import math
import sys
from pathlib import Path

from pack_sovereign import OUT, Rig, animations, point


def merge(folder, name, stem):
    source = folder / f"Meshy_AI_{stem}_20261230_animate (1).glb"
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
    old["clips"]["Punch_Combo"] = new["clips"]["Punch_Combo"]
    path.write_text(json.dumps(packed, separators=(",", ":")) + "\n", newline="\n")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    merge(folder, "jade", "Jade_Guardian_of_the_Garden")
    merge(folder, "frostguard", "Frostguard_Werewolf_Knight")
