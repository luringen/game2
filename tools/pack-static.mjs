// Convert an opaque, embedded glTF 2.0 scene into a self-contained static prop.
// node tools/pack-static.mjs lantern.glb img/practice/lantern.json
import {readFileSync, writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

function check(ok,message){if(!ok)throw new Error("GLB: "+message)}
const identity=[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
const mul=(a,b)=>b.map((_,i)=>[0,1,2,3].reduce((v,k)=>v+a[i%4+4*k]*b[(i&~3)+k],0));
function transform(n){
  if(n.matrix)return n.matrix;
  const [x,y,z,w]=n.rotation??[0,0,0,1],s=n.scale??[1,1,1];
  return [
    1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,
    2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,
    2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,
    ...(n.translation??[0,0,0]),1
  ].map((v,i)=>v*(s[i>>2]??1));
}
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0);
const vec=(cols,p)=>[0,1,2].map(j=>p.reduce((r,x,i)=>r+x*cols[i][j],0));
const unit=p=>p.map(x=>x/(Math.hypot(...p)||1));
const up=([x,y,z])=>[x,-z,y];

export function packStatic(bin,{hinge}={}){
  check(bin.readUInt32LE(0)===0x46546c67&&bin.readUInt32LE(4)===2&&bin.readUInt32LE(8)===bin.length,"expected binary glTF 2.0");
  const chunks=new Map();
  for(let i=12;i<bin.length;){
    const len=bin.readUInt32LE(i),tag=bin.readUInt32LE(i+4);i+=8;
    check(i+len<=bin.length,"truncated chunk");
    chunks.set(tag,bin.subarray(i,i+len));i+=len;
  }
  const doc=JSON.parse(chunks.get(0x4e4f534a)),data=chunks.get(0x004e4942);
  check(data&&doc.buffers.length===1&&!doc.buffers[0].uri,"embed geometry");
  check(!doc.extensionsRequired?.length,"export without compression or required extensions");
  function bytes(id){
    const v=doc.bufferViews[id],start=v.byteOffset??0;
    check(v.buffer===0&&start>=0&&start+v.byteLength<=data.length,"buffer view outside BIN");
    return data.subarray(start,start+v.byteLength);
  }
  function attribute(id,type){
    const a=doc.accessors[id],width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type];
    check(a.type===type&&!a.sparse,"invalid attribute or sparse accessor");
    const [size,read,scale]=({
      5120:[1,"readInt8",127],5121:[1,"readUInt8",255],5122:[2,"readInt16LE",32767],
      5123:[2,"readUInt16LE",65535],5125:[4,"readUInt32LE",4294967295],5126:[4,"readFloatLE",1]
    })[a.componentType];
    const b=bytes(a.bufferView),stride=doc.bufferViews[a.bufferView].byteStride??size*width;
    check(a.count>0&&stride>=width*size&&(a.byteOffset??0)+(a.count-1)*stride+size*width<=b.length,"attribute outside view");
    return Array.from({length:a.count},(_,i)=>Array.from({length:width},(_,j)=>{
      const x=b[read]((a.byteOffset??0)+stride*i+j*size);
      return a.normalized?Math.max(-1,x/scale):x;
    }));
  }
  function map(t){
    if(!t)return;
    check(!t.texCoord&&!t.extensions?.KHR_texture_transform,"bake texture transforms into UV0");
    const im=doc.images[doc.textures[t.index].source];
    check(im.bufferView!=null&&/^image\/(png|jpeg|webp)$/.test(im.mimeType),"embed PNG, JPEG or WebP textures");
    return "data:"+im.mimeType+";base64,"+bytes(im.bufferView).toString("base64");
  }
  const materials=[],seen=new Map(),parts=[],lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
  function slot(id){
    if(seen.has(id))return seen.get(id);
    const m=doc.materials?.[id]??{},p=m.pbrMetallicRoughness??{};
    check((m.alphaMode??"OPAQUE")==="OPAQUE"&&!m.emissiveTexture,"use opaque primitives without emission textures");
    const record={name:m.name,baseColor:map(p.baseColorTexture),normal:map(m.normalTexture),
      metallicRoughness:map(p.metallicRoughnessTexture),ao:map(m.occlusionTexture),
      colorFactor:(p.baseColorFactor??[1,1,1]).slice(0,3),normalScale:m.normalTexture?.scale??1,
      roughnessFactor:p.roughnessFactor??1,metallicFactor:p.metallicFactor??1,aoStrength:m.occlusionTexture?.strength??1};
    if(m.emissiveFactor?.some(Boolean)){
      const strength=m.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1;
      record.emissive=m.emissiveFactor.map(c=>c*strength);
    }
    const index=materials.push(record)-1;seen.set(id,index);return index;
  }
  // Optional single rigid X hinge in the root frame. For rotations about
  // this one axis, interpolating unwrapped angles gives glTF LINEAR slerp.
  const joint=hinge?doc.nodes.findIndex(n=>n.name===hinge):-1;
  let track;
  if(hinge){
    check(joint>=0,"missing hinge "+hinge);
    const angle=([x,y,z,w])=>{
      check(Math.abs(y)+Math.abs(z)<1e-6&&Math.abs(Math.hypot(x,w)-1)<1e-5,"expected X rotation");
      return 2*Math.atan2(x,w);
    };
    const node=doc.nodes[joint];
    const rest=angle(node.rotation);
    const clips={};
    for(const clip of doc.animations??[]){
      const [ch]=clip.channels,s=clip.samplers[ch.sampler];
      check(clip.channels.length===1&&ch.target.node===joint&&ch.target.path==="rotation"&&
        (s.interpolation??"LINEAR")==="LINEAR","expected a single hinge rotation");
      const times=attribute(s.input,"SCALAR").flat(),angles=attribute(s.output,"VEC4").map(angle);
      check(times.length===angles.length&&times.length>1,"missing hinge samples");
      clips[clip.name]=times.map((t,i)=>{
        check(!i||t>times[i-1]&&Math.abs(angles[i]-angles[i-1])<Math.PI,"invalid hinge keys");
        return [t-times[0],angles[i]];
      });
    }
    track={pivot:up(node.translation),rest,clips};
  }
  function visit(index,parent,stack){
    check(!stack.has(index),"node cycle");
    stack.add(index);
    const n=doc.nodes[index],m=mul(parent,transform(n));
    if(index===joint)check(parent.every((x,i)=>x===identity[i]),"hinge needs an identity parent");
    check(n.skin==null,"static meshes only");
    const cols=[0,4,8].map(i=>m.slice(i,i+3)),cof=cols.map((_,i)=>cross(cols[(i+1)%3],cols[(i+2)%3]));
    const det=dot(cols[0],cof[0]);
    for(const p of n.mesh==null?[]:doc.meshes[n.mesh].primitives){
      check(det!==0&&(p.mode??4)===4&&!p.targets&&!p.extensions?.KHR_draco_mesh_compression,"use uncompressed static triangles");
      const a=p.attributes,points=attribute(a.POSITION,"VEC3");
      check(a.NORMAL!=null&&a.TEXCOORD_0!=null,"export normals and UV0");
      const normals=attribute(a.NORMAL,"VEC3"),uv=attribute(a.TEXCOORD_0,"VEC2");
      const indices=p.indices==null?points.map((_,i)=>i):attribute(p.indices,"SCALAR").flat();
      check(indices.length%3===0&&indices.every(i=>Number.isInteger(i)&&i>=0&&i<points.length),"invalid triangle indices");
      if(det<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
      const vertices=Buffer.alloc(points.length*32),indexData=Buffer.alloc(indices.length*4);
      indices.forEach((v,i)=>indexData.writeUInt32LE(v,4*i));
      points.forEach((pt,i)=>{
        const xyz=up(vec(cols,pt).map((v,j)=>v+m[12+j]));
        const normal=up(unit(vec(cof,normals[i]).map(v=>v*Math.sign(det))));
        xyz.forEach((v,j)=>{lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v)});
        [...xyz,...normal,...uv[i]].forEach((v,j)=>{
          check(Number.isFinite(v),"invalid vertex");vertices.writeFloatLE(v,32*i+4*j);
        });
      });
      const part={material:slot(p.material),vertices:vertices.toString("base64"),indices:indexData.toString("base64")};
      if(track){
        part.node=n.name;
        if(stack.has(joint))part.hinged=true;
      }
      parts.push(part);
    }
    for(const child of n.children??[])visit(child,m,stack);
    stack.delete(index);
  }
  for(const root of doc.scenes[doc.scene??0].nodes)visit(root,identity,new Set());
  check(parts.length,"empty scene");
  return {format:"dreadwake-static-1",bounds:[lo,hi],materials,parts,track};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [input,output,hinge]=process.argv.slice(2);
  check(input?.toLowerCase().endsWith(".glb")&&output?.endsWith(".json"),"expected input.glb output.json");
  const prop=packStatic(readFileSync(input),{hinge});
  writeFileSync(output,JSON.stringify(prop));
  console.log(prop.parts.length,"parts,",prop.materials.length,"materials, Z-up bounds",prop.bounds);
}
