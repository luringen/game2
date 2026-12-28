import {crate,emerald,cedars,basalt,coastalFern,spire,arch,palmRidge,cascade,falls,keeper,awning,rootSpur,sailLayer,leaves,
  palm,vinePalm,anchorPlate,fanPalm,curtainPalm,capstone,inset,pendant} from "./forest-groves.js";
import {coastPaint} from "./coast-paint.js";
import {worldHeader} from "./quay-shaders.js";
import {pbr} from "./pbr-shading.js";
import {contactLight} from "./ship-shaders.js";
import {drop,openSea} from "./forest-court.js";
import {RISE} from "./quay-geometry.js";
import {jadeFloor} from "./jade-floor.js";
import {tidalSurface} from "./tidal-surface.js";
import {gateMaterials as gate,southLean,southRise} from "./harbor-shrines.js";
import {deckCargo,skiffCargo} from "./watch-dock.js";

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

// Keep both shader stages aligned with the plant array when adding artwork.
const groveKinds=`
bool onSpur(int k){return k==${30+spire}||k==${31+spire};}
bool isCedar(int k){return ${cedars.map(i=>"k=="+(30+i)).join("||")}||onSpur(k);}
bool isCliff(int k){return k>=${30+basalt}&&k<${30+coastalFern};}
bool isShoreFern(int k){return k==${30+coastalFern}||k==${31+coastalFern};}
bool isFall(int k){return k==${30+cascade}||k==${30+falls};}
bool isHeadland(int k){return k==${30+arch}||k==${30+palmRidge};}
`;

// The same pitch and depth convention as the quay. Keep the lower trunk
// and the flagpole fixed, bending the crown and the loose end of the cloth.
export const forestVertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec3 color;
layout(location=4) in vec2 surface;
layout(location=5) in vec4 root;
layout(location=6) in vec4 shape;
layout(location=7) in vec4 tint;
layout(location=8) in float elevation;
uniform vec4 gateBed;
out float footing;
uniform vec4 view;
uniform vec3 court;
uniform float time;
uniform bool instanced;
uniform vec4 gatePose[4],tide;
uniform vec4 gallery[${leaves.length}];
flat out vec4 panel;
flat out vec2 tideState;
out vec3 pos,N,base;
out vec2 uv;
flat out int kind;
${groveKinds}
void main(){
  const float rise=${RISE};
  tideState=vec2(0.);
  panel=vec4(0.);
  footing=0.;
  if(instanced){
    float u=float(gl_VertexID%7)/6.,v=float(gl_VertexID/7)*.25;
    uv=vec2(shape.z<0.?1.-u:u,v);
    kind=int(root.w);
    panel=gallery[kind-30];
    float a=shape.w,co=cos(a),si=sin(a);
    float arc=tint.w>.5?.09:.042;
    float d=shape.y*(arc*(sin(3.141593*u)-.64)-.12*v);
    float x=shape.x*(u-.5);
    pos=root.xyz+vec3(co*x-si*d,si*x+co*d,shape.y*v);
    N=vec3((u-.5)*1.12-si,.57,.64+v*.7);
    base=tint.rgb;
    float phase=root.x*.013+root.y*.006;
    float wind=time*1.14+phase;
    if(tint.w>2.5){
      // Curve the relief in depth while keeping the painted silhouette
      // registered to the camera. Root tips reach forward over the ledge.
      bool cedar=tint.w<3.5;
      float shoulder=sin(u*3.141593);
      float lift=cedar?.91*v+.047*shoulder:.59*smoothstep(-.17,.79,v)+.09*shoulder;
      if(onSpur(kind))lift=v*(1.17-.19*v)+.051*shoulder*smoothstep(.04,.26,v)
        -.037*(1.-smoothstep(0.,.16,v));
      pos=root.xyz+vec3(x,shape.y*(rise*lift-v),shape.y*lift);
      N=vec3((u-.5)*.88,.96-.61*v,.37+v);
      if(cedar){
        float bend=smoothstep(isHeadland(kind)?.69:onSpur(kind)?.54:.35,1.,v);
        pos.x+=shape.y*bend*.009*(sin(wind)+.32*sin(time*1.91+phase+4.*u+v*3.));
        pos.z+=shape.y*bend*.004*cos(6.*u+wind*1.2);
      }
    }else if(tint.w>.5){
      float weight=v*v;
      float sway=sin(wind)+.32*sin(time*1.91+phase+4.*u+v*3.);
      pos.x+=shape.y*weight*.049*sway;
      pos.z+=weight*(2.5*sin(2.4*u+wind*1.45)+1.2*sin(8.*u-wind));
    }else if(kind==${30+palm}||kind==${30+vinePalm}||kind==${30+curtainPalm}){
      float tip=(1.-v)*(1.-v);
      pos.x+=shape.x*.019*tip*sin(wind+u*2.7);
      pos.z+=shape.y*.011*tip*cos(wind*1.35+u*3.);
    }else if(kind==${30+anchorPlate}){
      pos=root.xyz+vec3(x,0.,shape.y*v);
      N=vec3(0.,1.,.04);
    }else if(kind==${30+pendant}){
      // The glass bows out from the fixed scroll. The hook is rigid.
      float bow=sin(u*3.141593)*(.2+.8*(1.-smoothstep(.42,.7,v)));
      pos=root.xyz+vec3(x,shape.x*.13*bow,shape.y*v);
      N=vec3((u-.5)*1.15,1.,.28);
    }else if(kind==46||kind==47){
      // Fix the crown of the ivy to the coping, leaving only the tips free.
      float tip=1.-v;
      pos.y+=shape.y*(.035+.13*tip*tip);
      pos.x+=shape.x*(kind==46?.037:.012)*tip*tip*sin(wind+u*2.7);
      N=vec3((u-.5)*.81,.93,.12+.53*v);
    }else if(kind==40){
      float freeEdge=smoothstep(.20,.96,uv.x)*(1.-smoothstep(.72,.93,v));
      vec2 bank=abs(root.xy-court.xy)/court.z;
      if(bank.x>340.&&bank.y>397.){
        wind=.83*wind+.2*sin(time*.78+phase);
        freeEdge*=.72+.16*sin(time*.85+phase);
      }
      float ripple=sin(wind*1.92-uv.x*6.+v*1.5)+.28*sin(wind*3.1-uv.x*11.);
      pos.y+=freeEdge*8.*ripple;
      pos.z+=freeEdge*4.5*sin(2.*wind-uv.x*5.);
      N.y+=freeEdge*ripple*.48;
      base*=1.+freeEdge*ripple*.13;
    }
  }else{
    // Animate and texture each structure in its original local frame.
    // Restore world coordinates before depth, lights and shadows.
    footing=-elevation*(${drop}.0/127.)*court.z;
    pos=position-vec3(0.,rise*footing,footing);
    N=normal;kind=int(surface.x);uv=st;base=color;
    if(kind==${30+capstone}||kind==${30+inset}){
      panel=gallery[kind-30];
    }else if(abs(surface.y)==1.){
      vec4 gate=gatePose[gl_InstanceID];
      footing=gateBed[gl_InstanceID];
      mat2 turn=mat2(gate.zw,-gate.w,gate.z);
      float t=time+float(gl_InstanceID)*1.79;
      float power=tide[gl_InstanceID];
      tideState=vec2(t,power);
      if(kind==${gate.water}){
        float weight=max(0.,1.-dot(st,st));
        pos.y+=weight*(3.4*sin(t*1.8+st.y*6.+st.x*4.)-11.*power)*base.r;
      }else if(kind==${gate.spray}){
        float age=fract(st.x+t*.37);
        pos.z+=age*117.;
        pos.y+=age*27.+13.*sin(st.x*14.+t);
        pos.x*=1.-power*.66;
        base*=sin(age*3.14159265);
      }
      if(surface.y<0.&&gate.z<-.99){
        pos.y-=pos.z*${southLean};
        pos.z*=${southRise};
        N.z=(N.z+N.y*${southLean})/${southRise};
      }
      pos.xy=gate.xy+turn*pos.xy;
      N.xy=turn*N.xy;
    }else if(kind==26){
      float phase=time*1.52+pos.x*.014+pos.y*.009;
      float tip=smoothstep(2.,21.,pos.z);
      pos.x+=tip*2.16*sin(phase);
      N.x+=tip*.09*cos(phase);
    }else if(surface.y>1.){
      float free=smoothstep(5.,41.,surface.y-pos.z/court.z);
      float phase=time*1.24-pos.x*.023+pos.z*.013;
      float ripple=sin(phase)+.31*sin(1.83*phase+pos.x*.013);
      pos.y+=6.2*free*ripple;
      pos.x+=2.7*free*sin(.88*phase);
      pos.z+=1.67*free*cos(phase);
      N.x+=free*.13*cos(phase);
    }
    pos+=vec3(0.,rise*footing,footing);
  }
  vec2 ground=pos.xy-vec2(0.,pos.z*rise);
  gl_Position=vec4((ground-view.xy)/view.zw*vec2(2.,-2.)+vec2(-1.,1.),
                  -((pos.y-view.y)*rise+pos.z)/max(5000.,view.w+1500.),1.);
}`;

// Same orthographic vertex/depth convention, GGX, IBL, lamp shadow cubes,
// projectile lighting and soft HDR resolve as the cabin. Only the surface
// recipe and the outdoor key/fill balance differ.
export const forestFragment=worldHeader+`
#define CAMPAIGN
uniform ivec4 courtLamps;
uniform bool maelstrom;
`+pbr+contactLight+`
uniform sampler2D soil,grain,roots,glowCells;
uniform highp sampler2DArray plants;
flat in vec4 panel;
uniform vec4 beacons[8];
uniform bool beaconVisible;
uniform vec4 flashHeight;
in float footing;
${coastPaint}
${jadeFloor}
${tidalSurface}
${groveKinds}
// Shots and ground FX already use projected chart XY. Reconstruct the
// physical emitter on that ray before measuring light falloff across the three terraces.
vec3 courtFlash(Surface m,vec3 eye){
  vec3 light=vec3(0.);
  for(int j=0;j<4;j++){
    if(flash[j].w<.5)break;
    float z=flashHeight[j];
    vec3 delta=vec3(flash[j].xy+vec2(0.,rise*z),z)-pos;
    float f=max(0.,1.-length(delta)/flash[j].z);
    if(f>0.)light+=direct(m,eye,normalize(vec3(delta.xy,max(1.,delta.z+35.))),decodeSRGB(flashColor[j]/255.)*3.6*f*f);
  }
  return light;
}
vec3 skyKey(Surface m,vec3 v,float sun){
  vec3 light=indirect(m,v)*vec3(.16,.18,.145);
  light+=direct(m,v,normalize(vec3(-.73,-.48,1.)),vec3(2.37,2.15,1.85))*(.08+.92*sun);
  light+=direct(m,v,normalize(vec3(.44,.77,.34)),vec3(.34,.398,.395));
  light+=direct(m,v,normalize(vec3(-.76,.62,.08)),vec3(.22,.28,.29));
  return light*m.ao;
}

