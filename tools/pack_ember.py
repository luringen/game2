"""python -B tools/pack_ember.py <Ember_Sentinel_animate.glb> <Ember_Sentinel_texture_remesh_tri.glb>"""
import json
import sys
from pathlib import Path

from pack_sovereign import Glb, OUT, Rig, animations, point


def pack(animated, textured):
    rig, static = Rig(animated), Glb(textured)
    # The animated export carries the same three embedded maps as the
    # textured remesh, with a different image order. Keep the skinned UVs.
    def images(asset):
        return sorted(bytes(asset.view(img["bufferView"])) for img in asset.doc["images"])

    assert images(rig) == images(static)
    anchors = {name: point(p) for name, (p, _) in zip(rig.names, rig.rest)}
    assert len(anchors) == len(rig.ids) <= 61
    asset = dict(anchors=anchors, skeleton=animations(rig),
                 parts=[rig.body("ember-body", float_weights=True)])
    (OUT / "ember.json").write_text(json.dumps(asset, separators=(",", ":"))+"\n")


if __name__ == "__main__":
    pack(*map(Path, sys.argv[1:]))
