// node tools/pack_midnight.mjs Midnight_Cape.glb path/to/node_modules/meshoptimizer
// Meshy's untextured, closed cloth. Fit the existing mesh to Shadowgem's bind pose.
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
const [lod,error]=MeshoptSimplifier.simplifyWithAttributes(faces,pos,3,norm,3,
  [.027,.027,.027],null,15000*3,.05,["Prune","Permissive"]);
const {anchors}=JSON.parse(readFileSync("img/shadowgem.json"));
const bones=["Spine2","Hips"].map(k=>Object.keys(anchors).indexOf(k));
if(bones.includes(-1)||lod.length>65535)throw Error("Check Shadowgem sockets or cape budget");
const clip=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clip(x)**2*(3-2*clip(x));
// Measure the rolled hem and both selvages on the original high resolution
// folds. Store distances in the two free UV channels, not a second texture.
const bottom=new Float32Array(400).fill(1),sides=new Float32Array(400);
for(let i=0;i<pos.length;i+=3){
  const x=pos[i],z=pos[i+1],u=Math.round(200+x*190),v=Math.round(200+z*190);
  bottom[u]=Math.min(bottom[u],z);
  sides[v]=Math.max(sides[v],Math.abs(x));
}
const remap=new Map(),vertices=Buffer.alloc(lod.length*24),indices=Buffer.alloc(lod.length*2);
lod.forEach((v,i)=>{
  if(!remap.has(v)){
    const o=remap.size*24;
    remap.set(v,remap.size);
    const x=pos[3*v],z=pos[3*v+1],y=-pos[3*v+2],tail=smooth((.69-z)/.9);
    const point=[x*(.68-.08*tail),.273+y*.686+.135*tail,.609+(z-.87)*.77];
    const normal=[norm[3*v],-norm[3*v+2],norm[3*v+1]];
    for(let j=0;j<3;j++){
      vertices.writeInt16LE(Math.round(point[j]*16384),o+2*j);
      vertices.writeInt8(Math.round(normal[j]*127),o+6+j);
    }
    const hem=z-bottom[Math.round(200+x*190)],side=sides[Math.round(200+z*190)]-Math.abs(x);
    vertices.writeUInt16LE(Math.round(65535*clip(hem)),o+10);
    vertices.writeUInt16LE(Math.round(65535*clip(side)),o+12);
    const hip=Math.round(255*smooth((.47-point[2])/.55));
    vertices[o+14]=bones[0];vertices[o+15]=bones[1];
    vertices[o+18]=255-hip;vertices[o+19]=hip;
  }
  indices.writeUInt16LE(remap.get(v),i*2);
});
console.log({triangles:lod.length/3,vertices:remap.size,error});
writeFileSync("img/midnight-cape.json",JSON.stringify({name:"midnight-cape",maps:{},
  vertices:vertices.toString("base64",0,remap.size*24),indices:indices.toString("base64")}));
