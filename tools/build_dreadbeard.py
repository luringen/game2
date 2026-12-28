"""Build the editable Dreadbeard and pack his skin for the game's captain pass.

blender -b --factory-startup --python-exit-code 1 -P tools/build_dreadbeard.py
To export hand edits, open the blend and run with -- export instead.
Coordinates below are horizontal offset, row in the supplied painting and
depth towards the viewer. Keep the two UV halves separate at the flanks.
"""
from pathlib import Path
import base64
import json
from math import sin, cos, pi, tau, exp
import struct
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "img"
legacy = json.loads((IMG / "king.json").read_text())
anchors = legacy["anchors"]
atlas = "dreadbeard"
# Join the new armature to the existing shoulder IK, run cycle and muzzle.
anchors.update(Head=[0, -.024, .496], Hair=[0,.09,.695], Scarf=[.18,.10,.415])
for sign, side in ((-1, "Right"),(1, "Left")):
    anchors[side+"Arm"] = [sign*.34,0,.344]
    anchors[side+"ForeArm"] = [sign*.438,-.025,.087]
    anchors[side+"Hand"] = [sign*.523,-.15,-.169]
    anchors[side+"Fingers"] = [sign*.53,-.193,-.243]

def mix(a, b, t):
    return a+(b-a)*t

def ramp(lo, hi, x):
    return min(1.,max(0.,(x-lo)/(hi-lo)))

def weights(a,b,t):
    return {a:1-t,b:t}

def pos(x,y,d):
    # Slightly more heroic head and shoulders for the top-down camera.
    levels = [(0,.968),(213,.499),(300,.35),(510,.076),(700,-.176),
              (780,-.257),(1136,-.567),(1395,-.83),(1499,-.977)]
    for (a,top),(b,bottom) in zip(levels,levels[1:]):
        if y<=b:
            break
    return (x/592.,-d/591.,mix(top,bottom,(y-a)/(b-a)))

