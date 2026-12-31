import {bitmap,readAsset,readLibrary,textureArray,uploadLibrary} from "./pbr-materials.js";
import {cabin} from "./cabin.js";
import {matchDeck} from "./lobby-plan.js";
import {shipBounds} from "./ship.js";
import {makeVaultMotion,vaultX,vaultY} from "./captains-vault.js";

const decode=str=>(Uint8Array.fromBase64?Uint8Array.fromBase64(str):Uint8Array.from(atob(str),ch=>ch.charCodeAt(0))).buffer;
const manifest=new URL("../img/ship-materials.json",import.meta.url);

export async function readKit(url=manifest){
  const config=await (await readAsset(url,"")).json();
  const deck=Promise.all(["baseColor","normal","orm"].map(async k=>{
    const tile=await bitmap(url,config.deck[k]);
    if(tile.width!==2048||tile.height!==2048)throw Error("Expected 2K teak "+k);
    return tile;
  }));
  // Both rooms use the same 2K paintings. Preserve the authored base mip.
  const cabinArt=Promise.all(["night-oak-sr.webp","mariner-sr.webp","gilt-sr.webp","wake.webp?v=2k"].map(async name=>{
    const tile=await bitmap(url,"ship/"+name);
    if(tile.width!==2048||tile.height!==2048)throw Error("Expected 2K cabin art "+name);
    return tile;
  }));
  const files=[...new Set(config.props.map(p=>p.file))];
  const [tiles,finishes,entries]=await Promise.all([deck,cabinArt,Promise.all(files.map(async file=>
    [file,await (await readAsset(url,file)).json()]
  ))]);
  const models=new Map(entries);
  const {gun,matchGun,props,vault}=mountProps(config.props,models);
  const library=await readLibrary(url,config.materials,models.values(),config.maxTextureSize);
  return {tiles,finishes,library,props,gun,matchGun,vault,exposure:config.exposure};
}

export function mountProps(items,models){
  let offset=0;
  for(const model of models.values()){
    if(model.format!=="dreadwake-static-1")throw Error("Use tools/pack-static.mjs");
    model.offset=offset;offset+=model.materials.length;
  }
  const props=[];
  let gun,matchGun,vault;
  for(const item of items){
    const model=models.get(item.file);
    if(item.mount==="guns"){
      gun=gunMesh(model,item.scale,Math.PI/2);
      matchGun=gunMesh(model,matchDeck.gunScale,matchDeck.gunYaw);
      continue;
    }
    // Keep only geometry for re-entering the lobby after texture upload.
    const prop={...item,model:{parts:model.parts,offset:model.offset,bounds:model.bounds}};
    if(item.mount==="stem"){
      const [x,y,z]=item.at;
      prop.at=[shipBounds.maxX+x,cabin.ship.axis+y,z];
      model.materials[0].emission=item.eyeGlow;
    }
    if(item.mount==="vault"){
      // +Z in the source is the crystal face. Turn it towards deck +X.
      // Leave the loose coins on the planks, independent of the case feet.
      const z=-.01*item.scale+.025;
      prop.at=[vaultX,vaultY,z];
      prop.yaw=Math.PI/2;
      vault=makeVaultMotion(model.track,item.scale,z);
    }
    props.push(prop);
  }
  return {props,gun,matchGun,vault};
}

const teakUnits=[1,3,6];
export function bindDeck(gl,tiles){
  const target=gl.TEXTURE_2D_ARRAY;
  for(const [j,tile] of tiles.entries()){
    textureArray(gl,teakUnits[j],2048,2048,j===0);
    gl.texSubImage3D(target,0,0,0,0,2048,2048,1,gl.RGBA,gl.UNSIGNED_BYTE,tile);
    tile.close();
    gl.generateMipmap(target);
  }
}

export function bindFinishes(gl,tiles){
  const n=tiles[0].width,target=gl.TEXTURE_2D_ARRAY;
  const texture=textureArray(gl,15,n,n,true,tiles.length);
  tiles.forEach((tile,i)=>{
    gl.texSubImage3D(target,0,0,0,i,n,n,1,gl.RGBA,gl.UNSIGNED_BYTE,tile);
    tile.close();
  });
  gl.generateMipmap(target);
  return texture;
}

export function bindKit(gl,kit){
  const finishes=bindFinishes(gl,kit.finishes);
  // The refitted floor reads cabinArt only. Keep the inactive array samplers
  // complete without allocating three unused 2K mip chains in the lounge.
  for(const unit of teakUnits){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,finishes);
  }
  const setMaps=uploadLibrary(gl,kit.library);
  let pending=kit.tiles;
  function prepareTeak(){
    if(!pending)return;
    bindDeck(gl,pending);
    pending=null;
  }
  return {setMaps,finishes,prepareTeak};
}

