"""Blender 5.3: blender -b --factory-startup -P tools/harbor_crew.py
Optional after -- : --sources DIR (save editable keyed rigs), --only ROLE,
--preview DIR (a smaller contact sheet of all five roles instead of game art).
Blender units, Z up, rest facing -Y. One rigid mesh per animated joint.
"""
import argparse
import sys
from pathlib import Path
from math import sin, cos, radians, pi, tau
import bpy
from mathutils import Vector, Matrix, Euler

ROLES = ("swabbie", "raider", "gunner", "captain", "warden")
ANGLES = (22, 79, 143)
TILT = radians(25)
SPAN = 4.65
CELL = 192
CLIPS = {"idle": 10, "run": 12, "wind": 6, "strike": 8, "hurt": 4, "fall": 8}
ROOT = Path(__file__).resolve().parents[1]
ZERO = (0, 0, 0)


def linear(hexcolor):
    return tuple((int(hexcolor[i:i+2], 16)/255)**2.2 for i in (0, 2, 4)) + (1,)


def palette(role):
    # Cloth, seam, lining, spectral bone, eye and rune.
    cloth, trim, inside, bone, glow = {
        "swabbie": ("ca1834", "ff6241", "600e28", "ffdfa4", "ff5422"),
        "raider": ("94112a", "ef392c", "4f0e27", "edbb8d", "ff9118"),
        "gunner": ("0c495a", "19cab7", "081833", "50e8c1", "20ffe0"),
        "captain": ("371846", "a24be2", "221029", "c581ff", "ed32ff"),
        "warden": ("074c61", "0eb395", "0b2638", "45f3c7", "16ffe4")
    }[role]
    swatches = dict(cloth=cloth, edge=trim, inside=inside, skull=bone, eye=glow,
                    jet="0c0715", steel="647599", black="20192c", coat="29293f",
                    pant="463653", leather="552634", strap="8c4933", brass="c67825",
                    gold="ffbf48", shine="ffefad", blade="bcd8ec", ivory="fff5cb",
                    ash="9080a5", boot="382132", spark="dbfffd")
    for name, color in swatches.items():
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        node = m.node_tree.nodes.get("Principled BSDF")
        m.diffuse_color = node.inputs["Base Color"].default_value = linear(color)
        metal = name in ("gold", "brass", "steel", "blade", "shine")
        node.inputs["Metallic"].default_value = .65 if metal else .0
        node.inputs["Roughness"].default_value = .31 if metal else .55
        strength = {"eye": 2.8, "spark": 3.8, "shine": .15}.get(name, 0)
        if role in ("gunner", "warden", "captain") and name in ("skull", "edge"):
            strength = .34
        if strength:
            node.inputs["Emission Color"].default_value = linear(color)
            node.inputs["Emission Strength"].default_value = strength
        mats[name] = m


