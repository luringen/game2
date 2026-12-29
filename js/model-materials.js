// Model Map only. The texture samplers decode sRGB; all lighting is linear.
export const surface={
  floor:0,plain:1,emblem:2,lamp:3,cap:4,brass:5,terrace:6,
  prism:7,barrel:8,rail:9,tread:10,skirt:11,post:12,ring:13,grey:14,arena:15,
  reef:16,crag:17,fern:18,flowers:19,ocean:20,surf:21,amethyst:22,tideLamp:23,
  garden:24,bed:25,ivy:26,tuft:27,planter:28,rope:29,badge:30,globe:31,
  pendant:32,frieze:33,scroll:34,desk:35,garland:36,queen:37,helm:38,shelf:39,smuggler:40
};
export const maxLights=112;
export const fragment=`#version 300 es
precision highp float;
in vec2 light;
in vec3 world;
in vec2 uv;
flat in int kind;
out vec4 color;
uniform bool painted;
uniform sampler2D parquet,admiralty,lumen,cooper,biomes,marble,basalt,reefs,ocean,salon;
uniform sampler2D slate,garden,leaves,orrery,crest,haven;
uniform vec2 chart;
uniform float clock;
uniform float unit;
uniform int lightCount;
uniform vec4 lamps[${maxLights}]; // XYZ, inverse radius (negative for cyan, +1 for violet)

vec3 display(vec3 linear){
  vec3 c=max(linear,vec3(0));
  return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
vec3 metal(vec3 tint){
  float a=clamp(light.x,0.,1.4);
  return (vec3(.30,.138,.04)+tint*2.7)*(.29+.89*a*a)+vec3(.49,.29,.12)*smoothstep(.72,1.3,a);
}
// The floor uses coordinates from the same dimensioned plan as the mesh.
// A straight brass threshold keeps wood indoors.
float lineAt(float d,float w,float aa){
  return 1.-smoothstep(w,w+aa,abs(d));
}

vec3 layFloor(vec2 loc,vec2 dx,vec2 dy,vec3 oak){
  vec2 a=abs(loc);
  float aa=clamp(max(length(dx),length(dy))*.78,.10,2.);
  // Offset each cut of honed marble independently of the floor plan.
  vec2 tile=loc/vec2(56.,50.);
  vec2 block=floor(tile);
  float hash=fract(dot(fract(block*vec2(.75488,.56984)),vec2(6.09,9.12)));
  vec2 stoneUV=loc/127.+vec2(hash,hash*.67);
  vec3 stone=textureGrad(marble,stoneUV,dx/127.,dy/127.).rgb;
  vec2 seam=(.5-abs(fract(tile)-.5))*vec2(56.,50.);
  float gap=min(seam.x,seam.y);
  float inlay=max(0.,1.-gap/(aa+.16));
  stone*=1.10+.35*hash-.48*inlay;
  stone+=vec3(.039,.042,.058)*lineAt(gap-.33,.045,aa*.57);
  // Fine, concentric metal arcs around the four thresholds and crystal beds.
  float side=max(a.x-519.,min(a.x-452.,a.y-392.));
  float hall=max(side,min(a.y-423.,a.x-262.));
  float mark=length(a-vec2(412.,368.))-63.;
  // The gold at the centre thresholds follows the mouths of the arches.
  float arch=min(length(a-vec2(0.,418.))-67.,length(a-vec2(444.,1.5))-65.);
  vec2 pier=a-vec2(134.,loc.y<0.?256.5:271.5);
  float sweep=abs(length(pier)-52.);
  // Leave the central lanes clear, with short sweeps at the pier corners.
  float infield=sweep+max(0.,abs(pier.x)-38.)+max(0.,pier.y);
  mark=min(min(abs(mark),abs(arch)),infield);
  float inset=min(abs(hall+1.6),abs(hall+4.2));
  float gilding=max(lineAt(inset,.17,aa),lineAt(min(mark,abs(mark-2.)+.07),.13,aa*.8));
  // Deliver one continuous floor across the four districts. Keep the
  // brighter glacial slabs and the rougher quay stones out of the arena.
  vec2 zone=smoothstep(vec2(-106.),vec2(106.),loc);
  float winter=zone.x*(1.-zone.y);
  vec3 slab=textureGrad(slate,loc/172.,dx/172.,dy/172.).rgb;
  vec3 flint=slab*vec3(.82,.71,.64);
  vec3 frost=stone*vec3(2.5,2.05,1.45)+slab*.32+vec3(.026,.035,.043);
  vec3 clay=slab*vec3(1.09,.57,.45)+vec3(.015,.002,.001);
  vec3 dusk=slab*vec3(1.31,.58,.90)+vec3(.009,.001,.012);
  vec3 pavement=mix(mix(flint,frost,zone.x),mix(clay,dusk,zone.x),zone.y);
  float inner=smoothstep(0.,56.,max(a.x-231.,a.y-152.));
  stone=mix(stone,pavement,inner);
  oak*=mix(mix(vec3(1.),vec3(.85,1.13,1.45),zone.x),
           mix(vec3(1.14,.90,.76),vec3(.81,.8,1.62),zone.x),zone.y);
  vec3 path=mix(stone,oak*1.23,smoothstep(-aa,aa,hall));
  vec3 trim=mix(vec3(.48,.235,.054),vec3(.44,.49,.59),winter+zone.x*zone.y*.62);
  return mix(path,trim*(.91+.25*hash),gilding*.91);
}
vec3 pitFloor(vec2 local,vec2 dx,vec2 dy){
  vec3 stone=textureGrad(basalt,local/190.,dx/190.,dy/190.).rgb*vec3(1.42,1.03,1.48);
  vec2 p=abs(local-vec2(0.,6.5));
  float r=length(p),aa=clamp(length(dx)*.8,.12,2.);
  float angle=atan(p.y,p.x+.0001);
  float arrow=abs(min(p.y,p.x)+max(p.y,p.x)*.18-20.);
  float ring=min(abs(r-89.),abs(r-94.));
  float tick=step(89.,r)*step(r,94.)*lineAt(90.*sin(angle*32.)/32.,.14,aa);
  float mask=max(tick,max(lineAt(ring,.36,aa),lineAt(arrow,.33,aa)*smoothstep(24.,36.,r)));
  return mix(stone,vec3(.30,.158,.046),mask*.76);
}
vec3 terraceFloor(vec3 oak,vec2 dx,vec2 dy){
  vec2 q=abs(uv-.5);
  float d=max(q.x,q.y);
  vec3 cloth=textureGrad(salon,uv,dx,dy).rgb;
  float hem=lineAt(d-.478,.005,.006)+.56*lineAt(d-.45,.002,.006);
  return mix(oak*1.58,mix(cloth*1.6,vec3(.47,.21,.036),hem),1.-smoothstep(.48,.49,d));
}
vec3 floorLight(vec3 wood,float relief){
  float grain=dot(wood,vec3(.30,.58,.12));
  vec3 diffuse=wood*vec3(.59,.71,.88)+vec3(.004,.008,.015);
  vec3 spec=vec3(0);
  for(int i=0;i<lightCount;i++){
    vec4 source=lamps[i];
    bool violet=source.w>1.;
    vec3 d=(world-source.xyz)*(violet?source.w-1.:abs(source.w));
    float fall=max(0.,1.-dot(d,d));
    vec3 hue=violet?vec3(.34,.125,.76):source.w<0.?vec3(.015,.84,.86):vec3(1.,.405,.074);
    diffuse+=hue*fall*fall*(min(wood,vec3(.19))*2.4+vec3(.038));
    d.y-=.26;
    float band=max(0.,1.-dot(d.xy*d.xy,vec2(16.,4.)))*max(0.,1.-d.z*d.z);
    spec+=hue*band*band*(.078+grain*.36+relief*1.6);
  }
  return (diffuse*clamp(1.+relief*4.,.75,1.27)+spec)*light.x*1.38;
}
void main(){
  // Compute derivatives before discard and divergent material branches.
  // Some D3D11 drivers cannot compile implicit LOD after early returns.
  vec2 p=uv;
  if(kind==${surface.floor}||kind==${surface.terrace})p=world.xy/(unit*157.);
  else if(kind==${surface.skirt})p=vec2((world.x+world.y)*.0015,world.z*.0025);
  else if(kind==${surface.cap})p=mix(vec2(.016,.017),vec2(.134,.116),uv);
  else if(kind==${surface.lamp}||kind==${surface.amethyst}||kind==${surface.tideLamp})p=mix(vec2(.011,.022),vec2(.141,.489),uv);
  else if(kind==${surface.emblem})p=mix(vec2(.138,.022),vec2(.862,.492),uv);
  else if(kind==${surface.plain}||kind==${surface.post})
    p=mix(vec2(.03,.501),vec2(.97,.996),kind==${surface.post}?uv.yx:uv);
  else if(kind==${surface.rail}||kind==${surface.shelf})p=vec2(.1+.8*uv.x,.59+.3*uv.y);
  else if(kind==${surface.tread})p=mix(vec2(.13,.5),vec2(.87,.982),uv);
  else if(kind==${surface.brass}||kind==${surface.ring})
    p=vec2(.5,.75)+.2*sin((world.xy+world.z)/(unit*11.));

  vec2 dx=dFdx(p),dy=dFdy(p);
  vec2 loc=(world.xy-chart.x)/vec2(unit,chart.y);
  vec2 du=dFdx(loc),dv=dFdy(loc),su=dFdx(uv),sv=dFdy(uv);
  bool lantern=kind==${surface.lamp}||kind==${surface.tideLamp}||kind==${surface.amethyst};
  bool reef=kind>=${surface.reef}&&kind<=${surface.flowers};
  bool sea=kind==${surface.ocean}||kind==${surface.surf};
  vec4 texel=vec4(1.);
  if(painted){
    if(kind==${surface.floor}||kind==${surface.terrace}){
      vec3 oak=textureGrad(parquet,p,dx,dy).rgb;
      texel.rgb=kind==${surface.floor}?layFloor(loc,du,dv,oak):terraceFloor(oak,su,sv);
      if(kind==${surface.terrace}&&loc.x>0.){
        vec3 cloth=texel.rgb;
        float fabric=smoothstep(.008,.066,cloth.r-cloth.g*2.5)*(1.-smoothstep(.42,.46,max(abs(uv.x-.5),abs(uv.y-.5))));
        texel.rgb=mix(cloth,(loc.y<0.?vec3(.09,.32,.49):vec3(.33,.1,.51))*cloth.r,fabric);
      }
    }else if(kind==${surface.arena})texel.rgb=pitFloor(loc,du,dv);
    else if(kind==${surface.skirt})texel=textureGrad(basalt,p,dx,dy);
    else if(kind==${surface.prism})texel=textureGrad(lumen,p,dx,dy);
    else if(kind==${surface.barrel})texel=textureGrad(cooper,p,dx,dy);
    else if(kind==${surface.garden})texel=textureGrad(garden,uv,su,sv);
    else if(kind==${surface.bed}){
      vec2 cell=step(vec2(0.),loc);
      texel=textureGrad(biomes,(cell+uv)*.5,su*.5,sv*.5);
    }
    else if(kind>=${surface.ivy}&&kind<=${surface.rope}){
      int slot=kind-${surface.ivy};
      vec2 q=uv;
      if(slot<2)q.x+=.006*sin(clock*1.53+world.x/unit*.031)*(slot==0?q.y:1.-q.y);
      texel=textureGrad(leaves,(vec2(slot%2,slot/2)+clamp(q,.005,.995))*.5,su*.5,sv*.5);
    }
    else if(kind==${surface.badge}||kind==${surface.smuggler}){
      vec4 box=(kind==${surface.badge}?vec4(300.,32.,1448.,1086.):vec4(32.,1200.,1983.,793.))/2048.;
      texel=textureGrad(crest,box.xy+uv*box.zw,su*box.zw,sv*box.zw);
    }
    else if(kind>=${surface.globe}&&kind<=${surface.scroll}){
      vec4 box=kind==${surface.globe}?vec4(.119,0.,.333,.594):
               kind==${surface.pendant}?vec4(.631,.01,.208,.56):
               kind==${surface.frieze}?vec4(.016,.599,.968,.163):vec4(.016,.806,.968,.151);
      texel=textureGrad(orrery,box.xy+box.zw*uv,su*box.zw,sv*box.zw);
    }
    else if(kind>=${surface.desk}&&kind<=${surface.helm}){
      int slot=kind-${surface.desk};
      vec2 q=uv;
      if(slot==1)q.x+=.007*sin(clock*1.26+loc.x*.03)*uv.y;
      q.y=slot>=2?.477+.523*q.y:slot==1?.135+.237*q.y:.477*q.y;
      texel=textureGrad(haven,q*vec2(.5,1.)+vec2(float(slot%2)*.5,0.),su*.5,sv*.5);
      // Reject the neutral, faint fringe in the painted negative spaces.
      if(slot!=0&&texel.b>.24&&texel.b>texel.r*.46&&
          !(slot==1&&uv.y>.56&&texel.r>.81))texel.a=0.;
    }
    else if(reef){
      int slot=kind-${surface.reef};
      vec2 q=uv;
      if(slot>=2)q.x+=.005*sin(clock*1.72+world.x/unit*.035)*(1.-q.y);
      q=clamp(q,.009,.99);
      q=(q+vec2(slot%2,slot/2))*.5;
      texel=textureGrad(reefs,q,su*.5,sv*.5);
    }else if(sea){
      vec2 q=loc/vec2(236.,178.);
      vec2 velocity=vec2(.0046,-.0052)*clock;
      vec3 swell=textureGrad(ocean,q+velocity,du/203.,dv/203.).rgb;
      vec3 breakwater=textureGrad(ocean,q*1.63-velocity*.86,du/124.,dv/124.).rgb;
      texel.rgb=swell*.83+breakwater*.39;
      if(kind==${surface.surf}){
        float foam=(1.-smoothstep(.17,.95,uv.y))*(.66+.34*sin(uv.y*17.+clock*1.4+q.x*22.));
        texel.rgb+=foam*vec3(.23,.94,.87)*(.007+4.25*breakwater.g);
      }
    }else texel=textureGrad(admiralty,p,dx,dy);
  }
  float grain=dot(texel.rgb,vec3(.30,.58,.12));
  float relief=clamp(dFdx(grain)-dFdy(grain),-.065,.065);
  vec3 rgb=vec3(light.x);
  float opacity=light.y;
  bool cutout=kind>=${surface.garden}||reef||sea||kind==${surface.prism}||kind==${surface.barrel};
  if((!painted&&cutout)||(painted&&(kind==${surface.grey}||texel.a<(kind==${surface.garland}?.59:kind>=${surface.desk}&&kind<=${surface.helm}?.92:.45))))discard;

  if(painted){
    vec3 wood=texel.rgb,alloy=metal(wood);
    vec2 zone=smoothstep(vec2(-90.),vec2(90.),loc);
    if(light.y<1.){
      rgb=vec3(0);opacity=min(.87,light.y*1.25);
    }else if(kind==${surface.floor}||kind==${surface.arena}||kind==${surface.terrace})rgb=floorLight(wood,relief);
    else if(kind==${surface.garden}||kind==${surface.bed}){
      rgb=floorLight(wood,relief)*mix(vec3(1.05,1.14,.91),vec3(.89,.79,.84),zone.y);
    }
    else if(sea)rgb=wood;
    else if(kind==${surface.frieze}||kind==${surface.scroll}){
      rgb=wood*vec3(1.09,.98,.91)+vec3(.002,.20,.21)*exp(-abs(uv.y-.938)*32.);
    }
    else if(kind==${surface.fern}||kind==${surface.flowers}||kind==${surface.tuft}||kind==${surface.ivy}){
      float g=dot(wood,vec3(.31,.58,.11));
      vec3 frost=g*vec3(1.35,1.98,2.58)+wood*.15;
      vec3 autumn=g*vec3(1.11,.16,.17)+wood*.11;
      vec3 night=g*vec3(.53,.36,1.24)+vec3(.07,.01,.3)*wood.r;
      rgb=mix(mix(wood,frost,zone.x),mix(autumn,night,zone.x),zone.y)*(.63+.45*(1.-uv.y));
    }
    else if(kind==${surface.shelf})rgb=min(uv.y,1.-uv.y)<.13?alloy*.73:wood*.9;
    else if(kind==${surface.smuggler}||kind==${surface.garland}){
      vec2 pin=uv-vec2(.90,.44);
      if(kind==${surface.garland}){
        float index=clamp(floor((uv.x-.5)*2.99+.5),-1.,1.);
        pin=uv-vec2(.496+index*.338,.76-.107*abs(index));
        pin.y*=.79;
      }
      float core=max(0.,1.-length(pin*vec2(16.,6.)));
      rgb=wood*vec3(.96,.91,.86)+vec3(1.,.51,.083)*core*core*(.84+.07*sin(clock*4.2+loc.x));
    }
    else if(kind>=${surface.planter})rgb=wood*vec3(.87,.86,.92);
    else if(reef){
      float moss=smoothstep(.002,.04,wood.g-wood.b);
      vec3 tint=mix(mix(wood,vec3(1.7,2.4,3.2)*grain,zone.x),
                    mix(vec3(1.25,.25,.23),vec3(.74,.50,1.42),zone.x)*grain,zone.y);
      rgb=mix(wood,tint,moss)*vec3(.71,.81,1.01)*(.54+.53*(1.-uv.y));
    }
    else if(kind==${surface.prism})rgb=wood*.87;
    else if(kind==${surface.barrel})rgb=wood*.79;
    else if(kind==${surface.cap})rgb=wood*.71;
    else if(lantern){
      rgb=wood*vec3(1.13,.97,.85);
      float lamp=smoothstep(.22,.67,wood.r)*(1.-smoothstep(.095,.31,abs(uv.y-.52)));
      lamp*=.94+.06*sin(clock*3.35+loc.x*.18+sin(clock*2.67+loc.y*.21));
      rgb*=1.+lamp*.054*sin(clock*3.7+loc.y*.12+sin(clock*4.9+loc.x));
      if(kind==${surface.amethyst})rgb=mix(rgb,vec3(.59,.22,1.)*wood.r+vec3(.17,.13,.06)*wood.g,lamp);
      if(kind==${surface.tideLamp})rgb=mix(rgb,vec3(.025,.94,.98)*wood.r+vec3(.28,.11,.08)*wood.g,lamp);
    }
    else if(kind==${surface.emblem})rgb=wood*(.48+.55*light.x);
    else if(kind==${surface.brass})rgb=alloy*.68;
    else if(kind==${surface.ring})rgb=alloy*(.53+1.3*smoothstep(.6,.81,light.x));
    else if(kind==${surface.rail})rgb=min(uv.y,1.-uv.y)<.052?alloy*.63:wood*1.9+vec3(.006,.011,.016);
    else if(kind==${surface.skirt})rgb=wood*vec3(.16,.27,.39)*(.32+light.x);
    else if(kind==${surface.tread})rgb=wood*(.68+light.x*2.35)+vec3(.005,.011,.014);
    else{
      float y=min(uv.y,1.-uv.y);
      if(kind==${surface.post}&&(y<.08||(y>.115&&y<.128)))wood=alloy*.53;
      rgb=wood*(.39+light.x*1.03);
    }
  }
  color=vec4(display(rgb),opacity);
}`;

