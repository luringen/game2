"""Pack Crimson Enigma for Dreadbeard with the original Wolfblade.

python -B tools/pack_enigma.py path/to/enigma.glb [output-directory]
"""
import base64
import json
from pathlib import Path
import struct
import sys

import pack_sovereign as captain


def mount_blade(previous, skeleton, count):
    blade = next(p for p in previous["parts"] if p["name"] == "shadowform-weapon")
    data = bytearray(base64.b64decode(blade["vertices"]))
    # The blade pivots at a point between the first two middle-finger
    # joints. Translate its bind-space coordinates, preserving its length.
    grip = [-.41, -.062, -.031]
    old = previous["skeleton"]
    delta = [round(y*16384)-round(x*16384) for x, y in zip(old["grip"], grip)]
    for start in range(0, len(data), 24):
        if data[start+14] != len(previous["anchors"]) or data[start+18] != 255:
            raise ValueError("Expected rigid Wolfblade attachment")
        pos = struct.unpack_from("<3h", data, start)
        struct.pack_into("<3h", data, start, *(p+d for p, d in zip(pos, delta)))
        data[start+14] = count
    blade["vertices"] = captain.b64(data)
    skeleton.update(grip=grip, focus=[p+(f-b) for p, f, b in zip(grip, old["focus"], old["grip"])])
    return blade


def pack(source, out):
    previous = json.loads((captain.OUT / "shadowform.json").read_text())
    rig = captain.Rig(source)
    skeleton = captain.animations(rig)
    required = {"Walking", "Running", "Dead"} | {f"mage_soell_cast_{n}" for n in (1, 2, 3, 4, 6)}
    if not required.issubset(skeleton["clips"]) or len(rig.names) != 56:
        raise ValueError("Expected Crimson Enigma with its animation set")
    anchors = {name: captain.point(p) for name, (p, _) in zip(rig.names, rig.rest)}
    blade = mount_blade(previous, skeleton, len(anchors))
    out.mkdir(exist_ok=True, parents=True)
    captain.OUT = out
    body = rig.body("shadowform", normal_size=2048)
    model = dict(anchors=anchors, skeleton=skeleton, parts=[body, blade])
    (out / "shadowform.json").write_text(json.dumps(model, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    pack(sys.argv[1], Path(sys.argv[2]) if len(sys.argv) > 2 else captain.OUT)