// The cloud shadow in Maelstrom Reach ends on the rocky rim. Chart XY
// follows the stairs and terraces independently of camera position and zoom.
float reachSun(vec2 ground){
  vec2 q=abs(ground-court.xy)/court.z;
  vec2 rim=max(q-vec2(86.,60.),0.)/vec2(105.,68.);
  return smoothstep(1.,2.2,dot(rim,rim));
}

// Extra sky irradiance on exposed surfaces. Keep contact shadows and the
// local colour of lanterns, portal light, spell flashes and emission.
vec3 reachSky(Surface m,vec3 sky,float daylight,float grassCover,float basalt){
  vec3 gain;
  if(kind==25){
    gain=mix(vec3(.57,1.42,3.04),vec3(.45,1.66,1.37),grassCover);
  }else{
    float leaf=smoothstep(.002,.047,m.color.g-max(m.color.r,m.color.b));
    vec3 fill=mix(vec3(.51,.68,.94),vec3(.68,1.04,.71),leaf);
    gain=mix(fill,vec3(.82,1.22,2.35),basalt);
    gain=mix(gain,vec3(.82,.66,.37),m.metal);
  }
  float bounce=(.08+.13*max(0.,m.n.z))*(1.-m.metal);
  return sky*gain*(.88+.12*daylight)+m.color*m.ao*bounce;
}

// The contact map includes offshore rows beyond the playable ground.
vec2 rootContact(vec2 ground){
  return texture(roots,ground/(court.z*vec2(textureSize(roots,0)))).rg;
}

