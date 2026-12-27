import {captainLight,bindActorLights} from "./captain-light.js";
import {preparePack} from "./satchel-pass.js";
import {tideArm} from "./tide-arm.js";
import {kingMist,makeMatterOrb,makeRubyClasp,shadowPool,submersion} from "./dark-matter.js";
import {fireGauntlets,lavaMaterial} from "./fire-gauntlets.js";
import {ascended} from "./ascended.js";
import {soulFire} from "./astral.js";
import {stormCurrent} from "./tempest-current.js";
import {tempestForm} from "./tempest-forms.js";
import {tempestMaterial} from "./tempest-material.js";
import {bladeFX,cycloneEcho} from "./wraith.js";
import {hammerCharge} from "./reaver.js";
import {bloodfangMaterial} from "./bloodfang-material.js";
import {shapeHammer} from "./warhammer.js";
import {inkGlow} from "./warlord.js";
import {showSwordSockets} from "./titan.js";
import {linkAsync,portraitPass} from "./captain-pass.js";
import {contact} from "./model-art.js";
import {rigFor,profiles} from "./captain-motion.js";
const vertex=(largeRig,fire)=>`#version 300 es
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
uniform vec2 stormHands;
uniform vec2 tideJoints;
out float tideWeight;
${fire?"uniform vec4 gloveBones;":""}
out float handWeight;
uniform vec2 storm;

void main(){
  mat4 skin=mat4(0.);
  for(int i=0;i<4;i++) skin+=joints[int(bone[i])+gl_InstanceID]*weight[i];
  rest=position/16384.;
  tideWeight=storm.y==-2.?dot(weight,step(vec4(tideJoints.x),bone)*step(bone,vec4(tideJoints.y))):0.;
  handWeight=storm.y==-2.?dot(weight,vec4(equal(bone,vec4(handJoint)))):0.;
  if(storm.y==1.){
    handWeight=dot(weight,vec4(equal(bone,vec4(stormHands.x)))+vec4(equal(bone,vec4(stormHands.y))));
  }
  ${fire?`// Bind the mask to the same weighted joints as the mesh.
  vec4 left=step(gloveBones.x,bone)*step(bone,vec4(gloveBones.y));
  vec4 right=step(gloveBones.z,bone)*step(bone,vec4(gloveBones.w));
  handWeight=dot(weight,left+right);`:""}
  vec3 local=rest;
  if(storm.y==-2.){
    // Animate the outer tendrils, keeping the fist and shoulder socket stable.
    float w=smoothstep(.525,.69,-rest.x)*smoothstep(-.16,.035,rest.z);
    float phase=storm.x*4.2-rest.z*13.+rest.x*9.;
    local+=w*vec3(.026*sin(phase),.021*cos(phase),.018*sin(phase*.8));
  }
  vec3 p=(skin*vec4(local,1.)).xyz;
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
const fragment=(fire,titan)=>`#version 300 es
precision highp float;
in vec3 n;
in vec2 tex;
in vec3 world;
in vec3 rest;
in float handWeight;
uniform vec2 storm;
uniform vec2 veil;
in float tideWeight;
uniform bool materials,phased;
uniform float surge;
uniform int tempestForm;
uniform bool stormField;
uniform float stormRush;
uniform float shadowform;
uniform vec2 spectral;
uniform float submerge;
uniform sampler2D normalMap,metalMap;

