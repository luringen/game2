"""Pack the base and optional casting take, or add casts to the checked-in rig."""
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


def add_casts(path):
    rig = Rig(path)
    target = OUT / "ember.json"
    actor = json.loads(target.read_bytes())
    original = actor["skeleton"]
    source = animations(rig)
    assert rig.names == list(actor["anchors"]) and source["parents"] == original["parents"]
    assert [list(point(p)) for p, _ in rig.rest] == list(actor["anchors"].values())
    assert list(map(list, source["offsets"])) == original["offsets"]
    for clip in ("mage_soell_cast", "Charged_Spell_Cast_1"):
        original["clips"][clip] = source["clips"][clip]
    target.write_text(json.dumps(actor, separators=(",", ":"))+"\n")


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--casts":
        add_casts(Path(sys.argv[2]))
    else:
        pack(*map(Path, sys.argv[1:3]))
        if len(sys.argv) == 4:
            add_casts(Path(sys.argv[3]))
