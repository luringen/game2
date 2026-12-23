import {loungeMotion} from "./lounge-shaders.js";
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
// The default disabled attribute (0,0,0,1) leaves ordinary meshes alone.
// Opposite batteries differ by a half turn, including in all shadow maps.
export const mountVertex=`
layout(location=5) in vec4 mount;
vec3 mounted(vec3 p){return vec3(p.xy*mount.w,p.z)+mount.xyz;}
`;
export const shadowVertex=`#version 300 es
layout(location=0) in vec3 position;
${mountVertex}
${transform}
void main(){gl_Position=vec4(toSun(mounted(position)),1.);}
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
uniform bool lounge,arena;
uniform vec4 lid;
uniform float time;
out vec3 pos,N,base;
out vec2 uv;
flat out int kind;
${mountVertex}
${transform}
void main(){
  vec3 p=mounted(position);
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
  if(arena&&kind==4&&position.z>0.&&position.z<99.&&
    (position.y<216.||position.y>2240.||position.x<0.||position.x>2860.)){
    p.x+=sin(time*1.86+position.z*.064+position.x*.015)*4.*(1.-position.z/99.);
  }
  if(kind==6)p.z+=1.9*sin(dot(p.xy,vec2(.018,.031))+t*1.6)+1.2*sin(p.x*.06-t);
  N=vec3(normal.xy*mount.w,normal.z);
  if(lounge&&surface.y==-4.){
    mat2 turn=mat2(lid.z,-lid.w,lid.w,lid.z);
    p.xz=lid.xy+turn*(p.xz-lid.xy);
    N.xz=turn*N.xz;
  }
  pos=p;base=color;uv=st;
  vec2 ground=p.xy-vec2(0.,p.z*rise);
  gl_Position=vec4((ground-view.xy)/view.zw*vec2(2.,-2.)+vec2(-1.,1.),
                  -((p.y-view.y)*rise+p.z)/max(5000.,view.w+1500.),1.);
}
`;

export const worldHeader=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 pos,N,base;
in vec2 uv;
flat in int kind;
out vec4 outColor;
uniform sampler2D stone,wood,harbor,body,weapon,artwork,slate;
uniform highp usampler2D cells;
uniform sampler2DShadow depths;
uniform vec4 lights[128];
uniform bool arena,island,hall,hill;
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
`;
export const shotLighting=`
  for(int j=0;j<4;j++){
    if(flash[j].w<.5)break;
    float power=max(0.,1.-distance(p,flash[j].xy)/flash[j].z);
    rgb+=flashColor[j]*(power*power*.00145);
  }
  outColor=vec4(rgb,1.)*opacity;
