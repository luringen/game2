"""Blender -b -P tools/pack_king.py -- Coralbeard_the_Tide_King_texture.glb Ruby_Sovereign_Pistol.glb"""
import base64
import json
import math
import struct
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import bind, encoder, ramp

target = Path(__file__).resolve().parents[1] / "img" / "king.json"
# Reflect the body independently from its pistol and deepen the silhouette.
# The sculpt's authoring coordinates still drive the cuff and sleeve masks.
DEPTH = 1.26
LINING_ROWS, LINING_COLS = 10, 11


def shape_body(body):
    vertices=bytearray(base64.b64decode(body["vertices"]))
    for i in range(0,len(vertices),24):
        x,y,z,nx,ny,nz=struct.unpack_from("<3h3b",vertices,i)
        n=(-nx,ny/DEPTH,nz)
        length=math.hypot(*n) or 1
        struct.pack_into("<3h3b",vertices,i,-x,round(DEPTH*y),z,*(round(127*a/length) for a in n))
    body["vertices"]=base64.b64encode(vertices).decode()
    tris=struct.iter_unpack("<3H",base64.b64decode(body["indices"]))
    indices=b"".join(struct.pack("<3H",a,c,b) for a,b,c in tris)
    body["indices"]=base64.b64encode(indices).decode()


anchors = dict(Spine=[0,0,.03], Hips=[0,0,-.235], Head=[0,-.012,.476],
               Coat=[0,.18,-.2], Scarf=[.48,.13,.51], Hair=[0,.154,.62])
for side,s in [('Right',-1),('Left',1)]:
    for key,p in dict(Arm=[s*.346,.003,.34],
                      ForeArm=[-.508,.015,.083] if s<0 else [.466,.024,.104],
                      Hand=[-.52,-.122,-.192] if s<0 else [.465,-.145,-.212],
                      Fingers=[-.512,-.266,-.064] if s<0 else [.442,-.164,-.275],
                      UpLeg=[s*.186,0,-.25],Leg=[s*.257,-.065,-.57],
                      Foot=[s*.288,-.035,-.813]).items():
        anchors[side+key]=p
for p in anchors.values():
    p[1]*=DEPTH


def split_sleeves(body):
    # The sculpt is fused at the belt and wrists. Follow the hidden seam
    # behind each cuff so the coat stays down when the arms come forward.
    xyz = [(x/16384,y/16384/DEPTH,z/16384) for x,y,z in
           struct.iter_unpack("<3h18x",base64.b64decode(body["vertices"]))]
    def sleeve(x,y,z):
        if not -.313<z<.235:
            return False
        if x>0:
            return x>.325+.084*ramp(.002,.09,y) and y<.147+.18*z
        return -x>.36+.061*ramp(.04,-.18,z)+.041*ramp(-.17,-.014,y) and y<-.028+.198*ramp(-.102,.074,z)
    triangles=list(struct.iter_unpack("<3H",base64.b64decode(body["indices"])))
    # Below the bracelets, the fingers and the long coat overlap in projection
    # but belong to different connected surfaces. Weld UV splits for this walk.
    links={}
    for tri in triangles:
        for i in tri:
            x,y,z=xyz[i]
            if x>.32 and z<-.094:
                links.setdefault(xyz[i],set()).update(xyz[j] for j in tri)
    queue=[min(links,key=lambda v:math.dist(v,(.47,-.15,-.27)))]
    fingers=set(queue)
    for p in queue:
        for v in links[p]:
            if v in links and v not in fingers:
                fingers.add(v)
                queue.append(v)
    if not 800<len(fingers)<1500:
        raise ValueError("Check Tide King's glove seam")
    cuff=fingers | {v for v in xyz if (v[0]<0 or v[2]>=-.094) and sleeve(*v)}
    stream=bytearray()
    for tri in triangles:
        face=[xyz[i] for i in tri]
        if max(v[2] for v in face)<.098 and len({v in cuff for v in face})>1:
            continue
        stream.extend(struct.pack("<3H",*tri))
    body["indices"]=base64.b64encode(stream).decode()
    return cuff


