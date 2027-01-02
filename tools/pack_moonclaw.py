"""Pack Meshy's Moonclaw Warden export with Combat_Stance for Bloodfang.

python -B tools/pack_moonclaw.py "Moonclaw_Warden_animate (1).glb" "Moonclaw_Warden_animate (2).glb" "Moonclaw_Warden_animate (3).glb" "Moonclaw_Warden_animate (4).glb" "Moonclaw_Warden_animate (5).glb" "Moonclaw_Warden_animate (6).glb"
"""
import json
import math
import sys
from pack_sovereign import OUT, Rig, animations, point


def supports(rig):
    # The long steel claws project well past the finger pivots. Keep a small
    # convex support set for each paw so runtime IK can account for its tilt.
    mesh = rig.doc["meshes"][0]["primitives"][0]["attributes"]
    pos, joints, weights = [rig.read(mesh[k]) for k in ("POSITION", "JOINTS_0", "WEIGHTS_0")]
    paws = {}
    for p, js, ws in zip(pos, joints, weights, strict=True):
        bone = rig.names[js[ws.index(max(ws))]]
        for side in ("Left", "Right"):
            for name in (side+"Hand", side+"ToeBase"):
                if bone.startswith(name):
                    paws.setdefault(name, []).append(point(p))
    result = {}
    for name, points in paws.items():
        support = set()
        for i in range(96):
            z = (i+.5)/48-1
            r = math.sqrt(1-z*z)
            x, y = r*math.cos(2.399963*i), r*math.sin(2.399963*i)
            support.add(max(points, key=lambda p: p[0]*x+p[1]*y+p[2]*z))
        result[name] = [[round(v, 5) for v in p] for p in sorted(support)]
    return result


def pack(path, spin_path, right_path, left_path, jump_path, slash_path):
    rig = Rig(path)
    keep = {"Combat_Stance", "Running", "RunFast", "Right_Hand_Sword_Slash", "Triple_Combo_Attack",
            "Basic_Jump", "idle_to_push_up"}
    rig.doc["animations"] = [a for a in rig.doc["animations"] if a["name"] in keep]
    skeleton = animations(rig)
    assert set(skeleton["clips"]) == keep and len(rig.names) == 30
    clips = {}
    # The supplied jump also exists in the original collection. Keep one
    # identical copy so timing changes to the melee cut cannot change E/R.
    for file, name in [(spin_path, "Axe_Spin_Attack"), (right_path, "Right_Hand_Sword_Slash"),
                       (left_path, "Left_Hook_from_Guard"), (jump_path, "Basic_Jump"),
                       (slash_path, "Left_Slash")]:
        motion = Rig(file)
        take = animations(motion)
        assert motion.names == rig.names and take["parents"] == skeleton["parents"]
        assert all(abs(a-b)<1e-5 for x,y in zip(take["offsets"],skeleton["offsets"],strict=True)
                   for a,b in zip(x,y,strict=True))
        if name == "Basic_Jump":
            assert take["clips"][name] == skeleton["clips"][name]
        clips[name] = take["clips"][name]
    skeleton["clips"] = {"Axe_Spin_Attack": clips.pop("Axe_Spin_Attack"), **skeleton["clips"], **clips}
    skeleton["supports"] = supports(rig)
    data = dict(anchors={name: point(p) for name, (p, _) in zip(rig.names, rig.rest)},
                skeleton=skeleton, parts=[rig.body("moonclaw", normal_size=2048)])
    (OUT / "moonclaw.json").write_text(json.dumps(data, separators=(",", ":"))+"\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    pack(*sys.argv[1:])
