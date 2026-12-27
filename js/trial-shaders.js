import {directLighting,outputTransform} from "./pbr-shading.js";
import {RISE} from "./quay-geometry.js";
import {trial} from "./trial-layout.js";

export const trialVertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec2 surface;
uniform vec4 view;
uniform vec2 pulse;
out vec3 pos,N;
out vec2 uv;
flat out float shade;
flat out int kind;
void main(){
  const float rise=${RISE};
  kind=int(surface.x);
  pos=position;N=normal;uv=st;shade=surface.y;
  if(kind==0){
    pos.xy=view.xy+st*view.zw;
    gl_Position=vec4((st-.5)*vec2(2.,-2.),.98,1.);
    return;
  }
  if(kind==12){
    pos.x+=st.y*3.*sin(position.x*.023+pulse.x*2.7+st.y*1.6);
  }
  vec2 ground=pos.xy-vec2(0.,pos.z*rise);
  gl_Position=vec4((ground-view.xy)/view.zw*vec2(2.,-2.)+vec2(-1.,1.),
      -((pos.y-view.y)*rise+pos.z)/max(5000.,view.w+1500.),1.);
  // An upright volcanic cutout can be wider than its cliff. Keep every
  // coastal layer behind the playable surface, except the outer south face.
  if((kind==8||kind==9)&&shade<1.&&pos.y<820.)gl_Position.z=.76-pos.y*.0003;
}`;

export const trialFragment=`#version 300 es
precision highp float;
const float gain_exposure=1.;
${directLighting}
${outputTransform}
in vec3 pos,N;
in vec2 uv;
flat in float shade;
flat in int kind;
uniform sampler2D paving,relief,decor,masonry,irradiance,tide,foam;
uniform vec2 pulse;
uniform vec3 shots[4],tints[4];
out vec4 color;
const vec2 span=vec2(${trial.width/trial.unit}.,${trial.height/trial.unit}.);
const vec2 centre=vec2(${trial.center[0]}.,${trial.center[1]}.);
vec3 sea(vec2 p,float t){
  // Two drifting layers of the Campaign wave painting over a deep red abyss.
  vec2 u=p/vec2(430.,245.);
  vec3 swell=texture(tide,u+vec2(.015,.009)*t).rgb;
  vec3 ripple=texture(tide,u*1.46+vec2(-.023,.017)*t+swell.gb*.065).rgb;
  float f=clamp(swell.g*1.6+ripple.b*.88,0.,1.);
  float edge=texture(foam,(p+vec2(188.,220.)+ripple.gb*21.)/vec2(2048.,1536.)).r;
  float crest=smoothstep(.35,.8,f+edge*.43);
  vec3 c=vec3(.001,.004,.012)+vec3(.021,.017,.031)*sqrt(f);
  c+=vec3(.13,.006,.008)*f*f;
  c+=vec3(.75,.11,.015)*edge*crest*(.7+.3*sin(.033*p.x+t));
  c+=vec3(.19,.012,.003)*edge*(swell.r+f*.23);
  // Copper reflections break up in the troughs outside the lanterns.
  vec2 lamp=abs(p-vec2(836.,462.));
  float streak=min(abs(lamp.x-165.),abs(lamp.x-668.));
  float reflection=1.-smoothstep(3.,43.,abs(streak+26.*(swell.g-.18)));
  c+=vec3(.78,.32,.053)*reflection*smoothstep(.22,.74,f)*smoothstep(300.,471.,lamp.y);
  return c;
}