// Keep full 4K mip level zero on every preset. Preserve cutout alpha.
export const assets=["parquet","admiralty","lumen","cooper","marble","biomes","basalt","salon","reefs","ocean",
  "slate","garden","leaves","orrery","crest","haven"];
const cutouts=new Set(["lumen","cooper","reefs","garden","biomes","leaves","orrery","crest","haven"]);
const repeated=new Set(["parquet","marble","slate","basalt","ocean"]);
async function encode(worker,bitmap,signal,cutout){
  let abort;
  try{
    return await new Promise((resolve,reject)=>{
      abort=()=>reject(signal.reason);
      signal.addEventListener("abort",abort,{once:true});
      worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);
      worker.onerror=()=>reject(Error("Model Map compression worker failed"));
      worker.postMessage({bitmap,cutout},[bitmap]);
    });
  }finally{signal.removeEventListener("abort",abort)}
}
export async function uploadMaterials(gl,program,signal){
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)throw Error("4K textures unavailable");
  const bptc=gl.getExtension("EXT_texture_compression_bptc");
  const af=gl.getExtension("EXT_texture_filter_anisotropic");
  const anisotropy=af?Math.min(8,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  let worker;
  if(bptc&&typeof OffscreenCanvas!=="undefined"&&typeof Worker!=="undefined"){
    try{worker=new Worker(new URL("./model-compress.js",import.meta.url),{type:"module"})}
    catch{/* Native sRGB upload remains available. */}
  }
  signal.onabort=()=>worker?.terminate();
  try{
    // Fetch compressed bytes together, decode only one 4K bitmap at a time.
    const files=await Promise.all(assets.map(async name=>{
      const response=await fetch(new URL("../img/model-map/"+name+".webp",import.meta.url),{signal});
      if(!response.ok)throw Error("Missing "+name);
      return response.blob();
    }));
    for(const [i,name] of assets.entries()){
      const blob=files[i];
      let bitmap=await createImageBitmap(blob,{premultiplyAlpha:"none"});
      if(bitmap.width!==4096||bitmap.height!==4096){
        bitmap.close();throw Error("Expected 4096 x 4096 for "+name);
      }
      let packed;
      if(signal.aborted){bitmap.close();return}
      if(worker){
        try{packed=await encode(worker,bitmap,signal,cutouts.has(name))}
        catch{
          worker.terminate();worker=null;bitmap.close();
          if(signal.aborted)return;
          bitmap=await createImageBitmap(blob);
        }
      }
      if(signal.aborted){bitmap.close();return}
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      if(packed){
        for(const [j,{d,start,stride}] of packed.levels.entries()){
          gl.compressedTexImage2D(gl.TEXTURE_2D,j,bptc.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT,d,d,0,
            packed.data.subarray(start,start+stride));
        }
      }else{
        gl.texStorage2D(gl.TEXTURE_2D,13,gl.SRGB8_ALPHA8,4096,4096);
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      bitmap.close();
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,wrap,repeated.has(name)?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,anisotropy);
      gl.uniform1i(gl.getUniformLocation(program,name),i);
      gl.activeTexture(gl.TEXTURE0);
      if(gl.getError()!==gl.NO_ERROR)throw Error("GPU upload failed for "+name);
    }
  }finally{worker?.terminate();signal.onabort=null}
}
