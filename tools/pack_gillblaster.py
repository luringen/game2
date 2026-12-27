"""Pack the supplied animated Gizmo Gillblaster GLB for Campaign."""
import json
import sys

from pack_sovereign import OUT, Rig, animations, point


def pack(path):
    rig = Rig(path)
    anchors = {name: point(p) for name, (p, _) in zip(rig.names, rig.rest)}
    asset = dict(anchors=anchors, skeleton=animations(rig), body=rig.body("harbor/gillblaster"))
    (OUT / "harbor/gillblaster.json").write_text(json.dumps(asset, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    pack(sys.argv[1])