// The wake follows actual hull and reef contours. The two water samples
// travel in different directions. Only the broken crests reflect lanterns.
vec4 surf(float contact){
  vec2 bed=pos.xy-vec2(0.,rise*pos.z);
  vec2 q=bed/court.z;
  vec2 flow=vec2(1.03,-.28)*time;
  vec2 shear=vec2(1.7*sin(q.y*.11+time*.33),.82*sin(q.x*.096+time*.27));
  vec2 st=(q+flow+shear)/vec2(158.,96.);
  vec4 swell=wearAt(seaID,st);
  vec2 offset=reliefAt(swell)*1.12;
  vec3 waves=dye(seaID,st+.012*offset);
  vec3 chop=dye(seaID,(q-flow*.77+offset-shear)/vec2(-81.,57.));
  float peak=.71*waves.g+.48*chop.g;
  // Long petrol troughs, short wind ripples. The waterline is baked from
  // the real contours of rocks and hulls in chart units, even on terraces.
  vec3 sea=mix(vec3(.0003,.0036,.0042),vec3(.0006,.012,.014),smoothstep(.12,.48,peak));
  sea+=decodeSRGB(waves*.61+chop*.39)*vec3(.054,.087,.088);
  vec2 chart=q-court.xy/court.z;
  if(maelstrom){
    // Windward crests catch the open sky between the northern ships.
    // The breakers and amber reflections are added separately below.
    sea*=vec3(.84,1.65,3.8);
    float crest=smoothstep(.15,.55,peak+.16*offset.y);
    vec2 gap=(chart-vec2(offset.x*10.,-515.))/vec2(95.,99.);
    float silver=max(0.,1.-dot(gap,gap));
    sea+=vec3(.01,.064,.13)*crest*crest;
    sea+=silver*silver*(vec3(.001,.022,.064)+vec3(.58,.91,1.15)*crest*crest*crest);
  }
  if(contact>.015){
    float distanceToReef=(1.-contact)*(255./8.);
    float surge=sin(time*1.14+q.x*.26+q.y*.31+1.9*peak);
    float depth=distanceToReef+1.1*surge-6.*(peak-.26);
    float shoal=1.-smoothstep(-2.,30.,depth);
    sea+=vec3(.0005,.013,.015)*shoal*(.26+2.42*peak);
    // Refract the painted foam into two different swells. Only crests
    // fold over into light foam, letting the aquamarine show through.
    vec2 eddy=offset*1.4+.66*shear;
    // Slender, moving ridges of refracted light inside the breaking foam.
    vec2 lens=(q+.75*eddy)*vec2(.76,1.03);
    float caustic=sin(lens.x+.43*time)+sin(lens.y-.58*time)
      +.7*sin(lens.x-lens.y+.32*time);
    float thread=1.-smoothstep(.01,.29,abs(caustic));
    sea+=vec3(.002,.034,.039)*thread*shoal*shoal*(.33+1.9*peak);
    float lace=trimAt(foamID,(q-flow*.59+eddy)/vec2(52.,39.)).g;
    float backwash=trimAt(foamID,(q+flow*1.13-eddy)/vec2(-71.,52.)).g;
    float water=distanceToReef+2.2*(peak-.25)+.85*(lace-.45);
    float crest=1.-smoothstep(.15,2.25,abs(water-1.42-.86*surge));
    float inner=1.-smoothstep(.3,10.8,depth);
    float web=smoothstep(.22,.74,lace+.39*backwash);
    float wash=smoothstep(.28,.78,backwash+.57*peak);
    sea+=vec3(.003,.048,.056)*inner*(.65+.37*surge+.72*web);
    sea+=vec3(.001,.027,.031)*wash*shoal*shoal;
    float foam=crest*(.21+.53*web)+inner*web*.49+wash*shoal*peak*.43;
    sea=mix(sea,vec3(.13,.49,.50),min(.93,foam*(.25+foam)));
  }
  // Fragment the sky streaks and lantern reflections with the same moving
  // normals as the surface. The warm glints stay in world space.
  float facet=.76*waves.g+.46*chop.g+.22*offset.y;
  float glint=smoothstep(.235,.455,facet);
  float shift=offset.x*6.+sin(q.y*2.3+time)*1.5;
  vec2 berth=maelstrom?vec2(392.,417.):vec2(606.,554.);
  vec2 beam=(abs(chart)-vec2(berth.x+shift,berth.y))/vec2(23.,68.);
  float sky=max(0.,1.-dot(beam,beam));
  sea+=vec3(1.63,.74,.18)*sky*sky*(.001+glint*glint*glint*glint);
  if(glint>0.&&contact>.015){
    uvec4 ids=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
    for(int j=0;j<4;j++){
      int i=int(ids[j])-1;if(i<0)break;
      vec2 d=(pos.xy-lights[i].xy)/court.z;
      d.x+=shift;
      float falloff=max(0.,1.-dot(d*d,vec2(.0036,.00025)));
      sea+=vec3(1.47,.66,.136)*falloff*falloff*glint;
    }
  }
  vec2 margin=.5-abs(uv-.5)+${openSea}.*court.z/(2.*extent.xy);
  float edge=min(margin.x,margin.y);
  return vec4(encodeLight(sea),smoothstep(.0,.015,edge));
}