// Bake transforms into one static batch. X/Y are deck coordinates and Z is up.
export function addProps(mesh,props){
  if(!props.length)return mesh;
  const vertices=[],indices=[];
  for(const {model,at,scale=1,yaw=0,pitch=0,roll=0} of props){
    if(!(scale>0&&Number.isFinite(yaw+pitch+roll)&&at?.length===3))throw Error("Invalid prop transform");
    const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const cr=Math.cos(roll),sr=Math.sin(roll);
    // Roll around the asset's longitudinal axis, then incline and face it.
    const rotate=(x,y,z)=>{
      const u=cr*x+sr*z,w=cr*z-sr*x,v=cp*y-sp*w;
      return [c*u-s*v,s*u+c*v,sp*y+cp*w];
    };
    for(const p of model.parts){
      const offset=vertices.length/13+mesh.vertices.length/13;
      const ground=p.node==="Optional_Loose_Deck_Coins" ? .025-scale*model.bounds[0][2] : at[2];
      const v=new Float32Array(decode(p.vertices));
      for(let j=0;j<v.length;j+=8){
        const [u,w,h]=rotate(v[j],v[j+1],v[j+2]);
        const x=at[0]+scale*u,y=at[1]+scale*w,z=ground+scale*h;
        if(!Number.isFinite(x+y+z))throw Error("Invalid static prop vertex");
        vertices.push(x,y,z,...rotate(v[j+3],v[j+4],v[j+5]),
          v[j+6],v[j+7],1,1,1,32+model.offset+p.material,p.hinged?-4:0);
      }
      for(const i of new Uint32Array(decode(p.indices)))indices.push(offset+i);
    }
  }
  const v=new Float32Array(mesh.vertices.length+vertices.length),i=new Uint32Array(mesh.indices.length+indices.length);
  v.set(mesh.vertices);v.set(vertices,mesh.vertices.length);
  i.set(mesh.indices);i.set(indices,mesh.indices.length);
  return {...mesh,vertices:v,indices:i};
}

// The muzzle points along local +X. Centre the two axles (-.254, +.192)
// over the existing footprint and seat the lowest tyre vertices at deck Z.
function gunMesh(model,scale,yaw){
  if(model.materials.length!==1)throw Error("Expected one naval cannon material");
  const mesh=addProps({vertices:[],indices:[]},[{
    model,scale,yaw,at:[.031*scale*Math.cos(yaw),.031*scale*Math.sin(yaw),-model.bounds[0][2]*scale]
  }]);
  return {...mesh,name:"glb"+model.offset};
}

// Geometry roles are assigned while building the ship. The original kinds
// remain available to the vertex shader for cloth and flame motion.
const names={0:"stone",3:"glass",5:"deck",8:"chart",9:"banner",11:"window",13:"leather",
  14:"vortex",15:"fire",16:"bulb",17:"crystal",18:"garland",19:"flame",21:"bronze",
  22:"sea",23:"crystal",24:"screen",25:"banner",26:"banner",27:"banner"};
const wood={beam:"beam",wall:"wall",rail:"rail",handrail:"handrail",pillar:"pillar",
  hull:"hull",gunwale:"pillar",rope:"rope"};
function material(part,kind,r,g){
  if(kind>=32)return "glb"+(kind-32);
  if(kind===7)return part==="runner"?"runner":"rug";
  if(kind===2)return wood[part]??"furniture";
  if(kind===4)return part==="target"?"target":r>.97&&g>.82?"wax":"fabrics";
  if(kind===1){
    if(part==="garland")return "bauble";
    if(part==="inlay")return "inlay";
    if(g>r*1.1)return "patina";
    if(part==="target"&&r>.35&&r<1.2*g)return "steel";
    if(r<=g*1.25||r<.28)return "iron";
    if(part==="lantern"||part==="portal")return part;
    return "brass";
  }
  if(!names[kind])throw Error("Unassigned ship material "+kind);
  return names[kind];
}

// Reorder the index buffer once. Each opaque triangle is submitted once,
// including the continuous deck. The sea draws last with early depth tests.
export function shipBatches(mesh,rise){
  const {indices,vertices,sections}=mesh;
  const groups=new Map();
  let section=0;
  for(let i=0;i<indices.length;i+=3){
    while(section<sections.length&&sections[section].end<=i)section++;
    const s=sections[section],part=s&&i>=s.start?s.part:null;
    const k=indices[i]*13;
    const name=material(part,vertices[k+11],vertices[k+8],vertices[k+9]);
    // Split the long rails into port and starboard sections. Use the
    // complete triangle bounds for culling even where it crosses sections.
    const hinged=vertices[k+12]===-4;
    const zone=name==="deck"||name==="sea"?0:hinged?1:i<mesh.bowEnd?2:
      i<mesh.cabinEnd?(vertices[k]<2590?3:4):
      5+2*Math.floor(vertices[k]/1400)+(vertices[k+1]>cabin.ship.axis?1:0);
    const id=name+":"+zone;
    let group=groups.get(id);
    if(!group){
      group={name,hinged,left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity,triangles:[]};
      groups.set(id,group);
    }
    for(let j=i;j<i+3;j++){
      const index=indices[j],p=index*13,x=vertices[p],y=vertices[p+1]-rise*vertices[p+2];
      group.left=Math.min(group.left,x);group.right=Math.max(group.right,x);
      group.top=Math.min(group.top,y);group.bottom=Math.max(group.bottom,y);
      if(hinged){
        // The entire lid arc must enter the frustum before its rest pose.
        group.left=Math.min(group.left,vaultX-210);
        group.top=Math.min(group.top,vaultY-310);
      }
      group.triangles.push(index);
    }
  }
  const sorted=new Uint32Array(indices.length),batches=[];
  let offset=0;
  // Keep the lid out of static sun, contact and lamp shadows. The deck
  // shader follows the hinge instead, even when the lid reverses mid-clip.
  const order=g=>g.name==="sea"?3:g.hinged?2:g.name==="deck"?1:0;
  for(const group of [...groups.values()].sort((a,b)=>order(a)-order(b)||a.name.localeCompare(b.name))){
    const {triangles,...bounds}=group;
    batches.push({...bounds,start:offset,count:triangles.length});
    sorted.set(triangles,offset);
    offset+=triangles.length;
  }
  const oceanStart=batches.at(-1).start;
  return {...mesh,indices:sorted,batches,oceanStart,shadowEnd:batches.find(b=>b.hinged)?.start??oceanStart};
}
