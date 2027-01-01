// Scene-independent material definitions and GPU uploads. The material name
// belongs to the mesh, while a new texture set only changes the manifest.
const styles=["matte","wood","metal","rope","banner","runner","paint","glass","flame","wax","leather","enamel","stone","bronze","crystal","display","water"];
const projections=["plane","alongX","alongY","upright","uv"];
const maps=["baseColor","normal","roughness","metallic","ao","metallicRoughness"];
const clamp=x=>Math.min(1,Math.max(0,x));
const encode=x=>Math.round(255*clamp(x));
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const srgb=x=>x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055;

export async function readAsset(root,path){
  const res=await fetch(new URL(path,root));
  if(!res.ok)throw Error("Material asset "+path.slice(0,100)+" HTTP "+res.status);
  return res;
}
// Decode before entering the GL submission path. Keep the browser's normal
// colour conversion for assets formerly uploaded from HTMLImageElement.
export async function textureSource(url,signal){
  const res=await fetch(url,{signal});
  if(!res.ok)throw Error("Texture "+url+" HTTP "+res.status);
  const image=await createImageBitmap(await res.blob(),{premultiplyAlpha:"none"});
  if(signal?.aborted){image.close();signal.throwIfAborted()}
  return image;
}

export async function bitmap(root,path){
  const opts={colorSpaceConversion:"none",premultiplyAlpha:"none"};
  if(path.startsWith("data:image/")&&Uint8Array.fromBase64){
    const data=Uint8Array.fromBase64(path.slice(path.indexOf(",")+1));
    return createImageBitmap(new Blob([data],{type:path.slice(5,path.indexOf(";"))}),opts);
  }
  return createImageBitmap(await (await readAsset(root,path)).blob(),opts);
}

