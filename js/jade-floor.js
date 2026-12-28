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
// Four worn points and an oxidised ring. The carving shares the same
// normals and lighting as the slab under it, including its joints.
void inlay(vec2 q,float r,float aa,vec4 wear,inout vec3 albedo,inout vec2 slope,
           inout float metal,inout float rough,inout float ao){
  if(r>51.)return;
  vec2 p=abs(q);
  vec2 axis=vec2(max(p.x,p.y),min(p.x,p.y));
  vec2 tip=abs(axis-vec2(40.,0.));
  float point=min(tip.x*.3+tip.y,tip.x+tip.y*.54)-2.94;
  float ring=abs(r-40.)-.53;
  float edge=min(ring,point);
  float seal=max(edge,1.52-tip.x-tip.y);
  float face=1.-smoothstep(-aa,aa,seal);
  float groove=strokeAt(seal-.25,.36,aa);
  float patina=clamp(.65+.4*wear.a+.1*wear.b,.52,1.1);
  albedo=mix(albedo,vec3(.21,.35,.27)*patina,face*.74);
  albedo*=1.-.24*groove;
  slope+=q/max(r,.01)*clamp((r-40.)*.33,-.23,.23)*groove;
  rough=mix(rough,.58,face);
  metal=.36*face;
  ao*=1.-.22*groove;
}

// A tarnished compass cut into the Reach flagstones. Recess the cuts in
// the same surface as the rock and break the brass at the slab joints.
void reachCompass(vec2 q,float r,float aa,vec4 slab,vec4 grainy,
                  inout vec3 color,inout vec2 slope,inout float metal,
                  inout float rough,inout float ao){
  if(r<42.||r>103.)return;
  vec2 p=abs(q);
  vec2 axis=vec2(max(p.x,p.y),min(p.x,p.y));
  vec2 diag=vec2(axis.x+axis.y,axis.x-axis.y)*.707107;
  float tip=axis.x+axis.y*4.3-98.;
  float blade=max(tip*.2265,61.-axis.x);
  float small=max((diag.x+diag.y*4.7-85.)*.208,59.-diag.x);
  float edge=min(blade,small);
  float ring=min(abs(r-62.)-.59,abs(r-67.)-.29);
  float seam=min(ring,abs(edge)-.49)+.28*(grainy.a-.5);
  float groove=strokeAt(seam-.48,.41,aa+.08);
  float line=1.-smoothstep(-aa,aa,seam);
  float wear=smoothstep(.25,.78,slab.a)*(.32+.68*smoothstep(.24,.74,grainy.a));
  float facet=step(0.,(p.x-p.y)*q.x*q.y);
  groove*=wear;
  color*=1.-.32*groove;
  color=mix(color,vec3(.11,.32,.28)*(.68+.56*facet),step(edge,0.)*.63*wear);
  vec3 brass=mix(vec3(.12,.29,.23),vec3(.52,.46,.24),smoothstep(.21,.76,grainy.a));
  color=mix(color,brass,line*wear*.79);
  ao*=1.-.34*groove;
  slope+=q/r*groove*.2;
  metal=max(metal,.3*line*wear);
  rough=mix(rough,.47,line*wear);
}