def export():
    rig=bpy.data.objects["Dreadbeard"]
    joints={name:list(rig.data.bones[name].head_local) for name in anchors}
    vertices,indices=bytearray(),bytearray()
    for obj in rig.children:
        if obj.type!="MESH":
            continue
        mesh=obj.data
        matrix=rig.matrix_world.inverted() @ obj.matrix_world
        normals=matrix.to_3x3().inverted().transposed()
        bones={g.index:list(joints).index(g.name) for g in obj.vertex_groups if g.name in joints}
        table={}
        for tri in mesh.loop_triangles:
            for loop in tri.loops:
                v=mesh.vertices[mesh.loops[loop].vertex_index]
                xy=mesh.uv_layers.active.data[loop].uv
                n=(normals @ mesh.corner_normals[loop].vector).normalized()
                links=sorted(((g.weight,bones[g.group]) for g in v.groups if g.weight>0 and g.group in bones),reverse=True)[:4]
                assert links, (obj.name,v.index)
                total=sum(w for w,_ in links)
                links+=[(0,0)]*(4-len(links))
                values=[round(255*w/total) for w,_ in links]
                values[0]+=255-sum(values)
                key=struct.pack("<3h3bx2H4B4Bxx",*(round(x*16384) for x in matrix @ v.co),
                                *(round(a*127) for a in n),round(xy.x*65535),round((1-xy.y)*65535),
                                *(i for _,i in links),*values)
                if key not in table:
                    table[key]=len(vertices)//24
                    vertices.extend(key)
                indices.extend(struct.pack("<H",table[key]))
    assert len(vertices)//24<65536
    body=dict(name=atlas,vertices=base64.b64encode(vertices).decode(),
              indices=base64.b64encode(indices).decode())
    data=dict(anchors=joints,parts=[body,legacy["parts"][1]])
    (IMG / "dreadbeard.json").write_text(json.dumps(data,separators=(",",":"))+"\n")
    print("Dreadbeard",len(vertices)//24,"vertices",len(indices)//6,"triangles")

if sys.argv[-1]=="export":
    export()
    raise SystemExit(0)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
arm=bpy.data.armatures.new("Captain • 20 joints")
rig=bpy.data.objects.new("Dreadbeard",arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode="EDIT")
parents=dict(Spine="Hips",Head="Spine",Hair="Head",Scarf="Spine",Coat="Hips")
for side in ("Right","Left"):
    for path in (["Spine","Arm","ForeArm","Hand","Fingers"],["Hips","UpLeg","Leg","Foot"]):
        chain=[path[0]]+[side+n for n in path[1:]]
        parents.update(zip(chain[1:],chain))
for name,p in anchors.items():
    bone=arm.edit_bones.new(name)
    bone.head=p
    target=next((k for k,v in parents.items() if v==name),None)
    bone.tail=anchors[target] if target else Vector(p)+Vector((0,-.083,-.06))
arm.edit_bones["Coat"].tail=(0,.315,-.608)
arm.edit_bones["Head"].tail=(0,0,.9)
for child,parent in parents.items():
    arm.edit_bones[child].parent=arm.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
arm.display_type="STICK"
tex=bpy.data.images.load(str(IMG/"dreadbeard.png"))
tex.pack()
tex.filepath="//../img/dreadbeard.png"
material=bpy.data.materials.new("Amethyst • painted cloth and steel")
if bpy.app.version<(5,0,0):
    material.use_nodes=True
nodes=material.node_tree.nodes
paint=nodes.new("ShaderNodeTexImage")
paint.image=tex
paint.location=(-405,300)
shader=nodes.get("Principled BSDF")
material.node_tree.links.new(paint.outputs["Color"],shader.inputs["Base Color"])
shader.inputs["Roughness"].default_value=.55

points,faces,uvs,groups=[],[],[],[]
def finish(label,flat=False):
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    uv=mesh.uv_layers.new(name="Tailoring")
    for p in mesh.polygons:
        p.use_smooth=not flat
        for loop in p.loop_indices:
            u,v=uvs[mesh.loops[loop].vertex_index]
            uv.data[loop].uv=(u/1024,1-v/1536)
    obj=bpy.data.objects.new(label,mesh)
    scene.collection.objects.link(obj)
    obj.parent=rig
    mesh.materials.append(material)
    vg={}
    for i,link in enumerate(groups):
        for name,value in link.items():
            if value<=0:
                continue
            if name not in vg:
                vg[name]=obj.vertex_groups.new(name=name)
            vg[name].add([i],value,"REPLACE")
    obj.modifiers.new("Captain","ARMATURE").object=rig
    points.clear()
    faces.clear()
    uvs.clear()
    groups.clear()

def vertex(p,uv,bone):
    idx=len(points)
    points.append(pos(*p))
    uvs.append(uv)
    groups.append(bone if isinstance(bone,dict) else {bone:1})
    return idx

def stitch(a,b,flip=False,closed=False):
    for i in range(len(a) if closed else len(a)-1):
        j=(i+1)%len(a)
        f=[a[i],b[i],b[j],a[j]]
        faces.append(f[::-1] if flip else f)

# Paint swatches on the original sheet for hidden surfaces and raised trim.
CLOTH=(455,368,499,491)
LINING=(229,1085,251,1165)
STEEL=(268,271,283,282)
INK=(463,345,487,390)
HAIR=(476,45,521,79)
LEATHER=(321,1436,379,1462)
PURPLE=(434,644,438,669)
def sample(rect,u,v):
    x,y,x1,y1=rect
    return mix(x,x1,u),mix(y,y1,v)

def cap(line,swatch):
    # The boundary can span several unrelated islands. Give the cap its own UVs.
    center=tuple(sum(points[i][k] for i in line)/len(line) for k in range(3))
    face=[]
    for i in line:
        x,y,_=points[i]
        face.append(len(points))
        points.append(points[i])
        groups.append(groups[i])
        uvs.append(sample(swatch,.5+max(-.49,min(.49,(x-center[0])*2.2)),
                          .5+max(-.49,min(.49,(y-center[1])*2.2))))
    faces.append(face)

def shell(rows,bone,back=CLOTH,n=24,shape=None,front=None,mirror=1):
    # rows: x, height, depth, width radius, depth radius, left & right UV, UV row
    ends=[[],[]]
    for rear in (False,True):
        prev=None
        for i,row in enumerate(rows):
            x,y,d,w,r=row[:5]
            v=i/(len(rows)-1)
            line=[]
            for j in range(n//2+1):
                a=(j/(n//2)-.5)*pi
                lateral=sin(a)
                u=(1+lateral)*.5
                t=cos(a)*(-1 if rear else 1)
                p=(x+w*lateral,y,d+r*t)
                if shape:
                    p=shape(*p,lateral,t,i)
                uv=sample(back,u,v) if rear else sample(front,u,v) if front else (mix(row[5],row[6],u),row[7])
                skin=bone(*p) if callable(bone) else bone
                line.append(vertex((p[0]*mirror,*p[1:]),uv,skin))
            if prev:
                stitch(prev,line,rear!=(mirror<0))
            prev=line
            if i==0 or i==len(rows)-1:
                ends[int(i>0)].append(line)
    for i,(a,b) in enumerate(ends):
        ring=a+b[-2:0:-1]
        if bool(i)!=(mirror<0):
            ring.reverse()
        cap(ring,back)

def cord(path,bone,paint=STEEL,n=7,mirror=1,steps=2):
    # Catmull-Rom centreline with a transported cross section.
    path=[Vector(v) for v in path]
    curve=[]
    for i in range(len(path)-1):
        a,b,c,d=path[max(0,i-1)],path[i],path[i+1],path[min(len(path)-1,i+2)]
        for j in range(steps):
            t=j/steps
            curve.append(b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a))))
    curve.append(path[-1])
    v=Vector((0,0,1))
    for k,item in enumerate(curve):
        axis=(curve[min(k+1,len(curve)-1)]-curve[max(0,k-1)]).xyz.normalized()
        if abs(axis.dot(v))>.997:
            v=Vector((1,0,0))
        u=axis.cross(v).normalized()
        v=u.cross(axis).normalized()
        line=[]
        for i in range(n):
            angle=tau*i/n
            p=item.xyz+max(.2,item.w)*(sin(angle)*u+cos(angle)*v)
            skin=bone(*p) if callable(bone) else bone
            line.append(vertex((p.x*mirror,p.y,p.z),sample(paint,.5+.49*sin(angle),k/(len(curve)-1)),skin))
        if k:
            stitch(prev,line,mirror<0,True)
        prev=line

def gem(x,y,d,w,h,bone,mirror=1,back=1):
    # Nested stepped silver bezels and a faceted jewel.
    for scale,depth in [(1.26,-8),(1.2,0),(.96,4),(.85,2),(.67,7),(.55,8),(.014,20)]:
        line=[]
        for j in range(4):
            a=pi*.5*j
            px,py=w*sin(a)*scale,-h*cos(a)*scale
            line.append(vertex(((x+px)*mirror,y+py,(d+depth)*back),
                        (518+20*scale*sin(a),332-29*scale*cos(a)),bone))
        if scale<1.26:
            stitch(prev,line,mirror*back<0,True)
        prev=line

# Fitted chest, crossed silk shirt, stand collar and raised lapels.
def trunk(x,y,d):
    return weights("Spine","Hips",ramp(495,692,y))

shell([(0,198,0,49,59,465,557,219),(0,235,0,109,74,398,600,240),
       (0,274,1,177,89,355,663,276),(0,312,0,184,100,352,670,312),
       (0,356,0,178,109,356,659,356),(0,403,0,157,99,368,654,403),
       (0,465,0,129,86,389,628,465),(0,525,0,116,76,396,612,525),
       (0,609,0,118,74,392,618,609),(0,658,0,135,80,375,629,658),
       (0,709,0,150,80,361,645,710),(0,756,0,139,74,375,632,756)],
       trunk,n=36)
shell([(0,149,10,52,55,474,546,159),(0,204,8,50,59,466,554,200),
       (0,254,12,67,65,461,557,245),(0,294,16,67,54,451,562,294)],
       "Spine",back=INK)
finish("01 · Crossed doublet")
for s in [-1,1]:
    def collar(a,i):
        # Wrap around the nape, the ends kicking out above both lapels.
        return (s*(70+66*i)*sin(a),242-75*i+46*max(0,-cos(a))**4,
                -(74+20*i)*cos(a)-8)
    for inside in [0,1]:
        for row,t in enumerate([0,.36,.91,.96,1]):
            line=[]
            for j in range(24):
                a=j/23*2.35
                x,y,d=collar(a,t)
                p=(x*(1-.05*inside),y,d+5*inside*cos(a))
                uv=sample((402,208,433,222) if inside else CLOTH,j/23,t)
                if row>=3:
                    uv=sample(STEEL,j/23,t)
                line.append(vertex(p,uv,"Spine"))
            if row:
                stitch(prev,line,(s<0)!=bool(inside))
            prev=line
    cord([(*collar(i/10*2.35,1),3) for i in range(11)],"Spine",(591,285,596,289))
    cord([(s*x,y,d,r) for x,y,d,r in [(102,236,65,3),(145,316,71,5),
          (107,350,92,3),(129,376,80,4),(86,415,86,3),(64,488,75,1)]],"Spine",(624,364,629,368))
    cord([(s*124,274,-62,3),(s*77,324,-91,5),(s*37,381,-105,4),(0,410,-101,1)],"Spine",PURPLE)
    cord([(s*149,330,-59,3),(s*93,406,-83,3),(s*84,465,-68,2),(s*58,531,-68,2)],trunk,STEEL)
finish("02 · Amethyst collar and piping")
gem(6,332,108,25,30,"Spine")
gem(0,378,106,32,40,"Spine",back=-1)
finish("03 · Thorn brooch",True)

# The coat is cut open at the front. Its skirt has separate inner lining,
# a long back point, two side vents and graduated coat-bone weights.
def tails(x,y,d):
    return weights("Hips","Coat",ramp(636,923,y))
def coat(a,t,inside=0):
    drop=557+149*exp(-((a-1.42)/.33)**2)+81*exp(-((a-pi)/.15)**2)-190*exp(-((a-.34)/.45)**2)
    y=616+t*drop
    width=136+183*t+14*t*t-6*inside
    deep=96+91*t-5*inside
    x=width*sin(a)
    d=deep*cos(a)-68*t*t+9*t*cos(a*8)
    return x,y,d
for s in [-1,1]:
    for inner in [0,1]:
        for k,t in enumerate([0,.12,.29,.45,.61,.8,.93,.97,1]):
            line=[]
            for j in range(37):
                a=mix(.24+.08*t,pi,j/36)
                x,y,d=coat(a,t,inner)
                # The embroidered side border runs around the rear vent.
                u=min(1.,j/15)
                uv=(mix(557+92*t,649+98*t,u),mix(657+328*t,690+412*t,u))
                if j>=15:
                    uv=sample(CLOTH,(j-15)/21,t)
                if inner:
                    uv=sample(LINING,j/36,t)
                elif j in (1,2):
                    uv=sample(PURPLE,j/3,t)
                if k==8 or j==0:
                    uv=sample(STEEL,j/36,t)
                line.append(vertex((s*x,y,d),uv,tails(x,y,d)))
            if k:
                stitch(prev,line,(s<0)!=bool(inner))
            prev=line
    for j in [0,1,2]:
        angle=[.24,1.9,2.77][j]
        cord([(*coat(angle+(.08 if not j else -.28)*t,t),3 if not j else 2) for t in (0,.18,.42,.67,.84,1)],
             tails,STEEL if j!=1 else PURPLE,mirror=s)
    cord([(*coat(mix(.32,pi,j/23),1),3) for j in range(24)],tails,STEEL,mirror=s)
    # Flared second flap with a wide violet ribbon and a silver hem.
    for i,t in enumerate([0,.14,.48,.73,.96,1]):
        line=[]
        for j in range(19):
            u=j/18
            a=mix(.36+.13*t,2.74,u)
            x,y,d=coat(a,t*(.32+.14*sin(pi*u)))
            uv=(mix(567+66*t,646+52*t,min(1,u*2)),636+t*(129+98*sin(pi*u)))
            if u>.54:
                uv=sample(CLOTH,u,t)
            if i>=4:
                uv=sample(STEEL,u,t)
            line.append(vertex(((x+10*sin(a))*s,y,d+13*cos(a)),uv,tails(x,y,d)))
        if i:
            stitch(prev,line,s<0)
        prev=line
finish("04 · Split swallowtail coat")
shell([(0,525,0,118,80,393,614,525),(0,534,0,125,86,388,620,534),
       (0,563,0,127,85,389,620,563),(0,575,0,125,81,390,621,575),
       (0,592,0,133,84,385,628,592),(0,624,0,140,88,381,631,624),
       (0,629,0,134,85,382,623,629)],trunk,back=(412,533,466,563),n=32)
for y in (530,568,613):
    cord([(133*sin(a),y+9*sin(a),87*cos(a),2.2) for a in [tau*i/20 for i in range(21)]],trunk)
finish("05 · Cross belts")
gem(0,574,85,23,27,trunk(0,574,0))
finish("06 · Belt clasp",True)

# Bent trouser legs under the coat, reinforced leather and pointed sabatons.
for s,side in [(-1,"Right"),(1,"Left")]:
    thigh,knee,shoe=[side+part for part in ["UpLeg","Leg","Foot"]]
    def pants(x,y,d):
        return weights(thigh,knee,ramp(1060,1180,y))
    def shin(x,y,d):
        return weights(knee,shoe,ramp(1325,1400,y))
    shell([(86,689,0,74,73),(102,752,0,82,84),(117,877,9,83,85),
           (138,957,23,70,75),(135,989,27,84,78),(139,1031,33,69,69),
           (143,1050,36,77,76),(149,1086,40,69,66),(150,1112,41,79,71),
           (153,1150,44,61,64),(153,1183,39,45,46)],pants,
           back=INK,front=(353,1009,423,1102),mirror=s)
    shell([(151,1105,36,55,57,315,411,1117),(154,1146,45,70,74,305,434,1146),
           (155,1160,44,71,76,310,430,1160),(156,1190,41,66,68,320,409,1190),
           (162,1248,30,57,61,328,394,1248),(166,1306,24,44,51,334,391,1306),
           (169,1340,22,47,51,326,390,1340),(169,1355,23,57,54,323,392,1355),
           (170,1373,26,54,50,324,391,1373),(170,1404,25,44,46,328,390,1404)],shin,
           back=LEATHER,mirror=s)
    for off in [-1,1]:
        cord([(155+off*48,1171,97,4),(160+off*31,1234,80,3),
              (167+off*26,1312,65,2),(169+off*33,1350,66,3)],shin,STEEL,mirror=s)
    shell([(169,1343,26,43,48,325,389,1343),(170,1376,28,49,55,325,390,1376),
           (172,1416,51,52,85,320,391,1416),(174,1431,76,55,107,312,391,1431),
           (180,1453,80,61,121,309,396,1453),(180,1470,80,60,126,303,394,1470),
           (180,1477,80,64,129,302,393,1477),(180,1495,80,64,129,301,385,1487),
           (180,1498,80,57,118,301,385,1487)],shoe,back=LEATHER,mirror=s)
    finish(side+" · Breeches and boots")
    gem(154,1149,113,44,68,knee,s)
    finish(side+" · Greave",True)

# Independently deforming sleeves. Keep each gauntlet on the forearm and
# the pointed shoulder lames on the humerus, clear of the collar.
for s,side in [(-1,"Right"),(1,"Left")]:
    arm,elbow,hand=[side+part for part in ["Arm","ForeArm","Hand"]]
    def sleeve(x,y,d):
        return weights(arm,elbow,ramp(467,560,y))
    shell([(200,249,0,35,41),(201,271,0,63,72),(206,312,0,82,87),
           (208,395,0,71,79),(231,439,6,63,67),(246,465,9,65,57),
           (242,480,10,57,51),(255,497,14,66,61),(260,514,16,56,51),
           (265,532,22,63,57),(281,561,42,60,54),(301,619,65,49,49),
           (307,685,88,38,38)],sleeve,front=(256,435,313,509),back=INK,mirror=s)
    shell([(266,496,21,53,53,222,286,522),(270,520,24,61,62,220,294,533),
           (271,532,27,64,65,216,294,546),(279,549,38,61,59,201,291,557),
           (290,574,49,61,60,187,276,576),(295,616,68,49,50,189,256,615),
           (306,656,82,43,44,174,238,652),(309,666,87,50,51,170,235,666),
           (309,687,89,50,50,168,230,679),(310,690,89,39,41,176,224,687)],
          elbow,back=LEATHER,mirror=s)
    cord([(304,502,60,3),(322,554,87,7),(324,584,101,8),(340,655,88,5),(354,690,87,1)],elbow,PURPLE,mirror=s)
    cord([(s*x,y,d,r) for x,y,d,r in [(298,503,65,1),(307,548,86,4),(326,580,104,4),(342,639,100,3),(348,672,97,2)]],elbow)
    finish(side+" · Sleeve and bracer")
    gem(298,579,104,23,42,elbow,s)
    finish(side+" · Cuff crystal",True)

    shell([(307,662,86,32,31),(315,701,98,36,39),(319,726,109,42,38),
           (321,757,115,40,36),(322,773,117,34,32)],hand,
          front=(174,714,203,753),back=LEATHER,mirror=s,n=16)
    for k in range(4):
        x=294+k*18
        y=[805,818,810,797][k]
        d=134-k*13
        cord([(x,748,d-4,10),(x+3,776,d,12),(x+4,y-22,d+9,10),
              (x-4,y-8,d+17,10),(x-13,y,d+22,8),(x-23,y-9,d+23,3)],hand,LEATHER,mirror=s,n=9)
    cord([(297,719,106,16),(286,744,130,15),(277,765,152,13),
          (279,781,158,10),(285,782,156,3)],hand,LEATHER,mirror=s,n=9)
    finish(side+" · Articulated glove")
    # Scalloped overlapping spaulders. The left arm has a shorter single cap.
    for layer in (range(3) if s<0 else [0]):
        wide=s<0
        def plate(a,t):
            k=.68 if not wide else 1
            r=64+72*t-6*layer
            x=209+r*k*sin(a)
            y=232+88*t+layer*53+19*cos(a*4)-44*max(0,sin(a))**4+(28 if not wide else 0)
            y-=32*max(0,-sin(a))**4 if wide else 0
            y-=(88 if wide else 8)*(1-t)*max(0,-sin(a))**8
            d=(72+57*t-5*layer)*cos(a)
            return x,y,d
        for row,t in enumerate([0,.045,.12,.43,.70,.78,.9,.95,1]):
            line=[]
            for j in range(41):
                a=tau*j/40-pi/2
                x,y,d=plate(a,t)
                uv=sample((240,252,373,322),.5-.5*sin(a),t) if wide else sample(CLOTH,.5+.5*sin(a),t)
                if layer==1:
                    uv=sample((321,321,375,341),.5-.5*sin(a),t)
                if j>20:
                    uv=sample(CLOTH,.5+.5*sin(a),t)
                if row in (0,1,6,7,8):
                    uv=sample((281,265,299,282),.5+.5*sin(a),t)
                line.append(vertex((s*x,y,d),uv,arm))
            if row:
                stitch(prev,line,s<0)
            else:
                cap(line[:-1] if s>0 else line[-2::-1],(281,238,335,256))
            prev=line
        # Roll the lower edge under each plate instead of stretching a flat
        # ngon across the scalloped outline where it would cut the next plate.
        for inset in (.96,.8):
            line=[]
            for j in range(41):
                a=tau*j/40-pi/2
                x,y,d=plate(a,1)
                line.append(vertex((s*(209+(x-209)*inset),y-13*(1-inset),d*inset),
                                   sample(INK,j/40,inset),arm))
            stitch(prev,line,s<0)
            prev=line
        for t,r in [(0,3),(.77,2),(1,4)]:
            cord([(*plate(tau*i/32-pi/2,t),r) for i in range(33)],arm,
                 (257,266,280,279),mirror=s,n=6,steps=1)
    finish(side+" · Layered spaulder")

# Profile loft includes the brow ridge, recessed sockets, cheeks, nose,
# lips and taper of the jaw. The rear UV island stays in the hair swatch.
def features(x,y,d,u,front,i):
    if front>0:
        nose=(14*exp(-((y-146)/21)**2)+15*exp(-((y-165)/6)**2))*exp(-(x/12)**2)
        eye=exp(-((abs(x)-32)/19)**2)*exp(-((y-137)/7)**2)
        cheek=exp(-((abs(x)-38)/20)**2)*exp(-((y-151)/12)**2)
        d+=nose-6*eye+6*cheek
    return x,y,d

shell([(0,56,15,51,48,464,555,64),(0,82,17,75,77,453,567,82),
       (0,99,19,77,85,454,567,99),(0,114,21,76,89,456,565,114),
       (0,125,22,74,93,456,565,125),(0,131,22,74,89,456,565,131),
       (0,137,21,74,86,457,564,137),(0,146,23,73,86,458,563,146),
       (0,157,25,71,86,459,562,157),(0,165,27,68,85,459,562,165),
       (0,171,29,67,81,460,561,171),(0,179,34,64,80,463,558,179),
       (0,184,39,62,76,464,557,184),(0,190,43,59,68,466,555,190),
       (0,199,50,48,63,474,546,199),(0,209,53,34,50,484,536,209),
       (0,213,60,21,33,493,528,211)],"Head",back=HAIR,n=40,shape=features)
for s in [-1,1]:
    shell([(73,129,23,4,7),(79,139,25,8,15),(78,152,27,9,12),(74,160,29,5,8)],
          "Head",front=(451,139,463,159),back=HAIR,mirror=s,n=10)
finish("07 · Dreadbeard")
# Separate swept tufts catch the violet rim even seen from the back.
def hairline(x,y,d,u,t,i):
    return x,y+max(0,t)**2*min(0.,(y-42)*-.71),d
shell([(0,29,6,36,26),(0,41,9,75,69),(0,62,8,96,98),(0,94,6,100,108),
       (0,122,1,91,107),(0,147,-5,83,98),(0,178,-11,75,82),(0,193,-25,54,57)],
      "Head",front=(461,53,552,81),back=(456,54,557,87),n=32,shape=hairline)
for s in [-1,1]:
    for j in range(5):
        f=90-41*j
        extend=9*sin(2.31*j+s)
        cord([(s*(18+5*j),57,f*.8,22),(s*(49+extend),50+j*7,f,24),
              (s*(80+extend),64+j*11,f,19),(s*(104+extend),89+j*10,f-10,10),
              (s*(115+extend),74+j*9,f-21,1)],"Head",HAIR,n=9,steps=4)
    for j in range(4):
        cord([(s*81,85,59-j*27,18),(s*(91-j*4),112,54-j*33,16),
              (s*(88-j*4),143+9*j,44-j*35,12),(s*(99-j*5),161+10*j,26-j*33,1)],
             "Head",HAIR,n=8,steps=3)
    for i in range(4):
        x=s*(i*19+6)
        cord([(x,75,-82,20),(x*1.12,117,-86,23),(x,164,-78,18),
              (x-s*12,194+7*sin(i*8),-69,12),(x-s*8,217,-77,1)],"Hair",HAIR,n=8,steps=3)
for j in range(9):
    f=107-24*j
    x=46*cos(j*2.35)-6
    cord([(x-26,76,f-13,11),(x+14,58,f-3,24),(x+28,44,f,22),
          (x+16,34+9*sin(j*4.),f-21,15),(x-12,32+9*sin(j*5.),f-37,1)],
         "Head",(463,52,525,79),n=10,steps=4)
for s in [-1,1]:
    cord([(s*42,66,55,18),(s*77,70,53,22),(s*103,87,22,18),
          (s*106,109,3,11),(s*117,120,-13,1)],"Head",HAIR,n=9,steps=4)
    cord([(s*8,69,101,17),(s*48,76,105,19),(s*69,96,95,13),
          (s*70,124,80,9),(s*57,145,76,1)],"Head",HAIR,n=9,steps=4)
cord([(31,51,100,17),(-2,72,115,22),(-24,91,124,16),
      (-27,108,124,9),(-18,122,120,1)],"Head",HAIR,n=9,steps=4)
finish("08 · Windswept locks")
bpy.context.view_layer.update()
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        space=area.spaces.active
        space.shading.type="SOLID"
        space.shading.color_type="TEXTURE"
        space.shading.light="STUDIO"
        space.overlay.show_overlays=False
        space.region_3d.view_rotation=(.794,.603,0,0)
        space.region_3d.view_distance=3.45
        space.region_3d.view_perspective="ORTHO"
bpy.context.preferences.filepaths.save_version=0
source=ROOT/"art"/"Dreadbeard.blend"
source.parent.mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)
export()
