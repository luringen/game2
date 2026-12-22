"""Blender -b -P tools/pack_corsair.py -- Midnight_Corsair_texture.glb"""
import base64
import json
import struct
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from captain_skin import encoder, ramp
from pack_violet import pack

target = Path(__file__).resolve().parents[1] / "img" / "corsair.json"
anchors = dict(Spine=[0,0,.035],Head=[0,-.004,.51],Hips=[0,0,-.09],Hair=[-.03,.12,.58],
               Scarf=[-.14,.1,.76],Coat=[0,.09,-.08])
for side,s in [('Right',-1),('Left',1)]:
    for key,p in dict(Arm=[s*.155,0,.39],ForeArm=[s*.251,-.03,.167],
                      Hand=[-.252,-.137,.084] if s<0 else [.32,-.24,.069],
                      UpLeg=[s*.105,0,-.08],Leg=[s*.14,-.034,-.427],Foot=[s*.165,0,-.815]).items():
        anchors[side+key]=p
anchors["Rifle"]=[-.185,-.181,.02]

def split_grip(points,faces):
    # Cut the joined sculpt at the narrow seams between the gloves and cuffs.
    # Weld UV splits for this search only, keeping the original UVs and normals.
    from collections import defaultdict,deque
    from math import dist
    graph=defaultdict(dict)
    def edge(a,b,w):
        graph[a][b]=graph[b][a]=w
    for tri in faces:
        for i,j in zip(tri,tri[1:]+tri[:1]):
            a,b=points[i],points[j]
            if a!=b:edge(a,b,dist(a,b))
    for p in set(points):
        x,y,z=p
        if (x>.48 or x<-.60 or
            (-.63<x<.4 and y<-.224-.289*x and -.03<z<.12+.13*x) or
            (.10<x<.43 and y<-.218 and .135<z<.262)):
            edge(1,p,10)
        elif (z<-.20 or z>.316 or y>.08 or
              (x>-.38 and z<-.119) or
              (-.4<x<.4 and y>-.044) or
              (-.38<x<.085 and z>.174) or
              (-.38<x<.14 and z<-.091) or
              (x>.12 and z<-.003 and y>-.161)):
            edge(0,p,10)
    while True:
        layer={1:0}
        queue=deque([1])
        while queue:
            a=queue.popleft()
            if a==0:break
            for b,w in graph[a].items():
                if w>0 and b not in layer:
                    layer[b]=layer[a]+1
                    queue.append(b)
        if 0 not in layer:return set(layer)
        it={a:iter(graph[a]) for a in layer}
        def route(a,capacity):
            if a==0:return capacity
            for b in it[a]:
                if layer.get(b)!=layer[a]+1 or graph[a][b]<=0:continue
                sent=route(b,min(capacity,graph[a][b]))
                if sent:
                    graph[a][b]-=sent
                    graph[b][a]+=sent
                    return sent
            return 0
        while route(1,10):pass

def weights(x,y,z):
    # The rifle, scope and both gloves form a single rigid assembly. The
    # original stock crosses the flared right sleeve in front of the hip.
    r=abs(x)
    if z>.49:
        plume=ramp(.72,.83,z)*ramp(-.08,-.32,x)
        hair=ramp(.125,.22,y)*ramp(.68,.53,z)
        return dict(Scarf=plume,Hair=hair,Head=(1-hair)*(1-plume)*ramp(.49,.54,z))
    if (y>.098 and z>.21) or (x<-.254 and y>.022 and z>.005):
        return dict(Hair=ramp(.004,.064,y))
    side="Left" if x>0 else "Right"
    if z>-.335 and r>.115 and y<.072:
        arm=ramp(.115,.19,r)*ramp(.485,.369,z)*ramp(.064,.012,y)
        if z<.118:
            arm*=ramp(.196,.265,r)*ramp(-.238,.026,z)
        if arm>.01:
            elbow=ramp(.243,.12,z)*ramp(-.055,.052,z)
            return {side+"Arm":arm*(1-elbow),side+"ForeArm":arm*elbow}
    if z<.11:
        hip=ramp(.11,-.06,z)
        coat=max(ramp(.052,.109,y),ramp(.205,.267,r))*ramp(-.9,-.68,z)
        leg=(1-coat)*ramp(-.056,-.164,z)
        knee=ramp(-.32,-.507,z)
        foot=ramp(-.738,-.852,z)
        return {"Hips":hip*(1-leg-coat),"Coat":hip*coat,side+"UpLeg":leg*(1-knee),
                side+"Leg":leg*(knee-foot),side+"Foot":leg*foot}
    return {}

parts = [pack(sys.argv[-1],"corsair-body",62000,2048,encoder(anchors))]
body=parts[0]
data=bytearray(base64.b64decode(body["vertices"]))
ids={name:i for i,name in enumerate(anchors)}
for offset in range(0,len(data),24):
    # Center on the captain's feet, independent of the projecting barrel.
    x,y=struct.unpack_from("<2h",data,offset)
    struct.pack_into("<2h",data,offset,x+round(.116*16384),y-round(.141*16384))
indices=list(struct.iter_unpack("<3H",base64.b64decode(body["indices"])))
points=[tuple(v/16384 for v in xyz) for xyz in struct.iter_unpack("<3h18x",data)]
gun=split_grip(points,indices)
adj={v:set() for v in points}
triangles=bytearray()
for tri in indices:
    verts=[points[i] for i in tri]
    if 0<sum(v in gun for v in verts)<3:
        x,y,z=next(v for v in verts if v in gun)
        if not ((-.34<x<-.19 and z>.045) or (.23<x<.4)):
            continue
    triangles.extend(struct.pack("<3H",*tri))
    for v in verts:
        adj[v].update(verts)
body["indices"]=base64.b64encode(triangles).decode()
table={}
for p in adj:
    w={"Rifle":1} if p in gun else weights(*p)
    w["Spine"]=max(0,1-sum(w.values()))
    table[p]={k:v for k,v in w.items() if v>0}
for _ in range(8):
    out={}
    for p,s in adj.items():
        w={k:v*.48 for k,v in table[p].items()}
        for q in s or [p]:
            for k,v in table[q].items():
                w[k]=w.get(k,0)+v*.52/max(1,len(s))
        out[p]=w
    table=out
for i,pos in enumerate(points):
    offset=i*24
    w=table[pos]
    pairs=sorted(((v,ids[k]) for k,v in w.items() if v>0),reverse=True)[:4]
    total=sum(v for v,i in pairs)
    values=[round(v*255/total) for v,i in pairs]
    values[0]+=255-sum(values)
    pad=[0]*(4-len(values))
    struct.pack_into("<4B4B",data,offset+14,*(i for v,i in pairs),*pad,*values,*pad)
body["vertices"]=base64.b64encode(data).decode()
target.write_text(json.dumps(dict(parts=parts,anchors=anchors),separators=(",",":")))
