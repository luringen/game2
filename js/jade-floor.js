import {courtAspect,courtSpan,wildSpan,cutSpan,yardSpan} from "./paving.js";

export const jadeFloor=`
uniform highp sampler2DArray paving,causeway;
uniform sampler2D zones;
uniform vec3 court; // world centre and world units per chart unit
uniform vec2 home;

float strokeAt(float d,float w,float aa){
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
const vec3 jade=vec3(.012,.89,.73);
const vec3 lilac=vec3(.65,.16,1.);

// All distances in this engraving are in chart units. Shape the metal
// before GGX lighting, leaving only the gemstones and current emissive.
void inlay(vec2 q,float r,float aa,vec4 wear,inout vec3 albedo,inout vec2 slope,
           inout float metal,inout float rough,inout float ao,inout vec3 emit){
  float a=atan(q.y,q.x+.00001);
  vec2 dir=q/max(r,.001);
  float nearRing=r<81.?76.:86.5;
  float ring=r<115.?nearRing:(r<163.?155.:170.);
  float d=r-ring;
  float width=ring==155.?.19:.31;
  float bevel=strokeAt(d,width,aa);
  float cavity=strokeAt(d,width+.37,aa+.09);
  float shine=.74+.25*wear.b+.12*cos(5.*a);
  float ridge=strokeAt(d+.14,.083,aa);
  albedo*=1.-.58*cavity;
  albedo=mix(albedo,(vec3(.43,.38,.28)*shine+vec3(.28,.26,.23)*ridge)*(ring>100.?.74:1.),bevel);
  metal=bevel*.67;
  rough=mix(rough,.43,bevel);
  slope+=dir*clamp(d*1.5,-.4,.4)*cavity;
  ao*=1.-.33*(cavity-bevel);
  if(r>99.)return;

  // A slow current travels through the outer wire, with two softer wakes.
  float flow=4.*a-time*.44;
  float head=pow(.5+.5*cos(flow),30.);
  float wake=pow(.5+.5*cos(flow+.41),6.);
  float chain=.46+.54*pow(.5+.5*cos(31.*a-time*2.),3.);
  float pulse=(head*.59+wake*.15)*chain;
  emit+=jade*pulse*(strokeAt(r-86.5,.18,aa)+.1*exp(-abs(r-86.5)*.8));

  vec2 p=abs(q);
  vec2 axis=vec2(max(p.x,p.y),min(p.x,p.y));
  // Four engraved curls and pairs of small sea-glass rivets.
  if(r>66.&&r<82.){
    vec2 k=vec2((axis.x-axis.y)*.7071,r-76.);
    float curl=length(k-vec2(4.,-.8));
    float tail=strokeAt(k.y-.83*sin(k.x*.53),.14,aa)*(1.-smoothstep(4.,9.,k.x));
    float hook=strokeAt(curl-1.42,.12,aa)*smoothstep(3.2,4.7,k.x);
    float bead=strokeAt(abs(axis.y-13.)+abs(r-76.)-.62,.22,aa);
    float rune=max(max(tail,hook),bead);
    emit+=jade*rune*(.32+.15*sin(time*1.17+4.*a));
  }

  // Opposed, long gold lancets around the four amethyst settings.
  if(r>69.){
    vec2 g=abs(axis-vec2(p.y>p.x?79.:84.,0.));
    float needle=min(g.x*.073+g.y,g.x+g.y*.35);
    float gem=.68*(sqrt(g.x)+sqrt(g.y))+.32*.63*(g.x+g.y);
    float bed=min(needle-.81,gem-2.04);
    float trim=1.-smoothstep(-aa,aa,bed);
    float face=1.-smoothstep(1.71-aa*.6,1.71+aa*.6,gem);
    float pulseV=.69+.13*sin(time*1.48+2.*a);
    albedo*=.36+.64*smoothstep(.04,.44,bed);
    albedo=mix(albedo,mix(vec3(.39,.24,.21),vec3(.91,.7,.38),strokeAt(bed+.13,.12,aa)),trim);
    metal=max(metal,trim*.62);
    float edgeLight=strokeAt(gem-1.61,.12,aa*.69);
    float sparkle=exp(-min(g.x,g.y)*3.1)*.72;
    emit+=pulseV*(lilac*(face*(.39+sparkle)+.078*exp(-length(g)*.35))+
                  vec3(.84,.51,.81)*(edgeLight+exp(-dot(g,g)*2.)));
    return;
  }
  if(r>30.)return;

  // Fold into eight octants. A separate facet on either side of each
  // needle catches the light, then disappears into the central bezel.
  vec2 diagonal=vec2(axis.x+axis.y,axis.x-axis.y)*.707107;
  bool cardinal=axis.y<diagonal.y;
  vec2 tip=cardinal?axis:diagonal;
  float lengthRay=cardinal?26.:20.;
  float gap=tip.y-(lengthRay-tip.x)*(cardinal?.097:.127);
  float ray=1.-smoothstep(-aa,aa,gap);
  float lip=strokeAt(gap+.12,.105,aa);
  float flank=smoothstep(-aa,aa,sin(a*8.)*r*.12);
  albedo*=.32+.68*smoothstep(.03,.54,gap);
  vec3 brass=mix(vec3(.32,.235,.147),vec3(.64,.53,.35),flank);
  brass+=vec3(.32,.28,.21)*(lip+.7*strokeAt(tip.y,.13,aa));
  albedo=mix(albedo,brass,ray);
  metal=max(metal,ray*.62);
  rough=mix(rough,.39,ray);
  if(r<9.){
    float bezel=strokeAt(r-5.73,.46,aa);
    albedo*=smoothstep(6.,6.92,r);
    albedo+=vec3(.8,.62,.31)*bezel*(.58+.57*strokeAt(r-5.97,.1,aa));
    metal=bezel*.7;
    // Spiral UVs wind the three crests into a hollow jade cabochon.
    float phase=3.*a-time*.89-1.82*r+.094*r*r;
    float wave=.5+.5*sin(phase+.52*sin(phase+r*.91));
    float crest=pow(wave,14.)*smoothstep(.15,2.1,r);
    float water=1.-smoothstep(4.96,5.42,r);
    float glint=strokeAt(r-4.47,.085,aa);
    emit+=jade*water*(.07+.12*wave+crest*.89+glint*.83);
    emit+=vec3(.35,.8,.69)*water*(glint*.29+crest*crest*.71);
  }
  emit+=jade*.044*exp(-.26*max(0.,r-5.));
}

// Short plumes drift along the stones, never tracing a full bright circle.
vec3 currents(vec2 q,float r,float aa){
  if(r<37.||r>78.)return vec3(0.);
  float a=atan(q.y,q.x+.00001);
  float part=4.*a-.24*time;
  float u=sin(part);
  float envelope=smoothstep(.15,.98,cos(part));
  vec2 seed=vec2(u*.18-time*.027,r*.016+cos(a*3.));
  float mist=textureLod(grain,seed,1.).a;
  float d=r-59.-6.*sin(3.*a+time*.16)-2.5*sin(2.6*u-time*.53)-1.4*(mist-.5);
  float whorl=.5+.5*cos(d*2.7+mist+time*.69);
  float line=strokeAt(d,.16,aa)+.51*strokeAt(d+.9+2.7*u*u,.107,aa);
  line+=.36*strokeAt(d-1.6+3.*u,.14,aa);
  return jade*envelope*(line*.094+.048*whorl*exp(-abs(d)*.48))*(.36+mist);
}

void stoneFloor(inout vec3 albedo,inout vec3 normal,inout float rough,
                inout float metal,inout float ao,inout vec3 emit,out float lampGain){
  vec4 ground=texture(soil,uv);
  if(ground.a<.5)discard;
  vec2 chart=(pos.xy-court.xy)/court.z;
  vec2 q=chart/vec2(1.,${courtAspect});
  float r=length(q);
  float aa=clamp(fwidth(q.x)+fwidth(q.y),.16,1.3)*.365;
  vec4 drift=texture(grain,pos.xy/1590.);
  vec4 grainy=texture(grain,pos.xy/308.);
  vec4 fine=texture(grain,pos.xy/104.);
  float mottling=(drift.a-.5)*.24+(grainy.a-.5)*.13;
  vec2 slope=vec2(0.);
  float apron=1.-smoothstep(174.,199.,r+mottling*28.);
  float quay=0.;
  // Keep the gradients valid at the edge of each branch.
  vec2 dx=dFdx(chart),dy=dFdy(chart);
  if(apron<1.){
    vec3 zone=textureGrad(zones,uv,dx*court.z/(2.*extent.xy),dy*court.z/(2.*extent.xy)).rgb;
    // Disturb only the banks, on three scales. At the outer lip the
    // mortar erodes first and the exposed tops cast a narrow contact shade.
    float undulation=.22*sin(dot(chart,vec2(.064,.037)))+
                       .14*sin(dot(chart,vec2(-.047,.113)))+
                       .11*(grainy.a-.5)+.055*(fine.a-.5);
    float edge=zone.r-.46+undulation;
    float ledge=(zone.b-.5)*2.-.55+.46*undulation;
    float clearing=zone.g+.26*undulation;
    float shade=clamp(.27+ground.g*3.1,.42,1.05);
    vec3 growth=vec3(.143,.19,.076)*(.56+.36*fine.a+.37*grainy.a);
    // Keep analytic gradients at UV phase changes and material boundaries.
    const vec2 span=vec2(${wildSpan}),courses=vec2(${cutSpan});
    vec2 cut=(chart+vec2(4.,2.)*sin(chart*.024)+vec2(.55,.21)*sin(chart.yx*.049))/courses;
    cut.x+=.382*floor(cut.y);
    vec2 cx=dx/courses,cy=dy/courses;
    vec4 block=vec4(.5,.5,.81,.8);
    vec3 cutColor=vec3(0.);
    if(edge>-.24){
      block=textureGrad(causeway,vec3(cut,1.),cx,cy);
      cutColor=textureGrad(causeway,vec3(cut,0.),cx,cy).rgb;
    }
    float bank=edge+.24*(block.a-.8)+.026*(fine.a-.5);
    float built=smoothstep(-.022,.028,bank);
    float shelf=0.;
    vec4 material=block;
    float seam=(1.-smoothstep(.21,.89,block.a))*smoothstep(.44,.8,grainy.a+.21*drift.a-.35*edge);
    vec3 rock=mix(cutColor*vec3(1.,1.035,.967),growth*1.1,seam*.58);
    float occlusion=.70+.21*block.a;
    if(built<1.){
      // Soft broken tufts and moss roots at the toe of the masonry.
      vec2 turf=(chart+4.*sin(chart.yx*.056+chart*.037))/91.;
      vec3 grass=textureGrad(paving,vec3(turf,1.),dx/91.,dy/91.).rgb;
      vec4 soilMap=textureGrad(paving,vec3(turf,3.),dx/91.,dy/91.);
      float tuft=.23*(grass.g-.25)+.027*(fine.a-.5);
      grass*=vec3(.93,1.08,1.16)*(.92+.20*drift.a);
      vec3 bed=grass;
      vec4 relief=soilMap;
      float cavity=.68+.24*soilMap.a;
      if(clearing>.08){
        vec2 p=chart+vec2(0.,337.);
        vec2 wild=vec2(.583,.679)+(p+vec2(8.,7.)*sin(p.yx*.017+p*.006)+
          vec2(9.,6.)*sin(p*.012-p.yx*.007)+vec2(1.4,1.25)*sin(p*.034+p.yx*.051))/span;
        wild.x+=.382*floor(wild.y);
        vec4 slab=textureGrad(paving,vec3(wild,0.),dx/span,dy/span);
        vec4 flag=textureGrad(paving,vec3(wild,2.),dx/span,dy/span);
        float age=1.-smoothstep(.36,.88,clearing);
        float retreat=smoothstep(-.28,-.015,bank);
        float inset=slab.a-.045-1.42*(1.-smoothstep(.08,.52,clearing))-tuft-1.05*retreat;
        float cap=smoothstep(-.023,.031,inset);
        float lip=1.-smoothstep(.015,.13,abs(inset));
        vec3 moss=mix(grass,slab.rgb*vec3(1.,1.24,1.13),.50*(1.-flag.a));
        vec3 face=slab.rgb*vec3(1.06,1.13,1.01);
        face=mix(face,growth*1.32,age*(1.-smoothstep(.04,.55,inset))*(.33+.58*grainy.a));
        bed=mix(moss,face,cap)*(1.-.21*lip+.12*exp(-abs(inset-.09)*29.));
        relief=mix(relief,flag,cap);
        cavity=mix(cavity,.69+.26*flag.a,cap)*(1.-.17*lip);
      }
      bed*=1.-.29*exp(-abs(bank)*8.);
      rock=mix(bed,rock,built);
      material=mix(relief,block,built);
      occlusion=mix(cavity,occlusion,built);
    }
    // A few hand-drawn stone spurs break through the banks. Deflect the
    // stratification with the contours, thinning it towards either end.
    if(ledge>-.09){
      vec2 rockUV=vec2(chart.x,chart.y+8.*sin(chart.x*.046+chart.y*.032)+
        3.*sin(chart.x*.078)+4.*ledge)/vec2(148.,86.);
      vec2 rx=dx/vec2(148.,86.),ry=dy/vec2(148.,86.);
      vec3 vein=textureGrad(paving,vec3(rockUV,6.),rx,ry).rgb;
      vec4 ridge=textureGrad(paving,vec3(rockUV,7.),rx,ry);
      shelf=smoothstep(-.036,.036,ledge+.31*(ridge.a-.5));
      rock=mix(rock,vein*vec3(1.02,.98,.89),shelf);
      material=mix(material,ridge,shelf);
      occlusion=mix(occlusion,.53+.42*ridge.a,shelf);
      occlusion*=1.-.26*exp(-abs(ledge)*12.);
    }
    float portal=1.-smoothstep(.16,.42,zone.b);
    albedo=mix(rock*shade,ground.rgb,portal);
    slope=(material.rg-128./255.)*.86;
    rough=clamp(material.b+.048,.71,.99);
    ao=occlusion*(1.-.21*exp(-abs(bank)*18.)*(1.-shelf));
    // The four treasury aprons use closer fitted blocks of the same
    // slate. Blend back into the cut courses before the open entrances.
    vec2 yard=abs(chart)-home;
    float dist=length(yard*vec2(.96,1.04));
    if(dist<103.){
      const float spanYard=${yardSpan}.;
      vec2 chip=(grainy.rg-.5)*.61+vec2(grainy.a,drift.a)*1.13;
      vec4 slab=textureGrad(paving,vec3((yard+chip)/spanYard+.5,5.),dx/spanYard,dy/spanYard);
      float weight=1.-smoothstep(66.,96.,dist+mottling*25.+2.*slab.a);
      quay=weight;
      float damp=smoothstep(.33,.86,drift.a*.8+fine.a*.31);
      vec3 cap=vec3(.207,.22,.187)*(.39+1.04*slab.b)*shade;
      cap*=.91+.14*grainy.b+.16*mottling;
      float edge=1.-smoothstep(.48,.99,slab.a+damp*.08);
      vec3 seam=mix(vec3(.083,.068,.043),growth*1.52,damp);
      cap*=1.-.24*smoothstep(42.,79.,dist);
      albedo=mix(albedo,mix(cap,seam,edge),weight);
      slope=mix(slope,sign(chart)*(slab.rg-128./255.)*.86,weight);
      rough=mix(rough,.72+.10*(1.-slab.a),weight);
      ao=mix(ao,.44+.38*slab.a,weight);
    }
  }
  if(apron>0.){
    const vec2 span=vec2(${courtSpan}.,${courtSpan}.*${courtAspect});
    vec2 chip=(drift.rg-.5)*.89+(grainy.rg-.5)*.52+vec2(grainy.a,drift.a)*.68;
    vec4 slab=textureGrad(paving,vec3((chart+chip)/span+.5,4.),dx/span,dy/span);
    // Sample an unbroken face between the joints of the painted slate.
    vec2 faceUV=vec2(.291,.17)+vec2(.13,.054)*
                sin(chart*vec2(.025,.037)+chart.yx*vec2(.012,-.011));
    vec3 face=textureGrad(paving,vec3(faceUV,0.),dx/160.,dy/185.).rgb;
    float patina=smoothstep(.45,.79,drift.a*.71+grainy.a*.29)*(1.-slab.a);
    vec3 beds=face*vec3(.26,.73,.81)*mix(1.,.86,smoothstep(86.,194.,r));
    beds*=.46+.81*slab.b;
    float vein=smoothstep(.67,.96,grainy.a)*smoothstep(.41,.78,drift.a);
    beds+=vec3(.019,.052,.054)*vein*(1.+.62*fine.b);
    float lichen=smoothstep(.57,.74,drift.a+.22*(fine.a-.5));
    beds=mix(beds,beds*vec3(.62,1.08,1.12),lichen*smoothstep(67.,130.,r));
    beds=mix(beds,vec3(.12,.17,.052),patina);
    albedo=mix(albedo,beds*clamp(ground.g*4.,.52,1.),apron);
    slope=mix(slope,(slab.rg-128./255.)*.9,apron);
    ao=mix(ao,.26+.35*slab.a,apron);
    rough=mix(rough,.55+.13*(1.-slab.a)+.11*grainy.a,apron);
    inlay(q,r,aa,grainy,albedo,slope,metal,rough,ao,emit);
    ao=mix(ao,.94,metal);
    emit+=currents(q,r,aa);
  }
  albedo*=1.+mottling*1.18+.36*(grainy.b-.76)+.13*(fine.b-.76);
  slope+=(grainy.rg-.5)*.31+(fine.rg-.5)*.124;
  normal=normalize(vec3(slope,1.));
  lampGain=1.-.39*apron*(1.-metal)-.49*quay;
}

// Direct jade and amethyst spill uses the final roughness and normal of
// each flagstone. Restrict its range to the stones next to the setting.
vec3 courtLight(Surface m,vec3 eye){
  vec2 q=(pos.xy-court.xy)/court.z/vec2(1.,${courtAspect});
  vec2 target=abs(q.x)>abs(q.y)?vec2(sign(q.x)*84.,0.):vec2(0.,sign(q.y)*79.);
  bool hub=dot(q,q)<900.;
  vec3 delta=vec3(((hub?vec2(0.):target)-q)*vec2(1.,${courtAspect}),hub?5.:2.5);
  float f=max(0.,1.-dot(delta,delta)/(hub?900.:190.));
  if(f==0.)return vec3(0.);
  vec3 radianceLocal=hub?jade*.84:lilac*(1.3+.24*sin(time*1.48+2.*atan(q.y,q.x+.00001)));
  return direct(m,eye,normalize(delta),radianceLocal*f*f);
}
`;