// Rotate the whole noise field in Cartesian space. No angular seam or
// respawn boundary, even as the fine vapour shears past the denser banks.
vec3 courtMist(vec2 q,float r){
  if(r<75.||r>176.)return vec3(0.);
  float a=.114*time+.005*(r-136.);
  float c=cos(a),s=sin(a);
  vec2 p=mat2(c,-s,s,c)*q;
  vec4 billow=textureLod(grain,p/476.,1.4);
  vec2 curl=p+18.*(billow.rg-.5);
  float roll=textureLod(grain,curl/253.+vec2(.014,-.018)*time,1.3).a;
  float lace=textureLod(grain,curl/121.-vec2(.012,.009)*time,1.).a;
  float drift=8.*sin(p.x*.047+p.y*.021)+15.*(roll-.5);
  float band=abs(r-119.-drift);
  float mask=1.-smoothstep(3.,32.,band);
  float cloud=smoothstep(.27,.75,.49*billow.a+.35*roll+.16*lace);
  float feather=smoothstep(76.,98.,r)*(1.-smoothstep(146.,174.,r));
  return vec3(.004,.098,.056)*feather*mask*cloud*(.44+.81*lace);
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
                inout float metal,inout float ao,inout vec3 emit,out float lampGain,out float grassCover){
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
  grassCover=0.;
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
    // Keep joints continuous across whole tiles, including the north seam.
    cut+=vec2(.032,.023)*sin(chart.yx*.016);
    vec2 cx=dx/courses,cy=dy/courses;
    vec4 block=vec4(.5,.5,.81,.8);
    vec3 cutColor=vec3(0.);
    if(edge>-.24){
      block=textureGrad(causeway,vec3(cut,1.),cx,cy);
      cutColor=textureGrad(causeway,vec3(cut,0.),cx,cy).rgb;
      cutColor*=vec3(1.31,1.19,1.16)*(.94+.14*drift.a);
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
      // Short and long blades share the new turf pigment. The original
      // verge mask keeps bare hollows, decorative roots and sand intact.
      if(zone.b>.36&&zone.b<.68&&bank<0.){
        float tufted=(.55+.45*smoothstep(.31,.75,wet+.13*grainy.a))*smoothstep(.0,.19,-bank)
          *smoothstep(.36,.5,zone.b)*(1.-smoothstep(.51,.68,zone.b));
        vec2 st=bend/144.;
        bed=mix(bed,textureGrad(pigment,vec3(st,grassID),dx/144.,dy/144.).rgb*vec3(1.11,1.08,1.21),.89*tufted);
        relief=mix(relief,textureGrad(coast,vec3(st,grassID),dx/144.,dy/144.),.66*tufted);
      }
      if(zone.b>.51){
        bool outer=abs(chart.y)>${tideLine}.;
        bool shore=outer&&chart.x*chart.y>0.;
        float id=shore?sandID:grassID;
        vec2 span=shore?vec2(192.,137.):vec2(154.,139.);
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
        vec3 tint=vec3(1.05,1.02,1.27);
        if(outer&&!shore){
          // A slightly denser cut breaks up the long leaves between lanterns.
          surface*=.91+.28*grainy.a+.17*(finish.a-.75);
        }
        bed=mix(bed,surface*(shore?vec3(.94,1.05,1.12):tint),cover);
        finish.a*=shore?.55:.47;
        relief=mix(relief,finish,cover);
      }
      // Low moss at the boundary, with tufts breaking up the silhouette.
      float fringe=(1.-smoothstep(.028,.16,abs(bank)))*smoothstep(.23,.58,wet);
      bed=mix(bed,pile*vec3(1.69,1.49,.88),fringe*.93);
      float cavity=.69+.27*relief.a;
      bed*=1.-.29*exp(-abs(bank)*8.);
      rock=mix(bed,rock,built);
      material=mix(relief,block,built);
      occlusion=mix(cavity,occlusion,built);
    }
    float portal=1.-smoothstep(.16,.42,zone.b);
    grassCover=(1.-built)*(1.-portal)*(1.-apron);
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
      grassCover*=1.-weight;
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
    vec3 beds=face*vec3(.38,.76,.69)*mix(1.,.86,smoothstep(86.,194.,r));
    beds*=.46+.81*slab.b;
    float vein=smoothstep(.67,.96,grainy.a)*smoothstep(.41,.78,drift.a);
    beds+=vec3(.019,.052,.054)*vein*(1.+.62*fine.b);
    float lichen=smoothstep(.57,.74,drift.a+.22*(fine.a-.5));
    beds=mix(beds,beds*vec3(.74,1.08,.94),lichen*smoothstep(67.,130.,r));
    beds=mix(beds,vec3(.12,.17,.052),patina);
    if(maelstrom){
      // Polished green slate, with mineral flecks along the worn edges.
      float rock=dot(face,vec3(.25,.58,.17));
      float joint=smoothstep(.23,.82,slab.a);
      beds=mix(beds,vec3(.26,.86,.75)*rock,.62)*(.73+.67*slab.b);
      beds*=vec3(.79,1.01,.98)*(.46+.62*joint);
      beds+=vec3(.026,.085,.064)*vein;
      float lip=length(slab.rg-.5);
      beds+=vec3(.1,.22,.15)*smoothstep(.15,.43,lip)*(.4+.6*grainy.a);
    }
    albedo=mix(albedo,beds*clamp(ground.g*4.,.52,1.),apron);
    slope=mix(slope,(slab.rg-128./255.)*.9+.32*reliefAt(wear),apron);
    ao=mix(ao,(.32+.41*slab.a)*wear.a,apron);
    rough=mix(rough,wear.b-.14*slab.a+.06*grainy.a,apron);
    inlay(q,r,aa,grainy,albedo,slope,metal,rough,ao);
    if(maelstrom)reachCompass(q,r,aa,slab,grainy,albedo,slope,metal,rough,ao);
    ao=mix(ao,.94,metal);
    emit+=courtMist(q,r);
  }
  albedo*=1.+mottling*1.18+.36*(grainy.b-.76)+.13*(fine.b-.76);
  slope+=(grainy.rg-.5)*.31+(fine.rg-.5)*.124;
  // The cut-stone normal rides the actual grade on the flanking paths.
  normal=normalize(normal+vec3(slope,0.));
  lampGain=1.-.39*apron*(1.-metal)-.51*quay;
}

`;
