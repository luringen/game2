"""python -B tools/pack_ghoststep.py <blender> <Crimson_Titan_animate.glb> <Crimson_Rift_Warhammer.glb> <Crimson_Titan_texture_remesh_tri.glb>"""
import json
import math
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

from pack_sovereign import Glb, OUT, Rig, animations, b64, point


def weapon_part(source, data, joint, name="ghoststep-weapon"):
    size, = struct.unpack_from("<I", data)
    verts = bytearray()
    for i in range(4, size+4, 14):
        verts.extend(data[i:i+14])
        verts.extend(bytes([joint,0,0,0,255,0,0,0,0,0]))
    return dict(name=name, vertices=b64(verts),
                indices=b64(data[4+size:]), maps=Glb(source).maps(name, 1024))


def pack(body, weapon, data, textured):
    rig = Rig(body)
    # The animated export carries the very same maps as the static remesh.
    mesh = Glb(textured)
    def maps(model):
        doc = model.doc
        mat = doc["materials"][0]
        pbr = mat["pbrMetallicRoughness"]
        refs = [pbr["baseColorTexture"], mat["normalTexture"], pbr["metallicRoughnessTexture"]]
        return [model.view(doc["images"][doc["textures"][ref["index"]]["source"]]["bufferView"])
                for ref in refs]
    if maps(mesh) != maps(rig):
        raise ValueError("Check Titan material assignments against the remesh")
    anchors = {name:point(p) for name,(p,_) in zip(rig.names,rig.rest)}
    assert len(anchors) == len(rig.ids) == 52
    asset = dict(anchors=anchors, skeleton=animations(rig),
                 parts=[rig.body("ghoststep-body", float_weights=True), weapon_part(weapon, data, len(anchors))])
    (OUT / "ghoststep.json").write_text(json.dumps(asset,separators=(",",":"))+"\n")


def add_combo(source):
    """Add the separate Meshy weapon take without repacking the body or maps."""
    path = OUT / "ghoststep.json"
    asset = json.loads(path.read_text())
    rig = Rig(source)
    take, skeleton = animations(rig), asset["skeleton"]
    if (rig.names != list(asset["anchors"]) or rig.parents != skeleton["parents"]
            or any(math.dist(a, point(b[0])) > 1e-6 for a,b in zip(asset["anchors"].values(), rig.rest))
            or any(math.dist(a,b) > 1e-5 for a,b in zip(take["offsets"], skeleton["offsets"]))):
        raise ValueError("Weapon combo doesn't match the Titan bind pose")
    skeleton["clips"]["Weapon_Combo_2"] = take["clips"]["Weapon_Combo_2"]
    path.write_text(json.dumps(asset,separators=(",",":"))+"\n")


if __name__ == "__main__":
    if sys.argv[1] == "--combo":
        add_combo(sys.argv[2])
        sys.exit(0)
    # Also supports: pack_ghoststep.py <blender> --emberfang <blade.glb>
    blender, body, weapon, *extra = sys.argv[1:]
    blade = body == "--emberfang"
    with tempfile.TemporaryDirectory() as temp:
        target = Path(temp)/"hammer.bin"
        subprocess.run([blender,"-b","--factory-startup","--python-exit-code","1","-P",
                        Path(__file__).with_name("warhammer.py"),"--",weapon,target,
                        *(["emberfang"] if blade else [])], check=True)
        if blade:
            joint = len(json.loads((OUT/"ghoststep.json").read_text())["anchors"])+1
            part = weapon_part(weapon, target.read_bytes(), joint, "emberfang-weapon")
            part["instances"] = 2
            (OUT/"emberfang.json").write_text(json.dumps(part,separators=(",",":"))+"\n")
        else:
            pack(body, weapon, target.read_bytes(), extra[0])