`;
export const fragment=worldHeader+`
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
  vec3 swell=textureLod(slate,p*vec2(.0021,.0048)+vec2(.019*t,.013*t)+drift,.5).rgb;
  vec3 wrinkle=textureLod(slate,p*vec2(.003,.011)-vec2(.012*t,.021*t)+.07*swell.rg,.75).rgb;
  float sheen=dot(wrinkle.rg+swell.rg-1.,vec2(.31,.85));
  float peak=smoothstep(.22,.62,sheen+.068*a);
  sea=sea*vec3(.69,.78,.85)+vec3(.07,.41,.42)*peak;
  sea+=vec3(.84,.9,1.)*pow(peak,5.)*smoothstep(.23,.52,crest+.19*wave.r);
  sea*=.59+.41*lit;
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
  // Submerged footings and breaking water below each line of piles.
  vec2 run=p-vec2(-227.,586.);
  vec2 quay=vec2(dot(run,vec2(.756,-.654)),dot(run,vec2(.654,.756)));
  vec2 pier=p-vec2(336.,85.);
  float landing=length(max(abs(quay-vec2(280.,0.))-vec2(280.,47.),0.));
  landing=min(landing,length(max(abs(pier-vec2(175.,0.))-vec2(175.,36.),0.)));
  float lap=abs(landing-8.+a*4.+sheen*15.);
  sea*=.57+.43*smoothstep(0.,36.,landing);
  sea+=vec3(.42,.77,.83)*exp(-lap*.107)*(.12+peak+smoothstep(.49,.74,swell.b));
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
  sea+=vec3(.51,.89,1.)*exp(-abs(spume-43.+4.*a+9.*sheen)*.17)*(.18+.7*crest);
  sea+=vec3(.44,.76,.8)*exp(-spume*.021)*(.32+1.2*peak+.46*wrinkle.b);
  // Amber streams extend below the actual lanterns rather than the camera.
  uvec4 ids=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
  for(int j=0;j<4;j++){
    int i=int(ids[j])-1;if(i<0)break;
    vec2 delta=lights[i].xy-p+vec2(35.*sheen,121.);
    float streak=exp(-dot(delta*vec2(.0016,.000087),delta));
    sea+=vec3(.99,.52,.155)*streak*lights[i].w*(.04+1.6*peak);
  }
  float spray=texture(slate,p/vec2(611.,157.)-vec2(.017*t,.0)).b;
  float fog=(.05+.28*spray)*exp(-abs(farPlane.y-89.)*.012);
  return mix(mix(far*.83,sea,smoothstep(52.,119.,farPlane.y+5.*a)),vec3(.22,.42,.49),fog);
}
// The continuous mineral map is cut into courses of different lengths.
// Bevel and grazing light are evaluated in world units, independent of DPR.
vec3 paving(inout vec3 n,out float grain,out float wet){
  vec2 p=pos.xy;
  float row=floor(p.y/49.);
  float span=73.+floor(noise(vec2(row,21.))*4.)*12.;
  vec2 grid=vec2((p.x+span*noise(vec2(row,81.)))/span,p.y/49.);
  vec2 tile=floor(grid),q=fract(grid);
  float pick=noise(tile+12.);
  vec2 uvRock=p/473.+vec2(pick,noise(tile-22.));
  vec3 rock=textureLod(slate,uvRock,.47).rgb;
  vec3 chips=textureLod(slate,p*.0054,.29).rgb;
  vec2 dist=(.5-abs(q-.5))*vec2(span,49.);
  dist+=.86*(chips.rg-.5);
  float joint=min(dist.x,dist.y)-.54*max(0.,.39-rock.b);
  vec2 shoulder=(1.-smoothstep(vec2(.26),vec2(1.86),dist))*sign(q-.5);
  float mineral=.67*rock.b+.33*chips.b;
  vec2 slope=(rock.rg-.5)*.49+(chips.rg-.5)*.24;
  n=normalize(vec3(slope-.57*shoulder,1.));
  float wash=textureLod(slate,p*.00081,1.).b;
  float cut=.46+.54*smoothstep(.08,1.15,joint);
  wet=.13+.87*smoothstep(.26,.79,wash+.24*pick-.24*mineral);
  grain=clamp(.17+mineral*1.14+.92*length(slope),.1,1.17);
  float value=.49+.47*mineral+.17*pick+.28*wash;
  vec3 tone=mix(vec3(.129,.143,.178),vec3(.183,.168,.182),smoothstep(.62,1.,pick)*.81);
  vec3 color=value*tone+vec3(.016)*smoothstep(.65,.94,rock.b);
  float chipsOut=smoothstep(.43,.78,mineral+.095*noise(floor(pos.xy*1.1)));
  color+=vec3(.067,.062,.054)*max(0.,shoulder.x+shoulder.y)*(.62+chipsOut);
  color+=vec3(.063,.064,.067)*(mineral-.43)+vec3(.021)*chipsOut;
  color+=vec3(.14,.125,.11)*smoothstep(.65,.97,rock.b)*max(0.,.35-slope.x-slope.y);
  vec2 d=max(abs(abs(p-vec2(1400.,1220.))-vec2(700.,420.))-vec2(148.,128.),0.);
  cut*=1.-.6*exp(-length(d)/18.);
  cut*=1.-.55*exp(-max(0.,length(p-vec2(953.,728.))-84.)/21.);
  return color*cut;
}
vec3 marquetry(vec3 under,vec2 p,vec3 n,float grain,float sun){
  vec2 d=p-vec2(1400.,1220.),u=d/1080.+.5;
  float extent=max(abs(d.x),abs(d.y));
  if(extent>=540.)return under;
  vec4 ink=textureLod(artwork,u,.12);
  float relief=textureLod(artwork,u+vec2(.00071,.00043),.12).r-
               textureLod(artwork,u-vec2(.00071,.00043),.12).r;
  float gold=smoothstep(.056,.25,ink.r-ink.b);
  float velvet=1.-smoothstep(148.,158.,extent);
  float weave=textureLod(slate,d*.008,.2).b;
  float patina=textureLod(slate,p*.002,0.).b;
  float gleam=pow(max(0.,dot(n,normalize(vec3(.14,-.07,1.)))),40.);
  vec3 metal=ink.rgb*(.65+.24*grain+.21*sun)+
    vec3(1.,.72,.38)*gold*gleam*(.17+.28*patina);
  vec3 fabric=ink.rgb*vec3(.91,.82,.78)*(.76+.46*weave+.18*patina);
  vec3 inlay=mix(metal,fabric,velvet*(1.-gold));
  inlay+=vec3(.58,.47,.32)*clamp(relief,-.16,.19);
  return mix(under,inlay,ink.a);
}
uniform highp sampler2DArray grainMaps;
void main(){
  vec2 p=pos.xy-vec2(0.,rise*pos.z);

  float sun=shade(pos);
  vec3 rgb;
  if(kind==20){
    vec2 gap=min(uv,1.-uv);
    float edge=min(gap.x,gap.y);
    float surge=sin(uv.x*27.+uv.y*54.-time*2.7)*.006;
    rgb=bay(p,sun)*(.47+.53*smoothstep(.02,.16,edge));
    rgb+=vec3(.04,.31,.36)*exp(-abs(edge-.06-surge)*63.);
  }else if(kind==6){
    rgb=bay(p,sun);
  }else if(kind==12){
    float down=uv.y*1.2+time*.84;
    vec2 sampleUV=vec2(uv.x+.019*sin(21.*down+17.*uv.x),down);
    float edge=abs(2.*uv.x-1.);
    float streak=texture(slate,sampleUV*vec2(.134,.021)).b*.61;
    float strands=texture(slate,sampleUV*vec2(.293,.043)+vec2(.011,.072*time)).r;
    streak+=.43*pow(strands,3.)+.09*sin(uv.x*145.+12.*down);
    float veil=texture(harbor,vec2(.207+.016*uv.x,.19+.23*sin(uv.y*1.9))).g;
    float spray=pow(1.-uv.y,4.)+smoothstep(.57,.72,strands)*.21;
    if(edge>.98+.035*sin(uv.y*61.+time*9.))discard;
    rgb=mix(vec3(.015,.09,.16),vec3(.68,.94,1.),
      (.16+streak*1.25+.39*veil+.55*spray+.07*sin(76.*down+uv.x*27.))*(1.-edge*edge*.93));
  }else{
    vec3 n=normalize(N);
    if(kind==10){
      vec4 painted=texture(artwork,uv);
      if(painted.a<.32)discard;
      vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
      // Keep maps, lane marks and crests intact. Recover surface relief
      // from the shared micro-normal atlas under the painted light.
      vec2 deckUV=vec2(p.x-.11*p.y,p.y+.11*p.x)/vec2(850.,728.);
      // Follow the grain already painted in each room. In the grand
      // hall the raised velvet carpets completely cover the floorboards.
      vec2 inset=abs(p-vec2(1854.,1247.));
      bool velvet=hall&&pos.z<1.&&((inset.x<605.&&inset.y<475.)||
        (abs(inset.x-1152.)<365.&&inset.y<317.)||
        (inset.x<98.&&abs(inset.y-841.)<171.));
      if(!hall){
        vec2 throne=abs(p-vec2(1400.,672.));
        bool vertical=hill&&max(throne.x,throne.y)>460.;
        deckUV=(vertical?p.yx:p)/vec2(768.,512.);
      }
      vec4 grain=texture(grainMaps,vec3(velvet?p*.014:deckUV,velvet?2.:0.));
      vec3 fleck=texture(slate,p*.0047).rgb;
      vec2 slope=(island?fleck.xy:grain.xy)-.5;
      float moon=.82+.18*abs(normal.z)+.038*sin(pos.x*.003+pos.y*.001+time*.25);
      vec3 stain=painted.rgb*moon*(.87+.28*fleck.z+.24*slope.y);
      if(!island){
        stain*=.88+.12*grain.a;
        float split=pow(max(0.,.97-abs(slope.x+.24*slope.y)),5.);
        stain+=vec3(.014,.019,.032)*split*(1.-grain.b);
        if(velvet){
          stain*=vec3(1.05,.96,1.04)*(.85+.3*grain.g);
        }else{
          // Sample within a single oak board so no false seams cross
          // an existing bridge, plank joint or painted objective.
          vec3 planks=texture(wood,vec2(deckUV.x,.013+.031*fract(deckUV.y*2.))).rgb;
          float woodTone=1.-smoothstep(.085,.29,max(stain.r,max(stain.g,stain.b))-min(stain.r,min(stain.g,stain.b)));
          stain*=mix(vec3(.91,.94,1.),vec3(.52,.56,.67)+planks*1.78,woodTone);
        }
      }
      uvec4 nearby=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
      for(int j=0;j<4;j++){
        int id=int(nearby[j])-1;if(id<0)break;
        vec3 delta=lights[id].xyz-pos;
        float rad=lights[id].w*179.;
        float falloff=1.-smoothstep(.0,1.,dot(delta,delta)/(rad*rad));
        float sheen=pow(max(0.,1.-abs(delta.x*.021+.58*slope.x)),5.);
        float pulse=.93+.07*sin(5.*time+lights[id].x);
        stain+=vec3(.98,.51,.19)*falloff*pulse*(stain*.84+.042+.18*sheen);
      }
      outColor=vec4(stain*(.6+.4*sun),1.);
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
    if(kind==21){
      vec4 hide=texture(grainMaps,vec3(pos.xy*.014,2.));
      pigment*=.58+.49*hide.r;
      pigment+=vec3(.08,.14,.15)*(shine*.83+rim*.28);
    }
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
      vec3 canvas=texture(slate,uv*vec2(1.,1.4)).rgb;
      float seam=abs(fract(uv.x*7.)-.5);
      pigment*=.63+.59*canvas.b+.13*sin(45.*uv.x+2.6*sin(time+7.*uv.y));
      pigment*=.67+.33*smoothstep(.0,.048,seam);
      float border=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      pigment*=.71+.16*grain+.07*sin(uv.x*93.);
      if(abs(border-.031)<.004)pigment=vec3(.86,.51,.19);
      vec2 q=uv-vec2(.5,.42);
      q.y=(q.y-.08)*1.58;
      q.x=abs(q.x);
      // Embroidered compass and a skull-and-sabres seal.
      float crest=abs(length(q)-.214);
      float a=atan(q.y,q.x);
      float r=length(q);
      if(r>.213&&r<.237&&abs(cos(32.*a))>.93)pigment=vec3(.83,.51,.23);
      if(abs(r-.233)<.002)pigment=vec3(.9,.65,.41);
      bool skull=length(q-vec2(0.,.04))<.122||q.x<.072&&q.y>-.11&&q.y<0.;
      bool eye=length((q-vec2(.061,.026))*vec2(1.,1.35))<.038||length(q-vec2(0.,-.027))<.015;
      bool sabre=abs(q.x*.64-abs(q.y+.078))<.014&&q.x<.226;
      if(crest<.005||(skull||sabre)&&!eye)pigment=vec3(.94,.68,.42)*(.64+.36*grain);
      pigment*=1.32+.17*sin(uv.x*38.+uv.y*7.+.4*sin(time*1.8));
    }
    float wet=0.;
    if(kind==5)pigment=paving(n,grain,wet);
    vec2 uvTrim=vec2(pos.x+.28*pos.y,pos.y-.79*pos.z);
    if(abs(n.z)>.65)uvTrim=pos.xy;
    if(abs(n.x)>.66)uvTrim=pos.yz;
    if(kind<=2||kind==4||kind==11){
      vec3 finish=texture(slate,uvTrim/207.).rgb;
      vec3 T=normalize(cross(abs(n.z)>.9?vec3(0.,1.,0.):vec3(0.,0.,1.),n));
      vec2 slope=(finish.rg-.5)*.46;
      if(kind==2){
        vec2 st=uvTrim/vec2(354.,268.);
        vec4 oak=texture(grainMaps,vec3(st,0.));
        slope=(oak.rg-.5)*.75;
        pigment=base*(.39+texture(wood,st).rgb*3.1)*vec3(.88,.9,.95);
      }
      if(kind==1){
        pigment*=.68+.46*finish.b;
        slope*=.41;
      }
      if(kind==0||kind==4)pigment*=.62+.54*finish.b;
      if(kind==11){
        pigment*=.36+.84*finish.b;
        slope*=1.83;
      }
      n=normalize(n+T*slope.x+cross(n,T)*slope.y);
      shine=pow(max(0.,dot(n,halfVec)),kind==1?41.:13.);
      rim=max(0.,1.-abs(dot(n,normalize(vec3(0.,rise,1.)))));
    }
    vec3 cold=vec3(.39,.405,.49)+vec3(.68,.65,.66)*max(dot(n,l),0.)*(.2+.8*sun);
    rgb=pigment*cold;
    if(kind==0||kind==1||kind==2){
      vec2 coord=pos.xy+pos.z*vec2(.6,.9);
      float patina=texture(stone,coord*.0021).g;
      rgb*=.62+.23*noise(floor(coord*1.2))+1.68*patina;
    }
    if(kind==11)rgb+=vec3(.19,.36,.48)*max(.0,n.z+.16)*(.18+.36*grain);
    if(kind==1){
      float bright=pow(max(.0,dot(n,normalize(vec3(-.25,.25,1.)))),28.);
      float wear=texture(slate,uvTrim*.009).b;
      rgb+=vec3(.9,.64,.33)*(.52*shine+.28*rim+.27*bright)*(.32+.68*sun)*(.55+wear);
      rgb+=vec3(.1,.14,.2)*pow(rim,2.4);
    }
    if(kind==5)rgb+=vec3(.033,.043,.058)*wet*(sun*.67+.22)*pow(max(0.,dot(n,normalize(vec3(-.12,-.11,1.)))),27.);
    if(kind==7||kind==8){
      vec3 albedo=kind==7?texture(body,uv).rgb:texture(weapon,uv).rgb;
      float v=dot(albedo,vec3(.28,.55,.17));
      float blue=smoothstep(.2,.82,albedo.b-albedo.r)*(.54+.46*v);
      rgb=mix(vec3(.085,.091,.119),vec3(.95,.7,.39),v)*cold;
      float oxide=texture(slate,(pos.xy+pos.z*vec2(.4,.83))*.011).b;
      rgb=mix(rgb*.81,vec3(.047,.208,.183),.61*smoothstep(.42,.85,oxide)*smoothstep(.19,.62,v));
      rgb+=vec3(.83,.61,.36)*(shine*.87+rim*rim*.44)*(.63+oxide);
      rgb+=vec3(.01,.8,.82)*blue*(.93+.16*sin(time*2.3+pos.z*.043));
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
        vec2 streak=v.xy+vec2(0.,v.z*.97)+n.xy*vec2(58.,38.);
        refl=exp(-dot(streak*vec2(.005,.00055),streak))*(.11+max(0.,grain)*.59)*(.69+wet*.52);
      }
      rgb+=vec3(1.,.51,.155)*power*(pigment*(.26+diffuse)*4600./(r2+2200.)+refl);
    }
    if(kind==7||kind==8)rgb+=.11*vec3(.44,.55,.72)*max(n.z,0.);
    if(kind==5){
      rgb=marquetry(rgb,p,n,grain,sun);
      float glow=max(0.,1.-length(p-vec2(953.,735.))/185.);
      rgb+=vec3(.07,.037,.014)*glow;
    }
    if(kind==3)rgb=vec3(1.,.54,.12)+vec3(0.,.35,.27)*abs(n.y)+.07*sin(6.*time+pos.x);
  }
${shotLighting}
}
`;
