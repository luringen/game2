import {worldHeader} from "./quay-shaders.js";
import {pbr} from "./pbr-shading.js";
import {contactLight} from "./ship-shaders.js";

// Tileable mineral veins and a worn, striated slate normal map. Bake the
// gradients once. RG = tangent normal, B = cavity, A = wet moss coverage.
export function slateMap(n=512){
  let seed=883;
  const noise=Float32Array.from({length:256*256},()=> (seed=seed*16807%2147483647)/2147483647);
  const smooth=t=>t*t*(3-2*t);
  function wave(x,y,m){
    const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
    const i=a&m,j=(a+1)&m,k=(b&m)*256,l=((b+1)&m)*256;
    return (noise[k+i]*(1-u)+noise[k+j]*u)*(1-v)+(noise[l+i]*(1-u)+noise[l+j]*u)*v;
  }
  const height=new Float32Array(n*n),data=new Uint8ClampedArray(n*n*4);
  for(let i=0;i<height.length;i++){
    const x=(i%n)/n,y=Math.floor(i/n)/n;
    let a=0;
    for(let size=8;size<=256;size*=2)a+=(wave(x*size,y*size,size-1)-.5)*Math.sqrt(9/size);
    const band=wave(x*16+a*.6,y*16+x*16+a*.29,15);
    const crack=Math.abs(band-.46),pit=Math.max(0,1-crack*29);
    height[i]=a*.41+band*.52-pit*.072;
    data[4*i+2]=190+a*42-pit*96;
    data[4*i+3]=130+a*133;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x;
    const dx=height[y*n+(x+n-1)%n]-height[y*n+(x+1)%n];
    const dy=height[((y+n-1)%n)*n+x]-height[((y+1)%n)*n+x];
    data[4*i]=128+dx*480;data[4*i+1]=128+dy*480;
  }
  return new Uint8Array(data.buffer);
}

