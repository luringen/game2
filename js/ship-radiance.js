import {vaultX,vaultY} from "./captains-vault.js";
import {cabin} from "./cabin.js";
import {matchDeck} from "./lobby-plan.js";

// Keep light, surface animation and dust on the same transform as the
// active chart tables. Z stores the uniform scale of the 272-unit model.
const tableData=([x,y,w,h])=>
  "vec3("+[x+w/2,y+h/2,w/272].map(v=>v.toFixed(3)).join(",")+")";
export const chartAnchors=`
#define loungeChart (duelDeck?${tableData(matchDeck.tables[0])}:${tableData(cabin.tables[0])})
#define rangeChart (duelDeck?vec3(0.):${tableData(cabin.tables[1])})
#define rearShift (duelDeck?${matchDeck.rearShift.toFixed(1)}:0.)
`;
const rug=([x,y,w,h])=>"vec4("+[x+w/2,y+h/2,w/2,h/2].map(n=>n.toFixed(1)).join(",")+")";
// Warm raking highlights separate the two batteries and cargo from the
// open fighting lanes. Select the nearest island in each half of the ship.
const fillAt=([x,y])=>`vec3(${x-88},${y-60},250.)`;
const freightLights=matchDeck.freight.map(([x,y,w,h])=>fillAt([x+w/2,y+h/2]));
const cannonLights=matchDeck.battery.map(fillAt);