def skin(x,y,z,_):
    side = "Right" if x < 0 else "Left"
    r = abs(x)
    palm = (x,y/DEPTH,z) in cuff
    y /= DEPTH

    # Only the trailing locks follow the shoulder. Keep the high collar,
    # beard and the coral epaulettes independent from one another.
    if z>.42:
        head=ramp(.43,.57,z)*ramp(.38,.177,r)
        hair=ramp(.40,.64,z)*max(ramp(.048,.15,y),ramp(.16,.33,r))
        lock=ramp(.37,.52,r)*ramp(.11,.18,y)
        return {"Head":head*(1-hair),"Hair":hair*(1-lock),"Scarf":hair*lock}
    if z>-.335:
        upper=ramp(.256,.4,r)*ramp(.435,.253,z)*ramp(.221,.134,y)
        arm=float(palm) if z<.098 else upper
        if arm:
            elbow=ramp(.21,-.013,z-.39*y)
            hand=ramp(-.067,-.158,z)
            return {side+"Arm":arm*(1-elbow),side+"ForeArm":arm*(elbow-hand),
                    side+"Hand":arm*hand}
    if z<.04:
        hips=ramp(.04,-.201,z)
        cape=max(ramp(.113,.237,y),ramp(.356,.475,r))*ramp(-.72,-.561,z)
        leg=(1-cape)*ramp(-.324,-.581,z)*ramp(.035,.156,r)
        knee=ramp(-.487,-.677,z)
        foot=ramp(-.712,-.824,z)
        return {"Hips":hips*(1-leg-cape),"Coat":hips*cape,side+"UpLeg":leg*(1-knee),
                side+"Leg":leg*(knee-foot),side+"Foot":leg*foot}
    return {}


def line_coat(body):
    # The original mesh has no cloth behind the fused hands. Extend a
    # curved lining under both seams using the cloth from the back panel.
    verts=bytearray(base64.b64decode(body["vertices"]))
    tris=bytearray(base64.b64decode(body["indices"]))
    back=max((v for v in struct.iter_unpack("<3h4x2H10x",verts)
              if abs(v[0])<1700 and -4000<v[2]<0),key=lambda v:v[1])
    u,v=back[-2:]
    hips=list(anchors).index("Hips")
    for side in (-1,1):
        for row in range(LINING_ROWS):
            z=.10-.055*row
            hip=round(255*ramp(.04,-.21,z))
            for col in range(LINING_COLS):
                a=(col-5)*.24
                x=side*(.327-.32*z-.155*(1-math.cos(a))+.008*math.cos(10*a))
                y=.192*math.sin(a)+.012
                i=len(verts)//24
                verts.extend(struct.pack("<3h3bx2H4B4Bxx",round(x*16384),round(y*DEPTH*16384),round(z*16384),
                    round(117*side*math.cos(a)),round(117*math.sin(a)),-42,u,v,0,hips,0,0,255-hip,hip,0,0))
                if row and col:
                    above=i-LINING_COLS
                    b,c=(above,i-1) if side>0 else (i-1,above)
                    tris.extend(struct.pack("<6H",above-1,c,i,above-1,i,b))
    body["vertices"]=base64.b64encode(verts).decode()
    body["indices"]=base64.b64encode(tris).decode()


if "--reskin" in sys.argv:
    parts = json.loads(target.read_text())["parts"]
    # Rebuild the generated lining after binding the source vertices.
    rows,cols=LINING_ROWS,LINING_COLS
    for key,n in (("vertices",2*rows*cols*24),("indices",2*(rows-1)*(cols-1)*12)):
        parts[0][key]=base64.b64encode(base64.b64decode(parts[0][key])[:-n]).decode()
else:
    from pack_violet import pack
    body, pistol = sys.argv[sys.argv.index("--")+1:]
    encode = encoder(anchors)
    parts = [pack(body,"king-body",66000,2048,encode),
             pack(pistol,"king-weapon",18000,1024,encode)]
    shape_body(parts[0])

cuff = split_sleeves(parts[0])
bind(parts[0],anchors,skin,separate_cuffs=False)
line_coat(parts[0])
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
