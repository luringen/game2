"""Pack Dreadbeard from the supplied Arcane Paladin and Rose Lantern GLBs.

python -B tools/pack_void_navigator.py paladin.glb lantern.glb path/to/node_modules/meshoptimizer [out]
Build dependencies: Pillow, Node, meshoptimizer 1.3. No runtime mesh processing.
"""
import json
from pathlib import Path
import struct
import subprocess
import sys

import pack_sovereign as captain


# Preserve the lantern's UV seams, metal trim and normals at game scale.
SIMPLIFY = """
import {readFileSync,writeFileSync} from "node:fs";
const {MeshoptSimplifier:m}=await import(process.argv[1]);
await m.ready;
const b=readFileSync(process.argv[2]),end=20+b.readUInt32LE(12);
const doc=JSON.parse(b.toString("utf8",20,end)),mesh=doc.meshes[0].primitives[0];
function read(i,width,Type=Float32Array){
  const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];
  if(v.byteStride||v.buffer||a.componentType!==(Type===Float32Array?5126:5125))throw Error("Unexpected lantern layout");
  return new Type(b.buffer,b.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*width);
}
const p=read(mesh.attributes.POSITION,3),n=read(mesh.attributes.NORMAL,3),uv=read(mesh.attributes.TEXCOORD_0,2);
const attr=new Float32Array(p.length/3*5);
for(let i=0;i<p.length/3;i++){
  attr.set(n.subarray(i*3,i*3+3),5*i);
  attr.set(uv.subarray(i*2,i*2+2),5*i+3);
}
const [out]=m.simplifyWithAttributes(read(mesh.indices,1,Uint32Array),p,3,attr,5,
  [.018,.018,.018,.12,.12],null,18000*3,.025,["Prune","Permissive"]);
writeFileSync(1,out);
"""

# The bind hand hangs obliquely. The socket sits inside the folded knuckles.
GRIP = (-.466, -.020, -.037)
SCALE = .63
EXTENSION = .66
BELOW_HAND = .998


def shaft(y):
    # Only the plain section between the pommel and the filigree stretches.
    return (y+.960157)*SCALE + EXTENSION*max(0, min(1, (y+.52)/.285)) - BELOW_HAND


def lantern(source, module, joint):
    indices = subprocess.check_output(["node", "--input-type=module", "-e", SIMPLIFY,
                                       (Path(module)/"meshopt_simplifier.js").resolve().as_uri(), source])
    staff = captain.Glb(source)
    mesh = staff.doc["meshes"][0]["primitives"][0]
    def data(key):
        a = staff.doc["accessors"][mesh["attributes"][key]]
        return staff.view(a["bufferView"])[a.get("byteOffset", 0):]
    pos, normal, uv = map(data, ("POSITION", "NORMAL", "TEXCOORD_0"))
    faces, verts, remap = bytearray(), bytearray(), {}
    for i, in struct.iter_unpack("<I", indices):
        if i not in remap:
            remap[i] = len(remap)
            x, y, z = struct.unpack_from("<3f", pos, i*12)
            n = captain.axis(struct.unpack_from("<3f", normal, i*12))
            tex = struct.unpack_from("<2f", uv, i*8)
            local = (x*SCALE, -z*SCALE, shaft(y))
            verts.extend(struct.pack("<3h3bB2H8B2x",
                         *(round((g+v)*16384) for g, v in zip(GRIP, local)),
                         *(round(v*127) for v in n), 64,
                         *(round(max(0, min(1, v))*65535) for v in tex),
                         joint, 0, 0, 0, 255, 0, 0, 0))
        faces.extend(struct.pack("<H", remap[i]))
    name = "shadowform-weapon"
    print("Rose Lantern:", len(remap), "vertices,", len(faces)//6, "triangles")
    return dict(name=name, vertices=captain.b64(verts), indices=captain.b64(faces),
                maps=staff.maps(name, 1024, 1024))


def pack(source, staff, module, out=captain.OUT):
    rig = captain.Rig(source)
    skeleton = captain.animations(rig)
    required = {"Walking", "Running", "Dead", "Charged_Ground_Slam", "Charged_Spell_Cast",
                "mage_soell_cast", "mage_soell_cast_3", "mage_soell_cast_6"}
    if not required.issubset(skeleton["clips"]) or len(rig.names) != 38:
        raise ValueError("Expected the Arcane Paladin and its casting clips")
    anchors = {name: captain.point(p) for name, (p, _) in zip(rig.names, rig.rest)}
    skeleton.update(grip=GRIP, focus=[*GRIP[:2], GRIP[2]+shaft(.355)], staffBase=BELOW_HAND)
    captain.OUT = Path(out)
    captain.OUT.mkdir(exist_ok=True, parents=True)
    model = dict(anchors=anchors, skeleton=skeleton,
                 parts=[rig.body("shadowform", normal_size=2048), lantern(staff, module, len(anchors))])
    (captain.OUT / "shadowform.json").write_text(json.dumps(model, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    pack(*sys.argv[1:])