// Same orthographic vertex/depth convention, GGX, IBL, lamp shadow cubes,
// projectile lighting and soft HDR resolve as the cabin. Only the surface
// recipe and the outdoor key/fill balance differ.
export const forestFragment=worldHeader+pbr+contactLight+`
uniform sampler2D soil,grain;
uniform highp sampler2DArray plants;
uniform vec4 beacons[8];
float heightAt(vec2 tc){
  return dot(texture(soil,tc).rgb,vec3(.21,.71,.08));
}
vec3 skyKey(Surface m,vec3 v,float sun){
  vec3 light=indirect(m,v)*vec3(.32,.44,.60);
  light+=direct(m,v,normalize(vec3(-.73,-.48,1.)),vec3(2.18,2.71,2.96))*(.16+.84*sun);
  light+=direct(m,v,normalize(vec3(.44,.77,.34)),vec3(.61,.97,1.09));
  light+=direct(m,v,normalize(vec3(-.76,.62,.08)),vec3(.39,.60,.77));
  return light*m.ao;
}
void main(){
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 normal=normalize(N),color=base;
  float ao=1.,rough=.72,metal=0.;
  vec3 emit=vec3(0.);
  if(kind>=30){
    vec4 leaf=texture(plants,vec3(uv.x,1.-uv.y,float(kind-30)));
    if(leaf.a<.42)discard;
    color=leaf.rgb*vec3(1.05,1.19,1.11);
    normal=normalize(vec3((uv.x-.5)*.8,.57,.79));
    ao=mix(.66,1.,smoothstep(0.,.26,uv.y));
    if(kind==36||kind==34||kind==35)emit=color*color*.29;
  }else if(kind==25){
    vec4 tile=texture(soil,uv);
    if(tile.a<.5)discard;
    vec2 d=1./vec2(textureSize(soil,0));
    vec2 slope=vec2(heightAt(uv-vec2(d.x,0.))-heightAt(uv+vec2(d.x,0.)),
                    heightAt(uv-vec2(0.,d.y))-heightAt(uv+vec2(0.,d.y)));
    vec4 fleck=texture(grain,pos.xy/380.);
    float wet=texture(grain,pos.xy/948.).a;
    normal=normalize(vec3(slope*1.35+(fleck.rg-.5)*.21,1.));
    float path=1.-smoothstep(-.045,.04,tile.g-tile.b);
    color=tile.rgb*(.82+.22*fleck.b+.19*(wet-.48))*vec3(1.,1.02,.92);
    float tufts=(1.-path)*smoothstep(.51,.83,wet*.61+fleck.a*.39);
    color=mix(color,vec3(.29,.47,.29)*(.44+.58*fleck.b),tufts*.67);
    rough=mix(.84,.46,path*wet);
    ao=.84+.16*fleck.b;
  }else if(kind==26){
    normal=normalize(normal*.36+vec3(0.,.56,.86));
    color*=vec3(1.,1.24,1.07);
  }else if(kind==3||kind==24||kind==27){
    float pulse=.94+.06*sin(5.*time+pos.x*.05);
    vec3 glyph=kind==27?vec3(.62,.094,1.63):vec3(.038,1.52,1.33);
    emit=(kind==3?vec3(12.,4.7,.78):glyph*(.65+.76*abs(N.x)))*pulse;
  }else{
    // Project in world space so the grain continues around joined faces.
    vec3 n=abs(normal);
    vec2 p=n.z>.64?pos.xy:n.x>n.y?vec2(pos.y,-pos.z):vec2(pos.x,-pos.z);
    vec3 tangent=n.z<=.64&&n.x>n.y?vec3(0,1,0):vec3(1,0,0);
    vec3 bitangent=normalize(cross(normal,tangent));
    tangent=cross(bitangent,normal);
    vec4 veins=texture(grain,p/470.);
    vec4 grit=texture(grain,p/151.);
    float lush=.67*veins.a+.33*grit.a;
    vec2 bump=veins.rg-.5+.47*(grit.rg-.5);
    float verdigris=0.;
    if(kind==1){
      metal=.81;rough=.32;
    }else if(kind==2){
      rough=.83;
    }else{
      float rim=clamp(normal.z,0.,1.);
      float foot=1.-smoothstep(0.,45.,pos.z);
      float cover=kind==22?.87:kind==21?.54:.16;
      verdigris=smoothstep(.49,.82,lush+.45*cover+.16*rim+.17*foot-.29);
      if(kind==22)verdigris=max(verdigris,.56);
      color*=.74+.36*veins.b+.24*(grit.a-.45);
      vec3 lichen=mix(vec3(.094,.273,.221),vec3(.52,.674,.29),smoothstep(.26,.86,lush));
      color=mix(color,lichen,verdigris);
      ao=(.58+.42*veins.b)*mix(.53,1.,smoothstep(0.,56.,pos.z)+rim*foot);
      rough=.53+.23*grit.a;
    }
    normal=normalize(normal+(tangent*bump.x+bitangent*bump.y)*(metal>.5?.14:.51));
  }
  vec2 ground=pos.xy-vec2(0.,rise*pos.z);
  vec2 st=(ground-extent.xy)/extent.zw*.5+.5;
  if(kind<30)ao*=roomAO(ground);
  Surface m=Surface(decodeSRGB(color),normal,rough,metal,ao);
  float daylight=kind==25?mix(textureLod(shipLight,st,1.3).g,textureLod(shipLight,st,3.1).g,.56):shade(pos+N*1.5);
  vec3 light=skyKey(m,eye,daylight);
  light+=nearby(m,eye,ao,2.43)+shotLight(m,eye,pos.xy);
  for(int i=0;i<8;i++){
    vec3 delta=beacons[i].xyz-pos;
    float r2=dot(delta,delta);
    if(r2>80000.)continue;
    float f=1.-r2/80000.;
    vec3 hue=beacons[i].w>0.?vec3(.021,.87,.96):vec3(.47,.12,1.);
    light+=direct(m,eye,normalize(delta),hue*(f*f*78000./(r2+3500.)));
  }
  outColor=finishPBR(light+emit);
}`;
