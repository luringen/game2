"""Blender -b -P tools/pack_crimson.py -- captain_texture.glb reaver_texture.glb
To tune the bind weights without another decimation: python tools/pack_crimson.py --reskin
"""
import json
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import bind, encoder, ramp

target = Path(__file__).resolve().parents[1] / "img" / "ghoststep.json"
anchors = dict(Spine=[0,0,-.08], Hips=[0,0,-.22], Head=[0,0,.47],
               Coat=[0,.17,-.16], Scarf=[-.27,.17,.45], Hair=[-.12,.13,.69])
for side, sign in [('Right', -1), ('Left', 1)]:
    for name, x, y, z in [
        ('Arm',.355,0,.30), ('ForeArm',.53,-.01,.018), ('Hand',.611 if sign<0 else .659,-.171,-.325),
        ('Fingers',.69,-.162,-.35), ('UpLeg',.186,.0,-.23),
        ('Leg',.253,-.048,-.513), ('Foot',.307,.009,-.797)]:
        anchors[side+name] = [sign*x,y,z]


def skin(x,y,z,sleeve):
    side = "Right" if x < 0 else "Left"
    r = abs(x)
    if x < -.38 and y > .095 and z > .21:
        return {'Scarf':ramp(.38,.57,r)}
    if z > .425 and r < .48:
        hair = ramp(.15,.43,r)*ramp(.54,.72,z)
        return {'Hair':hair,'Head':(1-hair)*ramp(.445,.55,z)}
    if z > -.5 and r > .23:
        outside = r-max(.26,.35-.42*z)
        cuff = ramp(-.075,.045,outside)*ramp(.49,.39,z)
        if z < -.02:
            cuff = sleeve
        if cuff > .5:
            elbow = ramp(.102,-.043,z)
            palm = ramp(-.187,-.299,z)
            curl = ramp(-.30,-.374,z)*ramp(.53,.61,r)
            return {side+'Arm':1-elbow,side+'ForeArm':elbow-palm,
                    side+'Hand':palm-curl,side+'Fingers':curl}
    if z < -.04:
        hip = ramp(-.04,-.2,z)
        tail = max(ramp(.1,.197,y),ramp(.36,.487,r)*ramp(-.8,-.55,z))
        if z < -.705 and r<.52 and y<.15:
            tail = 0
        leg = (1-tail)*ramp(-.27,-.49,z)
        boot = ramp(-.7,-.81,z)
        knee = ramp(-.416,-.595,z)
        return {'Hips':hip*(1-leg)*(1-tail),'Coat':hip*tail,side+'UpLeg':leg*(1-knee),
                side+'Leg':leg*(knee-boot),side+'Foot':leg*boot}
    return {}


if "--reskin" in sys.argv:
    parts = json.loads(target.read_text())["parts"]
else:
    from pack_violet import pack

    encode = encoder(anchors)
    captain, axe = sys.argv[sys.argv.index("--")+1:]
    parts = [pack(captain,"crimson-body",62000,2048,encode),
             pack(axe,"crimson-weapon",20500,1536,encode)]
bind(parts[0],anchors,skin)
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
