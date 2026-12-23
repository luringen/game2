"""Bake Campaign layers with Blender 5.3: blender -b --factory-startup -P tools/harbor_camps.py
Optional after -- : court or vault to rebuild only those images.
Uses the actual ship mesh, material maps and clips checked into the repository.
"""
import base64
import json
import random
import sys
import tempfile
from math import asin, cos, pi, radians, sin, tau
from pathlib import Path
from struct import iter_unpack

import bpy
from mathutils import Matrix, Vector

IMAGES = Path(__file__).resolve().parents[1] / "img"
TILT = asin(.63)
UP = Vector((0, sin(TILT), cos(TILT)))


def obj(name, data):
    item = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(item)
    return item


def light(kind, pos, color, strength, size):
    lamp = bpy.data.lights.new(kind, kind)
    lamp.color = color
    lamp.energy = strength
    if kind == "SUN":
        lamp.angle = size
    else:
        lamp.shadow_soft_size = size
    item = obj(kind, lamp)
    item.location = pos
    item.rotation_euler = Vector(pos).to_track_quat("Z", "Y").to_euler()


def setup(width, height, density):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    if any(d.type == "OPTIX" for d in prefs.get_devices_for_type("OPTIX")):
        prefs.compute_device_type = "OPTIX"
        prefs.refresh_devices()
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        s.cycles.device = "GPU"
    s.cycles.samples = 32
    s.cycles.max_bounces = 3
    s.cycles.use_denoising = True
    s.render.film_transparent = True
    s.render.resolution_percentage = 100
    s.render.resolution_x = width*density
    s.render.resolution_y = height*density
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - High Contrast"
    s.world = bpy.data.worlds.new("Moonlit forest")
    s.world.color = (.19,.25,.35)
    camera = bpy.data.cameras.new("Campaign")
    camera.type = "ORTHO"
    camera.ortho_scale = max(width, height)
    camera.clip_end = 2000
    s.camera = obj("Chart", camera)
    s.camera.rotation_euler = (pi/2-TILT, 0, 0)
    s.camera.location = (0, -600*cos(TILT), 600*sin(TILT))
    light("SUN", (-6, -5, 9), (1,.84,.71), 2.3, .32)
    light("SUN", (3, 5, 4), (.48,.69,1), 1.8, .26)
    return s


def render(s, name):
    s.render.image_settings.file_format = "WEBP"
    s.render.image_settings.color_mode = "RGBA"
    s.render.image_settings.quality = 96
    s.render.filepath = str(IMAGES / "harbor" / (name+".webp"))
    bpy.ops.render.render(write_still=True)


