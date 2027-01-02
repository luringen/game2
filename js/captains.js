import {legendary,noDye,magicShader} from "./legendary.js";
import {wardenArmor,infernaCloth,tidalSilk} from "./legendary-materials.js";
import {legendAura,staffOrbit} from "./legendary-aura.js";
import {unpackBytes as bytes} from "./skin.js";
import {charm} from "./heart-magic.js";
import {bodySample,recordPose} from "./blood-pose.js";
import {tidalFocus} from "./water-magic.js";
import {captainLight,bindActorLights} from "./captain-light.js";
import {amoraSkirt,skirtSurface} from "./amora-skirt.js";
import {preparePack} from "./satchel-pass.js";
import {makeMatterOrb,shadowPool,submersion} from "./dark-matter.js";
import {mantleSkin,voidSurface} from "./void-mantle.js";
import {shadowFlames,sparks} from "./dreadbeard.js";
import {fireGauntlets,lavaMaterial} from "./fire-gauntlets.js";
import {createSuncoil,suncoilDye} from "./suncoil.js";
import {sovereign} from "./sovereign-colors.js";
import {inlayShader,makeInlay} from "./inlay.js";
import {makeSkinFX} from "./skin-fx.js";
import {capePose,capeSurface,plume} from "./netherwing.js";
import {ascended} from "./ascended.js";
import {stormCurrent} from "./tempest-current.js?v=tide2";
import {tempestForm} from "./tempest-forms.js";
import {tempestMaterial} from "./tempest-material.js";
import {hammerCharge} from "./reaver.js";
import {bloodfangMaterial} from "./bloodfang-material.js";
import {shapeHammer} from "./warhammer.js";
import {inkGlow} from "./warlord.js";
import {showSwordSockets} from "./titan.js";
import {textureSource} from "./pbr-materials.js";
import {linkAsync,preparePortrait,portraitPass} from "./captain-pass.js";
import {contact} from "./model-art.js";
import {legends} from "./legends.js";
import {rangerRig} from "./relic-motion.js";
import {rigFor,profiles} from "./captain-motion.js";
const vertex=(largeRig,fire,colossus,shadow,skin8,fortune,ranger)=>`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;

layout(location=4) in vec4 bone;
layout(location=5) in vec4 weight;
${skin8?"layout(location=6) in vec4 extraBone; layout(location=7) in vec4 extraWeight;":""}
${largeRig?`layout(std140) uniform Warrior { mat4 joints[${skin8?159:130}]; };`:"uniform mat4 joints[61];"}
uniform float submerge;
uniform vec2 view,pitch;
out vec3 n;
out vec2 tex;
out vec3 world;
out vec3 rest;
uniform vec2 stormHands;
${shadow?"uniform vec4 mantle; layout(location=3) in float skirt; out float panel;":""}
${fire?"uniform vec4 gloveBones;":""}
out float handWeight;
uniform vec2 storm;
${ranger?capePose:""}

void main(){
  mat4 skin=mat4(0.);
  for(int i=0;i<4;i++) skin+=joints[int(bone[i])+gl_InstanceID]*weight[i];
  ${skin8?"for(int i=0;i<4;i++) skin+=joints[int(extraBone[i])]*extraWeight[i];":""}
  rest=position/16384.;
  ${fortune?"if(storm.y==11.){rest=position;skin=mat4(1.);}":""}
  handWeight=0.;
  if(storm.y==1.||storm.y==-2.){
    handWeight=dot(weight,vec4(equal(bone,vec4(stormHands.x)))+vec4(equal(bone,vec4(stormHands.y))));
  }
  ${fire?`// Bind the mask to the same weighted joints as the mesh.
  vec4 left=step(gloveBones.x,bone)*step(bone,vec4(gloveBones.y));
  vec4 right=step(gloveBones.z,bone)*step(bone,vec4(gloveBones.w));
  handWeight=dot(weight,left+right);`:""}
  vec3 local=rest;
  ${shadow?mantleSkin:`if(storm.y==-2.){
    // Only the loose ends flutter. Grip, sleeves and boots stay on the rig.
    float hem=smoothstep(.22,.51,abs(rest.x))*smoothstep(.26,.64,-rest.z);
    local.y+=.018*hem*sin(rest.x*21.+storm.x*3.4);
  }`}
  vec3 direction=normal;
  ${ranger?"if(cloak.x>2.5)drape(local,direction);":""}
  vec3 p=(skin*vec4(local,1.)).xyz;
  p.z-=submerge;
  vec3 side=vec3(view.y,-view.x,0.), forward=vec3(-view.x,-view.y,0.);
  vec3 up=vec3(0.,0.,1.);
  mat3 cam=transpose(mat3(side,pitch.x*up-pitch.y*forward,pitch.y*up+pitch.x*forward));
  vec3 norm=mat3(skin)*direction;
  vec3 q=cam*p;
  if(storm.y<=-4.)q.xy*=.75;
  gl_Position=vec4(q.x/2.5,q.y/2.5,-q.z/4.,1.);
  world=q;n=cam*norm;tex=uv;
}`;
import {eclipseMaterial,eclipseVeil,eclipseClaws} from "./eclipse-fang.js";
const fragment=(fire,titan,colossus,shadow,legend,fortune,moonclaw,rogue,water)=>`#version 300 es
precision highp float;
in vec3 n;
in vec2 tex;
in vec3 world;
in vec3 rest;
in float handWeight;
${shadow?"in float panel;":""}
uniform vec2 storm;
uniform vec3 veil;
uniform bool materials,phased;
uniform float surge;
uniform int tempestForm;
uniform bool stormField;
uniform float stormRush;
uniform float shadowform;
uniform float submerge;
uniform sampler2D normalMap,metalMap;

uniform sampler2D skinMap;
uniform vec2 light;
uniform vec3 previewRim;
${captainLight}
out vec4 result;
${fire||colossus||water?magicShader:""}
${fire?lavaMaterial:""}
${titan?bloodfangMaterial:""}
${moonclaw?eclipseMaterial:""}
${tempestMaterial}
${rogue?suncoilDye:""}
${legend?capeSurface:""}
${legend||moonclaw?inlayShader(moonclaw):""}
void main(){
  vec3 N=normalize(n);
  ${fortune?"if(storm.y==11.&&!gl_FrontFacing)N=-N;":""}
  // Preserve filigree through the 2x character resolve. Keep normals
  // a little softer than the albedo to avoid sparkling on a moving blade.
  bool portrait=sceneDetail>=2;
  vec4 texel=texture(skinMap,tex,stormField?.17:portrait?-.52:-.38);
  vec3 base=texel.rgb;
  ${legend?"if(texel.a<.32)discard;":""}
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
    ${colossus?"detail.xy*=.52;":shadow?"detail.xy*=.42;":""}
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
  ${legend||moonclaw?`if(enchant.x>.5){
    if(submerge>0. && .875*world.y+.484*world.z < -1.04)discard;
    result=vec4(enamel(base,N,rm,key,rim,glint),1.);
    return;
  }`:""}
  if(storm.y==10.){
    lit+=vec3(.070,.073,.105)*rim+vec3(.03,.025,.052)*glint;
    float claw=smoothstep(.46,.59,abs(rest.x))*smoothstep(-.05,.17,-rest.z)*smoothstep(-.54,-.41,rest.z);
    lit+=vec3(.93,.27,.055)*claw*light.y*(.18+.63*rim+.52*glint);
  }
  if(storm.y==8.){
    float sea=smoothstep(.04,.31,base.b-base.r)*smoothstep(.10,.51,base.g);
    float crest=sea*(.18+.09*sin(storm.x*3.1+rest.z*9.)+.36*light.y);
    lit+=vec3(.035,.57,.99)*crest*(.48+rim);
    lit+=vec3(.04,.18,.25)*rim*rim;
    ${water?tidalSilk:""}
  }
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
    ${rogue?`if(veil.z>0.){
      cyan=vec3(1.41,.84,.19);iris=vec3(1.07,.42,.056);
      lit=suncoilDye(base,rest,key,glint,rim,pulse,veil.z-1.);
    }`:""}
    vec3 shadow=vec3(.048,.019,.106)+iris*(value*.67+rim*(.64+field*.54))+.39*cyan*pow(rim,3.);
    lit=mix(lit,shadow+.36*lit+.29*rune*cyan,veil.x);
    vec2 eye=vec2(abs(rest.x)-.041,rest.z-.6555);
    eye.y-=eye.x*.24;
    float lens=dot(eye*vec2(53.,121.),eye*vec2(53.,121.));
    if(veil.z>0.)lens*=1.8;
    float front=(1.-smoothstep(-.134,-.109,rest.y))*smoothstep(.006,.021,abs(rest.x));
    float irisMask=front*exp(-lens*.59);
    lit=mix(lit,(veil.z>0.?vec3(2.,1.02,.08):vec3(.035,1.68,1.31))*pulse,irisMask);
    lit+=front*pulse*(exp(-lens)*(veil.z>0.?vec3(.86,.31,.05):vec3(.035,.67,.55))+.23*iris*exp(-.24*lens));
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
    ${fire?infernaCloth:""}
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
  ${colossus?`{
    // Use pigment as a mask only. Keep the relief, lose the baked brown
    // lighting. The three plate dyes are #111419, #252D33 and #46525B.
    float value=dot(base,vec3(.25,.55,.20));
    float trim=smoothstep(.235,.39,value);
    float steel=smoothstep(.088,.21,value);
    float enamel=smoothstep(.02,.13,value);
    vec3 armor=mix(vec3(17,20,25),vec3(37,45,51),steel);
    armor=mix(armor,vec3(70,82,91),trim)/255.;
    rm=vec2(clamp(.43+.25*rm.x-.12*trim,.4,.6),.54+.27*trim+.25*rm.y);
    float sheen=pow(max(0.,dot(N,normalize(vec3(-.32,.48,1.)))),28.);
    lit=armor*(.64+.47*enamel)*(.68+.46*smoothstep(-.44,.95,key));
    lit+=vec3(.76,.87,1.)*(.17*rim+.25*sheen)*(.47+.53*enamel);
    if(sources[2].w>.5){
      // Soft enamel under the lanterns. Retain the original relief,
      // with a thin bronze glint on the existing raised trim.
      float curved=smoothstep(.12,.78,rim);
      lit*=vec3(1.03,.95,.89);
      lit+=vec3(.18,.112,.049)*trim*(.4+curved);
    }
    // Keep the eye mask in bind coordinates, including when knocked up.
    float green=base.g-max(base.r,base.b*.74);
    float magic=smoothstep(.042,.143,green)*smoothstep(.069,.207,base.g);
    vec3 visor=rest-vec3(.038,-.204,.615);
    visor.z+=.24*visor.x-.46*(abs(visor.x)-.04);
    float eye=1.-smoothstep(.56,1.,length(visor*vec3(10.,15.,32.)));
    float pulse=1.+.066*sin(storm.x*2.7+2.8*rest.z)+.09*light.y;
    vec3 energy=mix(vec3(0,217,162),vec3(159,255,224),eye)/255.;
    // A small falloff inside the visor keeps the eyes legible at game scale.
    float aura=eye*smoothstep(.02,.094,green);
    lit+=vec3(.035,.27,.20)*aura*pulse;
    lit=mix(lit,energy*pulse,max(magic,aura));
    ${wardenArmor}
  }`:""}
  ${shadow?voidSurface:""}
  lit=mix(lit,vec3(1.,.86,.8),light.x*.7);
  ${shadow?"":`if(storm.y==-2.){
    float purple=smoothstep(.036,.26,base.b-base.g)*smoothstep(.012,.065,base.b-base.r);
    float silver=smoothstep(.24,.62,base.g)*(1.-smoothstep(.035,.12,abs(base.r-base.b)));
    float pulse=.72+.18*sin(3.*storm.x-rest.z*6.)+.55*surge;
    vec3 violet=vec3(.49,.08,1.18);
    float glint=pow(max(0.,dot(N,normalize(vec3(-.43,.67,.68)))),23.);
    lit+=silver*(.1+.44*glint)*vec3(.85,.76,.98);
    lit+=violet*purple*pulse*(.18+1.23*smoothstep(.39,.84,base.b));
    lit+=violet*(.11+.18*handWeight)*rim*rim;
    lit+=violet*handWeight*(.14+.27*rim)*pulse;
    rm=mix(vec2(.73,.04),vec2(.36,.65),silver);
  }`}
  if(storm.y==-3.){
    float gem=smoothstep(.12,.36,base.r-base.g)*(1.-smoothstep(.015,.14,base.g-base.b));
    float edge=smoothstep(.08,.38,base.g-base.b);
    vec3 steel=vec3(.012,.012,.014)+vec3(.13,.133,.142)*max(lit.r,lit.g);
    steel+=vec3(.31,.244,.27)*glint+vec3(.053,.046,.057)*rim;
    steel+=vec3(.108,.065,.09)*edge;
    lit=mix(steel,vec3(.65,.16,1.24)*(.55+.68*base.r+.28*light.y+.11*sin(5.*storm.x+rest.x*15.))+.4*glint,gem);
  }
  ${fortune?skirtSurface:""}
  ${moonclaw?"if(eclipsePower>=0.)lit=eclipseSurface(base,N,key,rim,rm);":""}
  ${legend?"if(cloak.x>2.5)lit=emeraldSilk(base,lit,rim);else if(cloak.x>.5)lit=nightGlass(base,lit,key,glint,rim);":""}
  lit=paintLight(lit,N,rm,key,rim);
  if(storm.y>=12.){
    float stone=smoothstep(.04,.31,base.g-max(base.r,base.b*.79));
    lit+=stone*vec3(.024,.31,.16)*(.82+.16*sin(storm.x*3.2)+.32*surge);
    if(storm.y>12.){
      vec3 hue=storm.y==13.?vec3(1.,.024,.083):storm.y==14.?vec3(.018,.83,1.):vec3(.026,1.,.42);
      float luma=dot(lit,vec3(.21,.68,.11));
      float crest=pow(rim,2.)*(.92+.19*sin(15.*rest.z-9.*storm.x));
      vec3 aura=hue*(.035+.77*luma+crest+.21*stone)+vec3(luma*luma*.56+.15*crest);
      lit=storm.y==15.?mix(lit,aura,.56)+hue*crest*.32:aura;
    }
  }
  if(shadowform>0.){
    float gleam=dot(lit,vec3(.25,.55,.2));
    vec3 shade=vec3(.013,.009,.023)+gleam*vec3(.38,.31,.52)+vec3(.34,.21,.56)*rim*rim;
    lit=mix(lit,shade,shadowform);
  }
  // Recover the vertical coordinate from the orthographic basis. This
  // clips the moving mesh at deck level, including the angled barrel.
  if(submerge>0. && .875*world.y+.484*world.z < -1.04)discard;
  if(previewRim.r>0.){
    // Warm lantern key from port, cool sky and an elemental rim on the far edge.
    float keyLight=max(0.,dot(N,vec3(-.72,.60,.34)));
    lit*=vec3(.86,.91,.98)+keyLight*vec3(.31,.18,.07);
    lit+=vec3(.16,.095,.044)*keyLight*keyLight*rim;
    lit+=previewRim*rim*(.14+.49*max(0.,N.y+.46*N.x))${colossus?"*.56":shadow?"*.46":""};
  }
  result=vec4(phased?vec3(0.):lit,1.);
}`;
// Rig coordinates vary between captains. Bind once between heel and toe.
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
function sole(c,pose,{i,x,y,z=-.95},a,projection){
  const px=pose[i]*x+pose[i+4]*y+pose[i+8]*z+pose[i+12];
  const py=pose[i+1]*x+pose[i+5]*y+pose[i+9]*z+pose[i+13];
  const height=Math.max(0,pose[i+2]*x+pose[i+6]*y+pose[i+10]*z+pose[i+14]+.95);
  const s=Math.sin(a),d=Math.cos(a);
  const u=(s*px-d*py)*31.2,v=(-(projection?.[1]??.484)*(d*px+s*py)+(projection?.[0]??.875)*.95)*31.2-8;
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
  const alpha=c.globalAlpha*(deck?.sources?.[11] ? .91 : lounge?.76:1);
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
// A new UV layout needs a new cache key for the whole set, including
// the menu portrait. test_captains checks the revision against the files.
const revisions={amora:"e67e8b60312d",moonclaw:"f845df8c78f6",shadowform:"58c6f49eb265",siren:"cefd1e62d58e"};
export function captainAsset(hero,file){
  const url=new URL("../img/"+file,import.meta.url);
  if(file==="monk.json")url.searchParams.set("v","d02b45349ae4");
  else if(revisions[hero])url.searchParams.set("v",revisions[hero]);
  return url;
}

export async function makeCaptain(hero,game){
  const profile=legends[hero]?{legend:legends[hero],locomotion:"ground"}:profiles[hero],ghost=profile.locomotion==="ground";
  const asset=file=>captainAsset(hero,file);
  const signal=game.signal;
  const loadPart=async name=>(await fetch(asset(name+".json"),{signal})).json();
  const accessory=profile.monk?"tyrant-fang":profile.dualBlades?"emberfang":null;
  const [data,gear,crescent]=await Promise.all([
    loadPart(profile.asset??hero),accessory?loadPart(accessory):null,
    // The supplied axe is integral to the body. Only the projectile needs
    // the original crescent, rendered once from the former weapon pass.
    profile.colossus&&!game.previewWorker?fetch(asset("wick-crescent.png")).then(r=>r.blob()).then(b=>createImageBitmap(b)):null
  ]);
  signal?.throwIfAborted();
  if(gear)data.parts.push(gear);
  if(profile.fortune)data.parts.push({name:"amora-skirt",maps:{color:"amora-skirt.webp"}});
  const canvas=game.previewWorker?new OffscreenCanvas(512,512):document.createElement("canvas");
  canvas.width=canvas.height=512;
  const gl=canvas.getContext("webgl2",{antialias:false,alpha:true});
  if(!gl)throw Error("WebGL2 unavailable");
  if(signal){
    const extension=gl.getExtension("WEBGL_lose_context");
    signal.addEventListener("abort",()=>extension?.loseContext(),{once:true});
  }
  // Start the preview downloads while the driver's shader jobs are running.
  const filesFor=part=>part.maps?[part.maps.color,part.maps.normal,part.maps.metal].filter(Boolean):[part.name+".png"];
  const bitmaps=new Map();
  if(game.previewWorker)for(const part of data.parts)for(const name of filesFor(part)){
    if(!bitmaps.has(name))bitmaps.set(name,textureSource(asset(name),signal));
  }
  const skin8=!!data.parts[0].skin8;
  const large=skin8||profile.monk||profile.warlord||profile.rogue||profile.mage;
  const dark=profile.pistol||profile.shadow;
  const body=linkAsync(gl,vertex(large,profile.casting,profile.colossus,profile.shadow,skin8,profile.fortune,profile.legend),
    fragment(profile.casting,profile.warlord,profile.colossus,profile.shadow,profile.legend,profile.fortune,profile.moonclaw,profile.rogue,profile.water));
  // Compile only the selected rig's effects, concurrently with its main pass.
  const [resolve,program,current,mist,orb,fire,aura,enchant]=await Promise.all([
    preparePortrait(gl,profile.casting),body,
    hero==="tempest"?stormCurrent(gl,body,data.anchors):null,
    dark?shadowFlames(gl,profile.shadow):null,
    dark?makeMatterOrb(gl):null,
    profile.casting?fireGauntlets(gl,body,data.anchors):null,
    profile.rogue?ascended(gl,data.anchors):null,
    profile.warlord?hammerCharge(gl,data.anchors):null,
    ...bitmaps.values()
  ]);
  signal?.throwIfAborted();
  // Share the skinning palette with the hammer ribbons. The largest rig
  // fits in one 9.94 KiB block even at WebGL2's minimum limit.
  const palette=large?gl.createBuffer():null;
  if(palette){
    gl.uniformBlockBinding(program,gl.getUniformBlockIndex(program,"Warrior"),0);
    gl.bindBufferBase(gl.UNIFORM_BUFFER,0,palette);
    gl.bufferData(gl.UNIFORM_BUFFER,(skin8?159:130)*64,gl.DYNAMIC_DRAW);
  }
  const pass=portraitPass(gl,canvas.width,program,resolve,hero==="tempest"?2:profile.rogue?1:0,profile.casting);
  const aniso=gl.getExtension("EXT_texture_filter_anisotropic");
  const taps=aniso?Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):0;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  const maps=new Map();
  let surface,mapBytes=0;
  async function preparePart(part){
    const files=filesFor(part);
    const textures=await Promise.all(files.map(file=>{
      if(!maps.has(file))maps.set(file,upload(file));
      return maps.get(file);
    }));
    async function upload(file){
      const img=await (bitmaps.get(file)??textureSource(asset(file),signal));
      mapBytes+=Math.ceil(img.width*img.height*4*4/3);
      const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      const levels=1+Math.floor(Math.log2(Math.max(img.width,img.height)));
      gl.texStorage2D(gl.TEXTURE_2D,levels,gl.RGBA8,img.width,img.height);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,img);
      img.close();
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,taps);
      return texture;
    }
    if(part.name==="amora-skirt")return amoraSkirt(gl,textures[0],data.anchors);
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const vertices=bytes(part.vertices),index=bytes(part.indices);
    if(part===data.parts[0]&&!game.previewWorker)surface=bodySample(vertices,part);
    if(part.name==="ghoststep-weapon")shapeHammer(vertices);
    for(const [type,raw] of [[gl.ARRAY_BUFFER,vertices],[gl.ELEMENT_ARRAY_BUFFER,index]]){
      gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,raw,gl.STATIC_DRAW);
    }
    function attr(i,n,type,unit,offset){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,unit,part.floatWeights?36:part.skin8?32:24,offset);
    }
    attr(0,3,gl.SHORT,false,0);attr(1,3,gl.BYTE,true,6);attr(2,2,gl.UNSIGNED_SHORT,true,10);
    if(profile.shadow)attr(3,1,gl.UNSIGNED_BYTE,true,9);
    attr(4,4,gl.UNSIGNED_BYTE,false,14);
    if(part.skin8){
      attr(6,4,gl.UNSIGNED_BYTE,false,22);
      attr(7,4,gl.UNSIGNED_BYTE,true,26);
    }
    if(part.floatWeights)attr(5,4,gl.FLOAT,false,20);
    else attr(5,4,gl.UNSIGNED_BYTE,true,18);
    return {vao,textures,count:index.length/(part.index32?4:2),indexType:part.index32?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,
      instances:part.instances,weapon:part.name.endsWith("-weapon")};
  }
  const parts=await Promise.all(data.parts.map(preparePart));
  bitmaps.clear();

  gl.useProgram(program);
  const move=profile.legend?rangerRig(data.anchors,data.skeleton):rigFor(data.anchors,profile,data.skeleton);
  const cloak=profile.legend&&gl.getUniformLocation(program,"cloak");
  const tuck=cloak&&gl.getUniformLocation(program,"tuck");
  let cape,capeLoad;
  const keys=Object.keys(data.anchors);
  const boots=bindSoles(keys,data.anchors);
  if(hero==="tempest"||dark||profile.colossus){
    gl.uniform2f(gl.getUniformLocation(program,"stormHands"),keys.indexOf("LeftHand"),keys.indexOf("RightHand"));
  }
  const debugGrip=profile.dualBlades&&new URLSearchParams(globalThis.location?.search).get("ghoststepSockets")==="1";
  const [joints,view,light]=["joints[0]","view","light"].map(k=>gl.getUniformLocation(program,k));
  const inlay=profile.legend||profile.moonclaw?makeInlay(gl,program,hero,asset,
    wolf=>makeSkinFX(gl,program,data.anchors,wolf)):null;
  const ink=gl.getUniformLocation(program,"inkCharge");
  const shadowform=gl.getUniformLocation(program,"shadowform");
  const mantle=profile.shadow?gl.getUniformLocation(program,"mantle"):null;
  const surge=dark?gl.getUniformLocation(program,"surge"):null;
  const phased=gl.getUniformLocation(program,"phased");
  const submerge=gl.getUniformLocation(program,"submerge");
  const veil=profile.rogue&&gl.getUniformLocation(program,"veil");
  const storm=gl.getUniformLocation(program,"storm");
  const formLocation=gl.getUniformLocation(program,"tempestForm");
  const fieldLocation=gl.getUniformLocation(program,"stormField");
  const stormRush=current&&gl.getUniformLocation(program,"stormRush");
  const eclipsePower=profile.moonclaw?gl.getUniformLocation(program,"eclipsePower"):null;
  const materials=gl.getUniformLocation(program,"materials");
  const pitch=gl.getUniformLocation(program,"pitch");
  const dye=gl.getUniformLocation(program,"dye");
  const previewRim=gl.getUniformLocation(program,"previewRim");
  const illuminate=bindActorLights(gl,program);
  const detail=gl.getUniformLocation(program,"sceneDetail");
  gl.uniform1i(gl.getUniformLocation(program,"normalMap"),1);
  gl.uniform1i(gl.getUniformLocation(program,"metalMap"),2);
  function paint(p,t,f){
    gl.uniform2f(storm,game.calm?0:t,profile.monk?12+(f.monkSpirit||(f.spirits?3:0)):p.skirt?11:profile.moonclaw?10:profile.water?8:profile.shadow?-2:profile.rogue?7:profile.rifle?5:profile.casting?4:ghost?(p.weapon?(profile.pistol?-3:-1):profile.pistol?-2:0):1);
    gl.uniform1i(materials,p.textures.length>=3);
    gl.bindVertexArray(p.vao);
    for(let i=0;i<Math.max(3,p.textures.length);i++){
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,p.textures[i]||p.textures[0]||parts[0].textures[0]);
    }
    if(p.instances)gl.drawElementsInstanced(gl.TRIANGLES,p.count,p.indexType,0,p.instances);
    else gl.drawElements(gl.TRIANGLES,p.count,p.indexType,0);
  }
  const trainingFrames=new WeakMap();
  let pack;
  let replacement,suncoil;
  canvas.addEventListener("webglcontextlost",e=>{if(!signal?.aborted)e.preventDefault()});
  canvas.addEventListener("webglcontextrestored",async()=>{
    if(!signal?.aborted)replacement=await makeCaptain(hero,game);
  });
  function render(c,f,t,sky,flash){
    if(replacement)return replacement(c,f,t,sky,flash);
    const heading=hero==="tempest"||hero==="shadowgem"||profile.rogue||profile.casting||profile.colossus||profile.fortune||profile.water||profile.shadow?f.archonFacing:undefined;
    const a=profile.monk?(f.monkSpirit?f.monkCast.a:f.archonFacing??f.visualAim??f.angle):heading??f.visualAim??f.angle;
    const motion=move(f,t,a);
    const {pose,power,tip,leap,glide=0}=motion;
    const hover=glide?motion.hover:0,lift=hover*.875*31.2;
    const black=dark&&(f.hero?.stepLeft>0||f.hero?.diveLeft>0);
    const depth=f.trialDepth||(dark?submersion(f,t):0);
    const drop=depth*(2.35+hover);
    // Only the static practice dummies can skip a skinning pass. The
    // live hand sockets, hit reactions, effects and camera stay frame-rate
    // independent. Stagger updates across dummies to avoid sync spikes.
    let model=canvas;
    // Spend more of the existing framebuffer on the idle pose. Undo this
    // crop at composite time so that hand effects and feet stay registered.
    const look=dye&&legendary(f.skin);
    const solar=profile.rogue&&f.skin==="suncoil";
    const nether=cloak&&f.skin==="netherwing";
    if(nether&&!capeLoad)render.prepareSkin(f.skin);
    const zoom=f.previewRim?(solar?1.57:profile.warlord?1.34:1.625):profile.warlord?.94:1;
    const enchanted=inlay?.start(f,motion,t,a,game.calm);
    const idle=f.restingDummy&&!flash&&!leap&&!f.gait&&!enchanted;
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
      if(dye)gl.uniform4fv(dye,look?.dye??noDye);
      if(f.previewRim)gl.uniform3fv(previewRim,f.previewRim);
      else gl.uniform3f(previewRim,0,0,0);
      gl.uniform1i(detail,quality);
      const field=f.harborLight||f.deckLight;
      illuminate(field,f.matterLight);
      if(palette)gl.bufferSubData(gl.UNIFORM_BUFFER,0,pose);
      else gl.uniformMatrix4fv(joints,false,pose);
      gl.uniform2f(view,Math.cos(a),Math.sin(a));
      gl.uniform2f(pitch,f.previewPitch?.[0]??.875,f.previewPitch?.[1]??.484);
      gl.uniform2f(light,flash||0,power);
      if(eclipsePower){
        const age=f.riftCast?.slot==="r"?t-f.riftCast.time:2;
        gl.uniform1f(eclipsePower,f.skin==="eclipse_fang"?Math.max(0,Math.min(1,age*4,(1.13-age)*2.5)):-1);
      }
      if(veil)gl.uniform3f(veil,f.echo?1:0,motion.dissolve,solar?1+Math.max(power,f.doubles?.length ? .34 : 0):0);
      if(form){
        gl.uniform1i(fieldLocation,!!f.hero?.harbor);
        gl.uniform1i(formLocation,form.id);
        gl.uniform1f(stormRush,motion.rush*(game.calm?.35:1));
      }
      if(enchant){
        motion.ink=inkGlow(f,t);
        gl.uniform1f(ink,motion.ink);
      }
      if(mantle){
        const x=f.trailX||0,y=f.trailY||0,c=Math.cos(a),s=Math.sin(a);
        gl.uniform4f(mantle,s*x-c*y,c*x+s*y,f.gait||0,f.turnLean||0);
      }
      if(dark){
        gl.uniform1f(shadowform,glide);
        gl.uniform1f(surge,tip.cast);
      }
      if(dark)gl.uniform1i(phased,black?1:0);
      gl.uniform1f(submerge,drop);
      if(fire)fire.prepare(f,motion,a,t,game.calm);
      pass.begin(zoom,enchanted);
      const fold=nether?(f.gait||0)*(.63+.37*(f.runWeight||0)):0;
      const flare=nether?Math.max(power,1-Math.abs(t-(f.legendAt??-5)-.12)/.41):0;
      for(const p of parts){
        if(p.weapon&&(f.unarmed||(profile.water||profile.shadow)&&f.fallen||profile.pistol&&!motion.armed))continue;
        if(p.skirt)p.skirt(f,motion,game.calm?0:t,a);
        if(cloak)gl.uniform4f(cloak,nether?p.weapon?2:1:0,fold,f.stride||0,flare);
        if(enchanted)inlay.bind(p.weapon);
        paint(p,t,f);
      }
      if(nether&&cape){
        gl.uniform4f(cloak,3,fold,game.calm||f.quietFX?0:f.stride||0,flare);
        gl.uniform1f(tuck,motion.tuck);
        paint(cape,t,f);
      }
      if(solar){
        suncoil??=createSuncoil(gl,data.anchors,program);
        suncoil(f,motion,t,a,game.calm);
      }
      if(f.pack&&!f.echo&&!f.ambush&&!black&&!f.previewRim){
        pack??=preparePack(gl,hero,data.anchors,program);
        pack?.(f.pack,motion,a,game.calm?0:t,field,drop,flash,f.matterLight);
      }
      // Hand and weapon glows use separate passes above the ground plane.
      if(!f.trialDepth){
        if(mist&&!black&&!f.fallen&&!depth)mist(tip,game.calm?0:t,glide);
        if(fire&&!f.fallen)fire.draw();
        if(current&&!f.fallen)current(f,motion,a,game.calm);
        if(enchant&&!f.unarmed)enchant(f,motion,a,t,game.calm);
        if(aura&&!solar&&!f.fallen&&!f.fallPhase)aura(f,t,a,power,game.calm);
      }
      if(orb&&!black&&!f.fallen&&!f.trialDepth&&depth<.47&&(tip.strike??tip.cast)>.01)
        orb(tip,game.calm?0:t,drop,game.calm?1:t-(f.voidAt??-1));
      const screen=c.getTransform();
      recordPose(c,f,screen,surface,pose,a,profile.bodyScale??1,zoom);
      const span=Math.hypot(screen.a,screen.b)*1.2*(profile.bodyScale??1)*(156/zoom);
      const width=span/(f.sceneDpr||1);
      if(enchanted)inlay.draw(width);
      pass.finish(f.ambush&&!game.calm?f.blur:0,a,fire?.resolve,quality,width,field,
        look&&!fire?6:enchanted?profile.moonclaw?5:sovereign(f.skin)?6:4:nether?3:undefined,look?.dye);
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
    const eclipse=profile.moonclaw&&f.skin==="eclipse_fang"&&!f.echo&&!f.fallen;
    if(eclipse){
      eclipseVeil(c,f,t);
      if(!f.quietFX&&(f.dodgeT>0||f.leap?.cast.slot==="move")){
        const imprint=f.afterimage??=document.createElement("canvas");
        if(imprint.width!==192)imprint.width=imprint.height=192;
        const pen=imprint.getContext("2d");
        pen.globalCompositeOperation="copy";pen.drawImage(model,0,0,192,192);
        pen.globalCompositeOperation="source-in";pen.fillStyle="#8f0b2f";pen.fillRect(0,0,192,192);
        c.save();c.globalAlpha*=.47;c.translate(-15*Math.cos(a),-15*Math.sin(a));
        c.drawImage(imprint,-94,-103,188,188);c.restore();
      }
    }
    if(motion.hands)tip.hands=motion.hands;
    if(crescent&&!f.unarmed)tip.crescent=crescent;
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
    if(!f.echo&&c.canvas.id==="game"&&!leap&&!depth&&!f.trialLift&&!f.airborne&&f.seat==null)castShadow(c,model,156/zoom,f.loungeShadow,lift,f.harborLight,f.deckLight);
    if(!f.echo&&!f.fallen&&!glide&&!leap&&!depth&&!f.trialLift&&!f.airborne&&!f.hero?.wrath&&f.seat==null){
      for(const boot of motion.contacts??boots)sole(c,pose,boot,a,f.previewPitch);
    }
    c.translate(0,-29*leap);
    if(f.pack?.target&&!f.echo&&f.lootFlights?.length){
      const [x,y]=f.pack.target,m=c.getTransform();
      f.pack.screen=[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f];
    }
    if(f.trialDepth){
      const half=78/zoom;
      c.drawImage(model,-half,-8-half,2*half,2*half);
      c.restore();
      return tip;
    }
    const armed=hero==="ghoststep"&&!f.unarmed;
    if(dark){
      if(black)shadowPool(c,f,t,depth,false);
      else if(!f.fallen)sparks(c,tip,game.calm?0:t,glide,lift,!!f.previewRim,profile.shadow);
    }
    const half=78/zoom;
    const showAura=look&&!f.fallen&&!f.echo&&!depth&&!f.unarmed;
    const clock=game.calm?0:t;
    if(showAura)legendAura(c,look,clock,power,false,f);
    if(nether)plume(c,f,t,a,power,game.calm);
    if(enchanted&&!leap&&!depth&&!f.airborne)inlay.floor(c);
    c.drawImage(model,-half,-8-half,2*half,2*half);
    if(black)shadowPool(c,f,t,depth,true);
    if(profile.fortune&&!f.fallen)charm(c,tip,game.calm?0:t,power);
    if(showAura)legendAura(c,look,clock,power,true,f);
    if(profile.water&&!f.unarmed&&!f.fallen){
      if(look)staffOrbit(c,look,tip,clock,power);
      else tidalFocus(c,tip,clock,power,game.calm);
    }
    if(armed&&debugGrip&&motion.draw<=.1)showSwordSockets(c,pose,data.anchors,a);
    c.restore();
    if(hero==="shadowgem"&&motion.draw>.02&&!f.fallen&&!f.unarmed){
      const dx=tip.x-tip.nock.x,dy=tip.y-tip.nock.y;
      c.save();
      c.globalAlpha*=motion.draw;
      c.globalCompositeOperation="lighter";
      c.translate(tip.x,tip.y);c.rotate(Math.atan2(dy,dx));
      c.beginPath();c.moveTo(-Math.hypot(dx,dy),0);c.lineTo(11,0);
      const tint=sovereign(f.skin)?.palette;
      c.strokeStyle=tint?tint[2]:enchanted?"#00e5c3":nether?"#00ce55":"#6723ce";c.lineWidth=3.1;c.stroke();
      c.strokeStyle=tint?tint[3]:enchanted?"#72ffe5":nether?"#caffea":"#e1cfff";c.lineWidth=.9;c.stroke();
      c.fillStyle=tint?tint[3]:enchanted?"#ffe777":nether?"#ceffda":"#efd9ff";c.beginPath();c.moveTo(14,0);c.lineTo(8,-2.7);c.lineTo(8,2.7);c.fill();
      c.restore();
    }
    if(eclipse&&f.previewRim)eclipseClaws(c,f,t,tip.claws,1);
    // Local blade effects need the unscaled tip until both passes are complete.
    tip.x*=scale;
    tip.y=(tip.y-29*1.2*leap)*scale+offset;
    if((profile.rifle||profile.pistol)&&!black&&!f.unarmed&&(f.hero?.scope||power>.01)){
      c.save();c.translate(tip.x,tip.y);
      c.globalCompositeOperation="lighter";
      const r=4+power*13;
      const flare=c.createRadialGradient(0,0,0,0,0,r);
      flare.addColorStop(0,profile.pistol?"#fbeaff":"#fff4bb");flare.addColorStop(.26,profile.pistol?"#c054ffe3":"#62eaffb0");
      flare.addColorStop(1,profile.pistol?"#5e008500":"#1997ff00");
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
  }
  // Only equipped skins need extra maps or effects. Single-frame reduced
  // motion previews must wait for it before transferring their first frame.
  if(inlay)render.prepareSkin=skin=>{
    if(inlay.accepts(skin))return inlay.prepare();
    if(cloak&&skin==="netherwing")return capeLoad??=loadPart("emerald-cloak").then(preparePart)
      .then(p=>{cape=p}).catch(error=>console.warn("Netherwing unavailable",error));
  };
  Object.defineProperty(render,"mapBytes",{get:()=>mapBytes});
  return render;
}