uniform sampler2D skinMap;
uniform vec2 light;
uniform vec3 previewRim;
${captainLight}
out vec4 result;
${fire?lavaMaterial:""}
${titan?bloodfangMaterial:""}
${tempestMaterial}
void main(){
  // The cut stones use flat face normals to catch the light as the chest turns.
  vec3 N=storm.y==6.?normalize(cross(dFdx(world),dFdy(world))):normalize(n);
  // Preserve filigree through the 2x character resolve. Keep normals
  // a little softer than the albedo to avoid sparkling on a moving blade.
  bool portrait=sceneDetail>=2;
  vec3 base=texture(skinMap,tex,stormField?.17:portrait?-.52:-.38).rgb;
  vec2 rm=materials?texture(metalMap,tex).gb:vec2(.78,.0);
  float plate=0.,shirt=0.;
  if(storm.y==1.){
    plate=stormPlate(base,rm.y);
    shirt=stormShirt(base,rm.y);
    // Replace both the emissive pigment and baked highlight on the cap.
    base=mix(base,vec3(.062,.077,.102),plate);
    rm.x=mix(rm.x,.57,plate);
  }
  if(materials){
    // Reconstruct tangent space from UV derivatives, including mirrored islands.
    vec3 dp=dFdx(world),dq=dFdy(world);
    vec2 du=dFdx(tex),dv=dFdy(tex);
    vec3 a=cross(dq,N),b=cross(N,dp);
    vec3 T=a*du.x+b*dv.x,B=a*du.y+b*dv.y;
    float scale=inversesqrt(max(1.e-12,max(dot(T,T),dot(B,B))));
    vec3 detail=texture(normalMap,tex,portrait?.32:0.).xyz*2.-1.;
    // Suppress the old engraved normal without flattening the actual shell.
    detail.xy*=1.-plate-.63*shirt;
    N=normalize(N+(stormField?.24:portrait?.43:.55)*scale*(T*detail.x-B*detail.y));
  }
  float key=dot(N,normalize(vec3(-.44,.68,.65)));
  float rim=pow(1.-abs(N.z),2.);
  vec3 lit=base*(.55+.72*smoothstep(-.6,.85,key));
  float glint=0.;
  if(materials){
    glint=.72*pow(max(0.,dot(N,normalize(vec3(-.32,.44,1.)))),mix(36.,6.,rm.x));
    lit+=base*.08+mix(vec3(.045),base*.43,rm.y)*glint;
  }
  lit+=rim*vec3(.042,.046,.053)*(.55+.45*N.y);
  lit*=mix(.53,1.,smoothstep(.0,.32,abs(N.z)));
  if(materials)lit+=vec3(.31,.065,.09)*light.y*max(0.,base.r-base.g);
  else lit+=mix(vec3(.53,.19,1.),vec3(.03,.34,.33),step(base.r,base.g))*light.y*max(0.,base.b-base.r)*1.6;
  if(storm.y==7.){
    float t=storm.x;
    float w=sin(9.*rest.x+4.*sin(7.*rest.y+2.*t)+13.*rest.z-5.*t);
    float field=.51+.19*w+.16*sin(24.*rest.z+7.*rest.x+3.*t+w*2.)+.13*cos(34.*rest.y-31.*rest.x+w);
    if(veil.y>0. && field<veil.y)discard;
    vec3 cyan=vec3(.125,1.36,1.26),iris=vec3(.56,.24,1.12);
    // Original turquoise embroidery and the darker ink on both arms.
    float mint=smoothstep(.015,.19,min(base.b,base.g)-base.r);
    float arm=smoothstep(.155,.225,abs(rest.x))*smoothstep(.17,.24,rest.z)*(1.-smoothstep(.42,.51,rest.z));
    float tattoo=arm*smoothstep(.03,.16,base.b-base.r)*smoothstep(.16,.33,base.b);
    float rune=max(mint,tattoo);
    float value=dot(base,vec3(.26,.55,.19));
    vec3 fabric=mix(vec3(.64,.55,.93),vec3(1.08,.99,1.06),smoothstep(.15,.55,key));
    lit=base*fabric*(.62+.54*smoothstep(-.5,.7,key))+glint*mix(vec3(.14),base,rm.y);
    float pulse=.84+.14*sin(2.78*t+4.*rest.z)+.34*field+.55*light.y;
    lit+=cyan*rune*(.38+.56*value)*pulse;
    lit+=vec3(.59,.29,1.12)*rim*(.19*smoothstep(-.4,.75,key)+.34*light.y+.13*field);
    vec3 shadow=vec3(.048,.019,.106)+iris*(value*.67+rim*(.64+field*.54))+.39*cyan*pow(rim,3.);
    lit=mix(lit,shadow+.36*lit+.29*rune*cyan,veil.x);
    vec2 eye=vec2(abs(rest.x)-.041,rest.z-.6555);
    eye.y-=eye.x*.24;
    float lens=dot(eye*vec2(53.,121.),eye*vec2(53.,121.));
    float front=(1.-smoothstep(-.134,-.109,rest.y))*smoothstep(.006,.021,abs(rest.x));
    float irisMask=front*exp(-lens*.59);
    lit=mix(lit,vec3(.035,1.68,1.31)*pulse,irisMask);
    lit+=front*pulse*(exp(-lens)*vec3(.035,.67,.55)+.23*iris*exp(-.24*lens));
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
    // The hem and fingers overlap in bind space and use the same purple
    // pigment. Keep the hand islands, belt and knee stones out of the repair.
    float hem=smoothstep(-.475,-.43,z)*(1.-smoothstep(.012,.065,z))
              *(1.-smoothstep(.08,.38,handWeight));
    float fabric=hem*(1.-steel);
    float bolt=fabric*smoothstep(.18,.36,base.b-base.g);
    // Discard the painted highlight as well as emission. Keep the sculpted
    // drape, seams and normal map, matching the neighbouring cloth's value.
    float dye=mix(value,.10+.012*sin(31.*rest.x+14.*rest.y),bolt);
    float fold=.77+.23*smoothstep(.014,.145,dye);
    // Blackened enamel over the sleeves, with a green inset in the
    // middle of the coat. Keep bright tattoos off the covered arms.
    float sleeve=smoothstep(.18,.26,x)*smoothstep(.085,.18,z);
    dye=mix(dye,.149+.053*key,sleeve);
    vec3 enamel=vec3(.061,.072,.076)*(.7+4.1*min(.28,dye))*fold;
    float inset=hem*(1.-smoothstep(.061,.081,x+.067*z))*smoothstep(.14,.20,-rest.y);
    enamel=mix(enamel,vec3(.036,.244,.19)*(.34+3.4*dye),inset);
    flesh*=1.-sleeve;
    vec3 brass=vec3(.94,.73,.445);
    // Keep broad highlights on the bevels, with fine grain in texture space.
    float grain=sin(tex.y*2690.+sin(84.*tex.x))*(1.-smoothstep(.00025,.0013,fwidth(tex.y)));
    float recess=.78+.22*smoothstep(.15,.43,value);
    vec3 gold=brass*(.024+.92*value+.10*glint+.08*rim+.019*grain)*recess;
    gold+=vec3(.23,.26,.25)*smoothstep(.57,.86,value);
    vec3 silverHair=vec3(1.,.992,.966)*max(0.,1.49*value-.238);
    float diffuse=.57+.55*smoothstep(-.76,.86,key);
    // The old violet face paint shares the gems' hue. Give those pixels
    // the surrounding skin tone while retaining the brows and silver hair.
    float face=smoothstep(.67,.73,z)*(1.-smoothstep(.08,.123,x))*smoothstep(.08,.12,-rest.y);
    float paint=face*smoothstep(.21,.41,base.b-base.g);
    hair*=1.-paint;
    flesh=max(flesh,paint);
    float armor=(1.-flesh)*(1.-hair);
    vec3 cloth=stormWeave(value);
    vec3 shell=vec3(.071,.088,.09)*(.72+.37*smoothstep(.52,.67,z));
    rm.x=mix(rm.x,mix(.84,.71,steel),armor);
    rm.y=mix(rm.y,.51*steel,armor);
    rm=mix(rm,vec2(.94,0.),shirt);
    rm=mix(rm,vec2(.57,.61),plate);
    lit=mix(enamel,gold,steel)*diffuse;
    vec3 skin=vec3(1.11,.84,.65)*mix(value,.505,paint);
    lit=mix(lit,skin*diffuse,flesh);
    vec3 strands=silverHair*(.65+.44*diffuse)+.025*glint;
    lit=mix(lit,strands,hair);
    lit=mix(lit,cloth*diffuse,shirt);
    lit=mix(lit,shell*diffuse+vec3(.077,.102,.093)*glint,plate);
    float fresnel=rim*(.34+.5*smoothstep(-.5,.56,key));
    if(stormField){
      // Broad warm key, cool bounce, and a roughness-bounded GGX lobe.
      // Work with the same view-space sun as the Tidebound instance pass.
      vec3 L=normalize(vec3(-.48,.78,.62)),V=vec3(0.,0.,1.);
      vec3 H=normalize(L+V);
      float nl=dot(N,L),nv=max(.06,N.z),nh=max(0.,dot(N,H));
      float rough=clamp(.65*rm.x+.36+.14*(1.-steel),.51,.91);
      float a2=rough*rough*rough*rough,k=.125*(rough+1.)*(rough+1.);
      float den=nh*nh*(a2-1.)+1.;
      float disc=a2/(3.14159*den*den);
      float vis=.25/(mix(nv,1.,k)*mix(max(0.,nl),1.,k));
      vec3 F0=mix(vec3(.032),vec3(.24,.185,.084),steel);
      F0=mix(mix(F0,vec3(.012),shirt),vec3(.066,.085,.081),plate);
      vec3 F=F0+(1.-F0)*pow(1.-dot(V,H),5.);
      vec3 mat=mix(enamel,gold,steel);
      mat=mix(mat,skin,flesh);
      mat=mix(mat,silverHair,hair);
      mat=mix(mix(mat,cloth,shirt),shell,plate);
      float ao=.81+.12*smoothstep(-.86,.24,z)+.07*smoothstep(-.54,.07,N.y);
      vec3 fill=vec3(.56,.64,.76)+vec3(.13,.092,.057)*max(0.,-N.y);
      lit=mat*ao*(fill+vec3(.81,.72,.59)*smoothstep(-.44,.88,nl));
      lit+=min(vec3(.23),F*disc*vis*max(0.,nl))*(1.-hair*.75);
      lit+=fresnel*mix(vec3(.18,.16,.135),vec3(.13,.196,.163),armor)*(.52+.3*steel+.18*light.y);
    }else lit+=mix(vec3(.16,.14,.12),vec3(.11,.165,.135),armor)*fresnel*(.66+.48*steel+.5*light.y);
    // Isolate the cut stones from the similarly coloured hair, sleeves
    // and painted hems. The three forms share the same emerald enamel.
    float ink=smoothstep(.23,.51,base.b-base.g)*smoothstep(.36,.78,base.b);
    float crystal=smoothstep(.36,.76,base.b)*smoothstep(.18,.50,base.r-base.g);
    float rune=max(ink,crystal)*(1.-hem)*(1.-plate)*(1.-sleeve)*(1.-hair)*(1.-face);
    float curl=sin(19.*rest.y+t*2.7+sin(25.*z-4.1*t));
    float flow=.5+.5*cos(30.*x-19.*z-5.3*t+curl);
    float pulse=.91+.09*sin(4.5*t-7.*z)+.5*light.y;
    vec3 charge=tempestForm==2?vec3(.014,.83,.72):tempestForm==3?vec3(.18,.88,.46):vec3(.012,.91,.62);
    float palm=smoothstep(.14,.68,handWeight);
    vec3 gleam=charge*(.47+.41*flow+.42*base.g)+vec3(.77,1.,.96)*base.g*base.g;
    lit=mix(lit,enamel*.46+gleam*pulse*(1.12-.72*palm),rune);
    vec3 socket=(vec3(x,rest.y,z-.34*(x-.033))-vec3(.033,-.143,.805))/vec3(.023,.026,.008);
    lit*=1.-.86*exp(-dot(socket,socket));
    // A third stone in the green tabard, below the original belt socket.
    vec2 insetUV=vec2(rest.x/.043,(z+.194)/.075);
    float cut=abs(insetUV.x)+abs(insetUV.y);
    float edge=max(.05,.5*fwidth(cut));
    float facet=.27+.35*step(0.,insetUV.y)+.21*step(insetUV.x,0.)+.19*rim;
    vec3 setting=brass*(.62+facet*.5);
    vec3 stone=charge*facet*pulse+.17*pow(max(0.,1.-cut),2.);
    lit=mix(lit,mix(stone,setting,smoothstep(.58-edge,.58+edge,cut)),
            inset*(1.-smoothstep(1.-edge,1.+edge,cut)));
    lit+=charge*rim*(.10+.21*flow)*smoothstep(.26,.45,x)*(1.-hem);
    if(stormRush>0.){
      float spark=pow(.5+.5*cos(z*12.-t*18.+1.8*curl),4.);
      lit+=stormRush*(rim*(.19+.44*spark)+rune*.18)*charge;
    }
    base=mix(mix(enamel,cloth,shirt),shell,plate);
  }else if(storm.y==5.){
    float azure=smoothstep(.12,.45,base.b-base.r);
    lit+=rim*vec3(.055,.105,.17)+azure*vec3(.045,.15,.23)*(.55+light.y);
    lit+=vec3(.32,.23,.09)*glint*smoothstep(.16,.43,base.r-base.b);
  }else if(storm.y==4.){
    ${fire?"lit=kindle(lit,base,N,rim);":""}
  }else if(storm.y<-1.){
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
  ${titan?"lit=bloodfangSurface(base,N,key,rim,rm);":""}
  if(storm.y==2.||storm.y==3.){
    // Separate the warm engraved trim from the original lantern glass.
    float soul=smoothstep(.04,.31,min(base.g,base.b)-base.r);
    float warm=smoothstep(.019,.15,base.r-base.b)*smoothstep(.13,.41,base.r);
    float brass=max(warm,smoothstep(.24,.49,base.r)*smoothstep(-.14,.0,base.r-base.b));
    float value=max(0.,dot(lit,vec3(.26,.55,.19)));
    vec3 cloth=vec3(.009,.021,.024)+value*vec3(.41,.54,.56)+rim*vec3(.05,.074,.067);
    vec3 bronze=value*vec3(1.08,.928,.696)+vec3(.062,.04,.019);
    vec3 metal=mix(bronze,lit*vec3(.96,.96,.96),warm)+glint*vec3(.22,.15,.06);
    float shimmer=.065*sin(4.*storm.x+6.*rest.z)+.31*light.y;
    float heat=max(base.g,base.b)*(.92+shimmer)+.17*glint;
    vec3 emerald=vec3(.015,1.16,.61)*heat+vec3(.44,.34,.34)*pow(heat,5.);
    if(storm.y==2. && rest.z>.32 && rest.z<.59){
      float pane=(1.-smoothstep(.107,.141,abs(rest.x)))*(1.-smoothstep(-.18,-.135,rest.y));
      float relief=smoothstep(.49,.98,base.g)*(.66+.34*base.g);
      vec3 bone=mix(vec3(.006,.13,.073),vec3(.37,1.08,.64),relief);
      vec2 eye=vec2(abs(rest.x)-.055,rest.z-.49);
      eye.y-=eye.x*.41;
      float d=length(eye*vec2(21.,35.));
      bone*=.21+.79*smoothstep(.9,1.35,d);
      bone+=vec3(.73,1.45,.95)*(1.-smoothstep(.44,.9,d))*(1.+shimmer);
      emerald=mix(emerald*.66,bone,pane);
    }
    lit=mix(mix(cloth,metal,brass),emerald,soul)+rim*soul*vec3(.02,.18,.07);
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
    vec3 graphite=vec3(1.,.96,.98)*(.033+.305*value+.075*glint+.029*rim);
    vec3 velvet=vec3(.018+.146*value+.026*rim);
    vec3 dye=mix(graphite,velvet,cape);
    dye=mix(dye,lit*vec3(.43,.35,.30),skin);
    rm=mix(rm,vec2(.81,.018),max(cape,hair));
    // Keep one dark charcoal tone across the hair and beard. A travelling
    // shadow rolls through the locks without tinting the face or jewellery.
    float curl=9.*rest.x+4.*sin(8.*z-1.6*storm.x)+10.*y;
    float veil=.5+.5*sin(curl+2.*storm.x);
    vec3 charcoal=vec3(1.,.95,.965)*(.035+.235*value/(.33+value));
    dye=mix(dye,charcoal*(1.-.24*veil*veil),hair);
    if(x>.119 && x<.19 && z>.625 && z<.72 && y<-.035){
      float hoops=smoothstep(.07,.18,base.r-base.b)*smoothstep(.21,.56,base.g);
      dye=mix(dye,vec3(1.,.63,.19)*(.09+.79*value)+vec3(.36,.3,.12)*glint,hoops);
    }
    // Flow along the coral ridges in bind space. Keep the valleys ink black.
    float arm=max(smoothstep(.12,.79,tideWeight),smoothstep(.26,.46,-rest.x)*smoothstep(.14,.31,z)*(1.-smoothstep(.50,.62,z)));
    float wave=sin(15.*y+6.*z+2.*storm.x)+.55*sin(22.*z-1.6*storm.x+11.*rest.x);
    float ribbon=sin(35.*rest.x+24.*y+9.*z+1.65*wave);
    float pulse=.68+.24*sin(storm.x*3.1+z*13.+wave)+.48*surge;
    float crest=smoothstep(.54,.98,ribbon)*(.32+.68*smoothstep(.12,.65,value));
    float glow=arm*pulse*(.84*rim+1.16*crest+.28*glint);
    vec3 obsidian=vec3(.014,.02,.026)+vec3(.13,.15,.16)*value+.24*glint;
    lit=mix(dye,obsidian,arm)+glow*vec3(.016,1.21,1.12)
        +arm*vec3(.55,1.,.98)*smoothstep(.85,1.22,glow);
  }
  if(storm.y==-3.){
    float gem=smoothstep(.12,.36,base.r-base.g)*(1.-smoothstep(.015,.14,base.g-base.b));
    float edge=smoothstep(.08,.38,base.g-base.b);
    vec3 steel=vec3(.012,.012,.014)+vec3(.13,.133,.142)*max(lit.r,lit.g);
    steel+=vec3(.31,.244,.27)*glint+vec3(.053,.046,.057)*rim;
    steel+=vec3(.108,.065,.09)*edge;
    lit=mix(steel,vec3(.035,1.,.91)*(.55+.68*base.r+.28*light.y+.11*sin(5.*storm.x+rest.x*15.))+.4*glint,gem);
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
    vec3 ruby=vec3(.055,.058,.06)*(.47+1.42*cut)+vec3(.08,.084,.085)*max(0.,-N.y);
    lit=mix(vec3(.26,.24,.25)*(.28+cut),ruby,tex.x)*tex.y+vec3(.44,.30,.29)*shine;
  }
  lit=paintLight(lit,N,rm,key,rim);
  if(shadowform>0.){
    float gleam=dot(lit,vec3(.25,.55,.2));
    vec3 shade=vec3(.013,.009,.023)+gleam*vec3(.38,.31,.52)+vec3(.34,.21,.56)*rim*rim;
    lit=mix(lit,shade,shadowform);
  }
  // Defensive Blood Aura is a separate ground cue.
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
// Rig coordinates vary between captains. Bind once between heel and toe.
// The floating Soulkeeper has no feet and only casts the broad shadow.
function bindSoles(keys,anchors){
  const boots=[];
  for(const side of ["Left","Right"]){
    const foot=anchors[side+"Foot"];
    if(!foot)continue;
    const toe=anchors[side+"ToeBase"];
    const y=toe?toe[1]*.6+foot[1]*.4:foot[1]-.085;
    boots.push({i:keys.indexOf(side+"Foot")*16,x:foot[0],y});
  }
  return boots;
}

// Project with the skinning camera, keeping the receiver on the floor.
function sole(c,pose,{i,x,y},a){
  const z=-.95;
  const px=pose[i]*x+pose[i+4]*y+pose[i+8]*z+pose[i+12];
  const py=pose[i+1]*x+pose[i+5]*y+pose[i+9]*z+pose[i+13];
  const height=Math.max(0,pose[i+2]*x+pose[i+6]*y+pose[i+10]*z+pose[i+14]-z);
  const s=Math.sin(a),d=Math.cos(a);
  const u=(s*px-d*py)*31.2,v=(-.484*(d*px+s*py)-.875*z)*31.2-8;
  const weight=Math.exp(-10*height);
  if(weight<.025)return;
  contact(c,u,v,11+3*Math.abs(d),6.2,.65*weight);
  contact(c,u,v,6.6+3*Math.abs(d),3.1,.94*weight*weight);
}
// Project the current skinned silhouette onto the receiver. This inexpensive
// contact pass follows changes of stance, weapons and facing at full frame rate.
let shadeMask;
function castShadow(c,canvas,size,lounge,lift,field,deck){
  if(!shadeMask){
    const mask=document.createElement("canvas");
    mask.width=mask.height=160;
    shadeMask=mask.getContext("2d");
  }
  // The ship receives diffuse skylight. Minify only the shadow matte so
  // its soft edge follows the pose without blurring the actual pirate.
  const res=deck?56:lounge?32:field?58:160;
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
  else if(deck)c.transform(.85,.055,-.35+deck.x*.45,-.26+deck.y*.26,0,0);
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
  const loadPart=async name=>(await fetch(asset(name+".json"))).json();
  const [data,blades]=await Promise.all([loadPart(hero),profile.dualBlades?loadPart("emberfang"):null]);
  if(blades)data.parts.push(blades);
  const canvas=game.previewWorker?new OffscreenCanvas(512,512):document.createElement("canvas");
  canvas.width=canvas.height=512;
  const gl=canvas.getContext("webgl2",{antialias:false,alpha:true});
  if(!gl)throw Error("WebGL2 unavailable");
  const large=profile.warlord||profile.rogue;
  const program=await linkAsync(gl,vertex(large,profile.casting),fragment(profile.casting,profile.warlord));
  // Share the skinning palette with the hammer ribbons. The largest rig
  // fits in one 8.125 KiB block even at WebGL2's minimum limit.
  const palette=large?gl.createBuffer():null;
  if(palette){
    gl.uniformBlockBinding(program,gl.getUniformBlockIndex(program,"Warrior"),0);
    gl.bindBufferBase(gl.UNIFORM_BUFFER,0,palette);
    gl.bufferData(gl.UNIFORM_BUFFER,130*64,gl.DYNAMIC_DRAW);
  }
  const pass=portraitPass(gl,canvas.width,program,hero==="tempest"?2:profile.rogue?1:0,profile.casting);
  const current=hero==="tempest"?stormCurrent(gl,program,data.anchors):null;
  const tide=profile.pistol?tideArm(gl):null;
  const orb=profile.pistol?makeMatterOrb(gl):null;
  const aniso=gl.getExtension("EXT_texture_filter_anisotropic");
  const taps=aniso?Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):0;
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
      if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,taps);
      return texture;
    }));
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const index=bytes(part.indices),vertices=bytes(part.vertices);
    if(part.name==="ghoststep-weapon")shapeHammer(vertices);
    for(const [type,raw] of [[gl.ARRAY_BUFFER,vertices],[gl.ELEMENT_ARRAY_BUFFER,index]]){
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

  const fire=profile.casting?fireGauntlets(gl,program,data.anchors):null;
  const aura=profile.rogue?ascended(gl,data.anchors):null;
  gl.useProgram(program);
  const move=rigFor(data.anchors,profile,data.skeleton);
  const keys=Object.keys(data.anchors);
  const boots=bindSoles(keys,data.anchors);
  if(hero==="tempest"){
    gl.uniform2f(gl.getUniformLocation(program,"stormHands"),keys.indexOf("LeftHand"),keys.indexOf("RightHand"));
  }
  const debugGrip=profile.dualBlades&&new URLSearchParams(globalThis.location?.search).get("ghoststepSockets")==="1";
  const clasp=profile.pistol?makeRubyClasp(gl,keys.indexOf("Spine")):null;
  if(profile.pistol){
    gl.uniform1f(gl.getUniformLocation(program,"handJoint"),keys.indexOf("LeftHand"));
    gl.uniform2f(gl.getUniformLocation(program,"tideJoints"),keys.indexOf("RightArm"),keys.indexOf("RightFingers"));
  }
  const [joints,view,light]=["joints[0]","view","light"].map(k=>gl.getUniformLocation(program,k));
  const ink=gl.getUniformLocation(program,"inkCharge");
  const enchant=profile.warlord?hammerCharge(gl,data.anchors):null;
  const spectral=gl.getUniformLocation(program,"spectral");
  const shadowform=gl.getUniformLocation(program,"shadowform");
  const surge=profile.pistol?gl.getUniformLocation(program,"surge"):null;
  const phased=gl.getUniformLocation(program,"phased");
  const submerge=gl.getUniformLocation(program,"submerge");
  const veil=profile.rogue&&gl.getUniformLocation(program,"veil");
  const storm=gl.getUniformLocation(program,"storm");
  const formLocation=gl.getUniformLocation(program,"tempestForm");
  const fieldLocation=gl.getUniformLocation(program,"stormField");
  const stormRush=current&&gl.getUniformLocation(program,"stormRush");
  const materials=gl.getUniformLocation(program,"materials");
  const previewRim=gl.getUniformLocation(program,"previewRim");
  const illuminate=bindActorLights(gl,program);
  const detail=gl.getUniformLocation(program,"sceneDetail");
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
  let pack;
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
    const depth=f.trialDepth||(profile.pistol?submersion(f,t):0);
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
    if(!idle||!cached||cached.detail!==f.sceneDetail||cached.tick!==tick||cached.form!==form||Math.abs(cached.angle-a)>.001){
      // Resolve the existing 1024px skinning pass at native size for the
      // full-height preview. Restore normal resolution and light on exit.
      const quality=f.previewRim?0:f.sceneDetail||0;
      // Use the same resolve size for every actor on this context. Mixing
      // sizes between practice targets and players would reallocate per draw.
      const size=f.previewRim?1024:quality>=3?768:512;
      if(canvas.width!==size)canvas.width=canvas.height=size;
      if(f.previewRim)gl.uniform3fv(previewRim,f.previewRim);
      else gl.uniform3f(previewRim,0,0,0);
      gl.uniform1i(detail,quality);
      const field=f.harborLight||f.deckLight;
      illuminate(field,f.matterLight);
      if(palette)gl.bufferSubData(gl.UNIFORM_BUFFER,0,pose);
      else gl.uniformMatrix4fv(joints,false,pose);
      gl.uniform2f(view,Math.cos(a),Math.sin(a));
      gl.uniform2f(light,flash||0,power);
      if(veil)gl.uniform2f(veil,f.echo?1:0,motion.dissolve);
      if(form){
        gl.uniform1i(fieldLocation,!!f.hero?.harbor);
        gl.uniform1i(formLocation,form.id);
        gl.uniform1f(stormRush,motion.rush*(game.calm?.35:1));
      }
      if(enchant){
        motion.ink=inkGlow(f,t);
        gl.uniform1f(ink,motion.ink);
      }
      if(profile.wraith)gl.uniform2f(spectral,(f.hero?.fury||0)/100,glide);
      if(profile.pistol){
        gl.uniform1f(shadowform,glide);
        gl.uniform1f(surge,tip.cast);
      }
      if(profile.pistol)gl.uniform1i(phased,black?1:0);
      gl.uniform1f(submerge,drop);
      if(fire)fire.prepare(f,motion,a,t,game.calm);
      pass.begin(zoom);
      for(const p of parts)if(!p.weapon||!f.unarmed)paint(p,t);
      if(f.pack&&!f.echo&&!f.ambush&&!black&&!f.previewRim){
        pack??=preparePack(gl,hero,data.anchors,program);
        pack?.(f.pack,motion,a,game.calm?0:t,field,drop,flash,f.matterLight);
      }
      // Hand and weapon glows use separate passes above the ground plane.
      if(!f.trialDepth){
        if(fire&&!f.fallen)fire.draw();
        if(current&&!f.fallen)current(f,motion,a,game.calm);
        if(enchant&&!f.unarmed)enchant(f,motion,a,t,game.calm);
        if(aura&&!f.fallen&&!f.fallPhase)aura(f,t,a,power,game.calm);
      }
      if(clasp){
        gl.uniform2f(storm,t,6);
        gl.uniform1i(materials,0);
        clasp();
      }
      if(tide&&!f.fallen&&!black&&!depth)tide(tip.arm,a,game.calm?0:t,tip.cast);
      if(orb&&!black&&!f.fallen&&!f.trialDepth&&depth<.47&&tip.cast>.01)orb(tip,game.calm?0:t,drop,game.calm?1:t-(f.voidAt??-1));
      const screen=c.getTransform();
      const span=Math.hypot(screen.a,screen.b)*1.2*(profile.bodyScale??1)*(profile.wraith?208:156/zoom);
      pass.finish(f.ambush&&!game.calm?f.blur:0,a,fire?.resolve,quality,span/(f.sceneDpr||1),field);
      if(idle){
        if(!cached||cached.image.width!==size){
          const image=document.createElement("canvas");
          image.width=canvas.width;image.height=canvas.height;
          cached={image,pen:image.getContext("2d")};
          trainingFrames.set(f,cached);
        }
        cached.pen.globalCompositeOperation="copy";
        cached.pen.drawImage(canvas,0,0);
        cached.tick=tick;cached.angle=a;cached.form=form;cached.detail=f.sceneDetail;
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
    if(!f.echo&&c.canvas.id==="game"&&!leap&&!depth&&!f.airborne&&f.seat==null)castShadow(c,model,profile.wraith?208:156/zoom,f.loungeShadow,lift,f.harborLight,f.deckLight);
    if(!f.echo&&!f.fallen&&!glide&&!leap&&!depth&&!f.airborne&&!f.hero?.wrath&&f.seat==null){
      for(const boot of boots)sole(c,pose,boot,a);
    }
    c.translate(0,-29*leap);
    if(f.pack?.target&&!f.echo&&f.lootFlights?.length){
      const [x,y]=f.pack.target,m=c.getTransform();
      f.pack.screen=[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f];
    }
    if(f.trialDepth){
      const half=profile.wraith?104:78/zoom;
      c.drawImage(model,-half,-8-half,2*half,2*half);
      c.restore();
      return tip;
    }
    if(lantern)soulFire(c,motion,f,false,game.calm);
    const armed=hero==="ghoststep"&&!f.unarmed;
    if(profile.pistol){
      if(black)shadowPool(c,f,t,depth,false);
      else if(!f.fallen)kingMist(c,tip,f,game.calm?0:t,glide,lift,false);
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
      else if(!f.fallen)kingMist(c,tip,f,game.calm?0:t,glide,lift,true);
    }
    if(armed&&debugGrip&&motion.draw<=.1)showSwordSockets(c,pose,data.anchors,a);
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
      flare.addColorStop(0,profile.pistol?"#ebfffd":"#fff4bb");flare.addColorStop(.26,profile.pistol?"#14ffe6e3":"#62eaffb0");
      flare.addColorStop(1,profile.pistol?"#00857900":"#1997ff00");
      c.fillStyle=flare;c.fillRect(-r,-r,r*2,r*2);
      c.restore();
    }
    // Keep the health bar clear of the head and the raised blade.
    if(ghost){
      const clearance=profile.warlord?52-20*Math.sin(a):36;
      // The top corner of the stowed hammer rises over the shoulder in profile.
      const stowed=profile.warlord&&f.pack&&!f.unarmed?14*(1-motion.draw):0;
      tip.headroom=scale*(42.46*leap+Math.max(stowed,clearance*motion.raise)+1.46*lift);
    }
    return tip;
  };
}