def material(name, color, metal=0, rough=.62, emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if emission:
        shader.inputs["Emission Color"].default_value = (*emission, 1)
        shader.inputs["Emission Strength"].default_value = 1
    return m


def vault_material(info):
    m = material(info["name"], info["colorFactor"][:3], info["metallicFactor"],
                 info["roughnessFactor"], info.get("emissive"))
    nodes, link = m.node_tree.nodes, m.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    gilded = info["name"] == "PBR_Antique_Brass"
    if gilded:
        shader.inputs["Coat Weight"].default_value = .18
        shader.inputs["Coat Roughness"].default_value = .19
    for channel in ("baseColor", "normal", "metallicRoughness"):
        if channel not in info:
            continue
        tex = nodes.new("ShaderNodeTexImage")
        with tempfile.TemporaryDirectory() as folder:
            f = Path(folder) / (channel+".png")
            f.write_bytes(base64.b64decode(info[channel].split(",")[1]))
            tex.image = bpy.data.images.load(str(f))
            tex.image.pack()
        if channel == "baseColor":
            albedo = tex.outputs[0]
            if gilded:
                # Preserve the patina in the model's color and normal maps.
                glaze = nodes.new("ShaderNodeVectorMath")
                glaze.operation = "MULTIPLY"
                glaze.inputs[1].default_value = (1.42, 1.52, 1.18)
                link(albedo, glaze.inputs[0])
                albedo = glaze.outputs[0]
            link(albedo, shader.inputs["Base Color"])
        else:
            tex.image.colorspace_settings.name = "Non-Color"
            if channel == "normal":
                normal = nodes.new("ShaderNodeNormalMap")
                normal.inputs["Strength"].default_value = info["normalScale"]
                link(tex.outputs[0], normal.inputs["Color"])
                link(normal.outputs[0], shader.inputs["Normal"])
            else:
                channels = nodes.new("ShaderNodeSeparateColor")
                link(tex.outputs[0], channels.inputs[0])
                for i, key in [(1,"Roughness"),(2,"Metallic")]:
                    multiply = nodes.new("ShaderNodeMath")
                    multiply.operation = "MULTIPLY"
                    multiply.inputs[1].default_value = info[key.lower()+"Factor"]
                    link(channels.outputs[i], multiply.inputs[0])
                    link(multiply.outputs[0], shader.inputs[key])
    return m


def vault():
    s = setup(384, 256, 6)
    s.world.color = (.39,.41,.58)
    s.view_settings.exposure = .35
    ship = json.loads((IMAGES / "ship-materials.json").read_text())
    path = next(p["file"] for p in ship["props"] if p["mount"] == "vault")
    model = json.loads((IMAGES / path).read_text())
    mats = [vault_material(m) for m in model["materials"]]
    parts = []
    for part in model["parts"]:
        mesh = bpy.data.meshes.new(part["node"])
        vertices = list(iter_unpack("<8f", base64.b64decode(part["vertices"])))
        indices = list(iter_unpack("<3I", base64.b64decode(part["indices"])))
        mesh.from_pydata([v[:3] for v in vertices], [], indices)
        mesh.materials.append(mats[part["material"]])
        mesh.normals_split_custom_set_from_vertices([v[3:6] for v in vertices])
        uv = mesh.uv_layers.new()
        for loop in mesh.loops:
            a, b = vertices[loop.vertex_index][6:]
            uv.data[loop.index].uv = (a, 1-b)
        parts.append((mesh, part.get("hinged")))
    clips = model["track"]["clips"]
    hinge = Matrix.Translation(model["track"]["pivot"])
    light("SUN", (6,-3,4), (1,.53,.22), 2.4, .45)
    # Downsample the authored 30 Hz clips to 14 + 10 frames. The first
    # cell is the ship's slightly open neutral pose. Footprint is 48 x 30.
    frames = [clips[name][round(j*(len(clips[name])-1)/(n-1))][1]
              for name,n in (("Vault_Open",14),("Vault_Close",10)) for j in range(n)]
    for i, angle in enumerate(frames):
        pos = Vector(((i%6-2.5)*64,0,0)) + UP*((1.5-i//6)*64-14)
        transform = Matrix.Translation(pos) @ Matrix.Rotation(radians(13),4,"Z") @ Matrix.Scale(20,4)
        lid = hinge @ Matrix.Rotation(angle-model["track"]["rest"],4,"X") @ hinge.inverted()
        for mesh, hinged in parts:
            obj(mesh.name, mesh).matrix_world = transform @ lid if hinged else transform
        light("POINT", pos+Vector((2,-5,17)), (.03,.91,1), 360, 3)
        light("POINT", pos+Vector((7,-21,23)), (1,.59,.22), 3680, 7)
        light("POINT", pos+Vector((-22,7,21)), (1,.62,.25), 4400, 6)
    render(s, "watch-vault")


def stone(name, value, hue=(.81,.94,1.08)):
    # Low-frequency mineral patches and worn, pitted faces, in world units.
    m = material(name, (value,)*3)
    nodes, link = m.node_tree.nodes, m.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    coord = nodes.new("ShaderNodeNewGeometry")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = .24
    noise.inputs["Detail"].default_value = 5
    noise.inputs["Roughness"].default_value = .74
    link(coord.outputs["Position"], noise.inputs[0])
    ramp = nodes.new("ShaderNodeValToRGB")
    for e, v, p in zip(ramp.color_ramp.elements, (.45,1.6), (.3,.7)):
        e.position = p
        e.color = (*(value*c*v for c in hue),1)
    link(noise.outputs[0], ramp.inputs[0])
    albedo = ramp.outputs[0]
    if name in ("Kerb", "Basalt"):
        lichen = nodes.new("ShaderNodeTexNoise")
        lichen.inputs["Scale"].default_value = .072
        lichen.inputs["Detail"].default_value = 5
        link(coord.outputs["Position"], lichen.inputs[0])
        patches = nodes.new("ShaderNodeValToRGB")
        start = .55 if name == "Kerb" else .62
        for e, p in zip(patches.color_ramp.elements, (start, start+.085)):
            e.position = p
        link(lichen.outputs[0], patches.inputs[0])
        moss = nodes.new("ShaderNodeMixRGB")
        moss.blend_type = "MULTIPLY"
        link(patches.outputs[0], moss.inputs[0])
        link(albedo, moss.inputs[1])
        moss.inputs[2].default_value = (.58, .92, .23, 1)
        albedo = moss.outputs[0]
    link(albedo, shader.inputs["Base Color"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .52
    bump.inputs["Distance"].default_value = .44
    link(noise.outputs[0], bump.inputs["Height"])
    link(bump.outputs[0], shader.inputs["Normal"])
    return m


def surface(mat, points, faces, bevel=0):
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata(points,[],faces)
    mesh.materials.append(mat)
    model = obj(mat.name, mesh)
    if bevel:
        edge = model.modifiers.new("Edge wear", "BEVEL")
        edge.width, edge.segments = bevel, 2
        edge.harden_normals = True
        model.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return model


def pillar(mat, x, y, base, top, r, upper=None, n=10, bevel=.12):
    points = [(x+radius*cos(i*tau/n), y+radius*sin(i*tau/n), z)
              for z,radius in ((base,r),(top,upper if upper is not None else r)) for i in range(n)]
    faces = [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    faces.extend((range(n-1,-1,-1), range(n,n*2)))
    surface(mat, points, faces, bevel)


def strand(mat, points, width):
    rope = bpy.data.curves.new(mat.name, "CURVE")
    rope.dimensions = "3D"
    rope.bevel_depth = width
    rope.bevel_resolution = 2
    spline = rope.splines.new("POLY")
    spline.points.add(len(points)-1)
    for pt, co in zip(spline.points, points):
        pt.co = (*co,1)
    rope.materials.append(mat)
    obj(mat.name,rope)


def lantern(x,y,z,gold,iron,amber):
    pillar(iron,x,y,z,z+2,6.1,5.25,8)
    pillar(gold,x,y,z+1,z+1.6,5.8,n=8)
    pillar(amber,x,y,z+2,z+12,4.1,4.7,8)
    for j in range(8):
        a = tau*j/8
        strand(iron,[(x+4.35*cos(a),y+4.35*sin(a),z+1),
                     (x+5*cos(a),y+5*sin(a),z+12)],.42)
    pillar(gold,x,y,z+11.7,z+12.6,5.6,n=8)
    pillar(iron,x,y,z+12.6,z+16.8,6.4,1.4,8)
    pillar(gold,x,y,z+16,z+18,1.7)
    strand(gold,[(x+1.83*cos(j*tau/20),y,z+19.2+1.83*sin(j*tau/20)) for j in range(21)],.42)
    light("POINT",(x*.91,y*.91,z+8),(1,.40,.075),11900,5)


def paving_stone(material,verts,bevel):
    sides = [(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)]
    surface(material,verts,sides+[range(7,-1,-1),range(8,16)],bevel)


def wedge(material, r0, r1, start, end, low, high, bevel, jitter):
    a,b = radians(start),radians(end)
    # Eight chipped corners. Leave room for mortar on all sides.
    u = min((b-a)*.16,.65/r0)
    pts = []
    for angle, r in [(a+u,r0),(a,r0+.8),(a,r1-.82),(a+u,r1),
                     (b-u,r1),(b,r1-.72),(b,r0+.74),(b-u,r0)]:
        pts.append((cos(angle)*r+jitter(-.16,.16), sin(angle)*r+jitter(-.16,.16)))
    verts = [(x,y,low) for x,y in pts] + [(x,y,high+jitter(-.11,.11)) for x,y in pts]
    paving_stone(material,verts,bevel)


def cobbles(approach,slate,rand):
    jitter = rand.uniform
    # Continue the routes from harbor.py. The last few stones thin out
    # and break up the silhouette so the existing dirt shows through.
    corners = [(-.72,-1),(.72,-1),(1,-.72),(1,.72),(.72,1),(-.72,1),(-1,.72),(-1,-.72)]
    for ox,oy,dx,dy in [(90,56,.86,-.51),(68,78,-.03,1)]:
        for i in range(7):
            for j in range(-2,3):
                if i+abs(j)>6 or jitter(0,1)<max(0,i-2)*.13:
                    continue
                u = i*7.7
                v = (j+.42*(i%2))*8.6
                x,y = ox+dx*u-dy*v, oy+dy*u+dx*v
                if x*x+y*y<105**2 or x>136:
                    continue
                fade = 1-max(0,i-2)*.079
                verts = []
                for a,b in corners:
                    du,dv = a*3.62*fade+jitter(-.23,.23),b*4.04*fade+jitter(-.3,.3)
                    verts.append((x+du*dx-dv*dy,-approach*(y+du*dy+dv*dx),-.91))
                if approach==1:
                    verts.reverse()
                verts += [(a,b,jitter(-.14,.06)) for a,b,_ in verts]
                paving_stone(rand.choice(slate),verts,.35)


def court(approach):
    s = setup(288,216,5)
    light("POINT",(-18,-29,54),(1,.57,.29),27700,19)
    light("POINT",(53,50,59),(.38,.57,1),16900,23)
    rand = random.Random(343+approach)
    jitter = rand.uniform
    pick = rand.choice
    gold = material("Brass",(.67,.337,.09),.66,.29)
    iron = material("Iron",(.092,.044,.025),.54,.4)
    amber = material("Lantern",(.92,.33,.06),emission=(8,3.8,.77))
    wood = stone("Oiled oak",.16,(1,.39,.13))
    rope = stone("Hemp",.38,(1,.64,.34))
    mortar = stone("Grout",.025)
    slate = [stone("Basalt",v) for v in (.068,.079,.095,.105,.119)]
    border = [stone("Kerb",v,(1,.95,.81)) for v in (.144,.162,.179,.217)]
    pillar(mortar,0,0,-1.7,-.64,99.5,n=80)
    pillar(slate[2],0,0,-.8,.1,9,n=12,bevel=.42)
    # Concentric courses of individual setts, with no central insignia.
    r = 9
    for ring,(width,count) in enumerate([(10,8),(10,15),(10,19),(10,22),(6,26),
                                         (11,30),(10,35),(10,38),(10,42),(10,47)]):
        step = 360/count
        angle = jitter(0,step)
        for i in range(count):
            hue = pick(border if ring==4 else slate)
            a = angle+i*step
            outer = r+width-.21 + (jitter(-3,2) if ring==9 else 0)
            wedge(hue, r+.21,outer,a+.15,a+step-.15,-1.18,jitter(-.14,.28),.41,jitter)
        r += width
    cobbles(approach,slate,rand)

    # The wall arcs follow the mirrored camp barriers in harbor.py. The
    # flag and rope occupy the upper-left arc, leaving the inside flank open.
    for start,end in [(23 if approach==1 else 81,151),(182,276 if approach==1 else 337)]:
        count = round((end-start)/13)
        for i in range(count):
            a=start+(end-start)*i/count
            b=start+(end-start)*(i+1)/count
            h = jitter(9,12) if a<111 or a>182 else jitter(2,3)
            if 211<a<250:
                h = 9
            wedge(pick(slate),86,99,a+.14,b-.14,0,h,.69,jitter)
            wedge(pick(border),85.5,99.5,a+.15,b-.15,h,h+2.35,.67,jitter)
    for x,y in ((-92,0),(-45,-82),(80,approach*47)):
        pillar(iron,x,y,0,12,8.1,n=8)
        pillar(border[1],x,y,11.8,14,8.85,n=8,bevel=.58)
        lantern(x,y,14,gold,iron,amber)
    # Small bollard between the two approaches.
    for x,y in [(-83,46),(-92,24),(-94,9),(91,0)]:
        pillar(wood,x,y,0,19,3.8,3.2)
        for z in (2,11,15,18):
            pillar(iron,x,y,z-1,z+.61,4)
            pillar(gold,x,y,z+.45,z+.98,4.08)
        pillar(gold,x,y,19,23,3.57,.14)
    for (x,y),(u,v) in [((-83,46),(-92,24)),((-92,24),(-94,9))]:
        for z in (10,16):
            path=[(x+(u-x)*i/16,y+(v-y)*i/16,z-3*sin(pi*i/16)) for i in range(17)]
            strand(rope,path,.81)
            strand(wood,[(a+.68*cos(i*2.7),b,c+.68*sin(i*2.7))
                         for i,(a,b,c) in enumerate(path)],.24)
    leaves = [stone("Fern",v,(.41,1,.42)) for v in (.059,.09,.13,.166)]
    # Pointed folded leaves clustered around the outside and cracks.
    foliage = [([],[]) for _ in leaves]
    for i in range(380):
        a = radians(jitter(22,282) if approach==1 else jitter(78,338))
        r = jitter(97,111) if i<284 else jitter(80,89)
        x,y = r*cos(a),r*sin(a)
        for j in range(rand.randint(5,13)):
            angle = jitter(0,tau)
            d = jitter(2.5,7.8)
            dx,dy = cos(angle)*d,sin(angle)*d
            h = jitter(2,8)
            verts,faces = pick(foliage)
            p = len(verts)
            verts.extend([(x,y,-.6),(x+dx*.5-dy*.21,y+dy*.5+dx*.21,h*.9),
                          (x+dx*.5,y+dy*.5,h),(x+dx*.5+dy*.21,y+dy*.5-dx*.21,h*.9),
                          (x+dx,y+dy,h*.61)])
            faces.extend([(p,p+2,p+1),(p,p+3,p+2),(p+1,p+2,p+4),(p+2,p+3,p+4)])
    for m,(verts,faces) in zip(leaves,foliage):
        surface(m,verts,faces)
    render(s,"watch-north" if approach==1 else "watch-south")


if __name__ == "__main__":
    targets = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    if not targets or "vault" in targets:
        vault()
    if not targets or "court" in targets:
        for side in (-1, 1):
            court(side)
