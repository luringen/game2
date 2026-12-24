"""Blender -b -P tools/pack_crimson.py -- Warlord_texture.glb [reaver_texture.glb]
To tune the bind weights without another decimation: python tools/pack_crimson.py --reskin
"""
import json
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import bind, encoder, ramp

target = Path(__file__).resolve().parents[1] / "img" / "ghoststep.json"
# Warlord bind pose in Blender space. Keep the joint order (including the
# unused cloth sockets) so the packed Reaver still binds to the last matrix.
anchors = dict(Spine=[0,0,.065], Hips=[0,0,-.045], Head=[0,0,.656],
               Coat=[0,-.12,-.055], Scarf=[0,.1,.51], Hair=[0,.08,.78])
for side, sign in [('Right', -1), ('Left', 1)]:
    for name, x, y, z in [
        ('Arm',.252,.023,.527), ('ForeArm',.387,.052,.245), ('Hand',.421,-.063,-.072),
        ('Fingers',.441,-.07,-.127), ('UpLeg',.139,.012,-.056),
        ('Leg',.222,-.023,-.449), ('Foot',.27,.063,-.787)]:
        anchors[side+name] = [sign*x,y,z]


def skin(x,y,z,_):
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
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