export function describe(material){
  const {style="matte",projection="plane",color,repeat=[128,128],roughness=.6,metallic=0,relief=1,emission=0}=material;
  const type=styles.indexOf(style),axis=projections.indexOf(projection);
  if(type<0||axis<0||repeat.length!==2||!repeat.every(x=>Number.isFinite(x)&&x>0)
    ||![roughness,metallic,relief,emission].every(x=>Number.isFinite(x)&&x>=0)
    ||metallic>1||roughness>1||(color&&!/^#[a-f0-9]{6}$/i.test(color)))throw Error("Invalid PBR material settings");
  const tint=color?[1,3,5].map(i=>linear(parseInt(color.slice(i,i+2),16)/255)):[-1,-1,-1];
  return {type,axis,tint,repeat,params:[roughness,metallic,relief,emission],layer:-1};
}

// Material maps may be supplied independently, as ORM, or from glTF.
// The same image referenced by multiple slots is fetched and decoded once.
export async function readLibrary(root,definitions,models,limit){
  const materials=new Map(),layers=[],sources=new Map(),unique=new Map();
  function add(name,m,files){
    const material=describe(m);
    materials.set(name,material);
    if(!files)return;
    const source={...files};
    if(files.orm){source.ao??=files.orm;source.metallicRoughness??=files.orm}
    if(!maps.some(key=>source[key]))throw Error("Empty map set for "+name);
    const key=JSON.stringify(source);
    if(!unique.has(key)){
      unique.set(key,layers.length);
      layers.push(source);
      for(const field of maps){
        const path=source[field];
        if(path&&!sources.has(path))sources.set(path,bitmap(root,path));
      }
    }
    material.layer=unique.get(key);
    material.channels=[!!source.baseColor,!!source.normal,!!(source.roughness||source.metallicRoughness),!!(source.metallic||source.metallicRoughness)];
  }
  for(const [name,m] of Object.entries(definitions))add(name,m,m.maps);
  for(const model of models){
    model.materials.forEach((m,index)=>{
      const name="glb"+(model.offset+index);
      const ref={projection:"uv",roughness:m.roughnessFactor,metallic:m.metallicFactor,emission:m.emission};
      if(maps.some(key=>m[key])){
        add(name,ref,m);
        materials.get(name).channels.fill(true);
      }else{
        add(name,ref);
        materials.get(name).tint=m.colorFactor;
      }
      if(m.emissive)materials.get(name).emissive=m.emissive;
    });
  }
  const images=new Map(await Promise.all([...sources].map(async([k,v])=>[k,await v])));
  // Each set keeps its own dimensions. Never upscale a 512px brass map to
  // match a 2K wall panel or allocate blank layers for procedural materials.
  let texels=0;
  for(const m of layers){
    const dim=k=>Math.min(limit,Math.max(...maps.map(key=>images.get(m[key])?.[k]??1)));
    m.width=dim("width");m.height=dim("height");
    texels+=m.width*m.height;
  }
  if(!(texels<=33554432))throw Error("PBR texture budget exceeded");
  return {materials,images,layers};
}

// Keep data maps linear. Base colour is stored in sRGB with linear AO in
// alpha. A second array contains tangent-normal XY, roughness and metalness.
export function packLayer(m,pixels,count){
  const color=new Uint8Array(count*4),data=new Uint8Array(count*4);
  const {baseColor,normal,roughness,metallic,ao,metallicRoughness:mr}=pixels;
  // Unit-factor opaque GLBs already contain correctly encoded channels.
  // Preserve the original sRGB bytes and unpack linear G/B without a
  // per-texel transfer-function round trip on the loading thread.
  if(baseColor&&normal&&mr&&!ao&&!roughness&&!metallic&&m.normalScale===1&&
      m.roughnessFactor===1&&m.metallicFactor===1&&m.colorFactor?.every(x=>x===1)){
    color.set(baseColor);
    for(let i=0;i<color.length;i+=4){
      color[i+3]=255;
      data[i]=normal[i];data[i+1]=normal[i+1];
      data[i+2]=mr[i+1];data[i+3]=mr[i+2];
    }
    return {color,data};
  }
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


export function textureArray(gl,unit,width,height,srgb,layers=1){
  const target=gl.TEXTURE_2D_ARRAY,texture=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(target,texture);
  gl.texStorage3D(target,1+Math.floor(Math.log2(Math.max(width,height))),srgb?gl.SRGB8_ALPHA8:gl.RGBA8,width,height,layers);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const ext=gl.getExtension("EXT_texture_filter_anisotropic");
  if(ext)gl.texParameterf(target,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return texture;
}

export function packLibrary({images,layers}){
  const canvas=typeof document==="undefined"?new OffscreenCanvas(1,1):document.createElement("canvas");
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  return layers.map(m=>{
    const {width:w,height:h}=m;
    canvas.width=w;canvas.height=h;
    const pixels={},decoded=new Map();
    for(const key of maps)if(m[key]){
      if(!decoded.has(m[key])){
        ctx.clearRect(0,0,w,h);ctx.drawImage(images.get(m[key]),0,0,w,h);
        decoded.set(m[key],ctx.getImageData(0,0,w,h).data);
      }
      pixels[key]=decoded.get(m[key]);
    }
    const {color,data}=packLayer(m,pixels,w*h);
    return [color,data];
  });
}

export function uploadLibrary(gl,{images,layers,packed}){
  const target=gl.TEXTURE_2D_ARRAY;
  // Empty samplers must also be complete in WebGL when a material has no maps.
  const neutral=[textureArray(gl,0,1,1,true),textureArray(gl,2,1,1,false)];
  const sets=layers.map((m,index)=>{
    const {width:w,height:h}=m;
    const pair=packed?packed[index]:packLibrary({images,layers:[m]})[0];
    return pair.map((src,i)=>{
      const texture=textureArray(gl,i*2,w,h,i===0);
      gl.texSubImage3D(target,0,0,0,0,w,h,1,gl.RGBA,gl.UNSIGNED_BYTE,src);
      gl.generateMipmap(target);
      return texture;
    });
  });
  for(const img of images.values())img.close();
  images.clear();
  layers.length=0;
  if(packed)packed.length=0;
  let active;
  return layer=>{
    const pair=sets[layer]??neutral;
    if(active===pair)return;
    active=pair;
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(target,pair[0]);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(target,pair[1]);
  };
}
