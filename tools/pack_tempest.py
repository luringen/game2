"""Pack the Cyber Warrior and transfer missing takes from the Storm Warrior.

python -B tools/pack_tempest.py Purple_Neon_Cyber_Warrior.glb White_Haired_Storm_Warrior.glb
"""
import json
import math
import struct
import sys

import pack_sovereign as pack


def clips(rig, previous):
    assert rig.names == previous.names and rig.parents == previous.parents
    # Match the two rigs at an identical Walking key. The bind poses and bone
    # rolls are different, especially at the arms, wrists and fingertips.
    reference = next(previous.frames("Walking"))
    target = next(rig.frames("Walking"))
    transfer = [pack.mul(pack.inverse(a[1]), b[1]) for a, b in zip(reference, target)]
    native = ("Walking", "Running", "run_fast_7", "Charged_Ground_Slam", "mage_soell_cast_3")
    for name in (*native, "Idle", "Charged_Spell_Cast", "Dead"):
        source = rig if name in native else previous
        frames = list(source.frames(name, fixed_lengths=True))
        data = bytearray()
        for index, frame in enumerate(frames):
            root = list(pack.axis(frame[0][0]))
            if name == "run_fast_7":
                # The network drives travel. Remove forward travel and lateral
                # drift, keeping the small residual hip sway and vertical load.
                u = index / (len(frames) - 1)
                for j in (0, 1):
                    root[j] -= (1-u)*pack.axis(frames[0][0][0])[j] + u*pack.axis(frames[-1][0][0])[j]
            data.extend(struct.pack("<3f", *root))
            skin = []
            for i, (_, rotation) in enumerate(frame):
                if source is previous:
                    rotation = pack.mul(rotation, transfer[i])
                q = pack.axis(pack.mul(rotation, pack.inverse(rig.rest[i][1])))
                local = pack.mul(pack.inverse(skin[rig.parents[i]]), q) if i else q
                skin.append(q)
                scale = 32767 / math.hypot(*local)
                data.extend(struct.pack("<4h", *(round(x*scale) for x in local)))
        yield name, pack.b64(data)


def main(source, previous):
    rig = pack.Rig(source)
    anchors = {name: pack.point(p) for name, (p, _) in zip(rig.names, rig.rest)}
    skeleton = dict(parents=rig.parents, clips=dict(clips(rig, pack.Rig(previous))))
    asset = dict(anchors=anchors, skeleton=skeleton, parts=[rig.body(float_weights=True)])
    (pack.OUT / "tempest.json").write_text(json.dumps(asset, separators=(",", ":")) + "\n",
                                           encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
