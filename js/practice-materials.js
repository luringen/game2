// The Practice Range deck uses its three authored 2K textures directly.
// Other material sets and static props can be staged in the test bay.
export const slots=["deck","panel","beam","brass","iron","cloth","rope"];
const maps=["baseColor","normal","roughness","metallic","ao","metallicRoughness"];
const clamp=x=>Math.min(1,Math.max(0,x));
const encode=x=>Math.round(255*clamp(x));
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const srgb=x=>x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055;
const decode=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0)).buffer;
const root=new URL("../img/practice/",import.meta.url);
async function read(path){
  const res=await fetch(new URL(path,root));
  if(!res.ok)throw Error("Practice asset "+path.slice(0,100)+" HTTP "+res.status);
  return res;
}
export async function readKit(){
  const config=await (await read("materials.json")).json();
  if(config.floorOnly){
    const tiles=await Promise.all(["baseColor","normal","orm"].map(async k=>{
      const file=await read(config.floorOnly[k]);
      const tile=await createImageBitmap(await file.blob(),{colorSpaceConversion:"none",premultiplyAlpha:"none"});
      if(tile.width!==2048||tile.height!==2048)throw Error("Expected 2K teak "+k);
      return tile;
    }));
    return {tiles,exposure:config.exposure,props:[]};
  }
  const layers=[],ids=slots.map(k=>{
    const m=config.materials[k];
    if(!m)return -1;
    return layers.push({metallicFactor:k==="brass"||k==="iron"||m.metallic?1:0,...m})-1;
  });
  const models=new Map(),props=[];
  for(const instance of config.props){
    if(!models.has(instance.file)){
      const model=await (await read(instance.file)).json();
      if(model.format!=="dreadwake-static-1")throw Error("Use tools/pack-static.mjs");
      model.offset=layers.length;layers.push(...model.materials);
      models.set(instance.file,model);
    }
    props.push({...instance,model:models.get(instance.file)});
  }
  const sources=new Map();
  for(const layer of layers)for(const key of maps){
    const src=layer[key];
    if(!src||sources.has(src))continue;
    sources.set(src,read(src).then(r=>r.blob()).then(b=>createImageBitmap(b,{colorSpaceConversion:"none",premultiplyAlpha:"none"})));
  }
  const images=new Map(await Promise.all([...sources].map(async([k,v])=>[k,await v])));
  const limit=Math.min(4096,config.maxTextureSize);
  const dim=k=>Math.min(limit,Math.max(1,...Array.from(images.values(),i=>i[k])));
  const width=dim("width"),height=dim("height");
  if(!(width*height>0)||width*height*layers.length>16777216)throw Error("Practice texture budget exceeded");
  return {images,width,height,layers,ids,props,exposure:config.exposure};
}

// Keep data maps linear. Base colour is stored in sRGB with linear AO in
// alpha. A second array contains tangent-normal XY, roughness and metalness.
export function packLayer(m,pixels,count){
  const color=new Uint8Array(count*4),data=new Uint8Array(count*4);
  const {baseColor,normal,roughness,metallic,ao,metallicRoughness:mr}=pixels;
  for(let i=0;i<color.length;i+=4){
    for(let k=0;k<3;k++){
      const c=(baseColor?.[i+k]??255)/255;
      color[i+k]=encode(srgb(linear(c)*(m.colorFactor?.[k]??1)));
    }
    color[i+3]=encode(1-(1-(ao?.[i]??255)/255)*(m.aoStrength??1));
    let x=0,y=0,z=1;
    if(normal){
      x=(normal[i]/127.5-1)*(m.normalScale??1);y=(normal[i+1]/127.5-1)*(m.normalScale??1);
      z=normal[i+2]/127.5-1;
    }
    const length=Math.hypot(x,y,z)||1;
    data[i]=encode(.5+.5*x/length);data[i+1]=encode(.5+.5*y/length);
    data[i+2]=encode((roughness?.[i]??mr?.[i+1]??255)/255*(m.roughnessFactor??1));
    data[i+3]=encode((metallic?.[i]??mr?.[i+2]??255)/255*(m.metallicFactor??1));
  }
  return {color,data};
}

