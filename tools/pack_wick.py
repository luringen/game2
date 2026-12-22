"""Blender -b -P tools/pack_wick.py -- lantern_texture.glb glaive_texture.glb"""
import json
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
import pack_violet as baker

ramp = baker.ramp
anchors = dict(Spine=[0,0,-.12], Head=[0,0,.32], Tail=[0,0,-.25])
for side, sign in [('Right', -1), ('Left', 1)]:
    anchors[side+'Arm'] = [.273*sign,0,.16]
    anchors[side+'ForeArm'] = [.453*sign,-.02,-.103]
    anchors[side+'Hand'] = [.556*sign,-.16,-.327]


def skin(x,y,z):
    r = abs(x)
    side = 3 if x<0 else 6
    if z>.27:
        return [(1,ramp(.27,.36,z))]
    if z<-.52 or r<.25:
        return [(2,ramp(-.2,-.68,z))]
    arm = ramp(.24,.4,r)*ramp(.3,.17,z)
    if z<-.14:
        arm *= ramp(.343,.468,r)*ramp(.06,-.085,y)
    elbow = ramp(.014,-.154,z)
    palm = ramp(-.18,-.286,z)
    return [(side,arm*(1-elbow)),(side+1,arm*(elbow-palm)),(side+2,arm*palm)]


baker.anchors = anchors
baker.skin = skin
body, hook = sys.argv[sys.argv.index("--")+1:]
parts = [baker.pack(body,"wick-body",57000,2048),baker.pack(hook,"wick-weapon",16000,1024)]
(baker.out/"wick.json").write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
