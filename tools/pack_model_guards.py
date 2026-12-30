"""Pack the supplied 30 Dec Meshy GLBs into the instanced crew format.

python -B tools/pack_model_guards.py <downloads> <node_modules/meshoptimizer>
Requires numpy, scipy, Pillow, Node and meshoptimizer 1.3.0. No runtime dependencies.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from pack_sovereign import Glb, Rig, OUT, animations, b64, point

sources = {
    "feline": "Glacial_Feline_Ranger_20261230_animate",
    "frostguard": "Frostguard_Werewolf_Knight_20261230_animate",
    "lizard": "Green_and_Blue_Cartoon_Lizard_Warrior_20261230_animate",
    "jade": "Jade_Guardian_of_the_Garden_20261230_animate",
    "verdant": "Verdant_Ranger_Bow_20261218_texture",
    "runeforge": "Runeforge_Hammer_20261109_texture",
}
# Preserve texture seams and weight the normal field when reducing the
# million-triangle hammer and meshes repeated up to eight times per camp.
reduce_mesh = """
import {readFileSync,writeFileSync} from 'node:fs';
const {MeshoptSimplifier:m}=await import(process.argv[1]);
await m.ready;
const [count,target]=process.argv.slice(2).map(Number);
const bytes=readFileSync(0);
const indices=new Uint32Array(bytes.buffer,bytes.byteOffset+32*count,(bytes.byteLength-32*count)/4);
const [out]=m.simplifyWithAttributes(indices,
  new Float32Array(bytes.buffer,bytes.byteOffset,3*count),3,
  new Float32Array(bytes.buffer,bytes.byteOffset+12*count,5*count),5,
  [.035,.035,.035,.55,.55],null,target*3,.04,['Prune']);
writeFileSync(1,out);
"""


def array(g, name):
    prim = g.doc["meshes"][0]["primitives"][0]
    index = prim["indices"] if name=="indices" else prim["attributes"][name]
    a = g.doc["accessors"][index]
    stride = {"SCALAR":1,"VEC3":3,"VEC2":2,"VEC4":4}[a["type"]]
    dtype = {5121:"u1",5123:"<u2",5125:"<u4",5126:"<f4"}[a["componentType"]]
    return np.frombuffer(g.view(a["bufferView"]),dtype,offset=a.get("byteOffset",0)).reshape(-1,stride)


def pack(folder, module, name):
    def source(stem):
        return folder / ("Meshy_AI_"+stem+".glb")

    weapon = name in ("verdant","runeforge")
    rig = (Glb if weapon else Rig)(source(sources[name]))
    mesh = rig
    extra = {}
    if not weapon:
        extra["anchors"] = dict(zip(rig.names, (point(p) for p,_ in rig.rest)))
        extra["skeleton"] = animations(rig)
    if name=="lizard":
        # The animated export has no UVs. Reattach the split UV seam
        # vertices of the matching textured export to their skin weights.
        mesh = Glb(source(sources[name].replace("_animate","_texture_remesh_quad")))
    p = array(mesh,"POSITION").copy()
    n,uv = array(mesh,"NORMAL"),array(mesh,"TEXCOORD_0")
    count = len(p)
    raw = p.tobytes()+np.column_stack((n,uv)).tobytes()+array(mesh,"indices").astype("<u4").tobytes()
    reduced = subprocess.run(["node","--input-type=module","-e",reduce_mesh,module,
                              str(count),"6500" if weapon else "20500"],
                             input=raw,capture_output=True)
    if reduced.returncode:
        raise ValueError(reduced.stderr.decode())
    used, indices = np.unique(np.frombuffer(reduced.stdout,"<u4"),return_inverse=True)
    assert len(used)<65536
    p,n,uv = p[used],n[used],uv[used]
    rows = np.zeros(len(used),dtype=[("pos","<i2",3),("n","i1",3),("pad","u1"),
                                    ("uv","<u2",2),("j","u1",4),("w","u1",4),("end","<u2")])
    if weapon:
        rows["w"][:,0] = 255
        if name=="verdant":
            # The supplied string lies along +X. Pull only the string,
            # tapering linearly towards its two attachments at the tips.
            weight = np.where(p[:,0]>.153,np.maximum(0,1-np.abs(p[:,1])/.692),0)
            rows["j"][:,1] = 1
            rows["w"][:,1] = np.rint(weight*255)
            rows["w"][:,0] -= rows["w"][:,1]
            p[:,0] += .069
            p *= .79
        else:
            p[:,1] += .435
            p *= .69
    else:
        if mesh is not rig:
            original = array(rig,"POSITION")
            p += original.min(0)-array(mesh,"POSITION").min(0)
            dist,used = cKDTree(original).query(p)
            assert dist.max()<.001
        rows["j"] = array(rig,"JOINTS_0")[used]
        w = array(rig,"WEIGHTS_0")[used]
        weights = np.rint(255*w/w.sum(1,keepdims=True)).astype(int)
        weights[np.arange(len(w)),w.argmax(1)] += 255-weights.sum(1)
        rows["w"] = weights
        p[:,1] -= .95
    rows["pos"] = np.rint(p[:,[0,2,1]]*[16384,-16384,16384])
    rows["n"] = np.rint(n[:,[0,2,1]]*[127,-127,127])
    rows["uv"] = np.rint(uv.clip(0,1)*65535)
    body = dict(vertices=b64(rows.tobytes()),indices=b64(indices.astype("<u2").tobytes()),
                maps=mesh.maps("harbor/"+name,1024 if weapon else 2048))
    print(name,len(rows),"vertices,",len(indices)//3,"triangles",flush=True)
    (OUT / "harbor" / (name+".json")).write_text(json.dumps(dict(body=body,**extra),separators=(",",":"))+"\n")


if __name__=="__main__":
    for key in sys.argv[3:] or sources:
        pack(Path(sys.argv[1]),(Path(sys.argv[2]).resolve()/"index.js").as_uri(),key)
