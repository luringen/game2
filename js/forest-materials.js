import {worldHeader} from "./quay-shaders.js";
import {pbr} from "./pbr-shading.js";
import {contactLight} from "./ship-shaders.js";
import {drop} from "./forest-court.js";
import {RISE} from "./quay-geometry.js";
import {jadeFloor} from "./jade-floor.js";
import {tidalSurface} from "./tidal-surface.js";
import {gateMaterials as gate} from "./harbor-shrines.js";
import {deckCargo} from "./watch-dock.js";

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
flat out vec2 tideState;
out vec3 pos,N,base;
out vec2 uv;
flat out int kind;
void main(){
  const float rise=${RISE};
  tideState=vec2(0.);
  footing=0.;
  if(instanced){
    float u=float(gl_VertexID%7)/6.,v=float(gl_VertexID/7)*.25;
    uv=vec2(shape.z<0.?1.-u:u,v);
    kind=int(root.w);
    float a=shape.w,co=cos(a),si=sin(a);
    bool tree=tint.w>1.5;
    float arc=tree?.28:tint.w>.5?.09:.042;
    float d=shape.y*(arc*(sin(3.141593*u)-.64)-.12*v);
    float x=shape.x*(u-.5);
    pos=root.xyz+vec3(co*x-si*d,si*x+co*d,shape.y*v);
    N=vec3((u-.5)*1.12-si,.57,.64+v*.7);
    base=tint.rgb;
    float phase=root.x*.013+root.y*.006;
    float wind=time*1.14+phase;
    if(tint.w>.5){
      if(tree){
        // A folded, drooping fan with a deep underside. Keep the centre
        // of the lower edge at the branch socket in every gust.
        float flank=2.*u-1.;
        pos.z+=shape.y*(.14-.32*flank*flank)*sin(v*3.14159);
        pos.y+=shape.y*(.21-.56*v);
        N=vec3(flank*.66-si,.88-.69*v,.29+1.23*v);
      }
      float weight=tree?smoothstep(.22,1.,v):v*v;
      float sway=sin(wind)+.32*sin(time*1.91+phase+4.*u+v*3.);
      pos.x+=shape.y*weight*(tree?.015:.049)*sway;
      pos.z+=weight*(2.5*sin(2.4*u+wind*1.45)+1.2*sin(8.*u-wind));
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
    if(surface.y==1.){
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
      pos.xy=gate.xy+turn*pos.xy;
      N.xy=turn*N.xy;
    }else if(kind==26){
      float phase=time*1.52+pos.x*.014+pos.y*.009;
      float tip=smoothstep(2.,21.,pos.z);
      pos.x+=tip*2.16*sin(phase);
      N.x+=tip*.09*cos(phase);
    }else if(surface.y<0.){
      // Displace by world position, never by the face UV. Both sides
      // of every fork, spray and trunk seam then move in unison.
      float free=smoothstep(9.,49.,pos.z/court.z+surface.y+1.);
      float phase=pos.x*.014+pos.y*.009;
      float gust=sin(.96*time+phase)+.29*sin(1.67*time+phase+pos.z*.019);
      pos.x+=4.2*free*gust;
      pos.z+=free*1.72*cos(1.22*time+phase);
      N.x+=.048*gust*free;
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
export const forestFragment=worldHeader+pbr+contactLight+`
uniform sampler2D soil,grain,roots,glowCells,watchAtlas,faultstone;
uniform highp sampler2DArray plants;
uniform vec4 beacons[8];
uniform bool beaconVisible;
uniform vec4 flashHeight;
in float footing;
${jadeFloor}
${tidalSurface}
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
  vec3 light=indirect(m,v)*vec3(.13,.19,.19);
  light+=direct(m,v,normalize(vec3(-.73,-.48,1.)),vec3(2.29,2.12,1.59))*(.08+.92*sun);
  light+=direct(m,v,normalize(vec3(.44,.77,.34)),vec3(.26,.45,.48));
  light+=direct(m,v,normalize(vec3(-.76,.62,.08)),vec3(.18,.31,.38));
  return light*m.ao;
}

// Mirrored sampling inside each hand-painted swatch. Leave a guard band
// for the mip filter and use the unwrapped gradients at mirror seams.
vec3 paint(vec2 tile,vec2 p){
  vec2 q=1.-abs(2.*fract(.5*p)-1.);
  return textureGrad(watchAtlas,.5*tile+.009+.482*q,.482*dFdx(p),.482*dFdy(p)).rgb;
}

// Draw through the sea cut-out of the existing ground pass. A field
// measured from the keel and rock contours gives a continuous shoreline
// even where neighbouring meshes intersect. Alpha goes to the HDR resolve.
vec4 surf(float contact){
  vec2 bed=pos.xy-vec2(0.,rise*pos.z);
  vec2 q=bed/court.z;
  vec2 edgeDist=abs((bed-court.xy)/court.z);
  float cove=smoothstep(328.,399.,edgeDist.x)*smoothstep(396.,496.,edgeDist.y);
  if(contact<.03&&cove<.01)discard;
  float phase=time*1.48+q.x*.26+q.y*.21;
  vec2 flow=vec2(.82*time,-.32*time);
  float swell=texture(grain,(q+flow)/63.).a;
  float lace=texture(grain,(q-flow*.64)/23.).a;
  float d=1.-contact+.26*(swell-.5)+.095*(lace-.5);
  float wave=.138+.072*sin(phase)+.046*sin(phase*1.7+lace);
  float crest=1.-smoothstep(.018,.101,abs(d-wave));
  float backwash=1.-smoothstep(.008,.045,abs(d-wave-.23-.08*swell));
  float spray=smoothstep(.62,.85,lace+.12*swell)*(1.-smoothstep(.15,.55,d));
  float foam=clamp(crest*(.31+.69*smoothstep(.19,.62,lace))+
                   backwash*.39*smoothstep(.37,.69,swell)+spray*.7,0.,1.);
  float edge=smoothstep(.06,.32,contact);
  // Two lengths of broken, slowly crossing wakes in the lee of the ship.
  vec2 current=vec2(q.x+.86*time,q.y+.31*sin(q.x*.32+time*.6)+.87*time);
  float ripple=texture(grain,current/vec2(126.,22.)+.044*swell).a;
  float glint=smoothstep(.6,.9,ripple)*(.06+.86*lace);
  float shallow=(1.-smoothstep(551.,603.,max(edgeDist.x,edgeDist.y)))*.85;
  vec3 sea=mix(vec3(.001,.008,.015),vec3(.001,.048,.062),shallow+.14*swell);
  sea+=vec3(.018,.083,.086)*glint+contact*vec3(.001,.032,.039);
  float coverage=max(cove*.85,edge*(.4+.55*foam));
  return vec4(encodeLight(mix(sea,vec3(.38,.81,.88),foam*foam*.89)),coverage);
}

void main(){
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 normal=normalize(N),color=base;
  vec3 local=pos-vec3(0.,rise*footing,footing);
  float ao=1.,rough=.72,metal=0.,lampGain=1.;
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
    vec4 wear=texture(causeway,vec3(p/576.,0.));
    vec4 veins=texture(grain,p/127.);
    color*=.49+1.12*wear.g+.19*veins.b;
    normal=normalize(normal+vec3(veins.rg-.5,0.)*.29);
    rough=.83;
    if(kind==${gate.bronze}){
      rough=.52;metal=.59;
      color=mix(color,vec3(.16,.29,.26),.45*smoothstep(.59,.87,veins.a));
      emit=color*vec3(.125,.098,.064);
    }else if(kind==${gate.glass}){
      emit=vec3(.015,.72,.69)*(.71+.12*sin(tideState.x*1.34)+tideState.y);
    }else{
      color*=.89+.31*(veins.a-.4);
      color=mix(color,vec3(.18,.28,.13),.77*smoothstep(.55,.84,veins.a)*max(0.,normal.z));
      lampGain=.68;
    }
  }else if(kind>=30){
    vec4 leaf=texture(plants,vec3(uv.x,1.-uv.y,float(kind-30)));
    if(leaf.a<.42)discard;
    color=leaf.rgb*base;
    ao=mix(.42,1.,smoothstep(0.,.49,uv.y));
    rough=.89;
    if(kind<=31||kind==44||kind==45){
      float sky=smoothstep(.13,.86,uv.y);
      color*=mix(vec3(.74,.87,.90),vec3(1.19,1.24,1.13),sky);
      ao=.69+.31*sky;
      rough=.83;
      lampGain=.49;
    }else if(kind>=46){
      float top=smoothstep(.04,.8,uv.y);
      vec2 relief=vec2(dFdx(leaf.g),dFdy(leaf.g));
      normal=normalize(normal+vec3(-relief.x,0.,relief.y)*.65);
      ao=.63+.37*top;
      lampGain=.61;
      if(kind==48){
        float crystal=smoothstep(.14,.41,leaf.b)*smoothstep(.07,.24,leaf.g-leaf.r);
        float glint=.81+.12*sin(time*1.82+pos.x*.015);
        color=mix(color,leaf.g*vec3(.18,.84,1.),crystal);
        emit=vec3(.015,.94,1.05)*crystal*leaf.g*glint;
        rough=.81-.49*crystal;
      }else if(kind==46||kind==47){
        color*=vec3(.76,.94,.87);
        ao=.78+.22*top;
      }
    }else if(kind>=33&&kind<=38){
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
    vec4 ground=texture(soil,uv);
    if(ground.a<.5){
      outColor=surf(texture(roots,uv).g);
      return;
    }
    stoneFloor(ground,color,normal,rough,metal,ao,emit,lampGain);
    if(pos.z<-.5){
      vec2 q=abs((pos.xy-vec2(0.,rise*pos.z)-court.xy)/court.z);
      float rim=smoothstep(141.,195.,length(q*vec2(1.,1.36)))*(1.-smoothstep(127.,173.,q.y))*(1.-smoothstep(183.,218.,q.x));
      ao*=.97-.25*rim;
      color*=mix(vec3(.99,1.,.98),vec3(.76,.84,.77),rim);
    }
  }else if(kind==8){
    // Fine, tapered needles spreading outwards from the folded rib.
    float axis=uv.x/(.53+uv.y);
    float needle=sin(39.*axis+.83*sin(axis*47.));
    float end=.82+.135*needle-.22*abs(uv.x)+.05*cos(axis*14.);
    if(uv.y>end)discard;
    float tip=smoothstep(.09,.85,uv.y);
    color*=(.5+tip*.84)*(.96+.15*needle);
    emit=decodeSRGB(color)*.12;
    normal=normalize(vec3(.44*N.x,.36,.91));
    ao=.67+.31*tip;
    rough=.91;lampGain=.31;
  }else if(kind==11||kind==12){
    if(dot(normal,eye)<0.)normal=-normal;
    normal=normalize(normal+vec3(0.,.26,.46));
    rough=.86;lampGain=.46;
    if(kind==12){
      emit=vec3(.018,.85,.67)*base.g*(.64+.11*sin(time*1.6+pos.x))*(.84+.24*normal.z);
    }else{
      float sky=smoothstep(.06,.9,normal.z);
      vec4 leafSample=texture(grain,pos.xy/111.);
      float leafTint=leafSample.a;
      color*=.55+.33*sky+.45*leafTint;
      ao=.64+.36*sky;
      normal=normalize(normal+vec3(leafSample.rg-.5,0.)*.29);
    }
  }else if(kind==26){
    normal=normalize(normal*.36+vec3(0.,.56,.86));
    color*=vec3(.91,1.06,.88);
  }else if(kind==3){
    // Glass UVs span the whole lantern, not each side of its cage.
    float t=time*5.+floor(pos.x*.01);
    float h=uv.y+.05*sin(1.34*t);
    float x=uv.x-.5-.095*h*sin(t+5.*h);
    float fire=1.-smoothstep(.04,.44,abs(x)+.33*h*h);
    emit=mix(vec3(1.65,.31,.033),vec3(13.,6.7,1.28),fire)*(.96+.04*sin(t));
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
    float verdigris=0.;
    if(length(abs((local.xy-court.xy)/court.z)-home)<97.)lampGain=.43;
    if(kind==4){
      // Rivets in the two iron wales track the hull's changing sheer.
      if(dot(normal,eye)<0.)normal=-normal;
      vec2 rivet=vec2(fract(uv.x/5.)-.5,uv.y<4.?uv.y-2.196:uv.y-7.068)*vec2(5.,4.);
      float edge=1.-smoothstep(.26,.42,length(rivet));
      vec3 brass=paint(vec2(1.),p/178.);
      color=mix(color*(.54+.55*brass.g),brass*(1.14-.65*rivet.y),edge);
      metal=.62;rough=.49;lampGain=.13;
      emit=decodeSRGB(color)*(.23+.24*edge);
    }else if(kind==5){
      // Rope lay in local length and angle, independent of sag.
      if(dot(normal,eye)<0.)normal=-normal;
      float twist=6.283185*(uv.x*1.47-uv.y*3.);
      float thread=.5+.5*cos(twist);
      float lay=mix(.85,.28+.95*sqrt(thread),1.-smoothstep(2.,5.5,fwidth(twist)));
      color*=lay*(.86+.18*grit.b+.12*sin(3.*twist));
      ao=.83+.17*thread;rough=.79;lampGain=.15;
      emit=decodeSRGB(color)*.13;
    }else if(kind==6){
      if(dot(normal,eye)<0.)normal=-normal;
      vec3 plank=paint(vec2(0.),uv/vec2(39.,12.));
      float edge=1.-smoothstep(.008,.1,fract(uv.y));
      float border=smoothstep(6.8,10.4,abs(uv.x));
      color*=.31+1.89*plank.r+.21*edge;
      emit=decodeSRGB(color)*(.21-.16*border);
      ao=(1.-.49*border)*(.65+.35*smoothstep(0.,6.,uv.y));
      lampGain=.18;rough=.65+.22*grit.a;
      bump*=.42;
    }else if(kind==13){
      if(dot(normal,eye)<0.)normal=-normal;
      vec3 alloy=paint(vec2(1.),p/137.);
      color*=vec3(1.,.92,.74)*(.35+1.01*alloy.r);
      metal=.68;rough=.31+.23*alloy.b;lampGain=.13;
      float polish=pow(max(0.,dot(normal,normalize(vec3(-.36,.71,.61)))),22.);
      emit=decodeSRGB(color)*(.165+.34*max(normal.z,0.)+1.34*polish);
      bump*=.36;
    }else if(kind==14){
      // A single continuous material from dark damp foot to mossy crown.
      // Only a seaward toe catches blue light. Land-facing faces stay dry.
      if(dot(normal,eye)<0.)normal=-normal;
      float height=uv.x;
      vec3 crag=paint(vec2(0.,1.),vec2(local.x,local.y-.61*local.z)/221.);
      float moss=smoothstep(.46,.79,.64*height+.52*lush+.11*normal.z-.23+.51*(crag.g-crag.b));
      vec3 lichen=mix(vec3(.11,.15,.043),vec3(.51,.57,.122),smoothstep(.36,.8,lush));
      float stratum=.78+.38*smoothstep(.2,.87,height+.26*grit.a-.105);
      vec3 mineral=color*vec3(.7,.74,.72)*(.58+.35*veins.b)*stratum;
      color=mix(mineral,lichen,moss*.88)*(.6+1.64*crag.g);
      color=mix(color,crag,.33*height);
      emit=decodeSRGB(color)*(.045+.28*moss*height);
      float sea=1.-textureLod(soil,local.xy/(2.*extent.xy),3.).a;
      float wet=sea*(1.-smoothstep(.02,.49,height*mix(.49,1.,uv.y)+grit.a*.23-.13));
      color*=mix(vec3(1.),vec3(.52,.75,.91),wet);
      ao=(.42+.58*smoothstep(.02,.68,height))*(.81+.22*grit.b);
      rough=mix(.69+.19*moss+.052*veins.a,.39,wet);
      emit+=vec3(.001,.028,.045)*wet*(.32+.54*grit.a);
      bump*=.63;
    }else if(kind==10){
      if(dot(normal,eye)<0.)normal=-normal;
      vec3 bark=paint(vec2(1.,0.),uv);
      float ridge=smoothstep(.12,.65,bark.r);
      color=mix(color,bark*.77,.43)*(.52+.55*ridge);
      float patina=smoothstep(.39,.73,lush+.15*normal.z)*(1.-smoothstep(70.,175.,local.z));
      color=mix(color,vec3(.21,.265,.094),.65*patina);
      ao=.63+.33*ridge;
      emit=decodeSRGB(color)*(.09+.11*ridge);
      rough=.83;
      bump.x+=.19*(ridge-.5);
    }else if(kind==9){
      // The deck coordinates run down the ship regardless of berth.
      // Local contact shadows pin cargo and the mainmast to the sheer.
      if(dot(normal,eye)<0.)normal=-normal;
      vec2 delta=uv-vec2(39.,0.);
      float contact=dot(delta,delta)*1.48;
      ${deckCargo.map(([x,y])=>`delta=uv-vec2(${x},${y});contact=min(contact,dot(delta,delta));`).join("\n      ")}
      float edge=1.-smoothstep(8.,65.,contact);
      float fibre=sin(uv.y*4.65+veins.a*4.+grit.a*1.8);
      ao=1.-.63*edge;
      color*=(.31+1.49*paint(vec2(0.),uv/51.).r+.04*fibre)*(1.-.27*edge);
      rough=.66+.16*grit.a;
      bump=vec2(.03*bump.x,.32*bump.y+.083*fibre);
      lampGain=.09;
    }else if(kind==29){
      // Stained broadside planking, a cool wet waterline and a satin lip.
      if(dot(normal,eye)<0.)normal=-normal;
      float fibre=sin(p.y*1.14+grit.a*3.+veins.a*4.);
      float wet=1.-smoothstep(3.,69.,local.z);
      float oak=paint(vec2(0.),uv/vec2(58.,9.)).r;
      color*=vec3(.91,.93,.95)*(.48+.99*oak+.043*fibre+.12*veins.b);
      color*=mix(.53,1.,smoothstep(.01,.065,fract(uv.y)));
      color=mix(color,vec3(.36,.29,.12),smoothstep(.57,.78,grit.a+.25*oak)*wet);
      rough=.67+.09*grit.a-.28*wet;
      bump=vec2(.08*bump.x,.33*bump.y+.11*fibre);
      lampGain=.2;
      emit=vec3(.001,.004,.007)*wet*(.41+grit.a)+decodeSRGB(color)*.21;
    }else if(kind==19){
      // Cast relief needs a soft fill on the camera side of the transom.
      if(dot(normal,eye)<0.)normal=-normal;
      rough=.36+.19*veins.a;metal=.68;lampGain=.14;
      color*=.81+.38*veins.b;
      emit=decodeSRGB(color)*(.12+.18*max(normal.z,0.));
    }else if(kind==15||kind==16){
      if(dot(normal,eye)<0.)normal=-normal;
      // Plank fibres run along the rails, vertically on uprights and
      // around the end grain on the exposed heads of mooring piles.
      bool post=kind==15;
      vec2 board=post?vec2(p.x,p.y):vec2(p.y,p.x);
      vec4 grainLine=texture(grain,board/vec2(79.,457.));
      float knot=veins.a-.5;
      float banding=board.x*.67+2.7*knot+grit.a*.83+grainLine.a*.96;
      float fibre=.5+.5*sin(banding+1.26*sin(banding*.62));
      float split=smoothstep(.78,.97,fibre)*smoothstep(.26,.65,veins.a);
      color*=(.73+.24*fibre-.39*split+.23*grit.b)*mix(.65,1.,smoothstep(0.,39.,local.z));
      bump+=vec2(post?1.:0.,post?0.:1.)*.14*cos(banding);
      vec3 grainTint=paint(vec2(0.),board.yx/vec2(251.,158.));
      color*=(.32+1.45*grainTint.r)*(.89+.22*grainLine.a);
      emit=decodeSRGB(color)*(.046+.092*max(normal.z,0.));
      lampGain=.104;
      rough=.64+.18*grit.a+.06*split;
      ao=1.-.24*split;
      bump*=.65;
    }else if(kind==17){
      if(dot(normal,eye)<0.)normal=-normal;
      color*=.87+.34*grit.b;
      emit=color*vec3(.007,.062,.042);
      color*=.99+.075*sin(local.x*.144+2.2*veins.a+local.z*.041);
      rough=.94;lampGain=.25;
    }else if(kind==18){
      if(dot(normal,eye)<0.)normal=-normal;
      color*=.76+.4*veins.b;
      emit=decodeSRGB(color)*.19;
      metal=.6;rough=.42+.21*grit.a;lampGain=.16;
    }else if(kind==1){
      if(lampGain<1.)lampGain=.27;
      metal=.81;rough=.32;
    }else if(kind==2){
      rough=.83;
    }else{
      float rim=clamp(normal.z,0.,1.);
      // Measure weathering from the local stone footing, never sea level.
      float altitude=kind==20?68.:local.z;
      float foot=1.-smoothstep(0.,45.,altitude);
      // Oblique projection keeps the veins continuous across the bevel
      // between the upright and the cap. A second scale breaks up long runs.
      vec2 faultUV=(local.xy-local.z*vec2(.61,.84))/342.;
      vec4 fault=texture(faultstone,faultUV);
      float pit=1.-smoothstep(.28,.65,fault.b);
      float cover=kind==22?.18:kind==23?-.13:kind==20?-.21:.0;
      float velvet=.56*fault.a+.31*lush+.13*grit.a;
      verdigris=smoothstep(.63,.81,velvet+cover+.14*rim+.08*foot+.09*pit);
      vec3 lichen=mix(vec3(.053,.102,.056),vec3(.35,.47,.108),smoothstep(.41,.89,velvet));
      vec3 mineral=color*vec3(.84,.84,.73)*(.54+.68*fault.b+.23*(veins.b-.63));
      color=mix(mineral,lichen,verdigris*.91);
      color*=.85+.24*rim;
      ao=(.95-.23*pit)*mix(.57,1.,smoothstep(0.,68.,altitude)+rim*foot);
      rough=.66+.16*verdigris+.095*grit.a;
      bump=.45*bump+1.68*(fault.rg-.5);
      if(kind==20){
        // North and south now expose the same stone risers to the camera.
        float grade=clamp(1.+local.z/(${drop}.0*court.z),0.,1.);
        color*=mix(.76,1.04,grade);
        emit=decodeSRGB(color)*(.16+.27*(1.-rim));
      }else if(kind==28){
        float tide=8.+4.*sin(time*1.6+local.x*.033+local.y*.019)+grit.a*9.;
        float wet=1.-smoothstep(tide,tide+24.,local.z);
        color*=mix(vec3(1.),vec3(.54,.77,.89),wet);
        rough=mix(rough,.23,wet);
        emit=vec3(.001,.027,.039)*wet*wet*(.21+grit.a);
      }
    }
    normal=normalize(normal+(tangent*bump.x+bitangent*bump.y)*(metal>.5?.14:.51));
  }
  vec2 ground=pos.xy-vec2(0.,rise*pos.z);
  vec2 st=(ground-extent.xy)/extent.zw*.5+.5;
  if(kind<30){
    ao*=roomAO(ground);
    vec2 foot=texture(roots,ground/(2.*extent.xy)).rg;
    float shadeRoot=foot.r*(kind==25?1.:1.-smoothstep(5.,65.,local.z));
    if(kind==25)ao*=1.-.61*foot.g*foot.g;
    ao*=1.-.72*shadeRoot;
    color*=mix(vec3(1.),vec3(.51,.68,.38),shadeRoot);
  }
  Surface m=Surface(decodeSRGB(color),normal,rough,metal,ao);
  float daylight=kind==25?mix(textureLod(shipLight,st,1.3).g,textureLod(shipLight,st,3.1).g,.56):shade(pos+N*1.5);
  if(kind==25&&pos.z<-.5){
    float fill=.24*(1.-smoothstep(130.,201.,length((ground-court.xy)/court.z)));
    daylight=mix(daylight,1.,fill);
  }
  // Diffuse sky transmitted through leaf clusters softens self-shadowing
  // from the solid hull without brightening the ground beneath them.
  if((kind>=30&&kind<=31)||kind==44||kind==45)daylight=.49+.51*daylight;
  else if(kind==10)daylight=.23+.77*daylight;
  else if(kind==11||kind==8)daylight=.32+.68*daylight;
  else if((kind>=33&&kind<=38)||kind>=46)daylight=.35+.65*daylight;
  vec3 light=skyKey(m,eye,daylight);
  if(kind==25)light+=courtLight(m,eye);
  light+=nearby(m,eye,ao,3.04)*vec3(1.08,.94,.71)*lampGain;
  if(flash[0].w>.5)light+=any(lessThan(flashHeight,vec4(0.)))||pos.z<-.5?
    courtFlash(m,eye):shotLight(m,eye,pos.xy);
  ivec2 cell=clamp(ivec2(pos.xy/96.),ivec2(0),textureSize(glowCells,0)/ivec2(3,1)-1);
  for(int i=0;i<3;i++){
    vec4 source=texelFetch(glowCells,ivec2(cell.x*3+i,cell.y),0);
    if(source.w==0.)break;
    vec3 delta=source.xyz-pos;
    float f=max(0.,1.-dot(delta,delta)/(source.w*source.w));
    if(f==0.)continue;
    vec3 hue=source.w<0.?vec3(.59,.16,1.):vec3(.031,.88,.72);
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
