"""Run blender -b --factory-startup -P tools/bake-hex.py -- PATH_TO_BLEND.
Requires Node with ES modules. Outputs the editable scene and the game's bake.
"""
import base64
import json
import math
from pathlib import Path
import subprocess
import sys
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[sys.argv.index("--")+1]).resolve()
source = """
import {sculpt} from './js/hex-mesh.js';
import {pose} from './js/hex.js';
const {vertices,indices,joints}=sculpt();
const transforms=new Float32Array(joints.length*16);
pose(Object.fromEntries(joints.map((v,i)=>[v,i])),transforms,{angle:Math.PI/2},0,[],0,0);
console.log(JSON.stringify([Array.from(vertices),Array.from(indices),joints,Array.from(transforms)]));
"""
raw, indices, names, matrices = json.loads(subprocess.check_output(
    ["node", "--input-type=module", "-e", source], cwd=root))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 840
scene.view_settings.view_transform = "AgX"
scene.world = bpy.data.worlds.new("Blue hour")
scene.world.color = (.055,.045,.095)
coords, normals, groups, faces, materials = [], [], [[] for _ in names], [[] for _ in names], {}
atlas = bpy.data.images.load(str(root / "img/hex-materials.png"))
atlas.pack()
offsets = []
for i in range(0,len(raw),11):
    x,y,z,nx,ny,nz,r,g,b,finish,j = raw[i:i+11]
    name = names[j]
    frame = Matrix([matrices[j*16+k:j*16+k+4] for k in range(0,16,4)]).transposed()
    p = Vector((x,y,z))
    normal = Vector((nx,ny,nz))
    # Gathered cloth. Displace along the stitched cross sections, keeping
    # the seam at the leather band and the metal edging fixed.
    if name == "hat" and y < -26 and b > .55 and finish == 0:
        t = min(1,(-26-y)/4)
        q = math.sin(.64*x+1.6*y+.31*z)
        p += normal * t * (.37*q-.48*max(0,q)**3+.2*math.cos(1.38*x-.82*y))
    if name == "coat" and y>4:
        a = math.atan2(z,x)
        p += Vector((x,0,z)).normalized() * (.64*math.sin(19*a+.22*y)*min(1,(y-4)/6))
    if name.startswith("sleeve"):
        a = math.atan2(z,x)
        p += Vector((x,0,z)).normalized() * (.34*math.sin(8*a+.27*y))
    delta = p-Vector((x,y,z))
    if delta.length > .01:
        offsets.extend([i//11,*(round(v*100) for v in delta)])
    coords.append(frame @ p)
    normals.append((frame.to_3x3().inverted().transposed() @ normal).normalized())
    groups[j].append(i//11)
    key = tuple(raw[i+6:i+10])
    if key not in materials:
        mat = bpy.data.materials.new("Hex %02d"%len(materials))
        if bpy.app.version < (5,0,0):
            mat.use_nodes = True
        node = mat.node_tree.nodes.get('Principled BSDF')
        color = (r**2.2,g**2.2,b**2.2,1)
        mat.diffuse_color = node.inputs['Base Color'].default_value = color
        node.inputs['Metallic'].default_value = .64 if finish==1 else .04
        node.inputs['Roughness'].default_value = .28 if finish else .57
        if finish==2:
            node.inputs['Emission Color'].default_value = color
            node.inputs['Emission Strength'].default_value = 2.5
        else:
            tree = mat.node_tree
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = atlas
            tex.location = (-950, 240)
            tint = tree.nodes.new("ShaderNodeMixRGB")
            tint.location = (-620, 280)
            tint.blend_type = 'MULTIPLY'
            tint.inputs[0].default_value = .64
            tint.inputs[1].default_value = tuple(c*1.52 for c in color[:3])+(1,)
            tree.links.new(tex.outputs["Color"], tint.inputs[2])
            tree.links.new(tint.outputs[0], node.inputs["Base Color"])
            bump = tree.nodes.new("ShaderNodeBump")
            bump.location = (-580, -150)
            bump.inputs["Strength"].default_value = .34
            bump.inputs["Distance"].default_value = .23
            tree.links.new(tex.outputs["Color"], bump.inputs["Height"])
            tree.links.new(bump.outputs["Normal"], node.inputs["Normal"])
        materials[key] = mat

triangles = [indices[i:i+3] for i in range(0,len(indices),3)]
for tri in triangles:
    faces[raw[tri[0]*11+10]].append(tri)
tree = BVHTree.FromPolygons(coords,triangles,all_triangles=True)
# Cosine-weighted accessibility, choose the exposed side of thin cloth.
rays = []
for i in range(36):
    z = math.sqrt((i+.5)/36)
    r = math.sqrt(1-z*z)
    rays.append(Vector((r*math.cos(i*2.39996),r*math.sin(i*2.39996),z)))
def visibility(p,n):
    rot = Vector((0,0,1)).rotation_difference(n)
    origin = p+n*.055
    blocked = 0
    for ray in rays:
        distance = tree.ray_cast(origin,rot @ ray,9)[3]
        if distance is not None:
            blocked += (1-distance/9)**1.4
    return 1-blocked/len(rays)
ao = bytearray()
for p,n in zip(coords,normals):
    if n.length < .1:
        ao.append(255)
        continue
    a = visibility(p,n)
    if a<.82:
        a=max(a,visibility(p,-n))
    ao.append(round(255*a))
with (root/"js/hex-bake.js").open("w",encoding="ascii",newline="\n") as f:
    f.write("// Generated by tools/bake-hex.py for the indexed Hex mesh.\n")
    f.write('export const shade=atob("'+base64.b64encode(ao).decode()+'");\n')
    f.write('export const folds='+json.dumps(offsets,separators=(',',':'))+';\n')

# Use separate editable mesh objects, preserving the game's joint pivots.
for j,group in enumerate(groups):
    local = {idx:i for i,idx in enumerate(group)}
    mesh = bpy.data.meshes.new(names[j])
    pivot = Vector(matrices[j*16+12:j*16+15])
    convert = lambda p: (p.x,-p.z,-p.y)
    mesh.from_pydata([convert(coords[i]-pivot) for i in group],[],
                     [[local[i] for i in tri] for tri in faces[j]])
    obj = bpy.data.objects.new(names[j],mesh)
    obj.location = convert(pivot)
    scene.collection.objects.link(obj)
    # Match the folded material coordinates in the game shader.
    uv = mesh.uv_layers.new(name="Paint")
    for loop in mesh.loops:
        start = group[loop.vertex_index]*11
        x,y,z,_,_,_,r,g,b,*_ = raw[start:start+11]
        skin = b > r and r > .53
        tile = skin or (r > b and r < .48)
        period = 10 if skin else 19
        def mirror(q):
            return .02+.46*abs((q/period)%2-1)
        uv.data[loop.index].uv = (.5*tile+mirror(x+.49*z), 1-.5*(r>b)-mirror(y-.32*z))
    slots = {}
    for polygon,tri in zip(mesh.polygons,faces[j]):
        key=tuple(raw[tri[0]*11+6:tri[0]*11+10])
        if key not in slots:
            slots[key]=len(slots)
            mesh.materials.append(materials[key])
        polygon.material_index=slots[key]
        polygon.use_smooth=True
    mesh.update()
def aim(obj):
    obj.rotation_euler=(Vector((0,0,10))-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(-66,-114,25))
scene.camera=bpy.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=73
aim(scene.camera)
for pos,color,power in [((-47,-53,73),(1,.81,.67),120000),((39,-34,29),(.69,.7,1),48000),
                        ((-11,42,62),(.16,.76,1),170000)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    lamp.data.energy=power
    lamp.data.color=color
    lamp.data.size=27
    aim(lamp)
scene.render.filepath=str(output.with_suffix(".png"))
bpy.context.preferences.filepaths.file_preview_type = "NONE"
bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True)
bpy.ops.render.render(write_still=True)
