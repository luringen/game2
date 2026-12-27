import {courtAspect,courtSpan,forestLayer,cutSpan} from "./paving.js";
import {tideLine} from "./forest-paths.js";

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

// Tapered channel cut on each side of the wind rose. Project onto the
// control chord then refine the nearest point on the curved centreline.
float scrollCut(vec2 p,vec2 a,vec2 b,vec2 c,float w0,float w1){
  vec2 step0=b-a,turn=(c-b)-step0,chord=c-a;
  float t=clamp(dot(p-a,chord)/dot(chord,chord),0.,1.);
  for(int j=0;j<3;j++){
    vec2 delta=a+t*(2.*step0+t*turn)-p,velocity=2.*(step0+t*turn);
    t=clamp(t-dot(delta,velocity)/max(1.,dot(velocity,velocity)+2.*dot(turn,delta)),0.,1.);
  }
  return length(a+t*(2.*step0+t*turn)-p)-mix(w0,w1,t);
}
float krakenScroll(vec2 p){
  float d=scrollCut(p,vec2(144.,6.),vec2(127.,68.),vec2(83.,76.),.12,4.7);
  d=min(d,scrollCut(p,vec2(83.,76.),vec2(39.,84.),vec2(30.,107.),4.7,3.8));
  d=min(d,scrollCut(p,vec2(30.,107.),vec2(21.,130.),vec2(44.,131.),3.8,2.1));
  d=min(d,scrollCut(p,vec2(44.,131.),vec2(63.,132.),vec2(61.,117.),2.1,1.3));
  d=min(d,scrollCut(p,vec2(61.,117.),vec2(59.,107.),vec2(50.,113.),1.3,.17));
  return d;
}

