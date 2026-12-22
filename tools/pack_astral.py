"""Blender -b -P tools/pack_astral.py -- Meshy_AI_Astral_Warden_texture.glb"""
import json
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import bind, encoder, ramp

target = Path(__file__).resolve().parents[1] / "img" / "tempest.json"
anchors = dict(Spine=[0,0,-.18], Head=[0,.045,.36], Vortex=[0,.025,-.405])
for side, sign in [('Right', -1), ('Left', 1)]:
    anchors[side+'Arm'] = [.461*sign,.048,.314]
    anchors[side+'ForeArm'] = [.726*sign,.043,-.081]
    anchors[side+'Hand'] = [.647*sign,-.251,-.522]


def skin(x,y,z,sleeve):
    r = abs(x)
    side = "Right" if x < 0 else "Left"
    # The cuffs are separate from the funnel even where they meet in front view.
    if z<-.02:
        if not sleeve:
            return {"Vortex":ramp(-.395,-.56,z)*ramp(.38,.275,r)}
        elbow = ramp(.034,-.175,z)
        palm = ramp(-.36,-.48,z)
        return {side+'Arm':1-elbow,side+'ForeArm':elbow-palm,side+'Hand':palm}
    hood = ramp(.255,.47,z)*ramp(.38,.22,r)
    arm = ramp(.385,.57,r)*ramp(.57,.195,z)
    return {"Head":hood,side+'Arm':arm}


if "--reskin" in sys.argv:
    parts = json.loads(target.read_text())["parts"]
else:
    from pack_violet import pack
    parts = [pack(sys.argv[-1],"astral-body",59000,2048,encoder(anchors))]
bind(parts[0],anchors,skin)
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
