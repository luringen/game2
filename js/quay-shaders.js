import {loungeMotion,loungeSurface} from "./lounge-shaders.js";
import {RISE} from "./quay-geometry.js";

// Off-centre orthographic projection. Camera looks down and north along
// (0,-RISE,-1). The vertical frustum compensates for cos(pitch), then the
// existing canvas transform applies pitchScale exactly once, including HUD aim.
const transform=`
uniform vec4 extent;
const float rise=${RISE};
vec3 toSun(vec3 p){
  return vec3((p.xy+vec2(.73,.48)*p.z-extent.xy)/extent.zw,-p.z/850.);
}
`;
export const shadowVertex=`#version 300 es
layout(location=0) in vec3 position;
${transform}
void main(){gl_Position=vec4(toSun(position),1.);}
`;
export const shadowFragment=`#version 300 es
precision highp float;
void main(){}
`;

export const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec3 color;
layout(location=4) in vec2 surface;
uniform vec4 view;
uniform int broken;
uniform bool lounge;
uniform float time;
out vec3 pos,N,base;
out vec2 uv;
flat out int kind;
${transform}
void main(){
  vec3 p=position;
  kind=int(surface.x);
  float t=time;
  if(surface.y>=3.){
    if((broken&(1<<(int(surface.y)-3)))!=0)p.z=-9000.;
  }else if(surface.y>0.){
    p.z+=3.8*sin(t*1.25+p.x*.003);
    p.x+=1.8*cos(.91*t);
    if(surface.y>1.){
      p.y+=sin(st.y*3.14159)*(5.*sin(t*2.7+st.y*7.+st.x*5.)+2.*sin(t*5.+st.x*19.));
    }
  }

  ${loungeMotion}
  if(kind==6)p.z+=1.9*sin(dot(p.xy,vec2(.018,.031))+t*1.6)+1.2*sin(p.x*.06-t);
  pos=p;N=normal;base=color;uv=st;
  vec2 ground=p.xy-vec2(0.,p.z*rise);
  gl_Position=vec4((ground-view.xy)/view.zw*vec2(2.,-2.)+vec2(-1.,1.),
                  -((p.y-view.y)*rise+p.z)/max(5000.,view.w+1500.),1.);
}
`;

export const fragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 pos,N,base;
in vec2 uv;
flat in int kind;
out vec4 outColor;
uniform sampler2D stone,wood,harbor,body,weapon,artwork;
uniform highp usampler2D cells;
uniform sampler2DShadow depths;
uniform vec4 lights[128];
uniform bool arena;
uniform vec4 flash[4];
uniform vec3 flashColor[4];
uniform float time,opacity;
uniform vec4 view;
${transform}
float noise(vec2 p){
  vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float shade(vec3 p){
  vec3 q=toSun(p)*.5+.5;
  if(any(greaterThan(abs(q.xy-.5),vec2(.497))))return 1.;
  q.z-=.00135;
  vec2 d=vec2(.00045,.00017);
  return .25*(texture(depths,q+vec3(d,0.))+texture(depths,q-vec3(d,0.))+
              texture(depths,q+vec3(-d.y,d.x,0.))+texture(depths,q+vec3(d.y,-d.x,0.)));
}
vec3 bay(vec2 p,float lit){
  float t=time;
  vec2 farPlane=p-.062*(view.xy+.5*view.zw-vec2(410.,375.));
  vec2 art=(farPlane+vec2(712.,387.))/vec2(2048.,809.);
  art.x=abs(fract(.5+.5*art.x)*2.-1.);

  // Matte beyond the waterline, with a gentler fall of spray in the two chutes.
  vec3 far=texture(harbor,vec2(art.x,clamp(art.y,.002,.998))).rgb;
  float stream=exp(-pow(abs((art.x-.839)*68.),2.))+exp(-pow(abs((art.x-.217)*83.),2.));
  far+=stream*vec3(.22,.6,1.)*(.09+.085*sin(art.y*141.-t*9.+art.x*400.));
  vec2 w=p/vec2(475.,338.);
  float a=sin(dot(w,vec2(14.,21.))+t*1.35)+sin(w.x*28.-w.y*11.-t);
  vec2 drift=vec2(.015*sin(23.*w.y+t),a*.005);
  vec3 wave=textureLod(harbor,vec2(fract(w.x*.42+t*.007+drift.x),.59+.35*abs(fract(w.y*.38+drift.y)*2.-1.)),.8).rgb;
  vec3 ripple=textureLod(harbor,vec2(fract(-w.x*.77+t*.018),.65+.27*abs(fract(w.y*.32-t*.019-drift.y)*2.-1.)),.7).rgb;
  float crest=wave.g*.6+ripple.b*.46;
  vec3 sea=mix(vec3(.008,.066,.12),vec3(.03,.38,.43),.4+.085*a);
  sea+=wave*vec3(.32,.68,.67)+ripple*.34;
  float foamlet=textureLod(harbor,vec2(fract(.81*w.x+.06*a),.63+.32*fract(1.48*w.y-t*.033)),.2).g;
  sea+=vec3(.36,.6,.62)*max(0.,foamlet-.17);
  sea+=vec3(.36,.78,.85)*smoothstep(.24,.56,crest);
  // Two travelling scales of capillary waves break up the larger swells.
  float flow=sin(w.y*73.+a+t*2.)+.5*sin(w.y*143.+w.x*14.+a*2.-t*3.);
  float current=sin(w.x*31.-w.y*23.+a-t*1.3);
  sea+=vec3(.24,.48,.54)*smoothstep(1.38,1.9,flow+.5*current)*(.17+crest);
  sea*=.68+.32*lit;
  if(!arena)return sea;
  // Refract the waterline in the galleon's own frame of reference.
  vec2 hull=mat2(.855,.519,-.519,.855)*(p-vec2(-213.,260.));
  float beam=clamp(1.-pow(abs((hull.x+65.)/374.),2.),0.,1.);
  float keel=max(max(-356.-hull.x,hull.x-298.),abs(hull.y)-16.-56.*beam);
  float surge=max(0.,keel-9.-6.*a);
  sea*=.65+.35*smoothstep(0.,41.,surge);
  sea+=vec3(.39,.8,.89)*exp(-surge*.11)*(.13+.15*flow+.97*crest);
  if(hull.x<25.&&hull.x> -370.&&hull.y>0.){
    float glitter=sin(.91*p.y+.6*flow)+sin(.076*p.x+.13*flow);
    sea+=vec3(1.,.51,.13)*exp(-abs(keel-31.)*.044)*smoothstep(1.2,2.,glitter)*.49;
  }
  float foam=0.;
  for(int j=0;j<3;j++){
    vec2 d=p-vec2(-234.,656.)-float(j)*vec2(23.,-124.);
    foam+=exp(-abs(length(d*vec2(.8,1.35))-52.-5.*a)/4.);
  }
  sea+=vec3(.39,.73,.85)*foam*(crest+.08*flow);
  sea+=vec3(.4,.96,1.)*stream*(.07+crest)*exp(-abs(p.y-64.)/83.);
  vec2 d=min(min(abs(p-vec2(803.,135.)),abs(p-vec2(1474.,81.))),
             min(abs(p-vec2(2432.,104.)),abs(p-vec2(3210.,419.))));
  float spume=length(d*vec2(.73,1.42));
  sea+=vec3(.4,.8,.95)*exp(-spume*.029)*(.58+crest*1.6+.17*flow);
  sea+=vec3(.51,.89,1.)*exp(-abs(spume-43.+4.*a)*.17)*(.18+.7*crest);
  return mix(far*.91,sea,smoothstep(52.,109.,farPlane.y+5.*a));
}
${loungeSurface}
void main(){
  vec2 p=pos.xy-vec2(0.,rise*pos.z);

  float sun=shade(pos);
  vec3 rgb;
  if(kind==6){
    rgb=bay(p,sun);
  }else if(lounge&&kind!=10&&(pos.x<2800.||kind==7)){
    rgb=saloon(p,sun);
  }else if(kind==12){
    float down=uv.y*1.2+time*.84;
    vec2 sampleUV=vec2(uv.x+.019*sin(21.*down+17.*uv.x),down);
    float edge=abs(2.*uv.x-1.);
    float streak=texture(wood,sampleUV.yx*vec2(.18,.74)).r;
    float veil=texture(harbor,vec2(.207+.016*uv.x,.19+.23*sin(uv.y*1.9))).g;
    float spray=pow(1.-uv.y,7.);
    if(edge>.98+.035*sin(uv.y*61.+time*9.))discard;
    rgb=mix(vec3(.015,.09,.16),vec3(.68,.94,1.),
      (.16+streak*1.25+.39*veil+.55*spray+.07*sin(76.*down+uv.x*27.))*(1.-edge*edge*.93));
  }else{
    vec3 n=normalize(N);
    if(kind==10){
      vec4 painted=texture(artwork,uv);
      if(painted.a<.32)discard;
      vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
      float moon=.82+.17*abs(normal.z)+.09*sin(pos.x*.003+pos.y*.001+time*.25);
      outColor=vec4(painted.rgb*moon*(.66+.34*sun),1.);
      return;
    }
    if(dot(n,vec3(0.,rise,1.))<0.)n=-n;
    vec3 l=normalize(vec3(-.73,-.48,1.));
    vec3 halfVec=normalize(l+normalize(vec3(0.,rise,1.)));
    float rim=1.-abs(dot(n,normalize(vec3(0.,rise,1.))));
    float shine=pow(max(0.,dot(n,halfVec)),17.);
    vec3 pigment=base;
    float grain=texture(stone,uv*1.24+.03).g*6.8;
    if(kind==0||kind==1)pigment*=.46+.47*grain;
    if(kind==2)pigment*=.31+texture(wood,uv).rgb*3.6;
    if(kind==4)pigment*=grain*.68+.2;
    if(kind==11){
      vec2 uvRock=(pos.xy+pos.z*vec2(.36,-1.))*.005;
      float stoneVein=texture(stone,uvRock).g+texture(stone,uvRock*1.72).b;
      vec2 facet=1.-abs(2.*fract(uvRock*vec2(1.26,.59))-1.);
      vec3 rock=texture(harbor,vec2(.006,.009)+facet*vec2(.12,.159)).rgb;
      pigment=base*(.21+1.13*stoneVein)+rock*vec3(.91,.88,.79);
      pigment+=vec3(.1,.18,.24)*pow(rim,2.4)*grain;
      pigment+=vec3(.02,.19,.23)*exp(-abs(pos.z+95.)*.058);
    }
    if(kind==9){
      float border=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      pigment*=.71+.16*grain+.07*sin(uv.x*93.);
      if(abs(border-.031)<.004)pigment=vec3(.86,.51,.19);
      vec2 q=uv-vec2(.5,.42);
      q.y=(q.y-.08)*1.58;
      q.x=abs(q.x);
      float crest=abs(length(q)-.214);
      bool skull=length(q-vec2(0.,.04))<.122||q.x<.072&&q.y>-.11&&q.y<0.;
      bool eye=length((q-vec2(.061,.026))*vec2(1.,1.35))<.038||length(q-vec2(0.,-.027))<.015;
      bool sabre=abs(q.x*.64-abs(q.y+.078))<.014&&q.x<.226;
      if(crest<.005||(skull||sabre)&&!eye)pigment=vec3(.94,.68,.42)*(.64+.36*grain);
      pigment*=1.32+.17*sin(uv.x*38.+uv.y*7.+.4*sin(time*1.8));
    }
    if(kind==5){
      vec2 st=pos.xy/51.;
      vec2 f=fract(st),cell=floor(st);
      vec2 tile=mix(f,1.-f,step(vec2(.5),vec2(noise(cell+32.),noise(cell-62.))));
      vec2 atlas=vec2(.066,.007)+vec2(.117,.067)*tile;
      pigment=texture(stone,atlas).rgb*(1.01+.28*noise(cell));
      float joint=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*51.;
      pigment*=.4+.6*smoothstep(.15,1.1,joint);
      pigment+=.047*(1.-smoothstep(.5,1.7,min(f.x,f.y)*51.));
      grain=(pigment.g-.12)*9.;
      vec2 d=max(abs(abs(p-vec2(1400.,1220.))-vec2(700.,420.))-vec2(148.,128.),0.);
      pigment*=1.-.6*exp(-length(d)/18.);
      pigment=vec3(.014,.007,.004)+pigment*vec3(1.09,1.01,.92);
      pigment*=1.-.56*exp(-max(0.,length(p-vec2(953.,728.))-86.)/23.);
    }
    vec3 cold=vec3(.39,.405,.49)+vec3(.68,.65,.66)*max(dot(n,l),0.)*(.2+.8*sun);
    rgb=pigment*cold;
    if(kind==0||kind==1||kind==2){
      vec2 coord=pos.xy+pos.z*vec2(.6,.9);
      float patina=texture(stone,coord*.0021).g;
      rgb*=.62+.23*noise(floor(coord*1.2))+1.68*patina;
    }
    if(kind==11)rgb+=vec3(.19,.36,.48)*max(.0,n.z+.16)*(.18+.36*grain);
    if(kind==1)rgb+=vec3(.87,.64,.31)*(.33*shine+.21*rim)*(.44+.56*sun);
    if(kind==7||kind==8){
      vec3 albedo=kind==7?texture(body,uv).rgb:texture(weapon,uv).rgb;
      float v=dot(albedo,vec3(.28,.55,.17));
      float blue=smoothstep(.2,.82,albedo.b-albedo.r);
      rgb=mix(vec3(.085,.091,.119),vec3(.95,.7,.39),v)*cold;
      rgb+=vec3(.61,.5,.38)*(shine*.8+rim*rim*.43);
      rgb+=vec3(.01,.58,.6)*blue*(.81+.16*sin(time*2.3+pos.z*.043));
    }
    // Local amber falloff and narrow specular reflections on the wet stone.
    uvec4 nearLights=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
    for(int j=0;j<4;j++){
      int i=int(nearLights[j])-1;
      if(i<0)break;
      vec3 v=lights[i].xyz-pos;
      float r2=dot(v,v),k=lights[i].w;
      if(r2>37000.*k*k)continue;
      float power=(1.-smoothstep(.06,1.,r2/(37000.*k*k)))*k;
      power*=.95+.08*sin(4.3*time+lights[i].x)+.033*sin(11.*time+lights[i].y);
      if(kind==1||kind==7||kind==8)power*=.39;
      float diffuse=max(0.,dot(n,normalize(v)));
      float refl=0.;
      if(kind==5||kind==2){
        vec2 streak=v.xy+vec2(0.,v.z*.97);
        refl=exp(-dot(streak*vec2(.005,.00055),streak))*(.12+max(0.,grain)*.68);
      }
      rgb+=vec3(1.,.51,.155)*power*(pigment*(.26+diffuse)*4600./(r2+2200.)+refl);
    }
    if(kind==7||kind==8)rgb+=.11*vec3(.44,.55,.72)*max(n.z,0.);
    if(kind==5){
      vec2 center=(p-vec2(1400.,1220.))/1080.+.5;
      if(max(abs(center.x-.5),abs(center.y-.5))<.5){
        vec4 inlay=texture(artwork,center);
        rgb=mix(rgb,inlay.rgb*(.82+.14*grain+.13*sun),inlay.a);
      }
      float glow=max(0.,1.-length(p-vec2(953.,735.))/185.);
      rgb+=vec3(.07,.037,.014)*glow;
    }
    if(kind==3)rgb=vec3(1.,.54,.12)+vec3(0.,.35,.27)*abs(n.y)+.07*sin(6.*time+pos.x);
  }
  for(int j=0;j<4;j++){
    if(flash[j].w<.5)break;
    float power=max(0.,1.-distance(p,flash[j].xy)/flash[j].z);
    rgb+=flashColor[j]*(power*power*.00145);
  }
  outColor=vec4(rgb,1.)*opacity;
}
`;
