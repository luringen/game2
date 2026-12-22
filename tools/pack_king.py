"""Blender -b -P tools/pack_king.py -- Crimson_Corsair_King.glb Ruby_Sovereign_Pistol.glb"""
import json
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import bind, encoder, ramp

target = Path(__file__).resolve().parents[1] / "img" / "king.json"
anchors = dict(Spine=[0,0,-.045], Hips=[0,0,-.245], Head=[.015,0,.39],
               Coat=[0,.18,-.18], Scarf=[-.265,.083,.695], Hair=[0,.17,.46])
for side,s in [('Right',-1),('Left',1)]:
    for key,p in dict(Arm=[s*.318,.04,.16],
                      ForeArm=[-.421,-.024,-.115] if s<0 else [.415,.025,-.087],
                      Hand=[-.548,-.226,-.093] if s<0 else [.493,-.049,-.341],
                      Fingers=[-.578,-.27,.065] if s<0 else [.505,-.072,-.412],
                      UpLeg=[s*.163,.012,-.30],Leg=[s*.207,-.028,-.542],
                      Foot=[s*.245,.004,-.82]).items():
        anchors[side+key]=p


def skin(x,y,z,_):
    side = "Right" if x < 0 else "Left"
    r = abs(x)
    # The sculpt holds the cloud up in the right palm. Keep the wisps
    # rigid with the fingers even above the elbow and behind the thumb.
    if x < -.30 and y < -.09 and -.27 < z < .31 and (x < -.455 or y < -.132):
        palm=ramp(-.126,-.21,y)
        return {"RightHand":palm,"RightForeArm":1-palm}
    if z>.27:
        feather=ramp(.26,.46,-x)*ramp(.42,.64,z)
        head=ramp(.276,.406,z)
        hair=ramp(.115,.2,y)*ramp(.52,.38,z)
        return {"Hair":hair*head,"Scarf":feather*head*(1-hair),"Head":head*(1-hair)*(1-feather)}
    if -.486<z<.255:
        if x>0:
            # The gold trim runs very close to the back of the cuff.
            sleeve=ramp(.3,.4,x)*ramp(.12,.008,y)*ramp(-.485,-.411,z)
            arm=sleeve*ramp(.266,.04,z)
            elbow=ramp(.013,-.113,z)
            hand=ramp(-.21,-.306,z)
            if arm:
                return {"LeftArm":arm*(1-elbow),"LeftForeArm":arm*(elbow-hand),"LeftHand":arm*hand}
        elif z>-.275:
            arm=ramp(.264,.43,r)*ramp(.13,-.018,y)*ramp(.25,.06,z)*ramp(-.28,-.183,z)
            if arm:
                elbow=ramp(.012,-.145,z)
                return {"RightArm":arm*(1-elbow),"RightForeArm":arm*elbow}
    if z<-.05:
        hips=ramp(-.05,-.221,z)
        cape=max(ramp(.075,.194,y),ramp(.315,.475,r))*ramp(-.86,-.725,z)
        leg=(1-cape)*ramp(-.425,-.676,z)
        knee=ramp(-.476,-.667,z)
        foot=ramp(-.724,-.825,z)
        return {"Hips":hips*(1-leg-cape),"Coat":hips*cape,side+"UpLeg":leg*(1-knee),
                side+"Leg":leg*(knee-foot),side+"Foot":leg*foot}
    return {}


if "--reskin" in sys.argv:
    parts = json.loads(target.read_text())["parts"]
else:
    from pack_violet import pack
    body, pistol = sys.argv[sys.argv.index("--")+1:]
    encode = encoder(anchors)
    parts = [pack(body,"king-body",60000,2048,encode),
             pack(pistol,"king-weapon",18000,1024,encode)]

bind(parts[0],anchors,skin,separate_cuffs=False)
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
