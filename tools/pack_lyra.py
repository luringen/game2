"""Compile import_lyra.py's skinned GLB for the WebGL2 captain renderer.

python -B tools/pack_lyra.py <unzipped FBX folder> <work folder>
The portable GLB retains the full-precision weights, clips and source names.
The runtime groups triangles by material, with a second skin set for vertices
having more than four influences. No weapon textures are loaded.
"""
import io
import json
from pathlib import Path
import struct
import sys
from PIL import Image, ImageChops
from pack_sovereign import Glb, OUT, axis, b64

src, work = map(Path, sys.argv[-2:])
glb = Glb(work/"lyra-source.glb")
g = glb.doc
raw = bytearray(glb.bin)
data = json.loads((work/"lyra-poses.json").read_text())
origin = data.pop("origin")
names = list(data["anchors"])
palette = [names.index(g["nodes"][j]["name"]) for j in g["skins"][0]["joints"]]
assert len(palette)==159 and len(g["animations"])==5
assert not any("Weapon" in n["name"] and "mesh" in n for n in g["nodes"])
sizes = {"Body":2048, "Helmet":1024, "Outfit":1024, "Shoes":512, "Tail":512}
g.update(images=[],textures=[])


def embed(image, name, lossless=False):
    image_file = io.BytesIO()
    mime = "image/png" if lossless else "image/jpeg"
    image.save(image_file, "PNG" if lossless else "JPEG", quality=96, subsampling=0)
    encoded = image_file.getvalue()
    raw.extend(bytes(-len(raw)%4))
    g["images"].append(dict(name=name,mimeType=mime,bufferView=len(g["bufferViews"])))
    g["bufferViews"].append(dict(buffer=0,byteOffset=len(raw),byteLength=len(encoded)))
    raw.extend(encoded)
    g["textures"].append(dict(source=len(g["images"])-1))
    return dict(index=len(g["textures"])-1)


def material(mat, label):
    def read(channel, size):
        with Image.open(src/"Textures"/f"T_Character_F_{label}_{channel}.png") as im:
            return im.resize((size,size),Image.Resampling.LANCZOS)
    size = sizes[label]
    color = read("BaseColor",size)
    normal = read("Normal",min(size,1024))
    # The source FBX uses DirectX normals. Both the GLB and the captain
    # renderer consume +Y normal maps.
    r,green,b = normal.split()
    normal = Image.merge("RGB",(r, ImageChops.invert(green), b))
    size = min(size,512)
    ao,rough,metal = (read(channel,size) for channel in ("AO","Roughness","Metallic"))
    orm = embed(Image.merge("RGB",(ao,rough,metal)),label+" ORM",True)
    pbr = dict(baseColorTexture=embed(color,label+" base color"),metallicRoughnessTexture=orm)
    mat.update(pbrMetallicRoughness=pbr,normalTexture=embed(normal,label+" normal",True),
               occlusionTexture=orm,doubleSided=True)
    mask = Image.new("L", (size,size))
    if label in ("Helmet","Shoes"):
        emission = read("Emissive",size)
        mat.update(emissiveFactor=[1,1,1],emissiveTexture=embed(emission,label+" emission",True))
        mask = emission.convert("L")
    packed = Image.merge("RGBA",(mask,rough,metal,ao))
    maps = {}
    for channel,im in [("color",color),("normal",normal),("metal",packed)]:
        path = f"lyra-{label.lower()}-{channel}.webp"
        im.save(OUT/path,quality=95,method=5,lossless=channel=="metal")
        maps[channel]=path
    return maps


def batch(index, label, maps):
    vertices, indices = bytearray(),bytearray()
    for mesh in g["meshes"]:
        for piece in mesh["primitives"]:
            if piece["material"]!=index:
                continue
            at = {k:glb.read(a) for k,a in piece["attributes"].items() if not k.startswith("COLOR")}
            start = len(vertices)//32
            for i,xyz in enumerate(at["POSITION"]):
                pos = [round((c-d)*16384) for c,d in zip(axis(xyz),origin)]
                n = [round(c*127) for c in axis(at["NORMAL"][i])]
                uv = [round(max(0,min(1,c))*65535) for c in at["TEXCOORD_0"][i]]
                js,ws = list(at["JOINTS_0"][i]),list(at["WEIGHTS_0"][i])
                if "JOINTS_1" in at:
                    js.extend(at["JOINTS_1"][i])
                    ws.extend(at["WEIGHTS_1"][i])
                joints = [palette[j] for j in js]+[0]*4
                weights = [round(255*w/sum(ws)) for w in ws]+[0]*4
                weights[ws.index(max(ws))]+=255-sum(weights)
                vertices.extend(struct.pack("<3h3bx2H16B2x",*pos,*n,*uv,*joints[:4],
                                            *weights[:4],*joints[4:8],*weights[4:8]))
            for j, in glb.read(piece["indices"]):
                indices.extend(struct.pack("<H",start+j))
    print(label,len(vertices)//32,len(indices)//6,flush=True)
    return dict(name="lyra-"+label.lower(),maps=maps,skin8=True,
                vertices=b64(vertices),indices=b64(indices))


parts = []
for i,m in enumerate(g["materials"]):
    if m["name"]=="M_Eyes_Transparent":
        # The portable asset keeps the clear cornea. In the opaque game
        # pass the underlying painted eyes receive the eye glint directly.
        m.update(alphaMode="BLEND",pbrMetallicRoughness=dict(
            baseColorFactor=[1,1,1,.045],metallicFactor=0,roughnessFactor=.09))
        continue
    label=m["name"].split("_")[3]
    parts.append(batch(i,label,material(m,label)))
assert len(parts)==5
aliases = {"spine_03.x":"Spine1","spine_05.x":"Spine2","spine_01.x":"Spine","head.x":"Head"}
for k,s in (("l","Left"),("r","Right")):
    for old,new in (("foot","Foot"),("toes_01","ToeBase"),("hand","Hand"),("shoulder","Shoulder"),
                    ("arm_stretch","Arm"),("thigh_stretch","UpLeg")):
        aliases[old+"."+k]=s+new
data["anchors"]={aliases.get(k,k):p for k,p in data["anchors"].items()}
assert len(data["anchors"])==159
data["parts"]=parts
(OUT/"lyra.json").write_text(json.dumps(data,separators=(",",":")),encoding="utf-8")
g["buffers"][0]["byteLength"]=len(raw)
header=json.dumps(g,separators=(",",":")).encode()
header+=b" "*(-len(header)%4)
raw.extend(bytes(-len(raw)%4))
with (work/"Lyra.glb").open("wb") as target:
    target.write(struct.pack("<4sIII4s",b"glTF",2,28+len(header)+len(raw),len(header),b"JSON"))
    target.write(header)
    target.write(struct.pack("<I4s",len(raw),b"BIN\0"))
    target.write(raw)