void main(){
  float t=pulse.x;
  if(kind==0){
    color=vec4(display(tone(sea(pos.xy,t))),1.);return;
  }
  vec2 p=pos.xy;
  vec3 light=texture(irradiance,p/span).rgb;
  float flicker=.93+.06*sin(t*9.7+p.x*.03)+.03*cos(t*16.5+p.y*.017);
  float heat=light.g*flicker;
  float fire=.82+.17*sin(2.5*t+p.x*.012)+pulse.y*.3;
  float arc=light.b*fire;
  float ao=1.,metal=0.,rough=.86;
  vec3 base,emission=vec3(0.),n=N;
  if(kind>=7){
    int tile=kind-7;
    vec2 cell=vec2(tile%4,tile/4);
    vec4 ink=texture(decor,(cell*512.+8.+496.*uv)/vec2(2048.,1536.));
    if(ink.a<.42)discard;
    base=ink.rgb;
    if(kind==7){
      base*=vec3(.31,.305,.33);
      ao=light.r;
    }else if(kind==8||kind==9){
      float glow=smoothstep(.045,.6,base.r-base.b);
      emission=glow*base*vec3(.91,.42,.29)*fire*shade;
      heat=0.;
      base*=vec3(.33,.31,.38)*shade;
      ao=smoothstep(.0,.47,1.-uv.y)*.86;
    }else if(kind==11){
      emission=base*vec3(1.,.73,.26)*flicker;
    }else if(kind==10){
      emission=base*smoothstep(.12,.6,base.b-base.r)*fire;
    }
  }else if(kind==1){
    vec2 st=(p+vec2(64.,91.))/vec2(625.,517.);
    vec4 data=texture(relief,st);
    n=normalize(vec3((data.rg-.5)*1.58,1.));
    rough=clamp(data.b,.55,.89);
    base=texture(paving,st).rgb*vec3(.86,.61,.77);
    ao=light.r*(.79+.25*smoothstep(.22,.75,data.a));
    // The pentagram is an inlay on the same rough stone, with an independent
    // emissive channel for the runes and the sudden-death pulse.
    vec2 q=(p-centre)/vec2(287.,173.);
    float r=length(q);
    if(r<1.){
      vec2 inset=(vec2(8.,1032.)+(q*.5+.5)*vec2(1008.,496.))/vec2(2048.,1536.);
      vec3 sigil=texture(decor,inset).rgb;
      float star=pow(abs(cos(4.*atan(q.y,q.x+.00001))),12.);
      float edge=1.-smoothstep(.71+.24*star,.819+.18*star,r);
      float brass=smoothstep(.035,.21,sigil.r-sigil.g);
      float violet=smoothstep(.048,.26,sigil.b-sigil.g);
      base=mix(base,sigil*.71,edge*.94);
      emission+=edge*fire*(vec3(.18,.005,.002)*brass+vec3(.17,.041,.5)*violet);
      emission+=vec3(.037,.006,.12)*(1.-smoothstep(.0,.63,r))*fire;
      metal=.46*brass*edge;
    }
  }else{
    // Stonework is mapped in local courses, separate from the flagstones.
    vec2 st=(abs(N.z)>.65?p:vec2(dot(p,vec2(N.y,-N.x)),pos.z))/173.;
    vec3 slate=texture(masonry,st).rgb;
    base=slate*vec3(.75,.51,.66);
    if(kind==3){metal=.55;base*=.39;rough=.5;}
    if(kind==4||kind==5){
      vec2 grain=fract(st*.77);
      vec3 hammered=textureLod(decor,(vec2(1544.,520.)+496.*grain)/vec2(2048.,1536.),0.).rgb;
      base=mix(vec3(.28,.089,.017),hammered,.65)*(kind==5?1.6:.74);
      metal=.65;rough=.35;
    }
    if(kind==6){
      base=vec3(.22,.012,.02);
      emission=vec3(1.85,.073,.005)*shade*shade*fire;
      emission+=vec3(1.,.51,.19)*smoothstep(1.,2.,shade);
    }
    base*=shade;
    ao=.58+.42*smoothstep(-1.,24.,pos.z);
    if(pos.z<0.){
      heat*=smoothstep(-52.,0.,pos.z);
      emission+=vec3(.068,.009,.006)*smoothstep(0.,103.,-pos.z)*fire*slate.r;
    }
  }
  Surface m=Surface(base,n,rough,metal,ao);
  vec3 V=normalize(vec3(0.,${RISE},1.));
  vec3 c=base*vec3(.59,.53,.73)*(.83+.17*n.z);
  c+=direct(m,V,normalize(vec3(-.44,-.52,1.)),vec3(2.15,1.83,1.76));
  c+=direct(m,V,normalize(vec3(.65,.92,.6)),vec3(.89,.46,.32));
  vec3 orange=vec3(1.,.285,.051);
  if(kind==4||kind==5){
    // Cool high edge and warm grazing reflections on worn metal facets.
    vec3 R=reflect(-V,n);
    float band=pow(max(0.,1.-abs(R.z-.25)),4.);
    float shine=pow(max(0.,dot(R,normalize(vec3(-.72,-.63,.32)))),6.);
    float ridge=pow(max(0.,dot(R,normalize(vec3(.56,-.52,.62)))),10.);
    c=c*(.29+band*.66+2.6*shine+1.93*ridge)
      +vec3(1.,.78,.44)*(.46*shine+.16*ridge+.03*band);
    if(kind==5)c+=vec3(.26,.118,.043)*(.89+.5*n.z);
  }
  if(kind==1){
    c+=heat*orange*(base*5.2+.086);
    c+=orange*heat*.083*pow(clamp(n.z+.8*n.y-.31*n.x,0.,1.),8.);
  }else if(kind!=8&&kind!=9){
    c+=heat*(base*1.52+.022)*orange;
  }
  c+=arc*vec3(.106,.003,.001)+base*vec3(.39,.025,.02)*pulse.y;
  c=c*ao+emission;
  if(kind==8||kind==9)c=mix(sea(p-vec2(0.,pos.z*${RISE}),t),c,smoothstep(.015,.39,1.-uv.y));
  for(int i=0;i<4;i++){
    vec2 delta=(shots[i].xy-p)*shots[i].z;
    float fall=max(0.,1.-dot(delta,delta));
    c+=tints[i]*tints[i]*fall*fall*.27;
  }
  color=vec4(display(tone(c)),1.);
}`;
