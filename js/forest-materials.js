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
uniform sampler2D soil,grain,roots;
uniform highp sampler2DArray plants;
uniform vec4 beacons[8];
float heightAt(vec2 tc){
  return dot(texture(soil,tc).rgb,vec3(.21,.71,.08));
}
vec3 skyKey(Surface m,vec3 v,float sun){
  vec3 light=indirect(m,v)*vec3(.13,.19,.19);
  light+=direct(m,v,normalize(vec3(-.73,-.48,1.)),vec3(2.29,2.12,1.59))*(.08+.92*sun);
  light+=direct(m,v,normalize(vec3(.44,.77,.34)),vec3(.26,.45,.48));
  light+=direct(m,v,normalize(vec3(-.76,.62,.08)),vec3(.18,.31,.38));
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
    color=leaf.rgb*base;
    normal=normalize(vec3(N.x,.55,.64+uv.y*.7));
    ao=mix(.42,1.,smoothstep(0.,.49,uv.y));
    rough=.89;
    if(kind<=38){
      float green=smoothstep(.0,.13,leaf.g-leaf.r);
      color*=mix(vec3(1.05,.97,.86),vec3(.84,1.09,1.15),green);
      // Only the turquoise caps emit light. Stems and surrounding leaves
      // retain their shaded side under the trees.
      if(kind==37){
        float cap=smoothstep(.31,.74,leaf.b)*smoothstep(.10,.39,leaf.g-leaf.r);
        emit=vec3(.024,1.14,.91)*cap*(.94+.14*sin(time*1.72+pos.x*.016));
      }
    }
  }else if(kind==25){
    vec4 fleck=texture(grain,pos.xy/230.);
    vec2 d=1./vec2(textureSize(soil,0));
    vec2 worn=uv+d*(fleck.rg-.5)*1.12;
    vec4 tile=texture(soil,worn);
    if(tile.a<.5)discard;
    vec2 slope=vec2(heightAt(worn-vec2(d.x,0.))-heightAt(worn+vec2(d.x,0.)),
                    heightAt(worn-vec2(0.,d.y))-heightAt(worn+vec2(0.,d.y)));
    vec4 drift=texture(grain,pos.xy/1130.);
    vec4 grit=texture(grain,pos.xy/93.);
    float wet=drift.a*.67+fleck.a*.33;
    float path=1.-smoothstep(.018,.075,tile.g-tile.r);
    float luma=dot(tile.rgb,vec3(.21,.71,.08));
    float joint=1.-smoothstep(.08,.215,luma);
    float rim=smoothstep(.036,.16,length(slope))*path;
    normal=normalize(vec3(slope*3.25+(fleck.rg-.5)*.39+(grit.rg-.5)*.16,1.));
    color=tile.rgb*(.47+.53*fleck.b+.36*(drift.a-.5)+.19*grit.b)*vec3(1.05,1.,.89);
    // Let moss advance along the recessed joints first, with intermittent
    // rough highlights on the upper lip of each cobblestone.
    float patina=smoothstep(.63,.78,wet+.24*joint+.27*(grit.a-.44));
    color=mix(color,vec3(.32,.44,.099)*fleck.b,patina*max(joint,1.-path)*.86);
    float chip=smoothstep(.025,.16,-dot(slope,vec2(.73,.48)));
    color+=vec3(.29,.23,.16)*rim*(.19+.81*chip)*smoothstep(.29,.72,grit.a);
    rough=mix(.88,.52,path*wet);
    ao=(.49+.32*fleck.b)*mix(.58,1.,path)*(1.-.46*joint);
  }else if(kind==26){
    normal=normalize(normal*.36+vec3(0.,.56,.86));
    color*=vec3(.91,1.06,.88);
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
      color*=vec3(.83,.79,.69)*(.71+.36*veins.b+.28*(grit.a-.45));
      vec3 lichen=mix(vec3(.055,.122,.061),vec3(.39,.54,.117),smoothstep(.36,.88,lush));
      color=mix(color,lichen,verdigris);
      ao=(.58+.42*veins.b)*mix(.53,1.,smoothstep(0.,56.,pos.z)+rim*foot);
      rough=.53+.23*grit.a;
    }
    normal=normalize(normal+(tangent*bump.x+bitangent*bump.y)*(metal>.5?.14:.51));
  }
  vec2 ground=pos.xy-vec2(0.,rise*pos.z);
  vec2 st=(ground-extent.xy)/extent.zw*.5+.5;
  if(kind<30){
    ao*=roomAO(ground);
    float shadeRoot=texture(roots,ground/(2.*extent.xy)).r;
    ao*=1.-.72*shadeRoot;
    color*=mix(vec3(1.),vec3(.51,.68,.38),shadeRoot);
  }
  Surface m=Surface(decodeSRGB(color),normal,rough,metal,ao);
  float daylight=kind==25?mix(textureLod(shipLight,st,1.3).g,textureLod(shipLight,st,3.1).g,.56):shade(pos+N*1.5);
  // Diffuse sky transmitted through leaf clusters softens self-shadowing
  // from the solid hull without brightening the ground beneath them.
  if(kind>=30&&kind<=38)daylight=.35+.65*daylight;
  vec3 light=skyKey(m,eye,daylight);
  light+=nearby(m,eye,ao,3.04)*vec3(1.08,.94,.71)+shotLight(m,eye,pos.xy);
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
