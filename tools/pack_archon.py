"""python -B tools/pack_archon.py <animated.glb> <textured.glb> [tempest|rogue] [extra_animation.glb ...]"""
import json
import sys

from pack_sovereign import Glb, OUT, Rig, point


def pack(animated, textured, hero="tempest", *extra):
    assert hero in ("tempest", "rogue")
    rig = Rig(animated)
    source = Glb(textured)
    # The animated export includes the remeshed material with the images
    # reordered, plus the skin in bind space. Never skin the static mesh again.
    def images(model):
        return [model.view(i["bufferView"]) for i in model.doc["images"]]

    textures = images(source)
    assert all(any(a == b for a in textures) for b in images(rig))
    anchors = {name: point(p) for name, (p, _) in zip(rig.names, rig.rest)}
    # Preserve the last frame even for non-looping clips such as Dead.
    clips = {a["name"]: rig.clip(a["name"], (0, None)) for a in rig.doc["animations"]}
    for path in extra:
        take = Rig(path)
        if take.names != rig.names or take.parents != rig.parents or take.rest != rig.rest:
            raise ValueError(f"Different skeleton in {path}")
        for animation in take.doc["animations"]:
            name = animation["name"]
            if name in clips:
                raise ValueError(f"Duplicate clip {name}")
            clips[name] = take.clip(name, (0, None))
    skeleton = dict(parents=rig.parents, clips=clips)
    part = rig.body(name=hero+"-body", float_weights=True)
    asset = dict(anchors=anchors, skeleton=skeleton, parts=[part])
    (OUT / (hero+".json")).write_text(json.dumps(asset, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    pack(*sys.argv[1:])
