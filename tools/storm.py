"""Blender 5.3: blender -b -t 2 -P tools/storm.py -- path/to/Storm.blend
Build Storm's articulated game mesh, editable rig and compact WebGL buffers.
Coordinates are in metres, looking down -Y. Origin is the belt.
"""
import bpy, math, sys, json, struct, base64
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi, tau

root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
palette=[
 ("Midnight felt","191331",0),("Royal indigo","382266",0),
 ("Gilded brass","dc922f",1),("Sun gold","ffda75",1),("Bronze","9c4a16",1),
 ("Tempest skin","6987cb",0),("Deep blue","273882",0),("Beard","151333",0),
 ("Storm hair","193489",0),("Leather","472135",0),("Blued steel","243967",1),
 ("Lightning","91faff",2),("Cloud","253f90",3),("Iris","ccfaff",2),
 ("Silk","942967",0),("Silver","c7ddff",1),("Shadow","09081c",0),
 ("Sapphire","14aaff",2),("Vapour","526ecb",3),("Barrel","14274b",1),
 ("Pearl","fff2dc",0),("Slate","879bc1",0),("Arc","309eff",2)]
bones=[("Spine",(0,0,0)),("Head",(0,0,.81)),("Plume",(0,.14,1.94)),
 ("Left",(-.73,0,.62)),("Right",(.73,0,.62)),("Grip",(.64,-1.02,.37)),
 ("Mist",(0,0,-.4)),("Mantle",(0,.38,.55)),("Muzzle",(.64,-1.24,.57))]
verts=[]; faces=[]; groups=[]; mats=[]
def grid(rows,m,b,closed=False):
    first=len(verts);n=len(rows[0])
    for row in rows:
        verts.extend(row);groups.extend([b]*n)
    for j in range(len(rows) if closed else len(rows)-1):
        a=first+j*n;d=first+(j+1)%len(rows)*n
        for k in range(n):
            l=(k+1)%n
            faces.append((a+k,a+l,d+l,d+k));mats.append(m)

def lathe(p,profile,m,b=0,n=20):
    x,y,z=p
    grid([[(x+rx*cos(i*tau/n),y+ry*sin(i*tau/n),z+h) for i in range(n)]
          for h,rx,ry in profile],m,b)
def oval(p,r,m,b=0,n=10,v=6):
    x,y,z=r
    lathe(p,[(z*sin(a),x*cos(a),y*cos(a)) for a in
        [-pi/2+.001+(pi-.002)*j/v for j in range(v+1)]],m,b,n)
def pipe(points,r,m,b=0,n=8,loop=False):
    pts=list(map(Vector,points)); rows=[];axis=None
    for i,p in enumerate(pts):
        d=(pts[(i+1)%len(pts) if loop else min(i+1,len(pts)-1)]-pts[i-1 if i or loop else 0]).normalized()
        if axis is None:axis=d.orthogonal().normalized()
        axis=(axis-d*axis.dot(d)).normalized();v=d.cross(axis)
        size=r[i] if isinstance(r,list) else r
        rows.append([tuple(p+size*(axis*cos(tau*j/n)+v*sin(tau*j/n))) for j in range(n)])
    grid(rows,m,b,loop)
def loop(p,w,h,r,m,b=0,vertical=False):
    x,y,z=p
    pipe([(x+w*cos(i*tau/18),y+(0 if vertical else h*sin(i*tau/18)),z+(h*sin(i*tau/18) if vertical else 0))
          for i in range(18)],r,m,b,6,True)
def bead(p,r,m,b=0):
    oval(p,(r,r,r),m,b,7,4)

# Doublet, high collar, fluted cuirass and the captain's anchor.
lathe((0,0,0),[(-.5,.61,.41),(-.11,.45,.36),(.48,.74,.46),(.73,.65,.38),(.82,.34,.29)],1)
for z in [.13,.29,.45,.61]:
    w=.46+z*.35
    lathe((0,-.04,z),[(-.11,w,.398),(-.045,w+.045,.455),(.1,w,.416)],10)
    loop((0,-.04,z-.066),w+.045,.45,.021,4)
for s in [-1,1]:
    pipe([(0,-.55,.37),(.25*s,-.5,.58),(.42*s,-.35,.72),(.53*s,.07,.87),(.21*s,.31,.89)],.078,4)
    pipe([(0,-.593,.37),(.25*s,-.55,.58),(.42*s,-.39,.75),(.55*s,.03,.91)],.042,3)
    for j in range(3):
        pipe([(.23*s,-.46,.21+j*.14),(.48*s,-.388,.3+j*.14),(.59*s,-.19,.39+j*.14)],[.012,.037,.01],3)
    for j in range(3):
        x=s*(.12+j*.17)
        pipe([(x,.21,.56),(x*1.6,.47,.12),(x*1.7,.58,-.32),(x*1.84,.77,-.72+.1*j)],
             [.21,.23,.175,.012],0 if j<2 else 6,7)
    pipe([(s*.52,.24,.53),(s*.8,.47,-.15),(s*.88,.73,-.51)],.034,2,7)
