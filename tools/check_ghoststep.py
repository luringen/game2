"""Compare the packed game rig against a Meshy source before gameplay layers.

python -B tools/check_ghoststep.py <animated.glb> [ghoststep|ember]
"""
import base64
import json
import math
import struct
import subprocess
import sys

from pack_sovereign import OUT, ROOT, Rig, axis, inverse, mul, point


PLAYBACK = """
import {readFileSync} from "node:fs";
import {worldPose} from "./js/skin.js";
import {decode,sample} from "./js/skin.js";
const {skeleton}=JSON.parse(readFileSync(process.argv[1]));
const count=skeleton.parents.length;
const rotations=()=>Array.from({length:count},()=>[0,0,0,1]);
const local={rot:rotations(),root:[0,0,0]},world={pos:[],rot:rotations()};
for(const name of JSON.parse(process.argv[2])){
  const data=skeleton.clips[name];
  const frames=decode(data,count);
  for(let n=0;n<frames.length;n++){
    sample(local,frames,n/(frames.length-1),1,false);
    worldPose(local,skeleton.parents,skeleton.offsets,world);
    process.stdout.write(Buffer.from(new Float32Array(world.pos.concat(world.rot).flat()).buffer));
  }
}
"""


def check(source, hero="ghoststep"):
    rig = Rig(source)
    target = OUT / f"{hero}.json"
    asset = json.loads(target.read_text())
    skeleton = asset["skeleton"]
    assert list(asset["anchors"]) == rig.names
    assert skeleton["parents"] == rig.parents
    names = [a["name"] for a in rig.doc["animations"]]
    assert names and all(name in skeleton["clips"] for name in names)
    for anchor, (p, _) in zip(asset["anchors"].values(), rig.rest):
        assert math.dist(anchor, point(p)) < 1e-6

    mesh = rig.doc["meshes"][0]["primitives"][0]["attributes"]
    joints, weights = (rig.read(mesh[k]) for k in ("JOINTS_0", "WEIGHTS_0"))
    vertices = base64.b64decode(asset["parts"][0]["vertices"])
    assert len(vertices) == 36 * len(weights) == 36 * len(joints)
    for i, (js, ws) in enumerate(zip(joints, weights)):
        assert struct.unpack_from("<4B", vertices, 36*i+14) == js
        assert struct.unpack_from("<4f", vertices, 36*i+20) == ws
    print(len(weights), "vertices with exact skin joints and weights")

    count = len(rig.names)
    raw = subprocess.check_output(["node", "--input-type=module", "-e", PLAYBACK, target, json.dumps(names)], cwd=ROOT)
    rows = struct.iter_unpack(f"<{7*count}f", raw)
    for name in names:
        distance = angle = 0
        for n, frame in enumerate(rig.frames(name), 1):
            row = next(rows)
            for j, (p, q) in enumerate(frame):
                distance = max(distance, math.dist(point(p), row[3*j:3*j+3]))
                target = axis(mul(q, inverse(rig.rest[j][1])))
                start = 3*count + 4*j
                actual = row[start:start+4]
                # q and -q represent the same orientation.
                delta = min(math.dist(actual, target), math.dist(actual, [-x for x in target]))
                angle = max(angle, math.degrees(4*math.asin(delta/2)))
        assert n * (12+8*count) == len(base64.b64decode(skeleton["clips"][name]))
        print(f"{name}: {n} keys, max position error {distance:.7f}, rotation {angle:.5f} deg")
        assert distance < .0005 and angle < .03, name
    assert next(rows, None) is None


if __name__ == "__main__":
    check(*sys.argv[1:])
