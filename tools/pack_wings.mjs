// node tools/pack_wings.mjs Celestial_Wings.glb path/to/node_modules/meshoptimizer
// meshoptimizer 1.3, Pillow. Keep the artist UVs and captain's 24-byte layout.
import {readFileSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const [src,moduleDir]=process.argv.slice(2);
const {MeshoptSimplifier}=await import(pathToFileURL(resolve(moduleDir,"meshopt_simplifier.js")));
await MeshoptSimplifier.ready;
const glb=readFileSync(src),end=20+glb.readUInt32LE(12);
const doc=JSON.parse(glb.toString("utf8",20,end)),mesh=doc.meshes[0].primitives[0];
function read(i,width,Type=Float32Array){
  const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];
  if(v.byteStride||a.componentType!==(Type===Float32Array?5126:5125))throw Error("Unexpected Celestial Wings layout");
  return new Type(glb.buffer,glb.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*width);
}
const pos=read(mesh.attributes.POSITION,3),norm=read(mesh.attributes.NORMAL,3);
const uv=read(mesh.attributes.TEXCOORD_0,2),faces=read(mesh.indices,1,Uint32Array);
const attrs=new Float32Array(pos.length/3*5);
for(let i=0;i<pos.length/3;i++){
  attrs.set(norm.subarray(i*3,i*3+3),5*i);
  attrs.set(uv.subarray(i*2,i*2+2),5*i+3);
}
const [lod,error]=MeshoptSimplifier.simplifyWithAttributes(faces,pos,3,attrs,5,
  [.035,.035,.035,.55,.55],null,18000*3,.08,["Prune","Permissive"]);
const {anchors}=JSON.parse(readFileSync("img/shadowgem.json"));
const spine=Object.keys(anchors).indexOf("Spine2");
if(spine<0)throw Error("No shoulder socket");
const remap=new Map(),vertices=Buffer.alloc(lod.length*24),indices=Buffer.alloc(lod.length*2);
lod.forEach((v,i)=>{
  if(!remap.has(v)){
    const o=remap.size*24;
    remap.set(v,remap.size);
    for(const [j,value] of [1,-3,2].entries()){
      const k=3*v+Math.abs(value)-1,s=Math.sign(value);
      vertices.writeInt16LE(Math.round(s*pos[k]*16384),o+2*j);
      vertices.writeInt8(Math.round(s*norm[k]*127),o+6+j);
    }
    for(let j=0;j<2;j++)vertices.writeUInt16LE(Math.round(65535*uv[2*v+j]),o+10+j*2);
    vertices[o+14]=spine;vertices[o+18]=255;
  }
  indices.writeUInt16LE(remap.get(v),i*2);
});
console.log({triangles:lod.length/3,vertices:remap.size,error});
const maps=JSON.parse(execFileSync("python",["-B","-c",
  'from tools.pack_sovereign import Glb; import sys,json; print(json.dumps(Glb(sys.argv[1]).maps("netherwing", 1024, 1024)))',src]));
writeFileSync("img/netherwing.json",JSON.stringify({name:"netherwing",maps,
  vertices:vertices.toString("base64",0,remap.size*24),indices:indices.toString("base64")}));
