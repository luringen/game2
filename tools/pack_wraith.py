"""Blender -b -P tools/pack_wraith.py -- Emerald_Bone_Wraith_texture.glb Viridian_Thunderblade_texture.glb
Pass --weapon instead of the first GLB to keep the packed body and its weights.
"""
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import bind, encoder, ramp

target=Path(__file__).resolve().parents[1]/"img"/"wraith.json"

anchors=dict(Spine=[0,0,-.12],Hips=[0,0,-.425],Head=[0,0,.128],
             Hair=[0,.14,.56],Scarf=[-.32,.12,.43],Coat=[0,.16,-.38])
for side,s in [("Right",-1),("Left",1)]:
    for key,p in dict(Arm=[s*.211,0,.009],ForeArm=[s*.413,-.01,-.21],Hand=[s*.49,-.13,-.417],
                      Fingers=[s*.49,-.13,-.48],UpLeg=[s*.157,0,-.447],Leg=[s*.205,-.05,-.65],
                      Foot=[s*.245,0,-.855]).items():
        anchors[side+key]=p

def skin(x,y,z,cuff):
    side="Right" if x<0 else "Left"
    r=abs(x)
    if z>.097 or (x<-.338 and z>-.109):
        tail=ramp(-.36,-.72,x)
        head=ramp(.105,.205,z)
        return {"Head":head*(1-tail),"Scarf":tail}
    arm=ramp(.16,.29,r)*ramp(.098,-.035,z)*ramp(.22,.067,y)
    if z<-.17:
        arm=ramp(.328,.385,r)*ramp(-.56,-.49,z)*ramp(.135,.018,y)
    if arm:
        elbow=ramp(-.125,-.278,z)
        wrist=ramp(-.30,-.39,z)
        fingers=ramp(-.41,-.49,z)
        return {side+"Arm":arm*(1-elbow),side+"ForeArm":arm*(elbow-wrist),
                side+"Hand":arm*(wrist-fingers),side+"Fingers":arm*fingers}
    if z<-.16:
        hips=ramp(-.205,-.4,z)
        coat=max(ramp(.08,.2,y),ramp(.222,.36,r))*ramp(-.802,-.63,z)
        leg=(1-coat)*ramp(-.425,-.57,z)*ramp(.03,.13,r)
        knee=ramp(-.56,-.72,z)
        foot=ramp(-.74,-.86,z)
        return {"Hips":hips*(1-leg-coat),"Coat":hips*coat,side+"UpLeg":leg*(1-knee),
                side+"Leg":leg*(knee-foot),side+"Foot":leg*foot}
    return {}

if "--reskin" in sys.argv:
    parts=json.loads(target.read_text())["parts"]
else:
    from pack_violet import pack
    model,blade=sys.argv[sys.argv.index("--")+1:]
    pack_vertex=encoder(anchors)
    def encode(v,n,uv,weapon):
        if not weapon:
            v=v.copy()
            v.x-=.14
        return pack_vertex(v,n,uv,weapon)
    body=(json.loads(target.read_text())["parts"][0] if model=="--weapon"
          else pack(model,"wraith-body",60000,2048,encode))
    parts=[body,pack(blade,"wraith-weapon",19000,1024,encode)]

if "--weapon" not in sys.argv:
    bind(parts[0],anchors,skin,separate_cuffs=False)
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