oval((0,-.58,.44),(.161,.091,.18),3)
oval((0,-.663,.45),(.089,.035,.114),17)
lathe((0,0,0),[(-.158,.512,.44),(.08,.51,.44)],9)
for z in [-.144,.063]:loop((0,0,z),.51,.44,.03,2)
oval((0,-.47,-.036),(.25,.07,.24),0)
loop((0,-.534,-.036),.24,.23,.038,2,vertical=True)
pipe([(0,-.566,.08),(0,-.566,-.186)],.026,3)
pipe([(-.14,-.566,-.084),(-.1,-.566,-.158),(0,-.566,-.19),(.1,-.566,-.158),(.14,-.566,-.084)],.026,2)
pipe([(-.084,-.56,.024),(.084,-.56,.024)],.021,3)
loop((0,-.56,.098),.039,.039,.013,3,vertical=True)

# Floating thunderhead, spiralling wisps and an embroidered coat hem.
for j in range(11):
    a=j*tau/11
    oval((.514*cos(a),.341*sin(a),-.466+.096*sin(3*a)),(.33,.31,.25+.046*cos(4*a)),12 if j%3 else 18,6)
for j in range(6):
    a=j*1.37
    oval((.246*cos(a),.21*sin(a),-.62-.05*j),(.34-.029*j,.3-.023*j,.22),12,6)
for s in [-1,1]:
    pipe([(s*.27,.21,-.56),(s*.66,.14,-.54),(s*.93,.1,-.42),(s*1.02,.13,-.27),(s*.96,.14,-.215)],
        [.18,.16,.085,.044,.004],18,6)
    pipe([(s*.36,-.29,-.09),(s*.47,-.41,-.26),(s*.57,-.41,-.47)],[.126,.139,.01],10,7)
pipe([(.16,0,-.69),(0,-.06,-.88),(-.26,-.1,-.991),(-.46,0,-.908)],[.211,.148,.063,.003],18,6)
# Face, cheek planes, carved eyebrows, beard and twisted moustache.
oval((0,0,1.27),(.63,.543,.61),5,1,24,16)
for j in range(12):
    a=pi*j/11
    pipe([(.49*cos(a),.26*sin(a),1.64),(.58*cos(a),.48*sin(a),1.25),(.61*cos(a),.56*sin(a),.89),(.67*cos(a),.57*sin(a),.75)],
        [.14,.18,.13,.01],7 if j%2 else 8,1)
oval((0,-.312,1.023),(.52,.35,.36),21,1)
for j in range(-3,4):
    x=j*.124
    pipe([(x,-.532+.85*x*x,1.08),(x*1.13,-.612+.92*x*x,.88),
          (x*1.12,-.586+.8*x*x,.72+.064*abs(j)),(x*1.48,-.423,.54+.109*abs(j))],
       [.116,.146,.094,.003],15 if j%2 else 20,1)
for s in [-1,1]:
    oval((s*.53,-.075,1.21),(.153,.14,.212),5,1)
    loop((s*.595,-.17,1.009),.104,.153,.031,2,1,True)
    oval((s*.356,-.406,1.18),(.181,.117,.127),5,1)
    pipe([(s*.06,-.568,1.24),(s*.22,-.54,1.284),(s*.41,-.424,1.352)], [.045,.121,.014],16,1)
    pipe([(s*.094,-.58,1.248),(s*.223,-.594,1.28),(s*.374,-.482,1.339)], [.01,.073,.008],11,1)
    bead((s*.198,-.622,1.285),.05,13,1)
    pipe([(s*.026,-.588,1.302),(s*.162,-.601,1.376),(s*.351,-.526,1.45),(s*.517,-.388,1.475)],
        [.042,.115,.094,.008],16,1)
    pipe([(s*.05,-.625,1.099),(s*.246,-.668,1.108),(s*.447,-.591,1.02),(s*.601,-.503,1.07),(s*.618,-.49,1.15)],
         [.094,.115,.084,.043,.005],20,1)
    pipe([(s*.06,-.7,1.126),(s*.246,-.753,1.136),(s*.45,-.65,1.036)],[.008,.019,.005],15,1)
oval((0,-.579,1.182),(.135,.134,.109),5,1)
pipe([(-.265,-.609,1.003),(-.121,-.643,.975),(.054,-.751,.971),(.246,-.602,1.038)],[.005,.042,.041,.009],16,1)

