"""Blender -b -P tools/pack_crimson.py -- Warlord_texture.glb [reaver_texture.glb]
To tune the bind weights without another decimation: python tools/pack_crimson.py --reskin
"""
import base64
import json
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import bind, encoder, ramp

target = Path(__file__).resolve().parents[1] / "img" / "ghoststep.json"
# Warlord bind pose in Blender space. The axe follows the last body joint.
anchors = dict(Spine=[0,0,.065], Hips=[0,0,-.045], Head=[0,0,.656],
               Coat=[0,-.12,-.055], Scarf=[0,.1,.51], Hair=[0,.08,.78])
for side, sign in [('Right', -1), ('Left', 1)]:
    for name, x, y, z in [
        ('Arm',.252,.023,.527), ('ForeArm',.387,.052,.245), ('Hand',.421,-.063,-.072),
        ('Fingers',.441,-.07,-.127), ('UpLeg',.139,.012,-.056),
        ('Leg',.222,-.023,-.449), ('Foot',.27,.063,-.787)]:
        anchors[side+name] = [sign*x,y,z]
anchors.update(Lumbar=[0,0,.065],RightCollar=[-.072,.023,.49],LeftCollar=[.072,.023,.49])


def body(x,y,z):
    side = "Right" if x < 0 else "Left"
    r = abs(x)
    # The entire horn span belongs to the skull. The shoulders end below it.
    if z > .593:
        return {'Head':ramp(.593,.715,z)}
    # Follow the clear gap between the bent thumbs and the thigh plates.
    if z > -.231:
        inner = .316-.084*ramp(.11,.37,z)-.065*ramp(.37,.54,z)
        arm = ramp(inner-.023,inner+.023,r)*ramp(.594,.493,z)
        if arm > 0:
            elbow = ramp(.31,.18,z)
            palm = ramp(.07,-.041,z)
            fingers = ramp(-.093,-.159,z)
            return {side+'Arm':arm*(1-elbow),side+'ForeArm':arm*(elbow-palm),
                    side+'Hand':arm*(palm-fingers),side+'Fingers':arm*fingers}
    if z < .098:
        hip = ramp(.098,-.04,z)
        tabard = ramp(.10,.04,r)*ramp(-.025,-.18,z)*ramp(-.065,-.122,y)
        leg = (1-tabard)*ramp(-.048,-.26,z)
        knee = ramp(-.369,-.522,z)
        boot = ramp(-.708,-.825,z)
        return {'Hips':hip*(1-leg-tabard),'Coat':tabard,side+'UpLeg':leg*(1-knee),
                side+'Leg':leg*(knee-boot),side+'Foot':leg*boot}
    return {}


def skin(x,y,z,_):
    weights = body(x,y,z)
    # Distribute the twist between the belt and ribs. The shoulder cap can
    # now slide around the ribs while still sharing the upper arm's weights.
    spine = max(0,1-sum(weights.values()))
    if z < .32:
        weights["Lumbar"] = spine*ramp(.32,.08,z)
    elif z < .62:
        side = "Right" if x < 0 else "Left"
        cap = ramp(.39,.505,z)*ramp(.62,.55,z)*ramp(.085,.245,abs(x))
        arm = weights.get(side+"Arm",0)
        weights[side+"Arm"] = arm*(1-.58*cap)
        weights[side+"Collar"] = cap*(spine+.58*arm)
    return weights


if "--reskin" in sys.argv:
    parts = json.loads(target.read_text())["parts"]
else:
    from pack_violet import pack

    encode = encoder(anchors)
    captain, *weapon = sys.argv[sys.argv.index("--")+1:]
    axe = (pack(weapon[0],"crimson-weapon",20500,1536,encode) if weapon
           else json.loads(target.read_text())["parts"][1])
    parts = [pack(captain,"crimson-body",54000,2048,encode),axe]
bind(parts[0],anchors,skin,separate_cuffs=False)
# A reused axe may still reference the former last matrix.
blade = bytearray(base64.b64decode(parts[1]["vertices"]))
for i in range(14,len(blade),24):
    blade[i] = len(anchors)
parts[1]["vertices"] = base64.b64encode(blade).decode()
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