// Lights in deck coordinates. Local reflections use the same normals,
// roughness and metalness as the key light and the environment probe.
export const nightLights=chartAnchors+`
uniform bool refit;
uniform highp sampler2DArray cabinArt;
uniform float vaultOpening;
vec3 emerald(){return refit?vec3(.017,.41,.26):hue_violet;}
const vec2 vaultCenter=vec2(${vaultX}.,${vaultY}.);
float tidePulse(float seed){
  float t=time*gain_drift;
  return .88+.085*sin(t*1.54+seed)+.035*sin(.71*t+2.17*seed);
}
vec3 pool(Surface m,vec3 eye,vec3 source,float radius,vec3 power){
  vec3 d=source-pos;
  float f=max(0.,1.-dot(d,d)/(radius*radius));
  if(f<=0.)return vec3(0.);
  vec3 l=normalize(d);
  return f*f*f*(direct(m,eye,l,power)+.04*m.color*power);
}
vec3 shoreHue(float id){
  float pick=sin(id*2.7+.6);
  if(refit)return mix(vec3(.006,.17,.126),vec3(.41,.165,.045),smoothstep(-.55,.55,pick));
  return mix(hue_teal,hue_violet*1.23,smoothstep(-.55,.55,pick));
}
vec3 accents(Surface m,vec3 eye){
  float t=time*gain_drift;
  vec3 light=vec3(0.);
  // Indirect glow below the eaves and ledges. Reuse the same four
  // nearest lights as the direct pass without extra shadow map taps.
  if(refit&&pos.z<=3.){
    uvec4 lamps=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
    float bounce=0.;
    for(int j=0;j<4;j++){
      int i=int(lamps[j])-1;if(i<0)break;
      vec2 d=pos.xy-lights[i].xy;
      float w=max(0.,1.-dot(d,d)/(235.*235.));
      bounce+=w*w*w*lights[i].w;
    }
    light+=m.color*vec3(.39,.20,.052)*min(1.7,bounce);
  }
  if(duelDeck&&pos.z>=0.&&(pos.y<260.||pos.y>950.)){
    vec3 key=pos.y<260.?(pos.x<2750.?${cannonLights[0]}:${freightLights[0]})
                       :(pos.x<2750.?${freightLights[1]}:${cannonLights[1]});
    light+=pool(m,eye,key,452.,vec3(7.5,4.4,1.96));
  }
  if(pos.x<850.&&abs(pos.y-vaultCenter.y)<360.){
    vec3 inside=vec3(vaultCenter,86.);
    if(refit)light+=pool(m,eye,inside+vec3(83.,-112.,110.),368.,vec3(6.6,3.54,1.14));
    float spill=mix(3.3+3.1*vaultOpening,.16,smoothstep(.22,.7,m.metal));
    light+=pool(m,eye,inside+vec3(35.,0.,0.),206.,hue_teal*spill*tidePulse(1.7));
    light+=pool(m,eye,inside+vec3(-97.,66.,88.),285.,hue_gold*5.6);
    light+=pool(m,eye,inside+vec3(20.,-65.,77.),176.,vec3(2.2,1.14,.33)*vaultOpening);
  }
  if(pos.x<2700.&&pos.y<1100.){
    if(refit)light+=pool(m,eye,vec3(2493.,350.,162.),205.,vec3(.05,2.25,1.53)*tidePulse(1.))*(1.-.84*m.metal);
    vec3 hearth=vec3(1.,.345,.075)*gain_hearth*(1.+.037*sin(time*6.)+.04*sin(time*9.3));
    light+=pool(m,eye,vec3(1278.,359.+rearShift,79.),369.,hearth*6.);
    if(refit){
      // A low spill on the stone risers, with a softer wrap on the arch.
      // Turquoise direct specular on yellow brass otherwise clips to lime.
      float gate=tidePulse(1.)*gain_portal;
      float frame=1.-smoothstep(140.,211.,pos.z);
      vec3 spill=pool(m,eye,vec3(2300.,369.,88.),275.,vec3(.034,4.2,5.2));
      light+=spill*gate*frame*mix(1.,.065,m.metal);
      if(pos.z>0.&&pos.z<150.&&abs(pos.x-2300.)<132.){
        float falloff=max(0.,1.-length((pos-vec3(2300.,322.,40.))*vec3(.78,1.26,.9))/121.);
        float surface=.63+.37*max(0.,m.n.z);
        light+=gate*falloff*falloff*vec3(.024,.55,.57)*surface*(1.12-.72*m.metal);
      }
    }else light+=pool(m,eye,vec3(2300.,390.+rearShift,111.),335.,hue_teal*(gain_portal*14.*tidePulse(1.)));
    light+=pool(m,eye,vec3(1510.,599.,183.),383.,emerald()*1.12);
  }
  vec3 chart=pos.x<2600.?loungeChart:rangeChart;
  if(chart.z>0.)light+=pool(m,eye,vec3(chart.xy,0.)+vec3(0.,4.,103.)*chart.z,245.*chart.z,
              hue_teal*(gain_table*(refit?2.2:4.6)*tidePulse(5.)));
  if(pos.x>4410.){
    light+=pool(m,eye,vec3(4820.,765.,121.),399.,hue_teal*gain_kraken*(pos.z<15.?22.:4.)*tidePulse(3.));
    light+=pool(m,eye,vec3(4900.,540.,246.),347.,emerald()*gain_kraken*4.4*tidePulse(6.));
    light+=pool(m,eye,vec3(5684.,960.,64.),442.,hue_teal*2.7*tidePulse(2.));
    light+=pool(m,eye,vec3(5890.,596.,113.),406.,emerald()*3.4*tidePulse(1.));
  }
  // Alternate broad pools along the rails. Attenuation reaches zero well
  // before the cell boundaries, including where the bow turns inward.
  if(abs(pos.y-670.)>300.&&pos.z<420.){
    float side=sign(pos.y-670.);
    float id=floor((pos.x+20.)/696.);
    float x=id*696.+328.;
    float bend=max(0.,abs(x-2630.)-1160.);
    float y=670.+side*(994.-.000136*bend*bend);
    vec3 hue=shoreHue(id+.5*side);
    light+=pool(m,eye,vec3(x,y,104.),315.,hue*(gain_railPools*(duelDeck?3.328:10.4)*tidePulse(id)));
  }
  if(pos.x>2700.&&pos.x<4400.&&pos.z<240.){
    if(refit){
      vec3 side=vec3(3950.,pos.y<790.?338.:1280.,160.);
      light+=pool(m,eye,side,420.,vec3(3.2,1.62,.49));
    }
    light+=pool(m,eye,vec3(3770.,695.,195.),445.,hue_teal*.78);
    light+=pool(m,eye,vec3(3110.,930.,147.),356.,emerald()*.63);
  }
  return light;
}
vec3 sunDir(){return normalize(vec3(-.73,-.48,1.));}

// Project the light volumes into the fixed oblique view. Across a cone the
// optical path falls off with distance to the axis. Noise moves in world space.
float shaft(vec2 p,float width,float spread,float reach){
  float r=max(1.,width+spread*p.y);
  float q=p.x/r;
  return max(0.,1.-q*q)*smoothstep(0.,.09,p.y/reach)*(1.-smoothstep(.15,1.,p.y/reach));
}
vec3 cabinAir(vec2 p){
  if(refit&&p.x>2680.&&p.x<4300.){
    vec2 lane=p-vec2(3350.,-180.);
    lane.x-=.33*lane.y;
    float mist=.64+.18*sin(.015*lane.x+.15*time)+.18*sin(.033*lane.x-.26*time);
    return vec3(.002,.012,.011)*gain_haze*mist*shaft(lane,195.,.13,1360.);
  }
  if(p.x<930.||p.x>2660.||p.y<80.||p.y>1360.)return vec3(0.);
  vec2 q=(p-vec2(1800.,710.))/vec2(860.,655.);
  float air=max(0.,1.-dot(q,q));
  float t=time*gain_drift;
  vec2 heat=p-vec2(1279.,294.+rearShift);
  heat.x+=heat.y*.22;
  float veil=.5+.3*sin(q.y*8.+sin(5.*q.x-.27*t)+t*.19)+.2*sin(8.*q.x-.32*t+q.y*2.);
  float fire=shaft(heat,37.,.27,412.)+.44*shaft(heat-vec2(44.,0.),12.,.11,352.);
  return gain_haze*(refit?vec3(.005,.031,.028):hue_indigo)*(.133*air*air*veil)+
    vec3(1.,.38,.086)*gain_shafts*gain_hearth*fire*.16*(.75+.25*veil);
}
`;

