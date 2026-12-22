"""Blender -b -P tools/pack_king.py -- Crimson_Corsair_King_texture2.glb Ruby_Sovereign_Pistol.glb"""
import base64
import json
import struct
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import bind, encoder, ramp

target = Path(__file__).resolve().parents[1] / "img" / "king.json"
anchors = dict(Spine=[0,0,-.045], Hips=[0,.07,-.245], Head=[0,.06,.33],
               Coat=[0,.21,-.16], Scarf=[-.23,.16,.68], Hair=[0,.20,.44])
for side,s in [('Right',-1),('Left',1)]:
    for key,p in dict(Arm=[s*.333,.125,.16],
                      ForeArm=[-.41,.11,-.085] if s<0 else [.428,.03,-.076],
                      Hand=[-.452,-.003,-.337] if s<0 else [.534,-.275,-.089],
                      Fingers=[-.46,-.02,-.407] if s<0 else [.55,-.343,.021],
                      UpLeg=[s*.153,.07,-.30],Leg=[s*.21,.025,-.55],
                      Foot=[s*.24,.016,-.81]).items():
        anchors[side+key]=p


def free_cuff(body):
    # The sculpt fuses the back of the cuff to the cape. Follow the surface
    # from the rings up to the elbow, welding UV seams for traversal only.
    xyz = [(x/16384,y/16384,z/16384) for x,y,z in
           struct.iter_unpack("<3h18x",base64.b64decode(body["vertices"]))]
    triangles = list(struct.iter_unpack("<3H",base64.b64decode(body["indices"])))
    links = {}
    for tri in triangles:
        for i in tri:
            x,y,z = xyz[i]
            if -.58<x<-.312 and z<-.062 and y<.11+.10*(z+.23):
                links.setdefault(xyz[i],set()).update(xyz[j] for j in tri)
    queue = [min(links,key=lambda p:(p[0]+.46)**2+p[1]**2+(p[2]+.477)**2)]
    sleeve = set(queue)
    for p in queue:
        for q in links[p]:
            if q in links and q not in sleeve:
                sleeve.add(q)
                queue.append(q)
    if not 480<len(sleeve)<860 or min(v[2] for v in sleeve)<-.49:
        raise ValueError("Check Crimson King's glove seam")
    # Open only the hidden crease, keeping the visible sleeve and trim whole.
    stream = bytearray()
    for tri in triangles:
        face = [xyz[i] for i in tri]
        if max(v[2] for v in face)<-.071 and len({v in sleeve for v in face})>1:
            continue
        stream.extend(struct.pack("<3H",*tri))
    body["indices"] = base64.b64encode(stream).decode()
    return sleeve


def skin(x,y,z,_):
    side = "Right" if x < 0 else "Left"
    r = abs(x)
    # Wisps curl up past the brim. Bind these with the open palm instead
    # of the head, keeping the strands that trail into the lapel anchored.
    if x>.30 and y<.05 and z>-.27:
        smoke = ramp(.32,.465,x)*ramp(.038,-.135,y)
        palm = max(ramp(-.098,-.24,y),ramp(.01,.17,z),ramp(.54,.656,x))
        if z>.27:
            head=ramp(.31,.44,z)*ramp(.49,.39,x)
            return {"LeftHand":smoke,"Head":head*(1-smoke)}
        if smoke:
            arm=ramp(.27,.44,r)*ramp(.24,.045,z)*(1-smoke)
            elbow=ramp(.061,-.12,z)
            return {"LeftArm":arm*(1-elbow),"LeftHand":smoke*palm,
                    "LeftForeArm":arm*elbow+smoke*(1-palm)}
    if z>.27:
        feather=ramp(.26,.46,-x)*ramp(.37,.54,z)
        head=ramp(.276,.406,z)
        hair=ramp(.185,.24,y)*ramp(.52,.38,z)
        return {"Hair":hair*head,"Scarf":feather*head*(1-hair),"Head":head*(1-hair)*(1-feather)}
    if -.51<z<.255:
        if x<0:
            # Separate the ringed hand from the gold piping just behind it.
            sleeve=ramp(.302,.373,r)*ramp(.591,.518,r)*ramp(.181,.09,y)
            arm=float((x,y,z) in cuff) if z<-.062 else sleeve*ramp(.243,.018,z)
            elbow=ramp(.04,-.126,z)
            hand=ramp(-.177,-.275,z)
            if arm:
                return {"RightArm":arm*(1-elbow),"RightForeArm":arm*(elbow-hand),"RightHand":arm*hand}
        else:
            arm=ramp(.277,.418,r)*ramp(.155,.016,y)*ramp(.24,.045,z)*ramp(-.243,-.137,z)*ramp(.595,.496,r)
            if arm:
                elbow=ramp(.06,-.107,z)
                return {"LeftArm":arm*(1-elbow),"LeftForeArm":arm*elbow}
    if z<-.05:
        hips=ramp(-.05,-.221,z)
        cape=max(ramp(.121,.208,y),ramp(.342,.463,r))
        leg=(1-cape)*ramp(-.424,-.703,z)*ramp(.06,.172,r)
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

cuff = free_cuff(parts[0])
bind(parts[0],anchors,skin,separate_cuffs=False)
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
