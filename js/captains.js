import {kingMist,makeMatterOrb,makeRubyClasp,shadowPool,submersion} from "./dark-matter.js";
import {soulFire} from "./astral.js";
import {stormCurrent} from "./tempest-current.js";
import {tempestForm} from "./tempest-forms.js";
import {bladeFX,cycloneEcho} from "./wraith.js";
import {reaver,bloodBlades} from "./reaver.js";
import {link,portraitPass} from "./captain-pass.js";
import {contact} from "./model-art.js";
import {rigFor,profiles} from "./captain-motion.js";
// Smooth capsule clearance for the five skinned hem panels. The bones
// supply the swing, this last constraint catches the toe on high kicks.
const coatConstraints=`
uniform vec3 leg[6];
uniform float bladeDraw;
void deflect(inout vec3 p,vec3 a,vec3 b,float radius,vec3 away,float weight){
  vec3 axis=b-a;
  vec3 origin=a+axis*clamp(dot(p-a,axis)/max(dot(axis,axis),.0001),0.,1.);
  vec3 delta=p-origin;
  float d=length(delta);
  if(d>=radius+.032)return;
  // Bias deep contacts to the outside of the coat rather than allowing
  // individual vertices to flip between opposite sides of the shin.
  float inside=1.-smoothstep(.0,radius,d);
  vec3 dir=normalize(delta+away*inside*max(.016,radius-dot(delta,away)));
  float shift=max(radius-d,0.)+.008*pow(max(0.,1.-abs(radius-d)/.032),2.);
  p=mix(p,origin+dir*(d+shift),weight);
}
void drape(inout vec3 p,vec3 bindPos){
  // 116..125 are the original coat chains, front sash excluded.
  float cloth=dot(weight,step(vec4(116.),bone)*(1.-step(vec4(126.),bone)));
  float w=smoothstep(.15,.64,cloth)*(1.-smoothstep(-.26,-.12,bindPos.z));
  // The upper belt panels have mostly pelvis weights. Keep the cloth
  // under the crossguards while holstered, leaving the buckle untouched.
  float belt=bladeDraw>=0.?1.-smoothstep(.0,.52,bladeDraw):0.;
  belt*=smoothstep(.15,.64,cloth+dot(weight,vec4(equal(bone,vec4(0.)))));
  belt*=smoothstep(.12,.21,abs(bindPos.x))*(1.-smoothstep(.0,.085,bindPos.z));
  if(w<=0.&&belt<=0.)return;
  vec3 outwards=normalize(mat3(joints[0])*vec3(bindPos.x*3.,.46,.65));
  for(int i=0;i<2;i++){
    deflect(p,leg[3*i],leg[3*i+1],.132,outwards,w);
    deflect(p,leg[3*i+1],leg[3*i+2],.145,outwards,w);
    if(bladeDraw>=0.){
      mat4 blade=joints[128+i];
      vec3 grip=blade[3].xyz, axis=blade[2].xyz;
      // Route the trailing hem between the sheathed swords. A radial
      // constraint alone can flip a whole panel to the far side of a blade.
      if(bladeDraw<1.){
        vec3 side=joints[0][0].xyz*(i==0?-1.:1.);
        float u=clamp(dot(p-grip,axis),0.,1.);
        vec3 v=p-grip-axis*u;
        float back=smoothstep(-.26,-.04,dot(v,joints[0][1].xyz));
        float fold=max(0.,dot(v,side)+.135);
        float guard=1.-smoothstep(.19,.27,abs(dot(v,blade[0].xyz)));
        float tuck=clamp(dot(v,side)+.085,0.,.08)*guard*belt;
        p-=side*max(tuck,fold*back*w*(1.-bladeDraw));
      }
      deflect(p,grip+.13*axis,grip+.90*axis,.123,-outwards,w);
    }
  }
}`;
const vertex=(largeRig,coat)=>`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;

layout(location=4) in vec4 bone;
layout(location=5) in vec4 weight;
${largeRig?"layout(std140) uniform Warrior { mat4 joints[130]; };":"uniform mat4 joints[61];"}
uniform float submerge;
uniform vec2 view;
out vec3 n;
out vec2 tex;
out vec3 world;
out vec3 rest;
uniform float handJoint;
out float handWeight;
uniform vec2 storm;
${coat?coatConstraints:""}

void main(){
  mat4 skin=mat4(0.);
  for(int i=0;i<4;i++) skin+=joints[int(bone[i])+gl_InstanceID]*weight[i];
  rest=position/16384.;
  handWeight=storm.y==-2.?dot(weight,vec4(equal(bone,vec4(handJoint)))):0.;
  vec3 local=rest;
  if(storm.y==-2.){
    // Animate the outer tendrils, keeping the fist and shoulder socket stable.
    float w=smoothstep(.525,.69,-rest.x)*smoothstep(-.16,.035,rest.z);
    float phase=storm.x*4.2-rest.z*13.+rest.x*9.;
    local+=w*vec3(.026*sin(phase),.021*cos(phase),.018*sin(phase*.8));
  }
  vec3 p=(skin*vec4(local,1.)).xyz;
  ${coat?"if(storm.y==0.)drape(p,local);":""}
  p.z-=submerge;
  vec3 side=vec3(view.y,-view.x,0.), forward=vec3(-view.x,-view.y,0.);
  vec3 up=vec3(0.,0.,1.);
  mat3 cam=transpose(mat3(side,.875*up-.484*forward,.484*up+.875*forward));
  vec3 norm=mat3(skin)*normal;
  vec3 q=cam*p;
  if(storm.y<=-4.)q.xy*=.75;
  gl_Position=vec4(q.x/2.5,q.y/2.5,-q.z/4.,1.);
  world=q;n=cam*norm;tex=uv;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 n;
in vec2 tex;
in vec3 world;
in vec3 rest;
in float handWeight;
uniform vec2 storm;
uniform vec2 veil;
uniform bool materials,blood,phased;
uniform int tempestForm;
uniform float shadowform;
uniform vec2 spectral;
uniform float submerge;
uniform sampler2D normalMap,metalMap;

uniform sampler2D skinMap;
uniform vec2 light;
uniform vec3 previewRim;
uniform vec3 harborTint;
uniform vec2 harborDir;
out vec4 result;
void main(){
  // The cut stones use flat face normals to catch the light as the chest turns.
  vec3 N=storm.y==6.?normalize(cross(dFdx(world),dFdy(world))):normalize(n);
  // Preserve filigree through the 2x character resolve. Keep normals
  // a little softer than the albedo to avoid sparkling on a moving blade.
  vec3 base=texture(skinMap,tex,-.38).rgb;
  if(materials){
    // Reconstruct tangent space from UV derivatives, including mirrored islands.
    vec3 dp=dFdx(world),dq=dFdy(world);
    vec2 du=dFdx(tex),dv=dFdy(tex);
    vec3 a=cross(dq,N),b=cross(N,dp);
    vec3 T=a*du.x+b*dv.x,B=a*du.y+b*dv.y;
    float scale=inversesqrt(max(1.e-12,max(dot(T,T),dot(B,B))));
    vec3 detail=texture(normalMap,tex).xyz*2.-1.;
    N=normalize(N+.55*scale*(T*detail.x-B*detail.y));
  }
  float key=dot(N,normalize(vec3(-.44,.68,.65)));
  float rim=pow(1.-abs(N.z),2.);
  vec3 lit=base*(.55+.72*smoothstep(-.6,.85,key));
  vec2 rm=vec2(0.);
  float glint=0.;
  if(materials){
    rm=texture(metalMap,tex).gb;
    glint=pow(max(0.,dot(N,normalize(vec3(-.32,.44,1.)))),mix(50.,7.,rm.x));
    lit+=base*.08+mix(vec3(.045),base*.43,rm.y)*glint;
  }
  lit+=rim*(materials?vec3(.27,.14,.15):vec3(.18,.22,.46))*(.55+.45*N.y);
  lit*=mix(.53,1.,smoothstep(.0,.32,abs(N.z)));
  if(materials)lit+=vec3(.31,.065,.09)*light.y*max(0.,base.r-base.g);
  else lit+=mix(vec3(.53,.19,1.),vec3(.03,.34,.33),step(base.r,base.g))*light.y*max(0.,base.b-base.r)*1.6;
  if(storm.y==7.){
    float t=storm.x;
    float w=sin(9.*rest.x+4.*sin(7.*rest.y+2.*t)+13.*rest.z-5.*t);
    float field=.51+.19*w+.16*sin(24.*rest.z+7.*rest.x+3.*t+w*2.)+.13*cos(34.*rest.y-31.*rest.x+w);
    if(veil.y>0. && field<veil.y)discard;
    vec3 cyan=vec3(.11,1.35,1.08),iris=vec3(.65,.17,1.4);
    float jewel=smoothstep(.04,.31,max(base.b,base.g)-base.r);
    float value=dot(base,vec3(.26,.55,.19));
    vec3 fabric=mix(vec3(.64,.55,.93),vec3(1.08,.99,1.06),smoothstep(.15,.55,key));
    lit=base*fabric*(.62+.54*smoothstep(-.5,.7,key))+glint*mix(vec3(.14),base,rm.y);
    lit+=jewel*value*(.35+.32*field+light.y)*mix(iris,cyan,smoothstep(.0,.25,base.g-base.r));
    lit+=rim*mix(iris,cyan,smoothstep(-.55,.65,N.x))*(.21+.34*light.y);
    vec3 shadow=vec3(.046,.012,.09)+iris*(value*.4+rim*(.55+field*.43))+.34*cyan*pow(rim,3.);
    lit=mix(lit,shadow,veil.x);
    if(veil.y>0.)lit+=mix(iris,cyan,field)*(1.-smoothstep(.0,.082,field-veil.y));
  }else if(storm.y==1.){
    // The exported mask is packed into the chroma of the colour atlas.
    // Combine with metalness to keep the engraved fittings off the skin.
    float x=abs(rest.x),z=rest.z,t=storm.x;
    float value=dot(base,vec3(.26,.55,.19));
    float hair=smoothstep(.48,.58,z)*smoothstep(.09,.31,base.g)
              *(1.-smoothstep(.0,.097,base.r-base.b));
    float flesh=smoothstep(.008,.102,base.r-base.g)*(1.-smoothstep(.02,.18,rm.y))
               *smoothstep(.025,.24,z)*(1.-smoothstep(.0,.126,base.b-base.r));
    float steel=smoothstep(.10,.43,rm.y)*smoothstep(.028,.24,value);
    float diffuse=.57+.55*smoothstep(-.76,.86,key);
    vec3 navy=vec3(.008,.016,.041)+value*vec3(.14,.36,.91);
    vec3 silver=vec3(.71,.86,1.)*(.018+value*.93+.36*glint+.13*rim);
    lit=mix(navy,silver,steel)*diffuse;
    lit=mix(lit,base*vec3(.95,.90,.86)*diffuse,flesh);
    lit=mix(lit,vec3(.89,.95,1.)*value*(.81+.50*diffuse)+.06*glint,hair);
    float fresnel=rim*(.65+.35*N.y);
    lit+=vec3(.06,.21,.53)*fresnel*(.66+.48*steel+.5*light.y);
    float ink=smoothstep(.23,.51,base.b-base.g)*smoothstep(.36,.78,base.b);
    float crystal=smoothstep(.36,.76,base.b)*smoothstep(.18,.50,base.r-base.g);
    // Narrow sockets in the original head mesh. A broader blue penumbra
    // falls across the lids, but stops before the silver fringe.
    vec3 socket=(vec3(x,rest.y,z-.34*(x-.033))-vec3(.033,-.143,.805))/vec3(.023,.017,.009);
    float eyes=exp(-dot(socket,socket));
    float rune=max(ink,crystal);
    float curl=sin(19.*rest.y+t*2.7+sin(25.*z-4.1*t));
    float flow=.5+.5*cos(30.*x-19.*z-5.3*t+curl);
    float pulse=.85+.14*sin(4.5*t-7.*z)+.58*light.y;
    vec3 charge=tempestForm==2?vec3(.006,.44,1.52):tempestForm==3?vec3(.024,.68,1.2):vec3(.028,.51,1.54);
    lit=mix(lit,navy*.46,rune);
    lit+=rune*(charge*(.86+.68*flow)+vec3(.62,.85,1.)*base.g*base.g)*pulse;
    lit+=eyes*vec3(.04,1.22,3.8)*pulse+sqrt(eyes)*vec3(0.,.16,.65);
    lit+=vec3(.012,.10,.41)*rim*(.28+flow*.67)*smoothstep(.26,.45,x);
    base=navy;
  }else if(storm.y==5.){
    float azure=smoothstep(.12,.45,base.b-base.r);
    lit+=rim*vec3(.055,.105,.17)+azure*vec3(.045,.15,.23)*(.55+light.y);
    lit+=vec3(.32,.23,.09)*glint*smoothstep(.16,.43,base.r-base.b);
  }else if(storm.y==4.){
    float lava=smoothstep(.22,.62,base.r-base.b)*smoothstep(.15,.55,base.r);
    lit+=lava*vec3(.19,.063,.009)*(.85+.17*sin(storm.x*5.+rest.x*8.)+light.y);
    lit+=rim*vec3(.12,.046,.026);
  }else if(storm.y==-1.){
    // Emberfang: keep the engraved fuller and drive emission from the
    // original inlay, with a second travelling band in blade space.
    float vein=smoothstep(.07,.38,base.r-max(base.g,base.b));
    float brass=smoothstep(.03,.24,base.g-base.b);
    float h=rest.z;
    float w=sin(17.*h-4.1*storm.x+sin(28.*rest.x+storm.x));
    float wake=smoothstep(.63,1.,sin(11.*h-3.1*storm.x+.84*w));
    float pulse=.46+.09*w+.23*wake+.41*light.y;
    float luma=dot(lit,vec3(.39,.46,.15));
    vec3 steel=vec3(.4,.25,.32)*luma+vec3(.11,.072,.089)*rim;
    vec3 bronze=vec3(.60,.358,.229)*luma+glint*vec3(.15,.089,.036);
    lit=mix(steel,bronze,brass);
    lit+=vein*pulse*vec3(1.,.017,.125)*(.21+.8*base.r);
    lit+=vec3(.24,.006,.04)*(rim+.5*wake)*smoothstep(.15,.42,h);
  }else if(storm.y==0.){
    float luma=dot(lit,vec3(.35,.52,.13));
    float hue=base.r-max(base.g,base.b);
    float cloth=smoothstep(.03,.14,hue);
    float brass=smoothstep(.025,.16,base.g-base.b)*smoothstep(.12,.48,base.g);
    float x=abs(rest.x),y=rest.y,z=rest.z;
    float head=(1.-smoothstep(.148,.182,x))*smoothstep(.553,.625,z);
    float chest=(1.-smoothstep(.073,.123,x))*smoothstep(.215,.38,z)*smoothstep(.088,.125,-y);
    float skin=max(head,chest*(1.-smoothstep(.23,.44,hue)));
    vec3 charcoal=vec3(.014,.014,.023)+luma*vec3(.225,.227,.268)+rim*vec3(.064,.057,.085);
    // Keep wine in the sash, front ties, pauldron edging and raised piping.
    float sash=(1.-smoothstep(.095,.135,abs(z-.118)))*(1.-smoothstep(.23,.3,x));
    float ties=(1.-smoothstep(.105,.16,x))*smoothstep(.15,.21,-y)*(1.-smoothstep(.05,.13,z));
    float piping=smoothstep(.46,.69,luma)*smoothstep(.25,.42,hue);
    float dye=max(max(sash,ties),max(piping,.37*smoothstep(.39,.54,z)));
    vec3 wine=vec3(.038,.004,.014)+luma*vec3(.54,.048,.12);
    vec3 coat=mix(charcoal,wine,cloth*(.095+.86*dye));
    vec3 bronze=vec3(.565,.346,.21)*luma+vec3(.18,.115,.056)*glint+.06*rim;
    coat=mix(coat,bronze,brass);
    float beat=pow(.5+.5*cos(storm.x*2.53+.22*sin(storm.x*.84)),6.);
    coat+=vec3(.24,.004,.032)*(beat+.84*light.y)*(.24*cloth+rim);
    lit=mix(coat,lit,skin);
  }else if(storm.y<2.){
    float metal=smoothstep(.23,.52,base.r)*smoothstep(.05,.18,base.g-base.b);
    float polish=pow(max(0.,dot(N,normalize(vec3(-.25,.62,1.)))),13.);
    lit+=metal*vec3(.36,.25,.12)*polish;
    float ember=smoothstep(.22,.57,base.r-max(base.g,base.b))*smoothstep(.42,.85,base.r);
    float pulse=.55+.3*sin(6.*storm.x-11.*rest.z)+.68*light.y;
    float runes=storm.y==-2.?.12:1.;
    lit+=ember*runes*pulse*vec3(.76,.12,.06);
  }
  // Cool skylight separates the shaded silhouette from the dark decks.
  float sky=max(0.,dot(N,normalize(vec3(.75,.49,-.38))));
  lit+=sky*sky*vec3(.09,.145,.225)*(.5+.5*rim);
  if(materials){
    // Cool open sky above the shoulders and a warmer bounce from the deck.
    // Narrow, directional highlights are reserved for polished fittings.
    float coat=(1.-rm.x)*(.18+.82*rm.y);
    float band=max(0.,dot(N,normalize(vec3(.64,.66,.54))));
    float shine=pow(band,mix(18.,68.,coat));
    lit+=mix(vec3(.58,.68,.86),base,rm.y)*shine*coat*.46;
    lit+=base*max(0.,-N.y)*vec3(.062,.035,.019);
    lit*=1.-.065*smoothstep(.03,.78,-rest.z)*(1.-rim);
  }
  lit=lit*1.08-vec3(.022,.019,.012);
  if(storm.y==2.||storm.y==3.){
    // Wick's cyan texels identify glass and blade inlays. Retain the
    // engraved normals and specular highlights on the blackened steel.
    float soul=smoothstep(.07,.34,min(base.g,base.b)-base.r);
    float value=max(0.,dot(lit,vec3(.26,.55,.19)));
    float edge=smoothstep(.36,.95,value);
    vec3 iron=vec3(.009,.007,.013)+value*vec3(.37,.33,.40)+edge*vec3(.25,.23,.22);
    float shimmer=.08*sin(storm.x*4.+rest.z*6.)+.36*light.y;
    float heat=max(base.g,base.b)*(.93+shimmer)+.22*glint;
    vec3 ruby=vec3(1.19,.018,.13)*heat+vec3(.29,.26,.21)*pow(heat,4.);
    if(storm.y==2. && rest.z>.32 && rest.z<.59){
      float pane=(1.-smoothstep(.107,.141,abs(rest.x)))*(1.-smoothstep(-.18,-.135,rest.y));
      float relief=smoothstep(.58,1.,base.g)*(.66+.34*base.g);
      vec3 bone=mix(vec3(.085,.003,.018),vec3(1.,.065,.19),relief);
      vec2 eye=vec2(abs(rest.x)-.055,rest.z-.49);
      eye.y-=eye.x*.41;
      float d=length(eye*vec2(21.,35.));
      bone*=.24+.76*smoothstep(.9,1.35,d);
      bone+=vec3(1.6,.69,.64)*(1.-smoothstep(.44,.9,d))*(1.+shimmer);
      ruby=mix(ruby*.59,bone,pane);
    }
    lit=mix(iron,ruby,soul)+rim*vec3(.15,.009,.028);
  }
  lit=mix(lit,vec3(1.,.86,.8),light.x*.7);
  if(storm.y==-2.){
    // Dye the sculpt in rest space so its borders follow the moving coat.
    float x=abs(rest.x),y=rest.y,z=rest.z;
    float value=max(0.,dot(lit,vec3(.25,.6,.15)));
    float cloth=smoothstep(.018,.085,base.g-base.r);
    float warmth=smoothstep(.08,.19,base.r-base.g);
    float brass=smoothstep(.03,.11,base.g*2.-base.r-base.b);
    float chest=(1.-smoothstep(.096,.14,x))*smoothstep(-.13,-.055,-y)*smoothstep(.134,.164,z);
    chest*=1.-smoothstep(.255,.285,-y)*(1.-smoothstep(.215,.24,z));
    float skin=max(chest*warmth*(1.-brass),smoothstep(.08,.38,handWeight)*smoothstep(.012,.076,base.r-base.g));
    skin*=1.-smoothstep(.239,.26,-y)*smoothstep(.305,.345,z)*(1.-smoothstep(.51,.55,z));
    float hair=max(smoothstep(.405,.54,z),smoothstep(.12,.23,y)*smoothstep(.27,.36,z));
    hair*=1.-smoothstep(.04,.135,abs(base.r-base.g)+abs(base.b-base.g));
    float cape=max(cloth,smoothstep(.04,.11,y))*(1.-smoothstep(.22,.38,z));
    vec3 graphite=vec3(1.,.96,.98)*(.018+.218*value+.059*glint+.029*rim);
    vec3 velvet=vec3(.006+.087*value+.021*rim);
    vec3 dye=mix(graphite,velvet,cape);
    dye=mix(dye,lit*vec3(.466,.389,.326),skin);
    // Keep one dark charcoal tone across the hair and beard. A travelling
    // shadow rolls through the locks without tinting the face or jewellery.
    float curl=9.*rest.x+4.*sin(8.*z-1.6*storm.x)+10.*y;
    float veil=.5+.5*sin(curl+2.*storm.x);
    vec3 charcoal=vec3(1.,.95,.965)*(.043+.243*value/(.33+value));
    dye=mix(dye,charcoal*(1.-.24*veil*veil),hair);
    if(x>.119 && x<.19 && z>.625 && z<.72 && y<-.035){
      float hoops=smoothstep(.07,.18,base.r-base.b)*smoothstep(.21,.56,base.g);
      dye=mix(dye,vec3(1.,.63,.19)*(.09+.79*value)+vec3(.36,.3,.12)*glint,hoops);
    }
    lit=dye;
  }
  if(storm.y==-3.){
    float gem=smoothstep(.12,.36,base.r-base.g)*(1.-smoothstep(.015,.14,base.g-base.b));
    float edge=smoothstep(.08,.38,base.g-base.b);
    vec3 steel=vec3(.012,.012,.014)+vec3(.13,.133,.142)*max(lit.r,lit.g);
    steel+=vec3(.31,.244,.27)*glint+vec3(.053,.046,.057)*rim;
    steel+=vec3(.108,.065,.09)*edge;
    lit=mix(steel,vec3(1.,.012,.115)*(.44+.68*base.r+.28*light.y)+.4*glint,gem);
  }
  if(storm.y==-4.){
    // Animate the inlays in Thunderblade's albedo, leaving the silver filigree
    // and leather grip lit by the normal and roughness maps.
    float jade=smoothstep(.095,.37,base.g-base.b)*smoothstep(.20,.52,base.g);
    float wave=.5+.5*cos(rest.z*13.-storm.x*6.2);
    float energy=(.24+.25*wave+.34*light.y)*jade;
    lit+=energy*vec3(.18,1.,.38)*(1.+spectral.x*.95+spectral.y*1.35)+jade*base*.18;
    lit+=vec3(.12,.21,.23)*glint*(1.-jade)*rm.y;
  }
  if(storm.y==-5.){
    float soul=smoothstep(.15,.55,base.g-base.r);
    float eyes=smoothstep(.22,.31,rest.z)*(1.-smoothstep(.52,.61,rest.z))*
      (1.-smoothstep(.16,.27,abs(rest.x)))*smoothstep(.12,.27,-rest.y);
    lit+=spectral.y*vec3(.07,1.,.48)*(soul*(.39+eyes*1.8)+rim*rim*.53);
    lit+=soul*vec3(.02,.42,.18)*(.69+.26*sin(storm.x*5.+rest.z*4.)+.4*light.y);
  }
  if(storm.y==6.){
    float cut=max(0.,key);
    float shine=pow(max(0.,dot(N,normalize(vec3(-.29,.54,.79)))),18.);
    vec3 ruby=vec3(.59,.005,.056)*(.47+1.42*cut)+vec3(.19,0.,.03)*max(0.,-N.y);
    lit=mix(vec3(.26,.24,.25)*(.28+cut),ruby,tex.x)*tex.y+vec3(.44,.30,.29)*shine;
  }
  if(harborTint.b>0.){
    // Chart Y points down, view-space normals point up. Light the cloth,
    // polished edges and silhouette before any ability overrides.
    vec3 L=normalize(vec3(harborDir.x,-harborDir.y,.26));
    float incidence=max(0.,dot(N,L));
    float bevel=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),20.);
    lit+=harborTint*(incidence*(.045+.28*rim+.13*base)+.11*bevel);
    lit+=vec3(.034,.079,.13)*rim*(.55+.45*N.y);
  }
  if(shadowform>0.){
    float gleam=dot(lit,vec3(.25,.55,.2));
    vec3 shade=vec3(.013,.009,.023)+gleam*vec3(.38,.31,.52)+vec3(.34,.21,.56)*rim*rim;
    lit=mix(lit,shade,shadowform);
  }
  if(blood)lit+=vec3(.85,.055,.09)*(.12+rim*rim)*(.87+.13*sin(storm.x*6.));
  // Recover the vertical coordinate from the orthographic basis. This
  // clips the moving mesh at deck level, including the angled barrel.
  if(submerge>0. && .875*world.y+.484*world.z < -1.04)discard;
  if(previewRim.r>0.){
    // The preview is lit by lanterns, with a much softer fill than the arena.
    lit*=vec3(.87,.86,.89);
    lit+=previewRim*rim*(.11+.33*max(0.,N.y-.38*N.x));
  }
  result=vec4(phased?vec3(0.):lit,1.);
}`;
const bytes=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
// Project each boot's sole with the same basis as the vertex shader, but
// keep the shadow on the ground during the swing and Groundbreaker.
function sole(c,pose,i,x,a,y=-.2){
  const z=-.95;
  const px=pose[i]*x+pose[i+4]*y+pose[i+8]*z+pose[i+12];
  const py=pose[i+1]*x+pose[i+5]*y+pose[i+9]*z+pose[i+13];
  const height=Math.max(0,pose[i+2]*x+pose[i+6]*y+pose[i+10]*z+pose[i+14]-z);
  const s=Math.sin(a),d=Math.cos(a);
  const u=(s*px-d*py)*31.2,v=(-.484*(d*px+s*py)-.875*z)*31.2-8;
  contact(c,u,v,10+3*Math.abs(d),5.5,.94*Math.exp(-10*height));
}
// Project the current skinned silhouette onto the receiver. This inexpensive
// contact pass follows changes of stance, weapons and facing at full frame rate.
let shadeMask;
function castShadow(c,canvas,size,lounge,lift,field){
  if(!shadeMask){
    const mask=document.createElement("canvas");
    mask.width=mask.height=160;
    shadeMask=mask.getContext("2d");
  }
  // The ship receives diffuse skylight. Minify only the shadow matte so
  // its soft edge follows the pose without blurring the actual pirate.
  const res=lounge?32:field?58:160;
  shadeMask.imageSmoothingQuality=lounge||field?"high":"low";
  shadeMask.globalCompositeOperation="copy";
  shadeMask.drawImage(canvas,0,0,res,res);
  shadeMask.globalCompositeOperation="source-in";
  shadeMask.fillStyle=lounge?"#100a10":"#020410";
  shadeMask.fillRect(0,0,res,res);
  c.save();
  c.translate(2,20);
  // A second, slightly sheared silhouette softens the penumbra away
  // from the boots without a full-frame blur or a second model pass.
  const alpha=c.globalAlpha*(lounge?.76:1);
  // Undo the levitation inside the projection. Its receiver stays on deck.
  if(field)c.transform(.85,.04,.94*field.x,.42*field.y,0,0);
  else if(lounge)c.transform(.85,.055,-.41,-.24,0,0);
  else c.transform(.79,.055,-.83,-.4,0,0);
  c.globalAlpha=alpha*.3;
  c.drawImage(shadeMask.canvas,0,0,res,res,-size/2,-size/2-28+lift,size,size);
  c.transform(1,0,-.055,1.08,0,0);
  c.globalAlpha=alpha*.19;
  c.drawImage(shadeMask.canvas,0,0,res,res,-size/2,-size/2-28+lift,size,size);
  c.restore();
}
export async function makeCaptain(hero,game){
  const profile=profiles[hero],ghost=profile.locomotion==="ground",lantern=hero==="wick";
  const asset=file=>new URL("../img/"+file,import.meta.url);
  const data=await (await fetch(asset(hero+".json"))).json();
  const canvas=game.previewWorker?new OffscreenCanvas(512,512):document.createElement("canvas");
  canvas.width=canvas.height=512;
  const gl=canvas.getContext("webgl2",{antialias:false,alpha:true});
  if(!gl)throw Error("WebGL2 unavailable");
  const large=profile.warlord||profile.rogue;
  const program=link(gl,vertex(large,profile.warlord),fragment);
  // The full SmartRig and both blade sockets exceed the portable vertex
  // uniform limit. One 8.125 KiB block fits even WebGL2's minimum size.
  const palette=large?gl.createBuffer():null;
  if(palette){
    gl.uniformBlockBinding(program,gl.getUniformBlockIndex(program,"Warrior"),0);
    gl.bindBufferBase(gl.UNIFORM_BUFFER,0,palette);
    gl.bufferData(gl.UNIFORM_BUFFER,130*64,gl.DYNAMIC_DRAW);
  }
  const pass=portraitPass(gl,canvas.width,program,hero==="tempest"||profile.rogue);
  const current=hero==="tempest"?stormCurrent(gl,program,data.anchors):null;
  const orb=profile.pistol?makeMatterOrb(gl):null;
  const aniso=gl.getExtension("EXT_texture_filter_anisotropic");
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  const parts=await Promise.all(data.parts.map(async part=>{
    const files=part.maps?[part.maps.color,part.maps.normal,part.maps.metal]:[part.name+".png"];
    const textures=await Promise.all(files.map(async file=>{
      let img;
      if(game.previewWorker){
        const response=await fetch(asset(file));
        img=await createImageBitmap(await response.blob(),{premultiplyAlpha:"none"});
      }else{
        img=new Image();img.src=asset(file);await img.decode();
      }
      const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      if(game.previewWorker)img.close();
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);
      return texture;
    }));
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const index=bytes(part.indices);
    for(const [type,raw] of [[gl.ARRAY_BUFFER,bytes(part.vertices)],[gl.ELEMENT_ARRAY_BUFFER,index]]){
      gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,raw,gl.STATIC_DRAW);
    }
    function attr(i,n,type,unit,offset){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,unit,part.floatWeights?36:24,offset);
    }
    attr(0,3,gl.SHORT,false,0);attr(1,3,gl.BYTE,true,6);attr(2,2,gl.UNSIGNED_SHORT,true,10);
    attr(4,4,gl.UNSIGNED_BYTE,false,14);
    if(part.floatWeights)attr(5,4,gl.FLOAT,false,20);
    else attr(5,4,gl.UNSIGNED_BYTE,true,18);
    return {vao,textures,count:index.length/2,instances:part.instances,weapon:part.name.endsWith("-weapon")};
  }));

  const move=rigFor(data.anchors,profile,data.skeleton);
  const keys=Object.keys(data.anchors);
  const clasp=profile.pistol?makeRubyClasp(gl,keys.indexOf("Spine")):null;
  if(profile.pistol)gl.uniform1f(gl.getUniformLocation(program,"handJoint"),keys.indexOf("LeftHand"));
  const [joints,view,light]=["joints[0]","view","light"].map(k=>gl.getUniformLocation(program,k));
  const blood=gl.getUniformLocation(program,"blood");
  const bladeDraw=gl.getUniformLocation(program,"bladeDraw");
  const legs=profile.warlord?gl.getUniformLocation(program,"leg[0]"):null;
  const enchant=profile.warlord?bloodBlades(gl):null;
  const spectral=gl.getUniformLocation(program,"spectral");
  const shadowform=gl.getUniformLocation(program,"shadowform");
  const phased=gl.getUniformLocation(program,"phased");
  const submerge=gl.getUniformLocation(program,"submerge");
  const veil=profile.rogue&&gl.getUniformLocation(program,"veil");
  const storm=gl.getUniformLocation(program,"storm");
  const formLocation=gl.getUniformLocation(program,"tempestForm");
  const materials=gl.getUniformLocation(program,"materials");
  const previewRim=gl.getUniformLocation(program,"previewRim");
  const harborTint=gl.getUniformLocation(program,"harborTint");
  const harborDir=gl.getUniformLocation(program,"harborDir");
  gl.uniform1i(gl.getUniformLocation(program,"normalMap"),1);
  gl.uniform1i(gl.getUniformLocation(program,"metalMap"),2);
  function paint(p,t){
    gl.uniform2f(storm,game.calm?0:t,profile.rogue?7:profile.wraith?(p.weapon?-4:-5):profile.rifle?5:profile.casting?4:ghost?(p.weapon?(profile.pistol?-3:-1):profile.pistol?-2:0):lantern?(p.weapon?3:2):1);
    gl.uniform1i(materials,p.textures.length===3);
    gl.bindVertexArray(p.vao);
    for(let i=0;i<3;i++){
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,p.textures[i]||p.textures[0]);
    }
    // Both Emberfang instances use the socket matrices after the body palette.
    if(p.instances)gl.drawElementsInstanced(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0,p.instances);
    else gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0);
  }
  // Render the actual crescent once, face-on, to launch its spectral
  // counterpart on the chain without loading a second weapon asset.
  let crescent;
  if(lantern){
    const bind=new Float32Array((keys.length+1)*16);
    bind.set([1,0,0,0,0,.875,-.484,0,0,.484,.875,0,0,0,0,1],keys.length*16);
    gl.uniformMatrix4fv(joints,false,bind);
    gl.uniform2f(view,0,1);gl.uniform2f(light,0,.55);
    pass.begin();paint(parts.find(p=>p.weapon),0);pass.finish();
    crescent=game.previewWorker?new OffscreenCanvas(96,96):document.createElement("canvas");
    crescent.width=crescent.height=96;
    const px=canvas.width/5;
    crescent.getContext("2d").drawImage(canvas,2.1*px,1.84*px,.8*px,.8*px,0,0,96,96);
  }
  const trainingFrames=new WeakMap();
  let replacement;
  canvas.addEventListener("webglcontextlost",e=>e.preventDefault());
  canvas.addEventListener("webglcontextrestored",async()=>{replacement=await makeCaptain(hero,game)});
  return (c,f,t,sky,flash)=>{
    if(replacement)return replacement(c,f,t,sky,flash);
    const spinAge=t-(f.spinAt??-10);
    const turn=Math.min(1,Math.max(0,spinAge/.4));
    const heading=hero==="tempest"?f.archonFacing:undefined;
    const a=(heading??f.visualAim??f.angle)+(profile.wraith?2*Math.PI*turn*turn*(3-2*turn):0);
    const motion=move(f,t,a);
    const {pose,power,tip,leap,glide=0}=motion;
    const hover=glide?motion.hover:0,lift=hover*.875*31.2;
    const black=profile.pistol&&(f.hero?.stepLeft>0||f.hero?.diveLeft>0);
    const depth=profile.pistol?submersion(f,t):0;
    const drop=depth*(2.35+hover);
    // Only the static practice dummies can skip a skinning pass. The
    // live hand sockets, hit reactions, effects and camera stay frame-rate
    // independent. Stagger updates across dummies to avoid sync spikes.
    let model=canvas;
    // Spend more of the existing framebuffer on the idle pose. Undo this
    // crop at composite time so that hand effects and feet stay registered.
    const zoom=f.previewRim?(profile.warlord?1.34:1.625):profile.warlord?.94:1;
    const idle=f.restingDummy&&!flash&&!leap&&!f.gait;
    const form=hero==="tempest"?(f.previewForm||tempestForm(f)):null;
    const phase=idle?(String(f.id).at(-1)?.charCodeAt(0)||0)*.618:0;
    // Reuse the resolved HDR image for stationary Tempest practice targets.
    // Player and combat frames bypass the cache, even on high-refresh screens.
    const tick=Math.floor(t*(current?30:120)+phase);
    let cached=trainingFrames.get(f);
    if(!idle||!cached||cached.tick!==tick||cached.form!==form||Math.abs(cached.angle-a)>.001){
      // Resolve the existing 1024px skinning pass at native size for the
      // full-height preview. Restore normal resolution and light on exit.
      const size=f.previewRim?1024:512;
      if(canvas.width!==size)canvas.width=canvas.height=size;
      if(f.previewRim)gl.uniform3fv(previewRim,f.previewRim);
      else gl.uniform3f(previewRim,0,0,0);
      const field=f.matterLight||f.harborLight;
      if(field){
        gl.uniform3f(harborTint,field.red/255,field.green/255,field.blue/255);
        gl.uniform2f(harborDir,field.x,field.y);
      }else gl.uniform3f(harborTint,0,0,0);
      if(palette)gl.bufferSubData(gl.UNIFORM_BUFFER,0,pose);
      else gl.uniformMatrix4fv(joints,false,pose);
      gl.uniform2f(view,Math.cos(a),Math.sin(a));
      gl.uniform2f(light,flash||0,power);
      if(veil)gl.uniform2f(veil,f.echo?1:0,motion.dissolve);
      if(form)gl.uniform1i(formLocation,form.id);
      if(enchant){
        gl.uniform1i(blood,f.hero?.blood>0?1:0);
        gl.uniform1f(bladeDraw,f.unarmed?-1:motion.draw);
        gl.uniform3fv(legs,motion.capsules);
      }
      if(profile.wraith)gl.uniform2f(spectral,(f.hero?.fury||0)/100,glide);
      if(profile.pistol)gl.uniform1f(shadowform,glide);
      if(profile.pistol)gl.uniform1i(phased,black?1:0);
      if(profile.pistol)gl.uniform1f(submerge,drop);
      pass.begin(zoom);
      for(const p of parts)if(!p.weapon||!f.unarmed)paint(p,t);
      if(current&&!f.fallen)current(f,motion,a,game.calm);
      if(enchant&&!f.unarmed)enchant(a,game.calm?0:t,power);
      if(clasp){
        gl.uniform2f(storm,t,6);
        gl.uniform1i(materials,0);
        clasp();
      }
      if(orb&&!black&&depth<.47)orb(tip,game.calm?0:t,drop,game.calm?1:t-(f.voidAt??-1));
      pass.finish();
      if(idle){
        if(!cached){
          const image=document.createElement("canvas");
          image.width=canvas.width;image.height=canvas.height;
          cached={image,pen:image.getContext("2d")};
          trainingFrames.set(f,cached);
        }
        cached.pen.globalCompositeOperation="copy";
        cached.pen.drawImage(canvas,0,0);
        cached.tick=tick;cached.angle=a;cached.form=form;
      }else if(cached)cached.tick=-Infinity;
    }else model=cached.image;
    if(motion.hands)tip.hands=motion.hands;
    if(lantern&&!f.unarmed)tip.crescent=crescent;
    c.save();
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality="high";

    // Keep the foot plane and the launch socket aligned at the smaller scale.
    const scale=profile.bodyScale??1,offset=22*(1-scale);
    if(scale!==1){
      c.translate(0,offset);
      c.scale(scale,scale);
    }
    c.scale(1.2,1.2);
    if(!f.echo&&c.canvas.id==="game"&&!leap&&!depth&&!f.airborne&&f.seat==null)castShadow(c,model,profile.wraith?208:156/zoom,f.loungeShadow,lift,f.harborLight);
    if((ghost||form)&&glide<1&&!leap&&!depth&&!f.airborne&&!f.hero?.flight&&!f.hero?.wrath&&f.seat==null){
      for(const foot of ["LeftFoot","RightFoot"])
        sole(c,pose,keys.indexOf(foot)*16,data.anchors[foot][0],a,profile.warlord?-.01:undefined);
    }
    c.translate(0,-29*leap);
    if(lantern)soulFire(c,motion,f,false,game.calm);
    const armed=hero==="ghoststep"&&!f.unarmed;
    if(armed)reaver(c,f,motion,a,game.calm?0:t,false);
    if(profile.pistol){
      if(black)shadowPool(c,f,t,depth,false);
      else kingMist(c,tip,f,game.calm?0:t,glide,lift,false);
    }
    if(profile.wraith){
      if(!game.calm)cycloneEcho(c,f,t,model);
      bladeFX(c,f,motion,t,false,game.calm,scale);
      c.drawImage(model,-104,-112,208,208);
      bladeFX(c,f,motion,t,true,game.calm,scale);
    }
    else{
      const half=78/zoom;
      c.drawImage(model,-half,-8-half,2*half,2*half);
    }
    if(profile.pistol){
      if(black)shadowPool(c,f,t,depth,true);
      else kingMist(c,tip,f,game.calm?0:t,glide,lift,true);
    }
    if(armed)reaver(c,f,motion,a,game.calm?0:t,true);
    if(lantern)soulFire(c,motion,f,true,game.calm);
    c.restore();
    // Local blade effects need the unscaled tip until both passes are complete.
    tip.x*=scale;
    tip.y=(tip.y-29*1.2*leap)*scale+offset;
    if((profile.rifle||profile.pistol)&&!black&&!f.unarmed&&(f.hero?.scope||power>.01)){
      c.save();c.translate(tip.x,tip.y);
      c.globalCompositeOperation="lighter";
      const r=4+power*13;
      const flare=c.createRadialGradient(0,0,0,0,0,r);
      flare.addColorStop(0,profile.pistol?"#fff1f7":"#fff4bb");flare.addColorStop(.26,profile.pistol?"#ff073de3":"#62eaffb0");
      flare.addColorStop(1,profile.pistol?"#a5002100":"#1997ff00");
      c.fillStyle=flare;c.fillRect(-r,-r,r*2,r*2);
      c.restore();
    }
    if(profile.casting&&!f.unarmed){
      c.save();c.translate(tip.x,tip.y);
      const r=6+power*6+Math.sin(t*7);
      c.globalAlpha=.72+.25*Math.sin(a);
      const flare=c.createRadialGradient(0,0,0,0,0,r);
      flare.addColorStop(0,"#fff495");flare.addColorStop(.24,"#ff901a");
      flare.addColorStop(1,"#ff300000");
      c.fillStyle=flare;c.fillRect(-r,-r,r*2,r*2);
      c.restore();
    }
    // Keep the health bar clear of the head and the raised blade.
    if(ghost){
      const clearance=profile.warlord?52-20*Math.sin(a):36;
      tip.headroom=scale*(42.46*leap+clearance*motion.raise+1.46*lift);
    }
    return tip;
  };
}
