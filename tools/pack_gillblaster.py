"""Pack a supplied animated GLB for Campaign. Pass tideclaw as argument 2 for melee."""
import json
import sys

from pack_sovereign import OUT, Rig, animations, point


def pack(path, name="gillblaster"):
    if name not in ("gillblaster","tideclaw"):
        raise ValueError(name)
    rig = Rig(path)
    anchors = {name: point(p) for name, (p, _) in zip(rig.names, rig.rest)}
    asset = dict(anchors=anchors, skeleton=animations(rig), body=rig.body("harbor/"+name))
    (OUT / f"harbor/{name}.json").write_text(json.dumps(asset, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    pack(*sys.argv[1:])