void main(){
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 normal=normalize(N),color=base;
  vec3 local=pos-vec3(0.,rise*footing,footing);
  float ao=1.,rough=.72,metal=0.,lampGain=1.,basaltMask=0.,grassCover=0.;
  vec3 emit=vec3(0.);
  if(kind==${gate.water}){
    outColor=finishPBR(gateWater(uv,tideState.x,tideState.y));
    return;
  }else if(kind==${gate.spray}){
    if(base.g<.08)discard;
    outColor=finishPBR(base*(.69+tideState.y));
    return;
  }else if(kind==${gate.pool}){
    tideBasin(uv,tideState.x,tideState.y,color,emit,metal,rough,normal);
  }else if(kind==${gate.bronze}||kind==${gate.stone}||kind==${gate.glass}){
    if(dot(normal,eye)<0.)normal=-normal;
    vec2 p=abs(normal.z)>.65?pos.xy:vec2(abs(normal.x)>.7?pos.y:pos.x,-pos.z);
    bool bronze=kind==${gate.bronze};
    vec2 sampleUV=p/(bronze?142.:303.);
    vec4 wear=wearAt(bronze?brassID:wallID,sampleUV);
    vec4 veins=texture(grain,p/127.);
    vec3 surface=bronze?trimAt(brassID,sampleUV):dye(wallID,sampleUV);
    color*=bronze?.56+.62*surface.r:.41+2.06*surface.g;
    normal=normalize(normal+vec3(reliefAt(wear),0.)*.47);
    rough=wear.b;ao=wear.a;
    if(bronze){
      metal=.65;
      color=mix(color,vec3(.16,.29,.26),.45*smoothstep(.59,.87,veins.a));
      emit=color*vec3(.125,.098,.064);
    }else if(kind==${gate.glass}){
      emit=vec3(.015,.72,.69)*(.71+.12*sin(tideState.x*1.34)+tideState.y);
    }else{
      color=mix(color,surface*1.38,.54)*(.92+.26*(veins.a-.4));
      color=mix(color,vec3(.18,.28,.13),.77*smoothstep(.55,.84,veins.a)*max(0.,normal.z));
      lampGain=.68;
    }
  }else if(kind>=30){
    bool cedar=isCedar(kind);
    vec2 sampleUV=panel.xy+vec2(uv.x,1.-uv.y)*panel.z;
    vec4 leaf=texture(plants,vec3(sampleUV,panel.w),(cedar||isCliff(kind)||isShoreFern(kind)||isHeadland(kind))?-.32:-.12);
    // Take derivatives across the complete quad before rejecting the
    // transparent texels. The same gradient supplies relief on every prop.
    float value=dot(leaf.rgb,vec3(.26,.64,.1));
    vec2 gradient=vec2(-dFdx(value),dFdy(value));
    if(leaf.a<.42)discard;
    bool spur=onSpur(kind);
    color=leaf.rgb*base;
    // The painted cliffs share their cutouts with foliage and waterfalls.
    // Isolate the neutral stone before lighting so the greens stay distinct.
    if(isCliff(kind)||isHeadland(kind)||isFall(kind)||spur||kind==${30+rootSpur}){
      float chroma=max(max(leaf.r,leaf.g),leaf.b)-min(min(leaf.r,leaf.g),leaf.b);
      basaltMask=1.-smoothstep(.035,.16,chroma);
    }
    ao=mix(.42,1.,smoothstep(0.,.49,uv.y));
    rough=.89;
    if(isFall(kind)||isHeadland(kind)||kind==${30+keeper}||kind==${30+awning}||kind==${30+rootSpur}){
      vec2 ridge=clamp(gradient,vec2(-.18),vec2(.18));
      normal=normalize(normal+vec3(ridge.x,0.,ridge.y)*1.23);
      float ledge=smoothstep(.04,.44,value);
      ao=(.67+.33*ledge)*(.74+.26*smoothstep(.015,.39,uv.y));
      rough=.83-.13*ledge;
      lampGain=.72;
      emit=decodeSRGB(color)*(.09+.08*ledge);
      if((isFall(kind)||kind==${30+arch})&&uv.y<.21){
        // Reflect the wash only on the irregular lower silhouette. Probe
        // down within this atlas cell, never across to the next painting.
        float reach=.026+.011*sin(1.43*time+pos.x*.056);
        vec2 below=panel.xy+vec2(uv.x,min(1.,1.-uv.y+reach))*panel.z;
        float rim=1.-textureLod(plants,vec3(below,panel.w),2.).a;
        float wet=(1.-smoothstep(.0,.21,uv.y))*(.17+.83*rim);
        emit+=vec3(.008,.21,.23)*wet*(.75+.25*ledge);
        rough-=wet*.27;
      }
      if(isFall(kind)){
        // Moving ribbons in the painted whitewater only. Keep the rock,
        // foliage and the alpha boundary still, including at the waterline.
        float water=smoothstep(.04,.17,leaf.b-leaf.r+.09*value)*smoothstep(.28,.65,value);
        basaltMask*=1.-water;
        float phase=uv.y*46.+time*5.6+pos.x*.026;
        float streams=sin(phase+2.2*sin(102.*uv.x))+.53*sin(phase*1.74+53.*uv.x);
        float froth=1.-smoothstep(.04,.24,uv.y);
        color*=mix(vec3(1.),vec3(.49,.74,.85),water);
        emit+=vec3(.08,.31,.38)*water*(.35+.19*streams+.47*froth);
        rough=mix(rough,.29,water);
      }else if(kind==${30+keeper}){
        metal=.48*smoothstep(.05,.23,leaf.r-leaf.b);
        rough-=metal*.52;
      }
    }else if(cedar||isCliff(kind)){
      float moss=smoothstep(.0,.11,leaf.g-leaf.r);
      normal=normalize(normal+vec3(gradient.x,0.,gradient.y)*(cedar?1.18:1.75));
      float ridge=smoothstep(.06,.41,value);
      float top=smoothstep(.01,.65,uv.y);
      ao=(.74+.26*ridge)*(.62+.38*top);
      if(cedar){
        color*=mix(vec3(1.12,1.05,.99),vec3(.98,1.1,1.03),moss);
        if(spur)color*=mix(vec3(.74,.82,.83),vec3(.92,.97,.98),smoothstep(.0,.56,uv.y));
        rough=.82+.09*moss;
        lampGain=spur?.82:.55;
      }else{
        color*=mix(vec3(.94,.99,1.),vec3(.85,.89,.73),moss);
        rough=.71+.13*moss+.052*top;
        lampGain=.66;
      }
      emit=decodeSRGB(color)*(.09+.07*ridge);
    }else if(kind==${30+anchorPlate}||(kind>=${30+capstone}&&kind<=${30+pendant})){
      // Shared bronze relief on the horizontal stone, vertical moulding
      // and the embossed anchor. Keep the mineral interior matte.
      vec2 ridge=clamp(gradient,vec2(-.18),vec2(.18));
      vec3 across=abs(normal.z)>.65?vec3(0.,-1.,0.):vec3(0.,0.,1.);
      normal=normalize(normal+1.15*(vec3(ridge.x,0.,0.)+across*ridge.y));
      float brass=smoothstep(.06,.32,leaf.r-leaf.b);
      color*=mix(vec3(.92,1.,1.16),vec3(1.),brass);
      metal=.61*brass;
      rough=.81-.46*brass;
      ao=.78+.22*smoothstep(.02,.31,value);
      lampGain=.65;
      emit=decodeSRGB(color)*(.11+.55*brass);
      if(kind==${30+pendant}){
        float flame=smoothstep(.43,.88,leaf.r)*(1.-smoothstep(.39,.5,uv.y))*smoothstep(.1,.2,uv.y);
        float fire=1.+.064*sin(4.6*time+pos.x*.032)+.036*sin(10.3*time+pos.y*.056);
        emit+=decodeSRGB(color)*(fire*flame*2.35);
        lampGain=.17;
      }
    }else if(kind>=${30+fanPalm}&&kind<=${30+curtainPalm}){
      vec2 ridge=clamp(gradient,vec2(-.21),vec2(.21));
      normal=normalize(normal+vec3(ridge.x,0.,ridge.y)*1.24);
      color*=mix(vec3(.91,.88,.84),vec3(.76,.86,.97),smoothstep(.0,.09,leaf.g-leaf.r));
      ao=(.70+.30*smoothstep(.04,.44,uv.y))*(.76+.24*smoothstep(.04,.65,value));
      rough=.87-.14*value;
      lampGain=.56;
      emit=decodeSRGB(color)*.084;
    }else if(kind>=46){
      float top=smoothstep(.04,.8,uv.y);
      normal=normalize(normal+vec3(gradient.x,0.,gradient.y)*.65);
      ao=.63+.37*top;
      lampGain=.61;
      if(kind==${30+palm}||kind==${30+vinePalm}){
        ao=.82+.18*top;
        emit=decodeSRGB(color)*.13;
        normal=normalize(normal+vec3(gradient.x,0.,gradient.y)*.65);
      }else if(kind==48){
        float crystal=smoothstep(.14,.41,leaf.b)*smoothstep(.07,.24,leaf.g-leaf.r);
        float glint=.81+.12*sin(time*1.82+pos.x*.015);
        color=mix(color,leaf.g*vec3(.18,.84,1.),crystal);
        emit=vec3(.015,.94,1.05)*crystal*leaf.g*glint;
        rough=.81-.49*crystal;
      }else if(kind==46||kind==47){
        color*=vec3(.76,.94,.87);
        ao=.78+.22*top;
      }
    }else if(kind==${30+crate}){
      // Painted wood is already warmly lit. Avoid washing out the cargo
      // between the four close lamps at the southern landings.
      lampGain=.18;
      rough=.83;
    }else if(kind==${30+emerald}){
      // Only saturated emerald facets and the inset glyph are emissive.
      float fire=smoothstep(.12,.48,leaf.g-max(leaf.r,leaf.b));
      float pulse=.95+.13*sin(time*1.82+pos.x*.015);
      normal=normalize(normal+vec3(gradient.x,0.,gradient.y)*.65);
      rough=mix(.88,.24,smoothstep(.49,.6,uv.y));
      lampGain=.42;
      emit=decodeSRGB(color)*.18+vec3(.014,.95,.18)*fire*pulse;
    }else if(kind>=33&&kind<=38){
      float green=smoothstep(.0,.13,leaf.g-leaf.r);
      color*=mix(vec3(1.05,.97,.86),vec3(.84,1.09,1.15),green);
      if(kind==34||kind==35){
        normal=normalize(normal+vec3(gradient.x,0.,gradient.y)*.74);
        color*=kind==34?vec3(.92,.91,.86):vec3(1.05,1.12,1.);
        lampGain=.49;
        emit=decodeSRGB(color)*.104;
      }
    }
  }else if(kind==25){
    vec4 ground=texture(soil,uv);
    if(ground.a<.5){
      outColor=surf(rootContact(uv*(2.*extent.xy)).g);
      return;
    }
    stoneFloor(ground,color,normal,rough,metal,ao,emit,lampGain,grassCover);
    if(maelstrom&&pos.z<-.5){
      vec2 p=(pos.xy-vec2(0.,rise*pos.z)-court.xy)/court.z;
      float radius=length(p*vec2(1.,1.24));
      if(radius<157.){
        float spin=atan(p.y,p.x+.0001)*5.-time*1.24+radius*.12;
        float foam=pow(max(0.,cos(spin+normal.x*2.)),7.);
        float belt=smoothstep(42.,86.,radius)*(1.-smoothstep(102.,157.,radius));
        float rune=1.-smoothstep(.15,.83,abs(radius-48.));
        emit+=vec3(.002,.106,.083)*(belt*foam*.46+rune*(.38+.23*sin(spin)));
      }
    }
    if(pos.z<-.5){
      vec2 q=abs((pos.xy-vec2(0.,rise*pos.z)-court.xy)/court.z);
      float rim=smoothstep(141.,195.,length(q*vec2(1.,1.36)))*(1.-smoothstep(127.,173.,q.y))*(1.-smoothstep(183.,218.,q.x));
      ao*=.97-.25*rim;
      color*=mix(vec3(.99,1.,.98),vec3(.76,.84,.77),rim);
    }
  }else if(kind==12){
    if(dot(normal,eye)<0.)normal=-normal;
    normal=normalize(normal+vec3(0.,.26,.46));
    rough=.86;lampGain=.46;
    emit=vec3(.018,.85,.67)*base.g*(.64+.11*sin(time*1.6+pos.x))*(.84+.24*normal.z);
  }else if(kind==26){
    normal=normalize(normal*.36+vec3(0.,.56,.86));
    color*=vec3(.91,1.06,.88);
  }else if(kind==3){
    // Glass UVs span the whole lantern, not each side of its cage.
    float t=time*5.+floor(pos.x*.01);
    float h=uv.y+.05*sin(1.34*t);
    float x=uv.x-.5-.095*h*sin(t+5.*h);
    float fire=1.-smoothstep(.04,.44,abs(x)+.33*h*h);
    emit=mix(vec3(2.8,.59,.017),vec3(15.,7.1,.83),fire)*(.96+.04*sin(t));
    if(all(lessThan(abs(pos.xy-court.xy)/court.z,vec2(125.,100.)))){
      float core=1.-smoothstep(.04,.31,abs(x)+.64*abs(h-.44));
      emit=mix(vec3(.012,.28,.11)*(1.+fire),vec3(2.,9.,4.5),core)*(.91+.09*sin(t*.53));
    }
  }else if(kind==24||kind==27){
    float pulse=.91+.09*sin(1.82*time+pos.x*.015);
    vec3 glyph=kind==27?vec3(.62,.094,1.63):vec3(.038,1.52,1.33);
    float facet=.45+.55*max(dot(normal,normalize(vec3(-.72,.59,.56))),0.);
    emit=glyph*(.17+.99*base.g+.51*abs(N.x))*pulse*facet;
  }else{
    // Project in world space so the grain continues around joined faces.
    vec3 n=abs(normal);
    vec2 p=n.z>.64?local.xy:n.x>n.y?vec2(local.y,-local.z):vec2(local.x,-local.z);
    vec3 tangent=n.z<=.64&&n.x>n.y?vec3(0,1,0):vec3(1,0,0);
    vec3 bitangent=normalize(cross(normal,tangent));
    tangent=cross(bitangent,normal);
    vec4 veins=texture(grain,p/470.);
    vec4 grit=texture(grain,p/151.);
    float lush=.67*veins.a+.33*grit.a;
    vec2 bump=veins.rg-.5+.47*(grit.rg-.5);
    vec4 finish=vec4(.5,.5,.75,1.);
    if(length(abs((local.xy-court.xy)/court.z)-home)<97.)lampGain=.43;
    if(kind==4){
      // Rivets in the two iron wales track the hull's changing sheer.
      if(dot(normal,eye)<0.)normal=-normal;
      vec2 rivet=vec2(fract(uv.x/5.)-.5,uv.y<4.?uv.y-2.196:uv.y-7.068)*vec2(5.,4.);
      float radius=length(rivet);
      float edge=1.-smoothstep(.26,.42,radius);
      float recess=1.-smoothstep(.36,.6,radius);
      ao=1.-.56*(recess-edge);
      vec3 brass=trimAt(brassID,p/178.);
      finish=wearAt(brassID,p/178.);
      color=mix(color*(.54+.55*brass.g),brass*(1.48-1.6*rivet.y),edge);
      metal=.71;rough=.47-.16*edge;lampGain=.15;
      emit=decodeSRGB(color)*(.20+.61*edge);
    }else if(kind==5){
      // Rope lay in local length and angle, independent of sag.
      if(dot(normal,eye)<0.)normal=-normal;
      float twist=6.283185*(uv.x*1.47-uv.y*3.);
      float thread=.5+.5*cos(twist);
      float lay=mix(.85,.18+1.12*sqrt(thread),1.-smoothstep(2.,5.5,fwidth(twist)));
      vec2 hemp=vec2(uv.y*.125+.19,uv.x*.065);
      finish=wearAt(hempID,hemp);
      color*=mix(1.02,lay,.83)*(.84+.76*trimAt(hempID,hemp).g);
      float fibre=1.-smoothstep(2.,5.5,fwidth(twist));
      bump+=vec2(.33,-.57)*sin(twist)*fibre;
      ao=1.-.32*(1.-thread)*fibre;rough=.77;lampGain=.18;
      emit=decodeSRGB(color)*.21;
    }else if(kind==6){
      if(dot(normal,eye)<0.)normal=-normal;
      vec2 plankUV=vec2(uv.x/43.+.18,uv.y/8.);
      vec3 plank=dye(oakID,plankUV);
      finish=wearAt(oakID,plankUV);
      float course=fract(uv.y);
      float edge=1.-smoothstep(.01,.105,course);
      float border=smoothstep(6.8,10.4,abs(uv.x));
      color*=(.115+2.35*plank.r+.16*edge)*vec3(1.08,1.03,.96);
      emit=decodeSRGB(color)*(.21-.16*border);
      ao=(1.-.69*border)*(.65+.35*smoothstep(0.,6.,uv.y))*(1.-.55*smoothstep(.91,1.,course));
      lampGain=.27;rough=.55+.19*grit.a;
      bump*=.42;
    }else if(kind==13){
      if(dot(normal,eye)<0.)normal=-normal;
      vec3 alloy=trimAt(brassID,p/137.);
      finish=wearAt(brassID,p/137.);
      float lipTint=smoothstep(.30,.95,color.r);
      color*=vec3(1.1,.99,.69)*(.29+1.02*alloy.r);
      ao*=.53+.47*lipTint;
      metal=.78;rough=.28+.23*alloy.b;lampGain=.195;
      vec3 polishAxis=normalize(vec3(-.34,.83,.44));
      float polish=pow(max(0.,dot(normal,polishAxis)),42.);
      float lip=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
      color*=(.73+.43*alloy.r)*(.64+.41*lipTint);
      vec3 amber=vec3(1.,.57,.14)*smoothstep(.53,.87,lipTint);
      float soft=pow(max(0.,dot(normal,normalize(vec3(.39,.92,.17)))),24.);
      emit=decodeSRGB(color)*(.106+.5*max(normal.z,0.)+.24*lip)+amber*(.86*polish+.21*soft);
      bump*=.36;
    }else if(kind==14){
      // A single continuous material from dark damp foot to mossy crown.
      // Only a seaward toe catches blue light. Land-facing faces stay dry.
      if(dot(normal,eye)<0.)normal=-normal;
      float height=uv.x;
      vec2 rockUV=vec2(local.x-.36*local.z,local.y-.82*local.z)/249.;
      vec3 crag=dye(cliffID,rockUV);
      finish=wearAt(cliffID,rockUV);
      vec3 mossPaint=dye(mossID,rockUV*.84);
      float fissure=smoothstep(.023,.24,1.-finish.a)+.55*(1.-smoothstep(.11,.23,crag.g));
      float moss=smoothstep(.66,.78,.28*height+.2*lush+.16*normal.z+.84*mossPaint.g+.11*fissure);
      vec3 mineral=mix(color,vec3(dot(color,vec3(.3,.55,.15))),.84);
      mineral*=(.106+2.78*crag.g)*(.68+.33*height)*(1.-.21*fissure);
      vec3 lichen=mossPaint*vec3(1.36,1.16,.83);
      color=mix(mineral,lichen,.86*moss);
      basaltMask=1.-moss;
      emit=decodeSRGB(color)*(.069+.16*moss*height);
      float sea=1.-textureLod(soil,local.xy/(2.*extent.xy),3.).a;
      float wet=sea*(1.-smoothstep(.02,.49,height*mix(.49,1.,uv.y)+grit.a*.23-.13));
      color*=mix(vec3(1.),vec3(.52,.75,.91),wet);
      ao=(.42+.58*smoothstep(.02,.68,height))*(.81+.22*grit.b);
      rough=mix(.69+.19*moss+.052*veins.a,.39,wet);
      emit+=vec3(.001,.052,.059)*wet*(.32+.54*grit.a);
      bump*=.63;
    }else if(kind==9){
      // The deck coordinates run down the ship regardless of berth.
      // Local contact shadows pin cargo and the mainmast to the sheer.
      if(dot(normal,eye)<0.)normal=-normal;
      vec2 delta;
      float contact;
      if(pos.y>court.y){
        delta=uv-vec2(114.,5.);
        contact=dot(delta,delta);
        ${skiffCargo.concat([[-67,-5],[-39,6],[39,6],[-56,-4],[56,-4]]).map(([x,y])=>`delta=uv-vec2(${x},${y});contact=min(contact,dot(delta,delta));`).join("\n        ")}
      }else{
        delta=uv-vec2(39.,0.);
        contact=dot(delta,delta)*1.48;
        ${deckCargo.map(([x,y])=>`delta=uv-vec2(${x},${y});contact=min(contact,dot(delta,delta));`).join("\n        ")}
      }
      float edge=1.-smoothstep(8.,65.,contact);
      float fibre=sin(uv.y*4.65+veins.a*4.+grit.a*1.8);
      ao=1.-.63*edge;
      vec2 deckUV=uv/vec2(69.,34.);
      finish=wearAt(oakID,deckUV);
      color*=(.49+1.45*dye(oakID,deckUV).r+.04*fibre)*(1.-.27*edge);
      rough=.66+.16*grit.a;
      bump=vec2(.03*bump.x,.32*bump.y+.083*fibre);
      lampGain=.09;
    }else if(kind==29){
      // Stained broadside planking, a cool wet waterline and a satin lip.
      if(dot(normal,eye)<0.)normal=-normal;
      float fibre=sin(p.y*1.14+grit.a*3.+veins.a*4.);
      float wet=1.-smoothstep(3.,69.,local.z);
      vec2 broadside=uv/vec2(49.,4.7);
      float oak=dye(tarID,broadside).r;
      finish=wearAt(tarID,broadside);
      color*=vec3(1.22,.96,.78)*(.065+7.82*oak+.071*fibre+.095*veins.b);
      float seam=fract(uv.y);
      float edge=smoothstep(.036,.16,seam)*(1.-smoothstep(.81,.985,seam));
      ao=.51+.49*edge;
      color*=.71+.37*edge+.21*smoothstep(.75,.92,seam);
      color=mix(color,vec3(.21,.16,.09),smoothstep(.65,.97,grit.a+.27*oak)*wet);
      rough=.67+.09*grit.a-.28*wet;
      bump=vec2(.08*bump.x,.33*bump.y+.11*fibre+.22*(.5-seam));
      lampGain=.2;
      emit=vec3(.001,.004,.007)*wet*(.41+grit.a)+decodeSRGB(color)*.21;
    }else if(kind==19){
      // Cast relief needs a soft fill on the camera side of the transom.
      if(dot(normal,eye)<0.)normal=-normal;
      rough=.36+.19*veins.a;metal=.68;lampGain=.14;
      finish=wearAt(brassID,p/135.);
      color*=(.54+.79*trimAt(brassID,p/135.).r)*vec3(1.07,1.,.88);
      emit=decodeSRGB(color)*(.12+.18*max(normal.z,0.));
    }else if(kind==15||kind==16){
      if(dot(normal,eye)<0.)normal=-normal;
      // Turn the wood grain lengthwise on horizontal rails and upright posts.
      bool post=kind==15;
      vec2 board=post?vec2(p.x,p.y):vec2(p.y,p.x);
      vec2 woodUV=board.yx/vec2(271.,118.);
      finish=wearAt(tarID,woodUV);
      vec3 wood=dye(tarID,woodUV);
      color*=vec3(1.025,.97,.94)*(.11+5.1*wood.r)*mix(.65,1.,smoothstep(0.,39.,local.z));
      emit=decodeSRGB(color)*(.082+.082*max(normal.z,0.));
      lampGain=.126;
      rough=finish.b;
      bump*=.34;
    }else if(kind==17){
      if(dot(normal,eye)<0.)normal=-normal;
      vec2 weave=p/152.;
      finish=wearAt(clothID,weave);
      // The main yard spans U=2..3. The pointed pennant and the lock jewel
      // retain their original unprinted fabric material.
      if(uv.x>=2.){
        vec3 printColor=texture(plants,vec3(uv.x-2.,uv.y,${sailLayer}.),-.24).rgb;
        color=printColor*vec3(1.09,.98,.92)*(.89+base.g*.46);
        metal=.22*smoothstep(.16,.62,printColor.r-printColor.b);
      }
      color*=.58+1.78*trimAt(clothID,weave).g;
      emit=decodeSRGB(color)*mix(vec3(.17,.32,.28),vec3(.47,.31,.11),metal*4.);
      rough=finish.b;lampGain=.25;
    }else if(kind==18){
      if(dot(normal,eye)<0.)normal=-normal;
      finish=wearAt(brassID,p/121.);
      color*=(.46+.76*veins.b)*(.64+.52*trimAt(brassID,p/121.).r);
      emit=decodeSRGB(color)*.19;
      metal=.6;rough=.42+.21*grit.a;lampGain=.16;
    }else if(kind==7){
      // Warm edges catch the sky, with darker oxide left in the recesses.
      vec2 metalUV=p/109.;
      vec3 alloy=trimAt(brassID,metalUV);
      finish=wearAt(brassID,metalUV);
      float patina=smoothstep(.53,.71,lush+.24*(1.-finish.a));
      color*=.72+.57*alloy.r;
      color=mix(color,color*vec3(.46,.61,.66),patina*.58);
      ao=.79+.21*finish.a;
      metal=.66;
      rough=.36+.14*patina;
      emit=decodeSRGB(color)*(.18+.16*max(normal.z,0.));
      if(all(lessThan(abs(pos.xy-court.xy)/court.z,vec2(125.,100.)))){
        color=mix(color,vec3(.21,.28,.2),.62);
        emit*=.14;
      }
      lampGain=.39;
    }else if(kind==1){
      if(lampGain<1.)lampGain=.27;
      finish=wearAt(brassID,p/128.);
      float rim=smoothstep(.26,.85,color.r);
      color*=(.29+1.03*trimAt(brassID,p/128.).r)*(.67+.42*rim);
      ao=.68+.32*rim;
      metal=.76;rough=.34;
    }else if(kind==2){
      finish=wearAt(tarID,p/192.);
      color*=.51+3.28*dye(tarID,p/192.).r;
      rough=.72;
    }else{
      float rim=clamp(normal.z,0.,1.);
      // Measure weathering from the local stone footing, never sea level.
      float altitude=kind==20?68.:local.z;
      float foot=1.-smoothstep(0.,45.,altitude);
      // Project across the bevel between the upright and cap.
      vec2 faultUV=(local.xy-local.z*vec2(.61,.84))/(kind==23?201.:342.);
      bool crag=kind==21||kind==22||kind==28;
      float layer=crag?cliffID:kind==23?wallID:slateID;
      vec3 fault=dye(layer,faultUV);
      finish=wearAt(layer,faultUV);
      float pit=1.-finish.a;
      float cover=kind==22?.19:kind==23?-.043:kind==20?-.067:.0;
      vec3 velvet=dye(mossID,faultUV*.83);
      float verdigris=smoothstep(.64,.76,.41*lush+.98*velvet.g+cover+.13*rim+.055*foot+.25*pit);
      vec3 mineral=mix(color,vec3(dot(color,vec3(.31,.57,.12))),.84);
      mineral*=vec3(.986,1.,.992)*(crag?.11+2.79*fault.g:max(.27,4.24*fault.g-.39));
      if(kind==23){
        mineral=fault*vec3(.99,1.,1.02)*(.67+.73*color.g);
        // Keep a cool fracture line under warm caps and at the bases.
        mineral*=.92+.19*finish.a-.11*rim;
        verdigris*=.63;
        lampGain*=1.24;
      }else if(crag){
        mineral*=vec3(.91,.95,1.03)*(.91+.12*finish.a);
        basaltMask=1.-verdigris;
      }
      color=mix(mineral,velvet*vec3(1.24,1.21,1.09),verdigris*.91);
      color*=.93+(kind==23?.14:.23)*rim;
      if(!crag)color*=(.86+.22*grit.b)*(1.-.23*smoothstep(.05,.24,pit));
      ao=mix(.59,1.,clamp(smoothstep(0.,68.,altitude)+rim*foot,0.,1.));
      rough=finish.b+.12*verdigris;
      bump*=.21;
      if(kind==20){
        // North and south now expose the same stone risers to the camera.
        float grade=clamp(1.+local.z/(${drop}.0*court.z),0.,1.);
        color*=mix(.89,1.,grade)*vec3(.92,.97,.91);
        emit=decodeSRGB(color)*(.16+.52*(1.-rim));
      }else if(kind==28){
        float tide=8.+4.*sin(time*1.6+local.x*.033+local.y*.019)+grit.a*9.;
        float sea=1.-textureLod(soil,local.xy/(2.*extent.xy),3.).a;
        float wet=sea*(1.-smoothstep(tide,tide+24.,local.z));
        color*=mix(vec3(1.),vec3(.54,.77,.89),wet);
        rough=mix(rough,.23,wet);
        emit=vec3(.001,.046,.054)*wet*wet*(.21+grit.a);
      }
    }
    ao*=finish.a;
    rough=clamp(mix(rough,finish.b,.23),.24,.97);
    bump+=reliefAt(finish)*(kind==6||kind==29?.74:1.);
    normal=normalize(normal+(tangent*bump.x+bitangent*bump.y)*(metal>.5?.14:.51));
  }
  vec2 ground=pos.xy-vec2(0.,rise*pos.z);
  vec2 st=(ground-extent.xy)/extent.zw*.5+.5;
  if(kind<30){
    ao*=roomAO(ground);
    vec2 foot=rootContact(ground);
    float shadeRoot=foot.r*(kind==25?1.:1.-smoothstep(5.,65.,local.z));
    if(kind==25){
      // The wider underwater falloff must not extend AO onto the paths.
      float foamContact=max(0.,1.-(1.-foot.g)*(255./72.));
      ao*=1.-.61*foamContact*foamContact;
      lampGain*=1.-.36*shadeRoot;
    }
    ao*=1.-.76*shadeRoot;
    color*=mix(vec3(1.),vec3(.51,.68,.38),shadeRoot);
  }
  vec3 basaltTint=mix(vec3(1.),vec3(.24,.42,.53),basaltMask);
  Surface m=Surface(decodeSRGB(color)*basaltTint,normal,rough,metal,ao);
  emit*=basaltTint;
  float daylight=kind==25?mix(textureLod(shipLight,st,1.3).g,textureLod(shipLight,st,3.1).g,.56):shade(pos+N*1.5);
  if(kind==25&&pos.z<-.5){
    float fill=.24*(1.-smoothstep(130.,201.,length((ground-court.xy)/court.z)));
    daylight=mix(daylight,1.,fill);
  }
  // Soft sky transmission keeps the crown readable inside its own caster.
  if(isCedar(kind)||isHeadland(kind))daylight=.66+.34*daylight;
  else if(isFall(kind)||kind==${30+keeper})daylight=.49+.51*daylight;
  else if(isCliff(kind))daylight=.48+.52*daylight;
  else if(kind>=${30+palm}&&kind<=${30+curtainPalm})daylight=.58+.42*daylight;
  else if((kind>=33&&kind<=38)||(kind>=46&&kind<=49)||isShoreFern(kind))
    daylight=.35+.65*daylight;
  vec3 light=skyKey(m,eye,daylight);
  if(maelstrom){
    float sun=reachSun(ground);
    light+=sun*reachSky(m,light,daylight,grassCover,basaltMask);
    lampGain*=1.+.18*sun;
  }
  light+=nearby(m,eye,ao,3.55)*vec3(1.12,1.04,.68)*lampGain*(.53+.47*ao);
  if(flash[0].w>.5)light+=any(lessThan(flashHeight,vec4(0.)))||pos.z<-.5?
    courtFlash(m,eye):shotLight(m,eye,pos.xy);
  ivec2 cell=clamp(ivec2(pos.xy/96.),ivec2(0),textureSize(glowCells,0)/ivec2(3,1)-1);
  for(int i=0;i<3;i++){
    vec4 source=texelFetch(glowCells,ivec2(cell.x*3+i,cell.y),0);
    if(source.w==0.)break;
    bool rune=source.x<0.;
    source.x=abs(source.x);
    vec3 delta=source.xyz-pos;
    float f=max(0.,1.-dot(delta,delta)/(source.w*source.w));
    if(f==0.)continue;
    vec3 hue=rune?vec3(.038,.7,.14):source.w<0.?vec3(.54,.18,.96):vec3(.042,.86,.81);
    float pulse=.91+.09*sin(time*1.82+source.x*.015);
    float power=abs(source.w)<105.?1.45:3.85;
    light+=direct(m,eye,normalize(delta+vec3(0.,0.,.01)),hue*power*pulse*f*f);
  }
  if(beaconVisible)for(int i=0;i<8;i++){
    vec3 delta=beacons[i].xyz-pos;
    float r2=dot(delta,delta);
    if(r2>80000.)continue;
    float f=1.-r2/80000.;
    vec3 hue=vec3(.021,.87,.96);
    if(i>=4)hue=vec3(.026,.73,.68)*(.59+.75*tide[i-4]);
    light+=direct(m,eye,normalize(delta),hue*(f*f*78000./(r2+3500.)));
  }
  outColor=finishPBR(light+emit);
}`;