# Rolled tricorn with scalloped crown, riveted edging and lightning insignia.
oval((0,.005,1.91),(.766,.659,.489),0,1,22,10)
def brim(a,t):
    # The front sweeps up over the right brow and curls at both temples.
    wave=max(0.,cos(a+pi/2-.27))**6
    top=1.773+.754*wave+.135*sin(a*3+.4)+.065*cos(a)
    return ((.57+.56*t)*cos(a),(.51+.369*t)*sin(a),1.69+t*(top-1.69))
rim=[brim(tau*i/64,1) for i in range(64)]
lower=[(x*.975,y*.96,1.599+.073*x+.07*sin(i*tau/64)) for i,(x,y,z) in enumerate(rim)]
grid([lower,rim],0,1)
grid([rim,[brim(tau*i/64,0) for i in range(64)]],1,1)
pipe(rim,.061,2,1,8,True)
pipe([(x,y,z+.04) for x,y,z in rim],.02,3,1,5,True)
pipe(lower,.033,4,1,6,True)
for x,y,z in rim[::4]:bead((x*1.02,y*1.025,z-.056),.028,3,1)
# A solid lightning badge with a bright bevel.
bolt=[(.24,2.38),(-.088,1.99),(.089,1.99),(-.056,1.686),(.388,2.1),(.191,2.1),(.379,2.38)]
for i in [0,2,4]:
    a=len(verts)
    verts.extend((x,-.897+.28*x*x,z) for x,z in bolt[i:i+3])
    groups.extend([1]*3);faces.append((a,a+1,a+2));mats.append(3)
pipe([(.293,-.89,2.35),(.027,-.921,2.041),(.245,-.92,2.041),(-.056,-.91,1.686)],[.071,.054,.06,.008],3,1)
# Billowing storm cloud crest with silver-blue edges.
for j in range(3):
    pipe([(-.18,.24,2.17),(-.52,.32,2.43),(-.82,.33+j*.085,2.45-j*.14),
          (-1.14,.46,2.235-j*.146),(-1.437,.59,2.02-j*.18),(-1.59,.66,2.16-j*.15)],
         [.107,.186,.201,.15,.068,.001],8 if j else 12,2,9)
for j in range(8):
    bead((-.39-.134*j,.31,2.36+.174*sin(j*.685)),.186-.009*j,12,2)
pipe([(-.41,.2,2.34),(-.64,.18,2.52),(-.88,.18,2.357),(-.948,.18,2.387),(-1.18,.25,2.1)],
    [.003,.027,.014,.021,.003],22,2,5)

# Layered pauldrons, articulated shooting arm and open lightning hand.
for s,b in [(-1,3),(1,4)]:
    pipe([(s*.637,0,.625),(s*.9,-.173,.413),(s*.959,-.259,.18)],[.24,.234,.18],6,b)
    for j in range(3):
        # Flared, overlapping armour with a dark reveal below each lip.
        def shell(a,h,r):
            tip=max(0.,cos(a))**4
            return (s*(.747+r*cos(a)),r*sin(a)*1.12,.34+.159*j+h+tip*(.08*j-.086))
        rings=[[shell(i*tau/16,h,r) for i in range(16)] for h,r in
              [(-.059,.44),(.006,.456),(.151,.321),(.194,.041)]]
        grid(rings if s==1 else rings[::-1],2 if j!=1 else 10,b)
        pipe(rings[0],.035,4,b,6,True)
        pipe(rings[1],.032,3,b,6,True)
    for i in range(4):
        bead(shell(-.51-i*.55,.077,.4),.036,4,b)
    bead((s*.78,-.462,.574),.098,4,b)
    bead((s*.78,-.526,.574),.067,17,b)
    end=(.64,-1.02,.37) if s==1 else (-1.069,-.627,.02)
    start=(s*.944,-.24,.189)
    pipe([start,tuple(Vector(start).lerp(Vector(end),.45)),end],[.222,.235,.147],5,b,14)
    for u in [.43,.74,.85]:
        p=Vector(start).lerp(Vector(end),u)
        d=(Vector(end)-Vector(start)).normalized()*.043
        pipe([p-d,p,p+d],[.22,.25,.22],2 if u!=.74 else 10,b,16)
    oval(end,(.217,.207,.213),6,5 if s==1 else 3)
    for u in [.12,.26,.4]:
        p=Vector(start).lerp(Vector(end),u)
        pipe([p-d,p,p+d],[.237,.245,.237],22,b,9)