export function bindKit(gl,kit){
  const {width:w,height:h,layers,images}=kit,ext=gl.getExtension("EXT_texture_filter_anisotropic");
  const target=gl.TEXTURE_2D_ARRAY;
  const activate=i=>gl.activeTexture(gl.TEXTURE0+i);
  if(kit.tiles){
    for(const [j,tile] of kit.tiles.entries()){
      activate([1,3,6][j]);gl.bindTexture(target,gl.createTexture());
      gl.texStorage3D(target,12,j===0?gl.SRGB8_ALPHA8:gl.RGBA8,2048,2048,1);
      gl.texSubImage3D(target,0,0,0,0,2048,2048,1,gl.RGBA,gl.UNSIGNED_BYTE,tile);
      tile.close();
      gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.REPEAT);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(ext)gl.texParameterf(target,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.generateMipmap(target);
    }
    return null;
  }
  for(const i of [1,3]){
    activate(i);gl.bindTexture(target,gl.createTexture());
    gl.texStorage3D(target,1+Math.floor(Math.log2(Math.max(w,h))),i===1?gl.SRGB8_ALPHA8:gl.RGBA8,w,h,Math.max(1,layers.length));
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    if(ext)gl.texParameterf(target,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  for(const [index,m] of layers.entries()){
    const pixels={};
    for(const key of maps)if(m[key]){
      ctx.clearRect(0,0,w,h);ctx.drawImage(images.get(m[key]),0,0,w,h);
      pixels[key]=ctx.getImageData(0,0,w,h).data;
    }
    const {color,data}=packLayer(m,pixels,w*h);
    for(const i of [1,3]){
      activate(i);gl.texSubImage3D(target,0,0,0,index,w,h,1,gl.RGBA,gl.UNSIGNED_BYTE,i===1?color:data);
    }
  }
  for(const img of images.values())img.close();
  images.clear();
  for(const i of [1,3]){activate(i);gl.generateMipmap(target)}
  // A sampler object avoids changing filtering on the original oak texture.
  const sampler=gl.createSampler();
  gl.samplerParameteri(sampler,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  if(ext)gl.samplerParameterf(sampler,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return sampler;
}

// Bake transforms into one static batch. X/Y are deck coordinates and Z is up.
export function addProps(mesh,props){
  if(!props.length)return mesh;
  const vertices=[],indices=[];
  for(const {model,at,scale=1,yaw=0} of props){
    if(!(scale>0&&Number.isFinite(yaw)&&at?.length===3))throw Error("Invalid practice transform");
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const p of model.parts){
      const offset=vertices.length/13+mesh.vertices.length/13;
      const v=new Float32Array(decode(p.vertices));
      for(let j=0;j<v.length;j+=8){
        const x=at[0]+scale*(v[j]*c-v[j+1]*s),y=at[1]+scale*(v[j]*s+v[j+1]*c),z=at[2]+scale*v[j+2];
        if(!(x>=2680&&x<=3300&&y>=188&&y<=790&&z>=0&&z<=345))throw Error("Prop outside practice bay");
        vertices.push(x,y,z,c*v[j+3]-s*v[j+4],s*v[j+3]+c*v[j+4],v[j+5],v[j+6],v[j+7],1,1,1,32+model.offset+p.material,0);
      }
      for(const i of new Uint32Array(decode(p.indices)))indices.push(offset+i);
    }
  }
  const v=new Float32Array(mesh.vertices.length+vertices.length),i=new Uint32Array(mesh.indices.length+indices.length);
  v.set(mesh.vertices);v.set(vertices,mesh.vertices.length);
  i.set(mesh.indices);i.set(indices,mesh.indices.length);
  return {...mesh,vertices:v,indices:i,propStart:mesh.indices.length};
}