// Conduction along raised metal detail. No screen-space randomness.
export const conductor=`
float chargeBand(float y,float seed){
  float t=time*gain_drift;
  float beat=.5+.5*sin(t*.91+seed+1.4*sin(.73*t+seed*3.));
  float signal=sin(y*.037+seed-t*1.79+.41*sin(t*.66+seed));
  return .08+(.35+.65*beat)*smoothstep(.55,1.,signal);
}
vec3 currents(Surface m,vec3 eye){
  float edge=1.-abs(dot(m.n,eye));
  float rim=edge*edge;
  vec3 energy=vec3(0.);
  if(kind==21||(kind>=32&&factors.w>0.)){
    bool statue=kind==21;
    vec3 d=pos-(statue?vec3(4820.,670.,155.):vec3(5613.,696.,-170.));
    float path=statue?length(d):dot(d,vec3(-.44,.76,-.55));
    float wave=chargeBand(path,statue?2.2:.69);
    float filigree=lace(pos.xy*.043+pos.z*.019)-.5;
    float strand=sin((d.x+d.y)*.065+filigree*2.+4.*m.n.z+path*.031);
    float line=smoothstep(.86,1.,strand);
    vec3 hue=mix(hue_teal,emerald()*1.45,smoothstep(-.4,.51,sin(.014*d.x+.019*d.z+.53*time)));
    energy=hue*(rim*(.17+.84*wave)+wave*line*.28+.033*wave);
  }
  if(pos.y< -282.&&kind!=22&&(kind<25||kind>27)&&pos.z>69.){
    float phase=pos.x+.54*pos.z;
    float wave=chargeBand(phase*.37,.85);
    vec3 hue=mix(hue_teal,emerald(),.5+.49*sin(phase*.012+time*.53));
    float line=style==3?.58:.039;
    energy+=hue*(line+.47*rim)*(.26+.74*wave)*smoothstep(69.,366.,pos.z);
  }
  if(kind==7&&pos.x<(duelDeck?2470.:2300.)){
    vec4 carpet=duelDeck?${rug(matchDeck.rugs[0])}:${rug(cabin.rugs[0])};
    vec2 border=abs(pos.xy-carpet.xy)/carpet.zw;
    float corners=smoothstep(.62,.95,min(border.x,border.y));
    if(!refit)energy+=hue_violet*corners*m.color.r*(.41+.41*chargeBand(pos.x+pos.y,1.));
  }
  return energy*gain_charge*(refit?.39:1.);
}
`;
