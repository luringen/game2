// node tools/pack_emerald_cloak.mjs Emerald_Rogue_Cloak.glb path/to/node_modules/meshoptimizer
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const [src,moduleDir]=process.argv.slice(2);
const {MeshoptSimplifier}=await import(pathToFileURL(resolve(moduleDir,"meshopt_simplifier.js")));
await MeshoptSimplifier.ready;
const glb=readFileSync(src),end=20+glb.readUInt32LE(12);
const doc=JSON.parse(glb.toString("utf8",20,end)),mesh=doc.meshes[0].primitives[0];
function read(i,width,Type=Float32Array){
  const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];
  if(v.byteStride||a.componentType!==(Type===Float32Array?5126:5125))throw Error("Unexpected cape layout");
  return new Type(glb.buffer,glb.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*width);
}
const pos=read(mesh.attributes.POSITION,3),norm=read(mesh.attributes.NORMAL,3);
const faces=read(mesh.indices,1,Uint32Array);
const uv=read(mesh.attributes.TEXCOORD_0,2);
const attrs=new Float32Array(pos.length/3*5);
for(let i=0;i<pos.length/3;i++){
  attrs[5*i]=norm[3*i];attrs[5*i+1]=norm[3*i+1];attrs[5*i+2]=norm[3*i+2];
  attrs[5*i+3]=uv[2*i];attrs[5*i+4]=uv[2*i+1];
}
const [lod,error]=MeshoptSimplifier.simplifyWithAttributes(faces,pos,3,attrs,5,
  [.027,.027,.027,.08,.08],null,15000*3,.05,["Prune","Permissive"]);
const {anchors}=JSON.parse(readFileSync("img/shadowgem.json"));
const bones=["Spine2","Hips","Head"].map(k=>Object.keys(anchors).indexOf(k));
if(bones.includes(-1)||lod.length>65535)throw Error("Check Shadowgem sockets or cape budget");
const clip=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clip(x)**2*(3-2*clip(x));
const remap=new Map(),vertices=Buffer.alloc(lod.length*24),indices=Buffer.alloc(lod.length*2);
lod.forEach((v,i)=>{
  if(!remap.has(v)){
    const o=remap.size*24;
    remap.set(v,remap.size);
    // The exported hood nests under Shadowgem's hood. Keep the clasp
    // on the chest and swing the loose cloth clear of the legs.
    const x=pos[3*v],z=pos[3*v+1],y=-pos[3*v+2];
    const hood=smooth((z-.47)/.22),tail=smooth((.31-z)/.76);
    const point=[x*(.58-.22*hood),(.094+y*.58+.22*tail)*(1-hood)+(y+.2)*.34*hood,
      (.54+(z-.45)*.84)*(1-hood)+(.60+(z-.55)*.32)*hood];
    const normal=[norm[3*v],-norm[3*v+2],norm[3*v+1]];
    for(let j=0;j<3;j++){
      vertices.writeInt16LE(Math.round(point[j]*16384),o+2*j);
      vertices.writeInt8(Math.round(normal[j]*127),o+6+j);
    }
    vertices.writeUInt16LE(Math.round(65535*clip(uv[2*v])),o+10);
    vertices.writeUInt16LE(Math.round(65535*clip(uv[2*v+1])),o+12);
    const hip=Math.round(255*tail),head=Math.round(255*hood);
    vertices[o+14]=bones[0];vertices[o+15]=bones[1];vertices[o+16]=bones[2];
    vertices[o+18]=255-hip-head;vertices[o+19]=hip;vertices[o+20]=head;
  }
  indices.writeUInt16LE(remap.get(v),i*2);
});
console.log({triangles:lod.length/3,vertices:remap.size,error});
const name="emerald-cloak";
const maps=JSON.parse(execFileSync("python",["-B","-c",
  "import sys,json;sys.path.insert(0,'tools');from pack_sovereign import Glb;print(json.dumps(Glb(sys.argv[1]).maps(sys.argv[2], resolution=1024, normal_size=1024)))",src,name]));
writeFileSync("img/"+name+".json",JSON.stringify({name,maps,
  vertices:vertices.toString("base64",0,remap.size*24),indices:indices.toString("base64")}));