class Part:
    def __init__(self, name, parent=None, pos=ZERO):
        self.verts, self.faces, self.colors, self.flat = [], [], [], []
        self.name, self.parent, self.pos = name, parent, pos
        parts[name] = self

    def build(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        for key in mats:
            mesh.materials.append(mats[key])
        for face, color, flat in zip(mesh.polygons, self.colors, self.flat):
            face.material_index = list(mats).index(color)
            face.use_smooth = not flat
        mesh.update()
        obj = self.obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        if self.parent:
            obj.parent = self.parent.obj
        obj.location = self.pos

    def rings(self, color, rows, flat=False, cap=True):
        n = len(rows[0])
        b = len(self.verts)
        for row in rows:
            self.verts.extend(row)
        for j in range(len(rows)-1):
            for i in range(n):
                u, v = b+j*n+i, b+j*n+(i+1)%n
                self.faces.append((u, v, v+n, u+n))
                self.colors.append(color)
                self.flat.append(flat)
        if cap:
            self.faces.extend([tuple(range(b+n-1, b-1, -1)), tuple(range(len(self.verts)-n, len(self.verts)))])
            self.colors.extend([color]*2)
            self.flat.extend([True]*2)

    def lathe(self, color, pos, levels, n=16, rot=ZERO, flat=False):
        rot = Euler(rot).to_matrix()
        self.rings(color, [[Vector(pos)+rot@Vector((rx*cos(i*tau/n), ry*sin(i*tau/n), z))
                            for i in range(n)] for z, rx, ry in levels], flat)

    def ball(self, color, pos, radii, rot=ZERO, n=12):
        if isinstance(radii, (int, float)):
            radii = (radii,)*3
        rx, ry, rz = radii
        self.lathe(color, pos, [(sin(a)*rz, cos(a)*rx, cos(a)*ry)
                                for a in [-1.56, -1.2, -.8, -.4, 0, .4, .8, 1.2, 1.56]], n, rot)

    def tube(self, color, points, r, n=8, flat=False):
        pts = list(map(Vector, points))
        rows = []
        side = None
        for i, p in enumerate(pts):
            along = (pts[min(len(pts)-1, i+1)]-pts[max(i-1, 0)]).normalized()
            if side is None:
                side = along.orthogonal()
            normal = along.cross(side).normalized()
            side = normal.cross(along)
            radius = r[i] if isinstance(r, list) else r
            rows.append([p+radius*(cos(j*tau/n)*side+sin(j*tau/n)*normal) for j in range(n)])
        self.rings(color, rows, flat)

    def band(self, color, z, x, y, h, pos=ZERO):
        self.lathe(color, pos, [(z-h, x*.92, y*.92), (z-h*.8, x, y),
                                (z+h*.8, x, y), (z+h, x*.92, y*.92)])

    def torus(self, color, pos, rx, rz, r):
        self.tube(color, [(pos[0]+rx*sin(tau*i/20), pos[1], pos[2]+rz*cos(tau*i/20))
                          for i in range(21)], r)


def head(body, role):
    h = Part("Skull", body, (0, -.10, .72))
    h.lathe("skull", ZERO, [(-.06,.22,.21),(.02,.30,.32),(.11,.35,.37),(.20,.39,.39),
                           (.33,.41,.38),(.48,.37,.31),(.59,.22,.19),(.62,.10,.08)], 24)
    h.ball("jet",(0,-.303,-.038),(.236,.114,.132))
    jaw = Part("Jaw", h, (0,-.15,.016))
    jaw.ball("skull",(0,-.143,-.126),(.22,.15,.071))
    for j in range(-2,3):
        for part, z, y in ((h,-.012,-.413),(jaw,-.073,-.27)):
            part.ball("ivory" if role in ("swabbie","raider") else "skull",
                      (j*.073,y+.009*j*j,z),(.032,.030,.046))
    for s in (-1,1):
        # Angry, recessed orbits with heavy orbital ridges and bright pupils.
        h.ball("skull",(s*.244,-.287,.081),(.097,.075,.075))
        h.ball("jet",(s*.174,-.34,.192),(.15,.077,.126), (0,-s*.32,s*.34))
        h.ball("skull",(s*.195,-.362,.295),(.201,.081,.064),(0,-s*.37,s*.41))
        h.ball("eye",(s*.16,-.413,.181),(.073,.032,.05),(0,-s*.36,s*.34))
        h.ball("spark",(s*.15,-.44,.184),(.027,.015,.031))
        h.ball("jet",(s*.029,-.393,.079),(.031,.024,.054),(0,s*.31,0))
        h.torus("gold",(s*.366,-.082,.041),.058,.092,.019)
    if role in ("swabbie","raider"):
        h.lathe("cloth",ZERO,[(.32,.414,.415),(.375,.445,.425),(.46,.448,.418),
                              (.57,.396,.397),(.68,.25,.25),(.71,.03,.046)],24,(.11,0,0))
        h.band("inside",.362,.427,.43,.023)
        h.band("edge",.406,.439,.433,.017)
        h.ball("cloth",(-.41,.03,.393),(.12,.122,.128))
        sash = Part("Bandana",h,(-.465,.035,.416))
        for i in (-1,1):
            sash.tube("cloth", [(0,0,0),(-.109,.12,.08*i),(-.26,.25,.125*i),
                               (-.38,.36,.15*i),(-.5,.57,.07*i)], [.047,.086,.099,.063,.003],6)
        if role=="raider":
            h.ball("boot",(-.179,-.407,.194),(.159,.06,.134),(0,.2,-.4))
            h.tube("boot",[(-.36,-.17,.142),(-.20,-.44,.181),(.04,-.44,.334),(.32,-.24,.42)],.029)
            h.ball("gold",(-.179,-.46,.195),.034)
    else:
        for s in (-1,1):
            for j in range(4):
                x = s*(.33-.05*j)
                y = -.148+.136*j
                h.tube("ash" if role=="captain" else "edge",
                       [(x,y,.30),(x*1.14,y,.054),(x*1.21,y+.094,-.137),(x*1.42,y+.226,-.23-.05*j)],
                       [.077,.115,.084,.004])
        if role=="gunner":
            h.lathe("inside", (0,.125,0), [(-.173,.46,.39),(.126,.54,.49),
                    (.468,.496,.473),(.733,.296,.345),(.875,.044,.036)],16,(-.22,0,0))
            for s in (-1,1):
                line=[(0,-.44,.545),(s*.255,-.418,.461),(s*.438,-.31,.277),
                      (s*.52,-.217,-.082),(s*.46,-.251,-.276)]
                h.tube("cloth",line,[.111,.132,.134,.116,.052])
                h.tube("gold",[(x,y-.105,z) for x,y,z in line],.027)
            h.ball("gold",(0,-.567,.56),(.082,.043,.115),n=6)
            h.ball("eye",(0,-.598,.55),(.046,.032,.07),n=6)
        else:
            h.lathe("coat",ZERO,[(.348,.52,.414),(.596,.459,.386),(.745,.339,.28)],24)
            h.band("cloth",.451,.51,.425,.078)
            # Swept tricorne with a gold rolled edge, crest and crossed bones.
            def brim(i, radius):
                a=tau*i/48
                crest=(1+cos(3*(a+pi/2)))*.5
                r=radius*(.54+.235*(1-crest))
                return (cos(a)*r*1.12,sin(a)*r,.397+radius**2*(.395*crest+.016))
            h.rings("black",[[brim(i,r) for i in range(48)] for r in (.44,.79,.92,1)],cap=False)
            h.tube("gold",[brim(i,1) for i in range(49)],.037)
            h.tube("brass",[brim(i,.94) for i in range(49)],.016)
            h.ball("ivory",(0,-.566,.668),(.092,.04,.084))
            for s in (-1,1):
                h.ball("jet",(s*.037,-.607,.679),.021)
                h.tube("ivory",[(s*.123,-.544,.532),(-s*.123,-.544,.602)],.015)
            plume=Part("Plume",h,(-.45,.12,.48))
            plume.tube("edge",[(0,0,0),(-.067,.03,.18),(-.23,.091,.315),(-.375,.215,.298),
                               (-.55,.33,.2)],[.034,.095,.123,.093,.003])
            plume.tube("gold",[(0,-.046,0),(-.11,-.071,.166),(-.243,.002,.278)],.016)
            if role=="warden":
                for s in (-1,1):
                    h.tube("brass",[(s*.40,-.262,.495),(s*.672,-.182,.638),
                                    (s*.79,-.111,.814),(s*.753,-.09,.974)],
                           [.112,.103,.071,.003],6,True)
                    h.tube("eye",[(s*.415,-.368,.523),(s*.673,-.272,.649),
                                  (s*.776,-.166,.81)],[.024,.018,.002])
                h.ball("gold",(0,-.59,.671),(.15,.06,.182),n=5)
                h.ball("eye",(0,-.638,.671),(.103,.058,.138),n=5)

def build(role):
    ghost = role in ("gunner","warden")
    officer = role in ("warden","captain")
    heavy = role=="raider" or officer
    root=Part("Root")
    body=Part("Chest",root)
    body.lathe("inside" if ghost else "coat",ZERO,[(-.19,.245,.201),(.095,.276,.218),
               (.4,.363,.24),(.549,.411,.229),(.645,.24,.209),(.687,.171,.149)])
    body.band("black",.0,.304,.265,.101)
    body.band("leather",.0,.317,.276,.066)
    body.ball("brass",(0,-.271,0),(.116,.038,.092))
    body.ball("jet",(0,-.305,0),(.077,.024,.054))
    body.ball("gold",(0,-.332,0),.032)
    body.band("cloth",.133,.315,.237,.067)
    for i in range(3):
        body.tube("skull" if not officer else "gold",
                  [(-.211,-.157,.316+i*.10),(0,-.244,.228+i*.10),(.211,-.157,.316+i*.10)],.036)
    for s in (-1,1):
        robe="black" if officer else "cloth"
        line=[(s*.11,-.224,.117),(s*.232,-.209,.405),(s*.29,-.225,.643),(s*.338,-.10,.738)]
        body.tube(robe,line,[.044,.086,.091,.022])
        body.tube("gold" if heavy else "edge",[(x,y-.068,z) for x,y,z in line],.021)
        for k in range(3):
            body.ball("gold",(s*(.22+.031*k),-.245,.232+.123*k),.029)
        panel=Part("Tails"+str(s),body,(s*.201,.083,.08))
        for j in range(3):
            panel.tube(robe if j!=0 else "cloth",
                       [(0,0,0),(.1*s,.1*j,-.243),(.176*s,.151*j,-.441),
                        (.178*s,.172*j+.085,-.581-.093*j)], [.091,.126,.099,.009],7)
        if not ghost:
            thigh=Part("Thigh"+str(s),root,(s*.164,0,-.068))
            thigh.ball("pant",(0,0,-.178),(.155,.156,.223))
            thigh.band("boot",-.288,.136,.142,.037)
            leg=Part("Shin"+str(s),thigh,(0,0,-.37))
            leg.ball("skull",ZERO,.113)
            leg.tube("skull",[ZERO,(0,0,-.295)],.071)
            leg.ball("boot",(0,-.073,-.394),(.149,.238,.137))
            leg.ball("jet",(0,-.071,-.466),(.158,.244,.065))
            leg.band("leather",-.272,.143,.152,.096)
            leg.band("brass",-.212,.152,.159,.024)
            leg.ball("gold",(0,-.143,-.279),(.071,.021,.051))
        else:
            tail=Part("Vapor"+str(s),root)
            for k in range(3):
                tail.tube(["edge","cloth","skull"][k],
                          [(s*.126,.062*k,-.05),(s*(.27-.057*k),.062*k-.15,-.293),
                           (s*(.23-.093*k),.072*k-.15,-.594),(-s*.073,.102*k-.068,-.778),
                           (-s*.24,.12*k+.068,-.982-.068*k)], [.164,.211,.157,.109,.006])
            if role=="warden":
                tail.tube("edge",[(s*.32,.26,.249),(s*.522,.20,-.201),(s*.60,.29,-.543),
                                  (s*.423,.235,-.771),(s*.366,.236,-.976)],
                          [.152,.135,.093,.069,.004])
        arm=Part("Arm"+str(s),body,(s*(.40 if heavy else .363),0,.511))
        arm.ball("skull",ZERO,.155)
        arm.tube("skull",[ZERO,(0,0,-.378)], [.091,.074])
        if heavy:
            arm.lathe("coat" if officer else "steel",ZERO,[(-.135,.27,.272),(-.012,.288,.29),
                                                           (.1,.247,.245),(.186,.054,.053)],10)
            arm.band("gold",-.117,.296,.294,.034)
            for k in (-1,0,1):
                arm.ball("brass",(k*.13,-.246+.052*k*k,-.041),.029)
            arm.tube("gold",[(.11*s,0,.056),(.312*s,0,.24)],[.094,.004])
            if role=="raider":
                arm.tube("blade",[(.2*s,-.056,.038),(.431*s,-.12,.09)],[.082,.002])
        else:
            arm.band("cloth",-.074,.177,.176,.09)
            arm.band("edge",-.155,.178,.177,.014)
        wrist=Part("Elbow"+str(s),arm,(0,0,-.364))
        wrist.ball("skull",ZERO,.1)
        wrist.tube("skull",[ZERO,(0,0,-.325)],.073)
        wrist.band("leather" if not ghost else "cloth",-.22,.124,.127,.106)
        wrist.band("brass",-.146,.137,.139,.028)
        wrist.band("gold",-.296,.126,.128,.018)
        palm=Part("Hand"+str(s),wrist,(0,0,-.384))
        palm.ball("skull",ZERO,(.122,.13,.134))
        blade=s==1 and role in ("raider","swabbie")
        claw=not blade and role!="swabbie"
        for k in (-1,0,1):
            palm.tube("skull",[(k*.088,-.03,-.028),(k*.11,-.081,-.128),
                               (k*.112,-.16,-.244 if claw else -.042),
                               (k*.112,-.221,-.241) if claw else (k*.081,-.172,.02)],
                      [.055,.05,.033,.004 if claw else .023])
        if blade:
            cutlass=Part("Cutlass",palm)
            cutlass.tube("boot",[(0,0,-.257),(0,0,.29)],.049)
            cutlass.ball("brass",(0,0,-.226),.083)
            cutlass.torus("gold",(0,.005,.014),.2,.237,.042)
            cutlass.ball("gold",(0,0,.188),(.219,.081,.079))
            rows=[]
            shape=((0,.17,.074),(.01,.463,.101),(.055,.758,.126),
                   (.151,.949,.104),(.343,1.195,.002))
            if role=="raider":
                shape=((0,.17,.079),(.015,.42,.122),(.122,.725,.203),
                       (.165,.916,.241),(.11,1.05,.098),(-.059,1.16,.003))
            for x,z,w in shape:
                rows.append([(x+w,0,z),(x,.046,z),(x-w,0,z),(x,-.046,z)])
            cutlass.rings("steel" if role=="raider" else "blade",rows,flat=True)
            cutlass.tube("ivory",[row[0] for row in rows],.016)
            cutlass.tube("steel",[row[2] for row in rows],.018)
    if not officer:
        body.tube("strap",[(-.299,-.211,.638),(-.124,-.268,.416),
                           (.198,-.268,.118)],.063,6)
    head(body,role)
    for part in parts.values():
        part.build()


def pose(role, clip, u):
    ghost = role in ("gunner","warden")
    heavy = role in ("raider","captain","warden")
    phase = tau*u if clip in ("idle","run") else 0
    run = clip=="run"
    stride = sin(phase) if run else 0
    step = (1-cos(phase*2))*.5 if run else 0
    breath = sin(phase) if clip=="idle" else 0
    charge = swing = recoil = fall = 0
    if clip=="wind":
        # Cock the weapon early and start driving it forward on the last
        # anticipation frame. The first strike frame is the impact pose.
        charge=sin(min(1,u*1.25)*pi/2)
        if u==1:
            charge=.57
            swing=.32
    if clip=="strike":
        charge=max(0,1-u*5)*.24
        swing=sin(pi/2*min(1,.75+u*2))*max(0,1-max(0,u-.21)/.79)**1.5
    if clip=="hurt":
        recoil=cos(u*pi/2)
    if clip=="fall":
        recoil=sin(pi*u)
        fall=u*u*(3-2*u)

    def setpose(name, x=0, y=0, z=0, offset=ZERO):
        ob=parts[name].obj
        ob.location=Vector(parts[name].pos)+Vector(offset)
        ob.rotation_euler=tuple(map(radians,(x,y,z)))
        for prop in ("location","rotation_euler"):
            ob.keyframe_insert(data_path=prop,frame=frame)

    bob=(.083 if ghost else .021)*breath + (.046 if ghost else .089)*step
    setpose("Root",offset=(stride*.047,-.128*swing+.064*recoil,
                           .964+bob+.116*ghost-.057*charge-.635*fall))
    setpose("Chest", 9+breath*2+9*run+(-16 if ghost else -11)*charge+
            (14 if ghost else 21)*swing-23*recoil-82*fall, -4*stride-14*recoil,
            11*stride+32*charge-39*swing if not ghost else 6*stride)
    setpose("Skull", -10-6*run+breath*3+12*charge-16*swing-11*recoil,
            4*sin(phase)+13*recoil, -6*stride-20*charge+27*swing if not ghost else -5*stride)
    setpose("Jaw", 5+3*breath+step*4+charge*21+swing*24+recoil*18+fall*11)
    if "Plume" in parts:
        setpose("Plume",8*sin(phase), 11*breath-26*charge+32*swing,14*stride)
    if "Bandana" in parts:
        setpose("Bandana",13*breath+16*step+31*run,10*stride-21*charge,16*stride-24*swing)
    for s in (-1,1):
        side=str(s)
        walk=s*stride
        setpose("Tails"+side, 8+6*breath+29*run+walk*14+13*swing, s*(-3-4*step-9*swing))
        if ghost:
            setpose("Vapor"+side, -8+19*run+10*breath+7*walk+16*swing,s*10*cos(phase)+7*charge)
        else:
            knee=max(0,s*cos(phase)) if run else 0
            setpose("Thigh"+side,-16-33*walk-23*knee-18*charge-12*s*swing-54*fall,
                    -s*(15+6*charge+14*fall), s*9)
            setpose("Shin"+side,24+47*knee+26*charge+9*s*swing+52*fall)
        if ghost or role=="captain":
            setpose("Arm"+side,-35+8*breath+walk*23-24*charge-63*swing+17*recoil,
                    -s*(37+25*charge-27*swing+22*recoil),s*(24+30*charge-18*swing))
            setpose("Elbow"+side,-28-7*breath-9*charge+27*swing,-s*(8+2*charge))
            setpose("Hand"+side,19+7*breath-39*charge+19*swing,s*(10+15*charge))
        else:
            sword=s==1
            setpose("Arm"+side,-12+walk*28+breath*4-(28*charge+69*swing if sword else 18*charge-26*swing),
                    -s*((31 if heavy else 24)+37*charge+13*recoil-14*swing), s*10)
            setpose("Elbow"+side,-46-12*walk-4*breath-(45*charge-23*swing if sword else 14))
            setpose("Hand"+side,9*breath+14*recoil)
            if sword:
                # Counter-rotate the wrist so the blade travels overhead and
                # across the target instead of following the elbow backwards.
                target=Euler(tuple(map(radians, (25+5*walk-3*breath-28*charge+78*swing,
                                                  23+19*charge-24*swing, -61*swing)))).to_matrix()
                part=parts["Hand1"]
                while part:
                    target=part.obj.rotation_euler.to_matrix().inverted()@target
                    part=part.parent
                ob=parts["Cutlass"].obj
                ob.rotation_euler=target.to_euler("XYZ",ob.rotation_euler)
                ob.keyframe_insert(data_path="rotation_euler",frame=frame)

def sheet(scene, role, row, preview):
    global frame, parts, mats
    frame=0
    parts, mats={}, {}
    palette(role)
    build(role)
    for clip, frames in CLIPS.items():
        scene.timeline_markers.new(clip,frame=frame+1)
        for i in range(frames):
            frame+=1
            pose(role,clip,i/(frames if clip in ("idle","run") else frames-1))
    scene.frame_start=1
    scene.frame_end=frame
    scene.frame_set(1)
    if args.sources:
        # Frame a single actor in the artist file, not the full runtime sheet.
        camera=scene.camera
        camera.data.ortho_scale=SPAN
        camera.location.z+=1.23
        bpy.ops.wm.save_as_mainfile(filepath=str(args.sources/(role+".blend")),copy=True,compress=True)
        camera.location.z-=1.23
        camera.data.ortho_scale=SPAN*max(cols,rows)
    # Linked meshes share the same shading and pose transforms as the editable rig.
    # Render one orthographic contact sheet instead of launching 144 render jobs.
    orientations=([22,22,22,22,79,79,143,22] if preview else
                  [angle for angle in ANGLES for _ in range(frame)])
    for i,angle in enumerate(orientations):
        scene.frame_set([2,14,28,30,17,29,6,47][i] if preview else i%frame+1)
        x,y=(i,row) if preview else (i%12,i//12)
        center=Vector(((x+.5-cols/2)*SPAN, (rows/2-y-.5)*SPAN, 0))
        loc=scene.camera.rotation_euler.to_matrix()@center - Vector((0,0,1.23))
        transform=Matrix.Translation(loc)@Matrix.Rotation(radians(angle),4,'Z')
        for part in parts.values():
            obj=bpy.data.objects.new(part.name+" pose",part.obj.data)
            scene.collection.objects.link(obj)
            obj.matrix_world=transform@part.obj.matrix_world
    for part in parts.values():
        bpy.data.objects.remove(part.obj,do_unlink=True)


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    prefs=bpy.context.preferences.addons['cycles'].preferences
    if any(d.type=='OPTIX' for d in prefs.get_devices_for_type('OPTIX')):
        prefs.compute_device_type='OPTIX'
        prefs.refresh_devices()
        for d in prefs.devices:
            d.use=d.type=='OPTIX'
        scene.cycles.device='GPU'
    scene.cycles.samples=10 if args.preview else 16
    scene.cycles.max_bounces=2
    scene.cycles.use_denoising=True
    scene.render.film_transparent=True
    scene.render.resolution_percentage=100
    scene.render.resolution_x=cols*CELL
    scene.render.resolution_y=rows*CELL
    scene.render.fps=20
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - High Contrast'
    scene.world=bpy.data.worlds.new("Night")
    scene.world.color=(.28,.34,.54)
    cam=bpy.data.cameras.new("Isometric")
    cam.type="ORTHO"
    cam.ortho_scale=SPAN*max(cols,rows)
    obj=bpy.data.objects.new("Game view",cam)
    obj.rotation_euler=(pi/2-TILT,0,0)
    obj.location=(0,-55*cos(TILT),55*sin(TILT))
    scene.collection.objects.link(obj)
    scene.camera=obj
    for name,pos,color,power in [
        ("Deck",(-4,-6,8),(1,.83,.62),5.4),("Sea rim",(3,4,4),(.38,.72,1),6.5),
        ("Sky",(4,-4,2),(.56,.69,1),2.1),("Lantern",(-5,3,1),(1,.39,.17),3.7)
    ]:
        light=bpy.data.lights.new(name,"SUN")
        light.energy=power
        light.angle=.28
        light.color=color
        obj=bpy.data.objects.new(name,light)
        obj.rotation_euler=Vector(pos).to_track_quat("Z","Y").to_euler()
        scene.collection.objects.link(obj)
    return scene


def render(scene,path):
    image=scene.render.image_settings
    image.file_format='PNG' if args.preview else 'WEBP'
    image.color_mode='RGBA'
    image.quality=94
    scene.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)


parser=argparse.ArgumentParser()
parser.add_argument("--sources",type=Path)
parser.add_argument("--preview",type=Path)
parser.add_argument("--only",choices=ROLES)
args=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
roles=[args.only] if args.only else ROLES
if args.preview:
    cols,rows=8,len(roles)
    sc=setup()
    for row,role in enumerate(roles):
        sheet(sc,role,row,True)
    render(sc,args.preview/"cast.png")
else:
    cols=rows=12
    for role in roles:
        sc=setup()
        sheet(sc,role,0,False)
        render(sc,ROOT/"img"/"harbor"/(role+".webp"))