// All distances in this engraving are in chart units. Shape the metal
// before GGX lighting, leaving only the gemstones and current emissive.
void inlay(vec2 q,float r,float aa,vec4 wear,inout vec3 albedo,inout vec2 slope,
           inout float metal,inout float rough,inout float ao,inout vec3 emit){
  float a=atan(q.y,q.x+.00001);
  vec2 dir=q/max(r,.001);
  float nearRing=r<81.?76.:86.5;
  float ring=r<66.?55.:(r<115.?nearRing:(r<163.?155.:170.));
  float d=r-ring;
  float width=ring==155.?.28:.49;
  float bevel=strokeAt(d,width,aa);
  float cavity=strokeAt(d,width+.37,aa+.09);
  float shine=.74+.25*wear.b+.12*cos(5.*a);
  float ridge=strokeAt(d+.14,.083,aa);
  albedo*=1.-.58*cavity;
  albedo=mix(albedo,(vec3(.62,.44,.23)*shine+vec3(.28,.26,.23)*ridge)*(ring>100.?.85:1.),bevel);
  metal=bevel*.67;
  rough=mix(rough,.43,bevel);
  slope+=dir*clamp(d*1.5,-.4,.4)*cavity;
  ao*=1.-.33*(cavity-bevel);
  vec2 p=abs(q);
  vec2 axis=vec2(max(p.x,p.y),min(p.x,p.y));
  if(r>87.&&r<151.){
    float cut=krakenScroll(p);
    float inset=1.-smoothstep(-aa,aa,cut);
    float edge=strokeAt(cut,.53,aa);
    float recess=strokeAt(cut-.31,1.25,aa);
    albedo=mix(albedo,vec3(.074,.21,.205)*shine,inset);
    albedo*=1.-.65*recess;
    albedo=mix(albedo,vec3(.71,.48,.21)*shine,edge);
    metal=max(metal,edge*.65);
    ao*=1.-.48*recess*(1.-edge);
    rough=mix(rough,.45,edge);
    emit+=jade*.016*inset*(.67+.33*sin(.18*r-time*.42));
  }
  float spoke=strokeAt(axis.y,.42,aa)*smoothstep(20.,51.,r)*(1.-smoothstep(168.,171.,r));
  albedo=mix(albedo,vec3(.63,.39,.18)*shine,spoke);
  metal=max(metal,.55*spoke);
  if(r>99.&&abs(r-169.)>14.)return;

  // A slow current travels through the outer wire, with two softer wakes.
  float flow=4.*a-time*.44;
  float head=pow(.5+.5*cos(flow),30.);
  float wake=pow(.5+.5*cos(flow+.41),6.);
  float chain=.46+.54*pow(.5+.5*cos(31.*a-time*2.),3.);
  float pulse=(head*.59+wake*.15)*chain;
  emit+=jade*pulse*(strokeAt(r-86.5,.18,aa)+.1*exp(-abs(r-86.5)*.8));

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
    vec2 g=abs(axis-vec2(r>100.?169.:p.y>p.x?79.:84.,0.))*.61;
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
  if(r>54.)return;
  r*=.52;
  axis*=.52;
  aa*=.52;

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
  vec3 brass=mix(vec3(.38,.244,.125),vec3(.81,.59,.29),flank);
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

// Vary the isolated leaf and shale motifs per cell. Only their cut-outs
// are used, so each tile can turn independently of the continuous moss.
void scatterBed(float layer,vec2 p,vec2 dx,vec2 dy,float strength,vec3 tint,
                inout vec3 bed,inout vec4 relief){
  vec2 seed=fract(sin(floor(p)*vec2(57.23,31.71)+floor(p.yx)*17.2)*2783.3);
  vec2 flip=step(vec2(.5),seed)*2.-1.;
  vec2 uv=(fract(p)-.5)*flip+.5;
  vec4 pigment=textureGrad(paving,vec3(uv,layer),dx*flip,dy*flip);
  if(pigment.a<.004)return;
  vec4 detail=textureGrad(paving,vec3(uv,layer+1.),dx*flip,dy*flip);
  detail.rg=(detail.rg-128./255.)*flip+128./255.;
  float mask=pigment.a*strength;
  bed=mix(bed,pigment.rgb*tint,mask);
  relief=mix(relief,detail,mask);
}

void stoneFloor(vec4 ground,inout vec3 albedo,inout vec3 normal,inout float rough,
                inout float metal,inout float ao,inout vec3 emit,out float lampGain){
  // Use projected ground coordinates so the compass, its emission and
  // all combat marks stay coincident across the change in elevation.
  vec2 bed=pos.xy-vec2(0.,rise*pos.z);
  vec2 chart=(bed-court.xy)/court.z;
  vec2 q=chart/vec2(1.,${courtAspect});
  float r=length(q);
  float aa=clamp(fwidth(q.x)+fwidth(q.y),.16,1.3)*.365;
  vec4 drift=texture(grain,bed/1590.);
  vec4 grainy=texture(grain,bed/308.);
  vec4 fine=texture(grain,bed/104.);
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
    float clearing=zone.g+.26*undulation;
    float shade=clamp(.27+ground.g*3.1,.42,1.05);
    vec3 growth=vec3(.143,.19,.076)*(.56+.36*fine.a+.37*grainy.a);
    // Keep analytic gradients at UV phase changes and material boundaries.
    const vec2 courses=vec2(${cutSpan});
    vec2 cut=(chart+vec2(4.,2.)*sin(chart*.024)+vec2(.55,.21)*sin(chart.yx*.049))/courses;
    cut.x+=.382*floor(cut.y);
    vec2 cx=dx/courses,cy=dy/courses;
    vec4 block=vec4(.5,.5,.81,.8);
    vec3 cutColor=vec3(0.);
    if(edge>-.24){
      block=textureGrad(causeway,vec3(cut,1.),cx,cy);
      cutColor=textureGrad(causeway,vec3(cut,0.),cx,cy).rgb;
      // The rectangular courses keep their silhouettes. A different
      // physical repeat gives adjacent faces distinct chips and fissures.
      vec2 hewn=chart/79.;
      vec3 face=textureGrad(pigment,vec3(hewn,slateID),dx/79.,dy/79.).rgb;
      vec4 chip=textureGrad(coast,vec3(hewn,slateID),dx/79.,dy/79.);
      cutColor=mix(cutColor,vec3(dot(cutColor,vec3(.29,.57,.14))),.54)*(.38+2.32*face.g);
      block.rg+=.28*reliefAt(chip);
      block.b=mix(block.b,chip.b,.41);
      block.a*=chip.a;
    }
    float bank=edge+.24*(block.a-.8)+.026*(fine.a-.5);
    float built=smoothstep(-.022,.028,bank);
    vec4 material=block;
    float seam=(1.-smoothstep(.21,.89,block.a))*smoothstep(.44,.8,grainy.a+.21*drift.a-.35*edge);
    vec3 rock=mix(cutColor*vec3(1.,1.035,.967),growth*1.1,seam*.58);
    float occlusion=.70+.21*block.a;
    if(built<1.){
      // Overlapping windrows of moss wind around the worn camp entrances.
      // Different physical spans keep the sparse details off a common grid.
      vec2 bend=chart+vec2(4.,3.)*sin(chart.yx*.038+chart*.019);
      vec2 turf=bend/94.;
      vec2 felt=(chart+6.*sin(chart.yx*.032)+grainy.aa*1.7)/69.;
      const float moss=${forestLayer("Dense_Moss")}.;
      vec3 bed=textureGrad(pigment,vec3(turf,mossID),dx/94.,dy/94.).rgb;
      vec4 relief=textureGrad(coast,vec3(turf,mossID),dx/94.,dy/94.);
      relief.a*=.47+.27*bed.g;
      vec3 pile=textureGrad(paving,vec3(felt,moss),dx/69.,dy/69.).rgb;
      vec4 tuft=textureGrad(paving,vec3(felt,moss+1.),dx/69.,dy/69.);
      float wet=.36*drift.a+.43*grainy.a+.21*fine.a;
      float plush=smoothstep(.36,.75,wet+.41*(tuft.a-relief.a)-.075*clearing);
      bed=mix(bed*vec3(.89,.71,1.13),pile*vec3(1.04,.93,.91),plush);
      relief=mix(relief,tuft,plush);
      // A little exposed earth in the darker, more heavily trodden hollows.
      float worn=smoothstep(.64,.94,1.-wet+.19*clearing+.08*exp(-abs(bank)*4.));
      if(worn>0.){
        vec2 trail=(bend+.9*fine.aa)/83.;
        vec3 dirt=textureGrad(pigment,vec3(trail,loamID),dx/83.,dy/83.).rgb;
        vec4 furrow=textureGrad(coast,vec3(trail,loamID),dx/83.,dy/83.);
        furrow.a*=.43;
        bed=mix(bed,dirt*vec3(.72,.84,.83),worn*.67);
        relief=mix(relief,furrow,worn*.56);
      }
      float verge=1.-smoothstep(-.31,-.025,bank);
      vec2 flake=vec2(189.,156.),litter=vec2(177.,148.);
      scatterBed(${forestLayer("Mossy_Rock")}.,bend/flake+vec2(.25,.36),dx/flake,dy/flake,
        verge*smoothstep(.35,.61,drift.a+.15*grainy.a),vec3(1.46,1.31,1.51),bed,relief);
      scatterBed(${forestLayer("Forest_Detail")}.,chart/litter+vec2(.29,.12),dx/litter,dy/litter,
        verge*(.59+.41*grainy.a),vec3(1.09,1.04,.98),bed,relief);
      // Only replace the soft ground. Preserve the cut stones, their edge
      // relief, wall contacts and the portal floor on top of it.
      // Pockets of longer grass run out into moss away from the sand.
      if(zone.b>.36&&zone.b<.68&&bank<0.){
        float tufted=smoothstep(.35,.76,wet+.13*grainy.a)*smoothstep(.0,.24,-bank)
          *smoothstep(.36,.5,zone.b)*(1.-smoothstep(.51,.68,zone.b));
        vec2 st=bend/106.;
        bed=mix(bed,textureGrad(pigment,vec3(st,turfID),dx/106.,dy/106.).rgb,.57*tufted);
        relief=mix(relief,textureGrad(coast,vec3(st,turfID),dx/106.,dy/106.),.42*tufted);
      }
      if(zone.b>.51){
        bool outer=abs(chart.y)>${tideLine}.;
        bool shore=outer&&chart.x*chart.y>0.;
        float id=shore?sandID:outer?turfID:grassID;
        vec2 span=shore?vec2(192.,137.):outer?vec2(101.,94.):vec2(124.,101.);
        if(chart.y>0.)span.x=-span.x;
        // Offset the tidal ridges to put the pebbles near the margins.
        // Bend the tufts in broad sweeps across the inland clearings.
        vec2 st=shore?(chart+2.*sin(chart.yx*.035))/span+vec2(.70,0.):
          (bend+vec2(8.,6.)*sin(chart.yx*.052+chart*.014))/span;
        vec3 surface=textureGrad(pigment,vec3(st,id),dx/span,dy/span).rgb;
        vec4 finish=textureGrad(coast,vec3(st,id),dx/span,dy/span);
        if(span.x<0.)finish.r=256./255.-finish.r;
        float cover=smoothstep(.56,.91,zone.b+.14*(fine.a-.5)+.22*(grainy.a-.5));
        if(!shore)cover*=.95-.25*exp(-abs(bank)*7.);
        vec3 tint=outer?vec3(1.11,1.07,1.03):vec3(.87,.91,1.07);
        if(outer&&!shore){
          // A slightly denser cut breaks up the long leaves between lanterns.
          surface*=.91+.28*grainy.a+.17*(finish.a-.75);
        }
        bed=mix(bed,surface*(shore?vec3(.94,1.05,1.12):tint),cover);
        finish.a*=shore?.55:.47;
        relief=mix(relief,finish,cover);
      }
      float cavity=.69+.27*relief.a;
      bed*=1.-.29*exp(-abs(bank)*8.);
      rock=mix(bed,rock,built);
      material=mix(relief,block,built);
      occlusion=mix(cavity,occlusion,built);
    }
    float portal=1.-smoothstep(.16,.42,zone.b);
    albedo=mix(rock*shade,ground.rgb,portal);
    slope=(material.rg-128./255.)*.86;
    rough=clamp(material.b+.048,.71,.99);
    ao=occlusion*(1.-.21*exp(-abs(bank)*18.));
    // The four treasury aprons use closer fitted blocks of the same
    // slate. Blend back into the cut courses before the open entrances.
    vec2 yard=abs(chart)-home;
    float dist=length(yard*vec2(.96,1.04));
    if(dist<103.){
      const vec2 spanYard=vec2(128.,104.);
      vec2 pad=(yard+1.15*drift.aa+grainy.aa*.24)/spanYard+vec2(.43,.58);
      vec2 tx=dx/spanYard,ty=dy/spanYard;
      vec3 flag=textureGrad(pigment,vec3(pad,flagsID),tx,ty).rgb;
      vec4 slab=textureGrad(coast,vec3(pad,flagsID),tx,ty);
      float weight=1.-smoothstep(68.,100.,dist+mottling*25.);
      quay=weight;
      float damp=smoothstep(.33,.86,drift.a*.8+fine.a*.31);
      float stone=dot(flag,vec3(.36,.52,.12));
      vec3 cap=vec3(.97,.982,.951)*(.69*stone+.052)*shade;
      cap*=.91+.14*grainy.b+.16*mottling;
      cap*=1.-.19*smoothstep(42.,79.,dist);
      albedo=mix(albedo,cap,weight);
      slope=mix(slope,sign(chart)*reliefAt(slab)*.59,weight);
      rough=mix(rough,slab.b+.035-.114*damp,weight);
      ao=mix(ao,.92*slab.a,weight);
    }
  }
  if(apron>0.){
    const vec2 span=vec2(${courtSpan}.,${courtSpan}.*${courtAspect});
    vec2 chip=(drift.rg-.5)*.89+(grainy.rg-.5)*.52+vec2(grainy.a,drift.a)*.68;
    vec4 slab=textureGrad(paving,vec3((chart+chip)/span+.5,0.),dx/span,dy/span);
    vec2 faceUV=(chart+chip)/112.;
    vec3 face=textureGrad(pigment,vec3(faceUV,slateID),dx/112.,dy/112.).rgb;
    vec4 wear=textureGrad(coast,vec3(faceUV,slateID),dx/112.,dy/112.);
    float patina=smoothstep(.45,.79,drift.a*.71+grainy.a*.29)*(1.-slab.a);
    vec3 beds=face*vec3(.48,.69,.69)*mix(1.,.86,smoothstep(86.,194.,r));
    beds*=.46+.81*slab.b;
    float vein=smoothstep(.67,.96,grainy.a)*smoothstep(.41,.78,drift.a);
    beds+=vec3(.019,.052,.054)*vein*(1.+.62*fine.b);
    float lichen=smoothstep(.57,.74,drift.a+.22*(fine.a-.5));
    beds=mix(beds,beds*vec3(.62,1.08,1.12),lichen*smoothstep(67.,130.,r));
    beds=mix(beds,vec3(.12,.17,.052),patina);
    albedo=mix(albedo,beds*clamp(ground.g*4.,.52,1.),apron);
    slope=mix(slope,(slab.rg-128./255.)*.9+.32*reliefAt(wear),apron);
    ao=mix(ao,(.32+.41*slab.a)*wear.a,apron);
    rough=mix(rough,wear.b-.14*slab.a+.06*grainy.a,apron);
    inlay(q,r,aa,grainy,albedo,slope,metal,rough,ao,emit);
    ao=mix(ao,.94,metal);
    emit+=currents(q,r,aa);
  }
  albedo*=1.+mottling*1.18+.36*(grainy.b-.76)+.13*(fine.b-.76);
  slope+=(grainy.rg-.5)*.31+(fine.rg-.5)*.124;
  // The cut-stone normal rides the actual grade on the flanking paths.
  normal=normalize(normal+vec3(slope,0.));
  lampGain=1.-.39*apron*(1.-metal)-.51*quay;
}

// Direct jade and amethyst spill uses the final roughness and normal of
// each flagstone. Restrict its range to the stones next to the setting.
vec3 courtLight(Surface m,vec3 eye){
  vec2 q=(pos.xy-vec2(0.,rise*pos.z)-court.xy)/court.z/vec2(1.,${courtAspect});
  vec2 target=abs(q.x)>abs(q.y)?vec2(sign(q.x)*84.,0.):vec2(0.,sign(q.y)*79.);
  if(dot(q,q)>14400.)target=normalize(target)*169.;
  bool hub=dot(q,q)<900.;
  vec3 delta=vec3(((hub?vec2(0.):target)-q)*vec2(1.,${courtAspect}),hub?5.:2.5);
  float f=max(0.,1.-dot(delta,delta)/(hub?900.:190.));
  if(f==0.)return vec3(0.);
  vec3 radianceLocal=hub?jade*.84:lilac*(1.3+.24*sin(time*1.48+2.*atan(q.y,q.x+.00001)));
  return direct(m,eye,normalize(delta),radianceLocal*f*f);
}
`;