# Electric knuckle guards, filigree and a thumb on the free hand.
pipe([(-.934,-.702,.008),(-.861,-.786,.076),(-.847,-.829,.19)],[.081,.068,.025],5,3)
for j in range(4):
    x=-1.24+j*.105
    pipe([(x,-.69,.035),(x,-.817,.07),(x+.052,-.883,.157),(x+.078,-.873,.186)],
         [.064,.075,.05,.009],5,3)
    bead((x,-.866,.084),.044,22,3)
    bead((x,-.777,.089),.035,2,3)
pipe([(-.94,-.648,.09),(-.858,-.747,.168),(-.911,-.799,.209)],[.087,.072,.014],5,3)
for j in range(4):
    oval((.65,-1.167,.253+.071*j),(.129,.066,.048),5,5)
pipe([(.522,-1,.382),(.499,-1.083,.496),(.588,-1.19,.47)],[.066,.062,.032],5,5)

# The barrel telescopes from its brass housing for a precision shot.
pipe([(.637,-.89,.129),(.64,-1.073,.509),(.64,-1.068,.625)],[.079,.121,.092],9,5)
pipe([(.64,-.83,.572),(.64,-.921,.572),(.64,-1.333,.572)],[.002,.16,.137],10,5,16)
for a in [.969,1.22]:
    pipe([(.64,-a,.572),(.64,-a-.064,.572)],[.175,.175],2,5,16)
pipe([(.64,-1.237,.572),(.64,-1.983,.572)],[.105,.122],19,8,16)
for a in [1.32,1.48,1.74,1.91]:
    pipe([(.64,-a,.572),(.64,-a-.036,.572),(.64,-a-.074,.572)],[.124,.145,.122],2,8,16)
loop((.64,-1.984,.572),.119,.119,.024,3,8,True)
loop((.64,-1.986,.572),.083,.083,.012,11,8,True)
oval((.64,-1.977,.572),(.104,.012,.104),16,8)
for s in [-1,1]:
    pipe([(.64+s*.12,-1.29,.587),(.64+s*.12,-1.86,.587)],.019,17,8)
    bead((.64+s*.157,-1.092,.588),.053,17,5)

mesh=bpy.data.meshes.new("Tempest")
mesh.from_pydata(verts,[],faces)
mesh.update()
obj=bpy.data.objects.new("Storm | Captain of the Squall",mesh)
bpy.context.collection.objects.link(obj)
for name,hx,finish in palette:
    m=bpy.data.materials.new(name)
    m.diffuse_color=[(v/255)**2.2 for v in bytes.fromhex(hx)]+[1]
    m.metallic=float(finish==1)
    m.roughness=.29 if finish==1 else .61
    mesh.materials.append(m)
for poly,mat in zip(mesh.polygons,mats):
    poly.material_index=mat
    poly.use_smooth=True
arm=bpy.data.armatures.new("Squall")
rig=bpy.data.objects.new("Storm | rig",arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
for i,(name,p) in enumerate(bones):
    b=arm.edit_bones.new(name);b.head=p;b.tail=Vector(p)+Vector((0,0,.27))
    parent=[None,0,1,0,0,4,None,0,5][i]
    if parent is not None:b.parent=arm.edit_bones[bones[parent][0]]
bpy.ops.object.mode_set(mode='OBJECT')
for j,(name,p) in enumerate(bones):
    obj.vertex_groups.new(name=name).add([i for i,b in enumerate(groups) if b==j],1,'REPLACE')
obj.modifiers.new('Armature','ARMATURE').object=rig
obj.parent=rig
for name,axis,angle in [('Head',2,.105),('Left',0,.174),('Plume',1,.15),('Mist',2,.31),('Mantle',0,.12)]:
    bone=rig.pose.bones[name];bone.rotation_mode='XYZ'
    for k in range(5):
        bone.rotation_euler[axis]=angle*sin(k*pi*.5)
        bone.keyframe_insert('rotation_euler',frame=k*18+1)
bpy.context.scene.frame_end=72
bpy.context.scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--')+1])

# Indexed stream: signed 16-bit position, signed 8-bit normal, joint, palette.
mesh.calc_loop_triangles()
assert len(verts)<65536
raw=bytearray()
material=[0]*len(verts)
for f in mesh.polygons:
    for j in f.vertices:material[j]=f.material_index
for i,v in enumerate(mesh.vertices):
    raw.extend(struct.pack('<hhhbbbBBB',*[round(x*8192) for x in v.co],
        *[round(x*127) for x in v.normal],groups[i],material[i],0))
idx=b''.join(struct.pack('<HHH',*f.vertices) for f in mesh.loop_triangles)
encode=lambda data:base64.b64encode(data).decode('ascii')
data={'joints':bones,'materials':palette,'vertices':encode(raw),'indices':encode(idx)}
(root/'img'/'storm-v3.json').write_text(json.dumps(data,separators=(',',':')))
print(len(verts),'vertices',len(idx)//6,'triangles')
