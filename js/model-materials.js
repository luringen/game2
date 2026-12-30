import {walls} from "./model-wall-atlas.js";

// Model Map only. The texture samplers decode sRGB; all lighting is linear.
export const surface={
  coffer:2,lid:7,hinge:10,fitting:13,emerald:16,gilt:17,sun:22,lantern:23,
  floor:0,plain:1,lamp:3,cap:4,brass:5,terrace:6,
  barrel:8,rail:9,skirt:11,post:12,grey:14,arena:15,
  fern:18,flowers:19,ocean:20,surf:21,outcrop:24,bed:25,tuft:27,
  badge:30,garland:36,palm:41,thicket:42,emberFern:45,
  spring:48,gemWall:70,snowLedge:71,bloomLedge:72,dragon:73,mooring:74,anchorWreck:75,
  fernBank:79,flatBank:80,lilyBank:81,geode:82,sedge:83,bracken:84,
  wisp:88,plume:89,bud:90,
  pitTorch:91,pitAnchor:92,
  pitStone:95,pitSilver:96,pitCap:97,pitRail:98,pitTread:99,
  mapleRim:100,mapleShelf:101,mapleShoal:102,lilacRim:103,lilacShelf:104,lilacShoal:105,
  iceRim:106,iceSpur:107,iceShelf:108,iceShoal:109,
  quayCliff:113,
  elder:115,aster:116,cluster:117,bluefern:118,tideTip:119,amethystTip:120,
  lava:121,basaltVein:122,iceTeeth:123,snowberry:124,maple:125,chimney:126,smoke:127,flame:128,sconce:129,
  emberBank:130,tidalGarden:131,emberShelf:132,quartzShelf:133,southGarden:134
};
// Survey offsets of the wreck's waterline. Both the rock and the
// broken reflection below its lantern scale with the map.
export const wreck={x:538,y:506,width:146,height:96};
export const fountain={x:-657,y:-145,width:119,height:169};
export const grotto={x:681,y:311,width:154,height:192};
// Shared corner where the portal clearing meets the nearest crystal bed.
export const campCorner={north:[313,313],south:[284,338]};
const cells=Object.entries(Object.assign({},...Object.values(walls)));
const wallRects=cells.map(([name,[,,box]])=>
  `if(kind==${surface[name]})box=vec4(${box});`).join("\n      ");
export const maxLights=156;
export const fragment=`#version 300 es
precision highp float;
in vec2 light;
in vec3 planeNormal;
in vec3 world;
in vec2 uv;
flat in int kind;
out vec4 color;
uniform bool painted;
uniform sampler2D parquet,admiralty,lumen,cooper,biomes,routes,basalt,reefs,ocean,salon;
uniform sampler2D slate,reliefMap,leaves,orrery,crest,haven;
uniform vec2 chart;
uniform float clock,claim;
uniform vec2 landing;

uniform float unit;
uniform vec2 ringCenters[4];
uniform int lightCount;
uniform vec4 lamps[${maxLights}]; // XYZ, inverse radius (negative for cyan, +1 for violet)

vec4 panelBox(){
  vec4 box=vec4(0.);
  ${wallRects}
  return box/2048.;
}
vec3 display(vec3 linear){
  vec3 c=max(linear,vec3(0));
  return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
vec3 metal(vec3 tint){
  float a=clamp(light.x,0.,1.4);
  return (vec3(.30,.138,.04)+tint*2.7)*(.29+.89*a*a)+vec3(.49,.29,.12)*smoothstep(.72,1.3,a);
}
// The floor uses coordinates from the same dimensioned plan as the mesh.
// A straight brass threshold keeps wood indoors.
float lineAt(float d,float w,float aa){
  return 1.-smoothstep(w,w+aa,abs(d));
}

float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 h=fract((i.x+vec4(0,1,0,1))*.1031+(i.y+vec4(0,0,1,1))*.1573);
  h*=h+33.33;
  h=fract(h*(h+7.13));
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)-.5;
}
// The route field describes a bevelled union. Paired brass strands on
// its inner edge continue through every junction, across zone borders.
float rimLine(float d,float w,float aa){
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(d));
}
float spokes(vec2 p,float count){
  float arc=6.2831853/count;
  return length(p)*abs(sin(mod(atan(p.y,p.x+.00001)+arc*.5,arc)-arc*.5));
}
vec3 layFloor(vec2 loc,vec2 dx,vec2 dy,vec3 oak,out vec4 stone,out float shoulder,out vec3 emission){
  float aa=clamp(.62*max(length(dx),length(dy)),.075,1.35);
  vec2 a=abs(loc);
  vec2 zone=smoothstep(vec2(-85.),vec2(85.),loc);
  vec4 plan=textureGrad(routes,loc/1280.+.5,dx/1280.,dy/1280.);
  float edge=(.5-plan.a)*32.;
  mat2 rotate=mat2(.7071,.7071,-.7071,.7071)/64.;
  vec2 lane=rotate*loc;
  vec3 slab=textureGrad(slate,lane,rotate*dx,rotate*dy).rgb;
  vec3 relief=textureGrad(reliefMap,lane,rotate*dx,rotate*dy).rgb;
  vec2 n=transpose(rotate)*(relief.rg-.5)*36.;
  float grain=slab.g*(.93+dot(n,vec2(-.54,-.58)));
  vec2 joint=abs(fract(lane*4.+.5)-.5)*16.;
  grain*=1.-.24*rimLine(min(joint.x,joint.y),.24,aa);
  vec3 paving=vec3(.81,.85,1.08)*grain+vec3(.021,.019,.036);
  vec3 base=mix(mix(vec3(.39,.65,1.04),vec3(.78,1.55,1.85),zone.x),
                mix(vec3(1.48,.65,.59),vec3(.94,.56,1.39),zone.x),zone.y);
  // Reflect the central area of the paintings at a constant texel density.
  // The perimeter plants belong to the beds, never to the paving joints.
  vec2 gardenUV=.19+1.24*abs(fract(loc/288.+vec2(.07,.18))-.5);
  vec2 quadrant=step(vec2(0.),loc);
  vec4 meadow=textureGrad(biomes,(quadrant+gardenUV)*.5,dx/465.,dy/465.);
  float ground=mix(.055,meadow.g,smoothstep(.15,.83,meadow.a));
  float noise=noise2(loc*.07)*.28+noise2(loc*.28)*.18;
  vec3 field=base*(.026+.37*ground)*(.94+noise);
  float hall=max(a.x-525.,min(a.y-429.,a.x-300.));
  field=mix(field,oak*base*.45,smoothstep(-7.,28.,hall));
  vec3 brass=mix(vec3(.78,.385,.119),vec3(.61,.57,.45),zone.x*(1.-zone.y)*.65);
  brass*=.72+1.3*grain;
  // Circular spawn courts and four portal sills. Work in the same plan
  // as the ramps so the fan axes stay concentric with their thresholds.
  vec2 plaza=a-vec2(412.,368.);
  float r=length(plaza);
  vec2 gate=a.x>310.?vec2(loc.y-1.5,444.-a.x):
            vec2(loc.x,(loc.y<0.?416.5:417.5)-a.y);
  float rg=length(gate);
  bool northGate=loc.y<0.&&a.x<=310.;
  float apron=northGate?1.:mix(1.,smoothstep(-26.,-14.,gate.y),1.-smoothstep(66.,92.,rg));
  float border=min(min(r-73.,rg-54.),edge);
  shoulder=border;
  float kerb=smoothstep(-7.-aa,-7.+aa,border);
  float inset=rimLine(border+6.6,.94,aa)+rimLine(border+2.9,.51,aa);
  float cut=1.-smoothstep(.02,.085,1.-plan.r);
  if(r<60.)cut=rimLine(spokes(plaza,20.),.45,aa);
  if(rg<58.)cut=rimLine(spokes(gate,24.),.43,aa);
  vec3 path=paving*mix(1.,.52+.12*plan.b,kerb)*(1.-.56*kerb*cut);
  path*=1.-.52*rimLine(border+6.6,1.54,aa);
  float metalMask=inset;
  if(r<73.){
    float diamond=abs(plaza.x)+abs(plaza.y);
    float radial=spokes(plaza,12.);
    float ring=rimLine(r-31.,.88,aa)+rimLine(r-62.,.51,aa);
    path=mix(path,paving*vec3(.91,.8,.93),1.-smoothstep(63.,73.,r));
    path*=1.-.39*rimLine(radial,.56,aa)*step(20.,r)*step(r,62.);
    metalMask=max(metalMask,ring+step(29.,r)*step(r,62.)*rimLine(radial,.38,aa));
    path=mix(path,vec3(.008,.045,.086),1.-smoothstep(19.,21.,diamond));
    metalMask+=rimLine(diamond-21.,1.16,aa)+rimLine(diamond-16.,.48,aa);
    float gem=1.-smoothstep(8.-aa,8.+aa,diamond);
    vec3 team=loc.y<0.?(loc.x<0.?vec3(.01,.87,.94):vec3(1.,.026,.018)):
                       (loc.x<0.?vec3(1.,.34,.009):vec3(.81,.021,1.));
    emission+=vec3(.56)*gem+team*(gem*(.5+.45*step(0.,plaza.y))+
      rimLine(diamond-12.,.9,aa)+.41*exp(-r*.074));
  }
  if(rg<104.){
    if(northGate&&gate.y>0.){
      // The centre lines meet the two bands below the lowest tread.
      float lines=rimLine(abs(gate.x)-11.,.53,aa)+rimLine(gate.x,.45,aa);
      metalMask+=rimLine(rg-36.,.78,aa)+rimLine(rg-45.,.54,aa)
                +lines*step(36.,rg)*(1.-smoothstep(80.,101.,rg));
    }else if(!northGate){
      // Terminate the brass fan at the inlay, with no second ring
      // showing behind the lintel where the two districts meet.
      float fan=step(45.,rg)*step(0.,gate.y)*step(abs(gate.x),.34*gate.y);
      float rays=rimLine(spokes(gate,60.),.55,aa)*step(gate.y,78.);
      metalMask=metalMask*apron+fan*max(rays,rimLine(gate.y-78.,.72,aa));
      path*=1.-.52*apron*exp(-abs(rg-48.)*.32);
    }
  }
  // Inlaid fan narrowing to the landing, mirrored at the southern gate.
  float entry=a.y-(loc.y<0.?landing.x:landing.y);
  if(entry>0.&&entry<86.&&a.x<46.){
    vec2 fan=vec2(loc.x,entry+12.);
    float crown=entry+.76*a.x-69.;
    float outer=a.x-.44*entry-6.;
    float line=rimLine(spokes(fan,40.),.64,aa);
    metalMask+=max(line*step(outer,0.),max(rimLine(outer,.86,aa),rimLine(crown,.85,aa)*step(outer,1.)))
                *step(crown,1.)*step(6.,entry);
  }
  float road=1.-smoothstep(-aa,aa,border);
  float trim=clamp(metalMask,0.,1.)*road;
  vec3 color=mix(field,path,road);
  color=mix(color,brass,trim*.91);
  color*=1.-.55*rimLine(border,.97,aa);
  color=mix(paving*vec3(.39,.43,.52),color,apron);
  emission+=brass*trim*.24;
  stone=vec4(n*1.52,mix(clamp(relief.b,.41,.8),.25,trim),.64+.32*trim);
  return color;
}
// The continuous marble painting follows the pit. Retain the relief
// and worn cracks of the surrounding flagstones.
vec3 marble(vec2 uv,vec2 dx,vec2 dy){
  vec4 box=vec4(${walls.haven.arena[2]})/2048.;
  return textureGrad(haven,box.xy+box.zw*clamp(uv,.004,.996),dx*box.zw,dy*box.zw).rgb;
}
vec3 pitFloor(vec2 local,vec2 dx,vec2 dy,out vec4 stone,out vec3 emission){
  vec2 p=(local-vec2(0.,3.))*vec2(.76,1.185);
  vec3 data=textureGrad(reliefMap,p/201.,dx/201.,dy/201.).rgb;
  vec2 scale=vec2(461.,354.);
  vec3 vein=marble(p/scale+.5,dx/scale,dy/scale);
  float mineral=.44+vein.g*5.2+.49*noise2(p*.044)+.21*noise2(p*.12);
  vec3 tiles=textureGrad(slate,p/90.,dx/90.,dy/90.).rgb;
  vec3 tile=vec3(.002,.047,.067)*(.34+tiles.g*2.83+vein.g*5.7)*min(mineral,2.1);
  tile*=.84+.24*noise2(p*.05)+.29*noise2(p*.097);
  float r=length(p);
  float aa=clamp(max(length(dx),length(dy))*.60,.085,1.26);
  vec2 q=abs(p);
  float ray=max(q.x,q.y),arc=min(q.x,q.y);
  float star=abs(arc-.367*(134.-ray));
  float ring=rimLine(r-94.,.66,aa)+.69*rimLine(r-104.,.4,aa)+.25*rimLine(r-111.,.42,aa)
            +rimLine(r-68.,.55,aa)+rimLine(r-64.,.43,aa);
  float diamond=rimLine(star,.64,aa)*step(104.,ray)*step(ray,134.)
              +rimLine(arc-.57*(94.-ray),.57,aa)*step(66.,ray)*step(ray,94.);
  float axis=rimLine(arc,.38,aa)*(1.-smoothstep(132.,136.,r));
  float diagonal=rimLine((q.x-q.y)*.707,.31,aa)*smoothstep(15.,26.,r)*(1.-smoothstep(104.,106.,r));
  float level=ring+diamond+axis+diagonal;
  float bloom=exp(-abs(r-94.)*.16)*.19+exp(-abs(r-68.)*.23)*.1;
  tile*=1.-.32*rimLine(arc,.85,aa)*smoothstep(29.,33.,r);
  // Mark the four existing monster rings in the floor without props.
  vec2 grid=abs(fract(local/21.+.5)-.5)*21.;
  tile*=1.-.53*rimLine(min(grid.x,grid.y),.46,aa);
  tile+=vec3(.001,.058,.068)*(.6+noise2(p*.14))*smoothstep(.06,.41,noise2(p*.06));
  tile*=.67+.33*smoothstep(0.,18.,min(211.-abs(local.x),min(local.y+116.,131.-local.y)));
  vec2 spot=(world.xy-ringCenters[0])/vec2(unit,chart.y);
  for(int i=1;i<4;i++){
    vec2 other=(world.xy-ringCenters[i])/vec2(unit,chart.y);
    if(dot(other,other)<dot(spot,spot))spot=other;
  }
  float mr=length(spot*vec2(.77,1.13));
  float metal=rimLine(mr-25.,.86,aa)+rimLine(mr-23.,.28,aa);
  float pin=abs(mr-25.)+.93*spokes(spot,4.);
  metal+=1.-smoothstep(2.8-aa,2.8+aa,pin);
  tile=mix(tile,vec3(.69,.32,.067),clamp(metal,0.,1.));
  float spark=smoothstep(.22,.31,noise2(p*.109))*.62;
  emission=vec3(.004,.63,.63)*((.82+spark)*min(1.,level)+bloom+.12*exp(-r*.021));
  emission+=min(1.,metal)*vec3(.24,.091,.012);
  // Narrow caustics reflected from the two northern lanterns.
  vec2 glint=vec2((abs(local.x)-77.)*.36,(local.y+104.)*.066);
  emission+=vec3(.87,.41,.09)*exp(-dot(glint,glint))*(.74+noise2(local*.94));
  if(claim>=0.){
    vec2 socket=local-vec2(0.,10.);
    tile*=.42+.58*smoothstep(0.,12.,length(max(abs(socket)-vec2(21.,10.),vec2(0.))));
    emission+=vec3(.002,.75,.19)*exp(-length(socket-vec2(0.,13.))*.063)*(1.+.15*sin(3.*clock));
  }
  stone=vec4((data.rg-.5)*.8,max(.25,data.b-.22),.97);
  return tile;
}
vec3 terraceFloor(vec3 oak,vec2 dx,vec2 dy){
  vec2 q=abs(uv-.5);
  float d=max(q.x,q.y);
  vec3 cloth=textureGrad(salon,uv,dx,dy).rgb;
  float hem=lineAt(d-.478,.005,.006)+.56*lineAt(d-.45,.002,.006);
  return mix(oak*1.58,mix(cloth*1.6,vec3(.47,.21,.036),hem),1.-smoothstep(.48,.49,d));
}
// Direct Cook-Torrance lighting for dielectric stone. The fixed view
// matches the terrain projection; all BRDF inputs and outputs are linear.
float reflection(vec3 n,vec3 l,float rough){
  const vec3 v=vec3(0.,.707107,.707107);
  vec3 h=normalize(l+v);
  float nv=max(.01,dot(n,v)),nl=max(0.,dot(n,l)),nh=max(0.,dot(n,h));
  float a2=rough*rough*rough*rough;
  float t=nh*nh*(a2-1.)+1.;
  float D=a2/(3.141593*t*t);
  float k=(rough+1.)*(rough+1.)*.125;
  float visibility=nl/(4.*mix(nv,1.,k)*mix(nl,1.,k));
  float F=.04+.96*pow(max(0.,1.-dot(v,h)),5.);
  return D*visibility*F;
}
vec3 floorLight(vec3 wood,float relief,vec4 stone){
  vec3 n=normalize(vec3(stone.xy,1.));
  float grain=dot(wood,vec3(.30,.58,.12));
  vec3 diffuse=wood*vec3(.59,.71,.88)+vec3(.004,.008,.015);
  // Local canopy shade falls off before the two shared roads. Apply
  // it to indirect light only, leaving the lanterns and crystals legible.
  vec2 nw=smoothstep(vec2(0.,18.),vec2(229.,189.),(chart.x-world.xy)/vec2(unit,chart.y));
  float shade=kind==${surface.arena}?0.:nw.x*nw.y;
  float dapple=noise2(world.xy/(unit*52.))*.17+noise2(world.xy/(unit*21.))*.085;
  diffuse*=mix(vec3(1.),vec3(.87,.86,.81)+dapple,shade);
  vec3 spec=vec3(0);
  for(int i=0;i<lightCount;i++){
    vec4 source=lamps[i];
    bool violet=source.w>1.;
    vec3 d=(world-source.xyz)*(violet?source.w-1.:abs(source.w));
    if(dot(d.xy,d.xy)>1.55)continue;
    float fall=max(0.,1.-dot(d,d));
    vec3 hue=violet?vec3(.42,.112,.88):source.w<0.?vec3(.015,.84,.86):vec3(1.,.405+.057*shade,.074);
    if(kind==${surface.floor}||kind==${surface.bed}||kind==${surface.arena}){
      vec2 lamp=(source.xy-chart.x)/vec2(unit,chart.y);
      bool warm=source.w>0.&&!violet;
      float power=warm?1.22+.055*sin(clock*3.7+lamp.y*.12+sin(clock*4.9+lamp.x)):.97;
      if(warm&&lamp.x< -72.&&lamp.y>80.)power*=1.19;
      vec3 l=normalize(vec3(-d.xy,max(.22,-d.z)));
      float gleam=reflection(n,l,stone.z);
      // Leaf shade absorbs the outer penumbra in the western grove.
      float rim=fall*power*(.6+.4*fall)*mix(1.,fall*(warm?1.24:.96),shade);
      diffuse+=hue*rim*(min(wood,vec3(.19))*(1.+1.2*max(dot(l,n),0.))+vec3(.032));
      spec+=hue*rim*mix(.017,min(.88,gleam*11.2),stone.w)*(warm?1.:.52);
    }else{
      diffuse+=hue*fall*fall*(min(wood,vec3(.19))*2.4+vec3(.038));
      d.y-=.26;
      float band=max(0.,1.-dot(d.xy*d.xy,vec2(16.,4.)))*max(0.,1.-d.z*d.z);
      spec+=hue*band*band*(.078+grain*.36+relief*1.6);
    }
  }
  return (diffuse*clamp(1.+relief*4.,.75,1.27)+spec)*light.x*1.38;
}
void main(){
  // Compute derivatives before discard and divergent material branches.
  // Some D3D11 drivers cannot compile implicit LOD after early returns.
  vec2 p=uv;
  bool paving=kind==${surface.floor}||kind==${surface.bed};
  vec4 stone=vec4(0.);vec3 emission=vec3(0);
  float shoulder=0.;
  if(paving||kind==${surface.terrace})p=world.xy/(unit*157.);
  else if(kind==${surface.outcrop})p=world.xy/(unit*39.);
  else if(kind==${surface.skirt})p=vec2((world.x+world.y)*.0015,world.z*.0025);
  else if(kind==${surface.cap})p=mix(vec2(.016,.017),vec2(.134,.116),uv);
  else if(kind==${surface.lamp})p=mix(vec2(.011,.022),vec2(.141,.489),uv);

  else if(kind==${surface.plain}||kind==${surface.post})
    p=mix(vec2(.03,.501),vec2(.97,.996),kind==${surface.post}?uv.yx:uv);
  else if(kind==${surface.rail})p=vec2(.1+.8*uv.x,.59+.3*uv.y);

  else if(kind==${surface.brass}||kind==${surface.gilt}||kind==${surface.fitting}||kind==${surface.hinge})
    p=vec2(.5,.75)+.2*sin((world.xy+world.z)/(unit*11.));

  vec2 dx=dFdx(p),dy=dFdy(p);
  vec2 loc=(world.xy-chart.x)/vec2(unit,chart.y);
  vec2 du=dFdx(loc),dv=dFdy(loc),su=dFdx(uv),sv=dFdy(uv);
  bool lantern=kind==${surface.lamp};
  bool reef=kind==${surface.fern}||kind==${surface.flowers};
  bool shore=kind>=${surface.mapleRim}&&kind<=${surface.iceShoal};
  bool masonry=kind==${surface.pitTorch}||kind==${surface.sun}||kind==${surface.lantern}||
               (kind>=${surface.pitStone}&&kind<=${surface.pitTread});
  bool bloom=kind>=${surface.elder}&&kind<=${surface.bluefern};
  bool beacon=kind==${surface.tideTip}||kind==${surface.amethystTip};
  bool harbor=kind==${surface.quayCliff};
  bool sea=kind==${surface.ocean}||kind==${surface.surf};
  bool detail=kind>=${surface.lava}&&kind<=${surface.southGarden};
  bool bank=kind==${surface.spring}||(kind>=${surface.fernBank}&&kind<=${surface.geode});
  bool strand=(kind>=${surface.snowLedge}&&kind<=${surface.anchorWreck})||bank;
  bool purplePlants=kind>=${surface.wisp}&&kind<=${surface.bud};
  vec4 texel=vec4(1.);
  if(painted){
    if(paving||kind==${surface.terrace}){
      vec3 oak=textureGrad(parquet,p,dx,dy).rgb;
      texel.rgb=paving?layFloor(loc,du,dv,oak,stone,shoulder,emission):terraceFloor(oak,su,sv);
      if(kind==${surface.bed}){
        // The road field is measured in chart units. It cuts a continuous
        // open path through each painting, including at the forks.
        vec2 cell=step(vec2(0.),loc);
        vec2 jitter=vec2(noise2(loc*.058),noise2(loc.yx*.067+7.));
        vec2 sampleUV=clamp(uv+.018*jitter,.012,.988);
        vec4 paint=textureGrad(biomes,(cell+sampleUV)*.5,su*.5,sv*.5);
        vec2 p=abs(loc);
        vec2 joinAt=loc.y<0.?vec2(${campCorner.north}):vec2(${campCorner.south});
        bool behindWall=p.y>=joinAt.y&&p.x<joinAt.x;
        bool sideCamp=p.x>430.;
        bool camp=behindWall||sideCamp;
        bool shortWall=p.x<246.&&!behindWall;
        // A broad uneven fringe on exposed sides shrinks to a narrow
        // feather where the turf tucks under a wall.
        vec2 limit=min(uv,1.-uv);
        float fringe=noise2(loc*.24)*3.1+jitter.x*4.2+noise2(loc*.031)*8.;
        float rim=min(limit.x,limit.y);
        float corner=length(max(vec2(.26)-limit,0.));
        float cutoff=max(0.,corner-(camp?.208:.17))*155.;
        float inner=rim*155.-cutoff;
        // The mouths facing a portal taper away from the return wall.
        if(behindWall){
          float opening=(loc.y<0.?392.:414.)-p.y;
          inner=min(inner,p.x-76.-.79*max(0.,opening));
          inner=min(inner,joinAt.x-p.x-4.-.95*max(0.,opening));
        }else if(!sideCamp&&!shortWall){
          // Feather across the inside corner of the L, which has no UV
          // border of its own. Leave a strip of stone below the wall.
          vec2 offset=(p-joinAt)*vec2(1.,-1.);
          float setback=max(offset.x,dot(offset,vec2(.6,.8)));
          inner=min(inner,setback);
          rim=min(rim,setback/155.);
        }
        if(sideCamp)inner=min(inner,p.x-425.-.41*abs(p.y-179.));
        float coverage=smoothstep(.002,.048,rim)
          *smoothstep(-4.,camp?8.:16.,min(inner+fringe*1.55,shoulder-1.));
        vec3 soil=paint.rgb;
        if(cell.x+cell.y==0.){
          float fern=soil.g+soil.r*.19;
          soil=mix(vec3(.16,.22,.85),vec3(.11,.85,1.26),smoothstep(-.4,.4,noise2(loc*.028)))*fern;
          soil+=vec3(.008,.015,.039);
        }
        else if(cell.x>cell.y){
          // Keep the high snow streaks softer than the hero's silhouette.
          soil=soil*vec3(1.13,1.24,1.12)/(1.+soil.g*1.75)+vec3(.009,.021,.021);
          float dust=noise2(loc*.115)+.53*noise2(loc*.29)+.32*noise2(loc*.98);
          float drift=smoothstep(.15,.55,dust+.47*noise2(loc*.052));
          soil*=.9+.34*dust;
          soil+=vec3(.044,.094,.105)*drift;
        }
        else if(cell.y>cell.x)soil*=vec3(1.13,.91,.86);
        else soil*=vec3(.98,.94,1.1);
        soil*=.96+.19*noise2(loc*.035);
        coverage*=smoothstep(.06,.91,paint.a);
        if(shortWall)coverage*=.71;
        if(!camp&&cell.y>0.)coverage*=.9;
        // Worn stone darkens just where the grass starts.
        texel.rgb*=1.-.68*coverage*(1.-coverage);
        texel.rgb=mix(texel.rgb,soil,coverage);
        stone.w*=1.-coverage;
      }
      if(kind==${surface.terrace}&&(loc.x>0.||loc.y>0.)){
        vec3 cloth=texel.rgb;
        float fabric=smoothstep(.008,.066,cloth.r-cloth.g*2.5)*(1.-smoothstep(.42,.46,max(abs(uv.x-.5),abs(uv.y-.5))));
        texel.rgb=mix(cloth,(loc.x<0.?vec3(1.48,.61,.09):
            loc.y<0.?vec3(.09,.32,.49):vec3(.49,.16,.71))*cloth.r,fabric);
      }
    }else if(kind==${surface.arena})texel.rgb=pitFloor(loc,du,dv,stone,emission);
    else if(kind==${surface.coffer}||kind==${surface.lid})
      texel=vec4(textureGrad(parquet,uv*.42,su*.42,sv*.42).rgb,1.);
    else if(kind==${surface.emerald})texel=vec4(1.);
    else if(kind==${surface.skirt})texel=textureGrad(basalt,p,dx,dy);
    else if(kind==${surface.barrel}){
      float scale=1254./2048.;
      texel=textureGrad(cooper,p*scale,dx*scale,dy*scale);
    }
    else if(masonry){
      vec4 box=vec4(${walls.haven.pitStone[2]});
      if(kind==${surface.pitCap}||kind==${surface.pitRail}||kind==${surface.pitTread})
        box=vec4(${walls.haven.pitCap[2]});
      if(kind==${surface.pitTorch})box=vec4(${walls.haven.pitTorch[2]});
      vec2 t=uv;
      if(kind==${surface.pitTread}){
        t=vec2(.05,.13)+uv*vec2(.9,.65);
        su*=vec2(.9,.65);sv*=vec2(.9,.65);
      }
      if(kind==${surface.pitSilver}){
        t.y=.012+.139*uv.y;su.y*=.139;sv.y*=.139;
      }
      box/=2048.;
      texel=textureGrad(haven,box.xy+box.zw*clamp(t,.003,.997),su*box.zw,sv*box.zw);
    }
    else if(beacon)texel=vec4(1.);
    else if(detail){
      vec4 box=panelBox();
      vec2 q=uv;
      if(kind==${surface.smoke}){
        q.x+=.051*sin(uv.y*8.+clock*2.+loc.x)*pow(1.-uv.y,1.4);
        q.y+=.036*sin(uv.y*5.+clock*3.)*(1.-uv.y);
      }
      texel=textureGrad(lumen,box.xy+box.zw*clamp(q,.005,.995),su*box.zw,sv*box.zw);
    }
    else if(bloom){
      vec4 box=panelBox();
      vec2 q=uv;
      if(kind!=${surface.cluster})q.x+=.009*sin(clock*1.41+loc.x*.051+loc.y*.013)*(1.-q.y);
      texel=textureGrad(haven,box.xy+box.zw*clamp(q,.005,.995),su*box.zw,sv*box.zw);
    }
    else if(strand||purplePlants||reef||shore||harbor||kind==${surface.emberFern}){
      vec4 box=panelBox();
      vec2 q=uv;
      if(reef||kind==${surface.emberFern})q.x+=.005*sin(clock*1.72+world.x/unit*.035)*(1.-q.y);
      if(kind==${surface.emberFern})box=vec4(${walls.reefs.fern[2]})/2048.;
      if(purplePlants&&kind!=${surface.bud})q.x+=.006*(1.-q.y)*sin(clock*1.41+loc.x*.051+loc.y*.013);
      vec2 cell=box.xy+box.zw*clamp(q,.005,.995);
      if(kind>=${surface.dragon}&&kind<=${surface.anchorWreck})texel=textureGrad(orrery,cell,su*box.zw,sv*box.zw);
      else if(bank)texel=textureGrad(cooper,cell,su*box.zw,sv*box.zw);
      else if(shore||reef||harbor||kind==${surface.emberFern})texel=textureGrad(reefs,cell,su*box.zw,sv*box.zw);
      else if(purplePlants)texel=textureGrad(leaves,cell,su*box.zw,sv*box.zw);
      else texel=textureGrad(lumen,cell,su*box.zw,sv*box.zw);
      // The lower right of the frost painting includes isolated pixels
      // from the next ice spur. Preserve the wide crest at the top.
      if(kind==${surface.iceRim}&&q.y>.32&&q.x>.88)texel.a=0.;
    }
    else if(kind==${surface.outcrop})texel=textureGrad(slate,p,dx,dy);
    else if(kind==${surface.tuft}){
      vec2 q=uv;
      q.x+=.006*sin(clock*1.53+world.x/unit*.031)*(1.-q.y);
      float scale=627./2048.;
      texel=textureGrad(leaves,(vec2(1.,0.)+clamp(q,.005,.995))*scale,su*scale,sv*scale);
    }
    else if(kind==${surface.sedge}||kind==${surface.bracken}){
      vec2 q=uv;
      q.x+=.009*(1.-q.y)*sin(clock*1.41+loc.x*.051+loc.y*.013);
      vec2 origin=vec2(1764.,kind==${surface.sedge}?340.:465.);
      vec2 span=vec2(268.,94.);
      texel=textureGrad(crest,(origin+span*clamp(q,.005,.995))/2048.,su*span/2048.,sv*span/2048.);
    }
    else if(kind==${surface.palm}||kind==${surface.thicket}){
      vec2 q=uv;
      q.x+=.008*(1.-q.y)*sin(clock*1.3+loc.x*.036);
      vec4 box=vec4(1764.,kind==${surface.palm}?32.:600.,268.,268.)/2048.;
      texel=textureGrad(crest,box.xy+box.zw*clamp(q,.005,.995),su*box.zw,sv*box.zw);
    }
    else if(kind==${surface.badge}){
      vec4 box=vec4(300.,32.,1448.,1086.)/2048.;
      texel=textureGrad(crest,box.xy+uv*box.zw,su*box.zw,sv*box.zw);
    }
    else if(kind==${surface.garland}){
      vec2 q=uv;
      q.x+=.007*sin(clock*1.26+loc.x*.03)*uv.y;
      vec2 dim=vec2(.5,.237);
      float scale=1254./2048.;
      texel=textureGrad(haven,(q*dim+vec2(.5,.135))*scale,su*dim*scale,sv*dim*scale);
      // Reject the neutral, faint fringe in the painted negative spaces.
      if(texel.b>.24&&texel.b>texel.r*.46&&
          !(uv.y>.56&&texel.r>.81))texel.a=0.;
    }
    else if(sea){
      // Both layers use the same waterline projection. Breakers are one
      // unit above the sea, so matching their phases avoids visible seams.
      vec2 q=(loc-vec2(0.,world.z/chart.y))/vec2(236.,178.);
      vec2 velocity=vec2(.0046,-.0052)*clock;
      vec3 swell=textureGrad(ocean,q+velocity,du/203.,dv/203.).rgb;
      vec3 breakwater=textureGrad(ocean,q*1.63-velocity*.86,du/124.,dv/124.).rgb;
      texel.rgb=swell*.83+breakwater*.39;
      // The sea plane lies below the cliffs. Project to the same chart
      // coordinates as the hull and break the light along moving crests.
      vec2 wake=loc-vec2(${wreck.x}.,${wreck.y}.);
      wake.y-=world.z/chart.y;
      if(abs(wake.x)<80.&&abs(wake.y)<60.){
        float wave=swell.g+breakwater.g;
        float foam=abs(wake.y+.19*wake.x+9.+4.*sin(wake.x*.15+clock*.82));
        float surge=max(0.,1.-foam/11.)*(1.-smoothstep(27.,48.,abs(wake.x)));
        texel.rgb+=vec3(.38,.82,1.)*surge*wave*4.8;
        vec2 ray=vec2(wake.x-10.-wake.y*.66+sin(wake.y*.6+clock)*3.,wake.y-7.)/vec2(11.,33.);
        texel.rgb+=vec3(1.,.395,.064)*max(0.,1.-dot(ray,ray))*max(0.,wave*18.-.22);
      }
      // The splash pools sit under the feet of the two springs. Break
      // their reflections up with the current on the sea plane.
      vec2 spray=loc-vec2(0.,world.z/chart.y);
      vec2 falls=spray.x<0.?spray-vec2(${fountain.x-32}.,${fountain.y-7}.)
                            :spray-vec2(${grotto.x+32}.,${grotto.y-32}.);
      if(abs(falls.x)<55.&&abs(falls.y)<23.){
        float foam=(1.-smoothstep(.19,1.,length(falls/vec2(55.,23.))))*(swell.g+breakwater.g);
        texel.rgb+=vec3(.11,.71,.64)*foam*3.6;
      }
      if(kind==${surface.surf}){
        float foam=(1.-smoothstep(0.,.95,uv.y))*(.66+.34*sin(uv.y*13.+clock*1.4+q.x*22.));
        texel.rgb+=foam*vec3(.23,.94,.87)*(.004+1.88*breakwater.g);
      }
    }else texel=textureGrad(admiralty,p,dx,dy);
  }
  float grain=dot(texel.rgb,vec3(.30,.58,.12));
  float relief=clamp(dFdx(grain)-dFdy(grain),-.065,.065);
  vec3 rgb=vec3(light.x);
  float opacity=light.y;
  bool cutout=(kind>=${surface.outcrop}&&!masonry&&!beacon)||reef||sea||kind==${surface.barrel};
  if((!painted&&cutout)||(painted&&(kind==${surface.grey}||texel.a<(kind==${surface.garland}?.59:kind==${surface.smoke}?.02:.45))))discard;

  if(painted){
    vec3 wood=texel.rgb,alloy=metal(wood);
    vec2 zone=smoothstep(vec2(-90.),vec2(90.),loc);
    if(light.y<1.){
      rgb=vec3(0);opacity=min(.87,light.y*1.25);
    }else if(paving||kind==${surface.arena}||kind==${surface.terrace})rgb=floorLight(wood,relief,stone)+emission;
    else if(kind==${surface.outcrop}){
      vec3 cold=mix(vec3(1.2,1.15,.88),vec3(3.2,3.8,4.6),zone.x);
      vec3 dark=mix(vec3(1.32,.93,.8),vec3(1.52,1.08,1.84),zone.x);
      rgb=floorLight(wood*mix(cold,dark,zone.y),relief,stone);
    }
    else if(sea)rgb=wood;
    else if(beacon){
      vec3 hue=kind==${surface.amethystTip}?vec3(.69,.13,1.12):vec3(.011,1.28,1.15);
      rgb=hue*(light.x*1.34+.42+.10*sin(clock*2.+loc.x*.15));
    }
    else if(detail){
      rgb=wood*vec3(.79,.82,.92);
      if(kind==${surface.smoke}){
        opacity=texel.a*.59*smoothstep(0.,.39,uv.y)*(.9+.1*sin(clock*1.6+loc.x));
        if(abs(loc.x)<210.)rgb=rgb*1.6+vec3(.29,.32,.38);
      }else if(kind==${surface.sconce}||kind==${surface.flame}){
        rgb=wood*(1.55+.10*sin(clock*4.9+loc.x));
      }else if(kind==${surface.emberBank}||kind==${surface.emberShelf}){
        // Only the hot cores of the cracks flicker. Keep the red foliage matte.
        float molten=smoothstep(.35,.8,wood.r)*smoothstep(.06,.27,wood.g);
        rgb+=vec3(.69,.17,.011)*molten*(.72+.2*sin(clock*2.7+loc.y*.21));
      }else if(kind==${surface.lava}||kind==${surface.basaltVein}){
        rgb+=wood*smoothstep(.26,.65,wood.r)*(.75+.17*sin(clock*1.72+loc.x*.1));
      }
    }
    else if(bloom)rgb=wood*vec3(.58,.68,.77)*(1.-uv.y*.37);
    else if(masonry){
      // Painted dielectric and metal occupy the same drawn panel. Classify
      // before applying district dyes, so an icy fitting still reflects.
      float metalMask=smoothstep(.018,.09,wood.r-wood.b);
      float glass=kind==${surface.pitTorch}?smoothstep(.42,.91,wood.r)*smoothstep(.12,.49,wood.g)
                   *rimLine(uv.y-.347,.107,.04)*rimLine(uv.x-.5,.185,.05):0.;
      bool court=max(abs(loc.x)/241.,abs(loc.y)/225.)<1.;
      bool frost=!court&&loc.x>0.&&loc.y<0.;
      bool ember=!court&&loc.x<0.&&loc.y>0.;
      bool quartz=!court&&loc.x>0.&&loc.y>0.;
      float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      vec3 pigment=wood;
      if(kind==${surface.pitTread}){
        pigment=vec3(.086,.076,.083)+wood*1.57;
        if(court){
          // A lit stone tread and narrow brass lip over a shadowed riser.
          // The two gates share this orientation and stay at world Z = 0.
          float t=uv.y;
          float lip=rimLine(t-.62,.037,.036);
          float riser=smoothstep(.63,.69,t);
          pigment*=mix(.76,1.35,smoothstep(.01,.60,t));
          pigment=mix(pigment,(wood*.47+vec3(.039,.032,.043))*(1.4-t),riser);
          pigment+=vec3(.68,.53,.34)*lip;
          pigment*=.64+.36*smoothstep(0.,.09,min(uv.x,1.-uv.x));
          metalMask=lip;
        }else{
          float nosing=smoothstep(.85,.96,uv.y);
          pigment+=vec3(.57,.45,.28)*nosing;
          metalMask=nosing;
        }
      }else if(kind==${surface.pitRail}||kind==${surface.pitCap}){
        float band=rimLine(edge-.032,.019,.016);
        metalMask=max(metalMask,band);
        pigment=mix(wood*1.26,vec3(.8,.42,.18),band*.63);
        if(frost){
          float drift=noise2(loc*.106)+.31*noise2(loc*.49);
          float snow=smoothstep(.16,.43,drift)*smoothstep(.025,.11,edge);
          pigment+=snow*vec3(.14,.21,.27);
        }
      }
      vec3 dielectric=frost?vec3(.92,1.14,1.34):ember?vec3(.94,.83,.80):
                      quartz?vec3(1.04,.89,1.25):vec3(.97,.98,1.08);
      vec3 bronze=pigment*(ember?vec3(1.,.76,.70):vec3(1.,1.24,1.22));
      if(frost&&kind!=${surface.pitTorch})bronze=mix(bronze,vec3(.57,.72,.95)*(.18+1.8*grain),.26*(1.-glass));
      pigment=mix(pigment*dielectric,bronze,metalMask);
      vec3 data=textureGrad(reliefMap,(world.xy+vec2(.31,-1.)*world.z)/(unit*129.),du/129.,dv/129.).rgb;
      vec3 n=normalize(planeNormal+vec3(data.xy-.5,0.)*.47);
      if(n.y+n.z<0.)n=-n;
      float rough=mix(clamp(data.z,.47,.86),.32,metalMask);
      float ao=.67+.33*smoothstep(.025,.18,grain);
      float glint=reflection(n,normalize(vec3(-.25,-.61,.95)),rough);
      rgb=pigment*ao*(.53+.66*light.x)+min(.32,glint)*mix(vec3(.18),pigment*1.9,metalMask);
      if(court&&kind==${surface.pitStone}&&loc.y>92.&&world.z>=0.&&abs(planeNormal.z)<.1){
        float plinth=world.z/unit;
        rgb=mix(rgb,vec3(.039,.031,.042)+wood*.44,1.-smoothstep(3.,4.,plinth));
        rgb+=vec3(.38,.13,.021)*rimLine(plinth-3.7,.61,.27);
      }
      if(kind==${surface.lantern}){
        float flame=smoothstep(.015,.135,min(uv.x,1.-uv.x))*smoothstep(0.,.15,min(uv.y,1.-uv.y));
        float hot=1.-smoothstep(.0,.56,abs(uv.y-.52));
        rgb=vec3(.19,.054,.003)+vec3(2.26,.71,.084)*flame*(.51+.91*hot+.065*sin(clock*4.+loc.x*.03));
        rgb+=vec3(.41,.44,.27)*hot*flame;
      }
      if(kind==${surface.sun}){
        vec2 ray=vec2((uv.x-.5)*1.73,uv.y-.70);
        float spoke=spokes(ray.yx,6.);
        float leaf=step(ray.y,0.)*rimLine(spoke,.048,.019)*smoothstep(.0,.08,length(ray))*
          (1.-smoothstep(.31,.53,length(ray)+spoke*3.1));
        rgb+=vec3(2.4,.74,.075)*leaf+vec3(.43,.11,.015)*exp(-length(ray)*4.);
      }
      if(kind==${surface.pitTorch})rgb+=wood*vec3(.69,.21,.03)*metalMask;
      rgb+=vec3(2.07,.75,.03)*glass*(1.+.055*sin(clock*4.25+loc.x));
      if(ember)rgb+=vec3(.15,.021,.002)*smoothstep(.8,1.,uv.y)*metalMask;
    }
    else if(harbor){
      rgb=wood*vec3(.68,.74,.72);
      float spray=smoothstep(.15,.55,wood.b)*smoothstep(.04,.12,wood.g-wood.r);
      rgb+=vec3(.12,.21,.23)*spray*(.75+.25*sin(uv.y*97.-clock*4.));
    }
    else if(shore){
      float foam=smoothstep(.055,.25,wood.g-wood.r)*smoothstep(.1,.47,wood.g);
      rgb=wood*vec3(.77,.85,.96)+vec3(.02,.13,.14)*foam*(.8+.2*sin(clock*2.7+loc.x*.25+loc.y*.1));
    }
    else if(reef||kind==${surface.tuft}){
      float g=dot(wood,vec3(.31,.58,.11));
      vec3 frost=g*vec3(1.35,1.98,2.58)+wood*.15;
      vec3 autumn=g*vec3(1.11,.16,.17)+wood*.11;
      vec3 night=g*vec3(.53,.36,1.24)+vec3(.07,.01,.3)*wood.r;
      rgb=mix(mix(wood*vec3(.63,.77,.71),frost,zone.x),mix(autumn,night,zone.x),zone.y)*(.63+.45*(1.-uv.y));
    }
    else if(kind==${surface.garland}){
      float index=clamp(floor((uv.x-.5)*2.99+.5),-1.,1.);
      vec2 pin=uv-vec2(.496+index*.338,.76-.107*abs(index));
      pin.y*=.79;
      float core=max(0.,1.-length(pin*vec2(16.,6.)));
      rgb=wood*vec3(.96,.91,.86)+vec3(1.,.51,.083)*core*core*(.84+.07*sin(clock*4.2+loc.x));
    }
    else if(strand){
      rgb=wood*(bank?vec3(.62,.67,.72):vec3(.86,.91,1.));
      if(kind==${surface.spring}||kind==${surface.geode}){
        // Pick the cyan part of each cascade below the foliage.
        float water=smoothstep(.04,.31,wood.g-wood.r)*smoothstep(.025,.20,wood.b-wood.r)
                    *smoothstep(.45,.52,uv.y);
        vec2 flow=vec2(uv.x*73.,uv.y*27.-clock*4.4);
        float glint=noise2(flow)+.44*noise2(flow*2.7+clock);
        rgb+=water*vec3(.24,.48,.56)*(.36+.51*glint);
        if(kind==${surface.geode}){
          float core=1.-smoothstep(.02,.105,length(uv-vec2(.367,.493)));
          rgb+=vec3(.21,.045,.36)*core*wood.b*(.85+.15*sin(clock*1.83));
        }
      }
      if(kind==${surface.dragon}){
        float glass=1.-smoothstep(.021,.11,length((uv-vec2(.407,.57))*vec2(1.25,.78)));
        float fire=1.+.08*sin(clock*4.1+sin(clock*6.6));
        rgb+=glass*vec3(.4,.13,.024)*fire;
        float coral=smoothstep(.15,.55,wood.b-wood.r)*smoothstep(.09,.31,wood.g);
        rgb+=coral*vec3(.004,.19,.28)*(.84+.16*sin(clock*2.+uv.x*21.));
      }
    }
    else if(purplePlants)rgb=wood*vec3(.69,.66,.83)*(1.-uv.y*.39);
    else if(kind==${surface.palm}||kind==${surface.thicket}){
      float glow=exp(-length((uv-vec2(.55,.78))*vec2(9.,10.)));
      rgb=wood*vec3(.48,.65,.51)*(1.03-.77*uv.y)+vec3(.002,.104,.083)*glow;
    }
    else if(kind==${surface.emberFern}){
      float glow=.9+.1*sin(clock*2.+loc.x*.051);
      rgb=wood*.087+vec3(.002,1.14,.91)*glow*smoothstep(.017,.32,wood.g)*(1.-.7*uv.y);
    }
    else if(kind==${surface.sedge}||kind==${surface.bracken}){
      vec3 north=mix(vec3(.41,.64,.084)*grain,wood*.93,zone.x);
      vec3 south=mix(vec3(1.,.165,.08),vec3(.49,.26,1.04),zone.x)*grain;
      rgb=mix(north,south,zone.y)*(1.-.52*uv.y);
    }
    else if(kind==${surface.badge})rgb=wood*vec3(.87,.86,.92);

    else if(kind==${surface.barrel})rgb=wood*.79;
    else if(kind==${surface.cap})rgb=wood*.71;
    else if(lantern){
      rgb=wood*vec3(1.13,.97,.85);
      float lamp=smoothstep(.22,.67,wood.r)*(1.-smoothstep(.095,.31,abs(uv.y-.52)));
      lamp*=.94+.06*sin(clock*3.35+loc.x*.18+sin(clock*2.67+loc.y*.21));
      rgb*=1.+lamp*.054*sin(clock*3.7+loc.y*.12+sin(clock*4.9+loc.x));
    }

    else if(kind==${surface.coffer}||kind==${surface.lid}){
      rgb=wood*vec3(.52,1.04,1.36)+vec3(.002,.021,.015);
      if(kind==${surface.lid})rgb+=vec3(.067,.064,.125)*(.8+light.x);
      float inset=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      rgb+=vec3(.38,.17,.041)*rimLine(inset-.09,.019,.016);
      if(kind==${surface.coffer}){
        vec2 glow=vec2(abs(loc.x)-11.,world.z/unit-5.)/6.;
        rgb=rgb*.37+vec3(.008,.96,.31)*exp(-dot(glow,glow))*(1.+.08*sin(clock*4.));
      }
    }
    else if(kind==${surface.emerald}){
      float glow=1.-smoothstep(.19,.62,length(uv-.5));
      rgb=mix(vec3(.002,.25,.058),vec3(.29,4.4,1.25),glow)*(1.+.19*sin(clock*4.));
    }
    else if(kind==${surface.gilt}||kind==${surface.hinge}||kind==${surface.fitting}){
      float flash=pow(.5+.5*cos((world.x-world.z+world.y*.29)/unit*.61),5.);
      rgb=(vec3(.37,.13,.025)+.13*wood)*(.23+light.x*.84);
      rgb+=vec3(1.08,.61,.22)*(flash*.48+rimLine(uv.y-.17,.048,.028)*.53);
    }
    else if(kind==${surface.brass})rgb=alloy*.68;

    else if(kind==${surface.rail})rgb=min(uv.y,1.-uv.y)<.052?alloy*.63:wood*1.9+vec3(.006,.011,.016);
    else if(kind==${surface.skirt}){
      // Neutral basalt below both tiers. The foundation darkens near
      // the water instead of turning solid black behind the stair runs.
      float rise=smoothstep(-72.,12.,world.z/unit);
      rgb=wood.g*vec3(.64,.77,1.08)*(.53+light.x)*mix(.58,1.,rise);
    }

    else{
      float y=min(uv.y,1.-uv.y);
      if(kind==${surface.post}&&(y<.08||(y>.115&&y<.128)))wood=alloy*.53;
      rgb=wood*(.39+light.x*1.03);
    }
  }
  // Match even the tiny moss patches in the northwest cliffs to the
  // indigo and sea-green beds. Preserve ocean foam, masonry and the falls.
  if(painted&&loc.x<0.&&loc.y<0.&&(reef||strand||harbor||kind==${surface.tuft}||
      kind==${surface.thicket}||kind==${surface.palm}||kind==${surface.sedge}||kind==${surface.bracken})){
    float weight=smoothstep(.001,.012,rgb.g-rgb.b);
    vec3 leaves=mix(vec3(.36,.28,.96),vec3(.10,.91,1.28),smoothstep(-.35,.4,noise2(loc*.029)));
    rgb=mix(rgb,leaves*rgb.g,weight);
  }
  color=vec4(display(rgb),opacity);
}`;

// Keep native mip level zero on every preset. Preserve cutout alpha.
export const assets=["parquet","admiralty","lumen","cooper","routes","biomes","basalt","salon","reefs","ocean",
  "slate","reliefMap","leaves","orrery","crest","haven"];
// The gate pass has its own three samplers. Reserve separate combined units
// so it never needs to rebind the terrain's sixteen fragment textures.
export const portalAssets=["tidalArch","tidalSill","tidalLamp"];
const cutouts=new Set(["lumen","cooper","reefs","biomes","leaves","orrery","crest","haven",...portalAssets]);
const repeated=new Set(["parquet","reliefMap","slate","basalt","ocean"]);
async function encode(worker,bitmap,signal,cutout){
  let abort;
  try{
    return await new Promise((resolve,reject)=>{
      abort=()=>reject(signal.reason);
      signal.addEventListener("abort",abort,{once:true});
      worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);
      worker.onerror=()=>reject(Error("Model Map compression worker failed"));
      worker.postMessage({bitmap,cutout},[bitmap]);
    });
  }finally{signal.removeEventListener("abort",abort)}
}
export async function uploadMaterials(gl,program,signal){
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)throw Error("4K textures unavailable");
  const bptc=gl.getExtension("EXT_texture_compression_bptc");
  const af=gl.getExtension("EXT_texture_filter_anisotropic");
  const anisotropy=af?Math.min(8,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  let worker;
  if(bptc&&typeof OffscreenCanvas!=="undefined"&&typeof Worker!=="undefined"){
    try{worker=new Worker(new URL("./model-compress.js",import.meta.url),{type:"module"})}
    catch{/* Native sRGB upload remains available. */}
  }
  signal.onabort=()=>worker?.terminate();
  try{
    const versions={cooper:6,biomes:4,routes:7,crest:2,orrery:4,haven:6,lumen:6,slate:2,reliefMap:2,leaves:4,reefs:4};
    // Fetch compressed bytes together, decode only one bitmap at a time.
    const names=[...assets,...portalAssets];
    const files=await Promise.all(names.map(async name=>{
      const file=name==="routes"?"routes.png":name==="reliefMap"?"relief.webp":name+".webp";
      const url=new URL("../img/model-map/"+file,import.meta.url);
      if(versions[name])url.search="?walls="+versions[name];
      const response=await fetch(url,{signal});
      if(!response.ok)throw Error("Missing "+name);
      return response.blob();
    }));
    for(const [i,name] of names.entries()){
      const size=i<assets.length?4096:2048;
      const blob=files[i];
      // Phase, distance, normals and roughness must bypass sRGB conversion,
      // premultiplication and the luminance-optimised colour compressor.
      const linear=name==="routes"||name==="reliefMap";
      let bitmap=await createImageBitmap(blob,{premultiplyAlpha:"none",colorSpaceConversion:linear?"none":"default"});
      if(bitmap.width!==size||bitmap.height!==size){
        bitmap.close();throw Error("Expected "+size+" x "+size+" for "+name);
      }
      let packed;
      if(signal.aborted){bitmap.close();return}
      if(worker&&!linear){
        try{packed=await encode(worker,bitmap,signal,cutouts.has(name))}
        catch{
          worker.terminate();worker=null;bitmap.close();
          if(signal.aborted)return;
          bitmap=await createImageBitmap(blob);
        }
      }
      if(signal.aborted){bitmap.close();return}
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      if(packed){
        for(const [j,{d,start,stride}] of packed.levels.entries()){
          gl.compressedTexImage2D(gl.TEXTURE_2D,j,bptc.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT,d,d,0,
            packed.data.subarray(start,start+stride));
        }
      }else{
        gl.texStorage2D(gl.TEXTURE_2D,1+Math.log2(size),linear?gl.RGBA8:gl.SRGB8_ALPHA8,size,size);
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      bitmap.close();
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,wrap,repeated.has(name)?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,anisotropy);
      if(i<assets.length)gl.uniform1i(gl.getUniformLocation(program,name),i);
      gl.activeTexture(gl.TEXTURE0);
      if(gl.getError()!==gl.NO_ERROR)throw Error("GPU upload failed for "+name);
    }
  }finally{worker?.terminate();signal.onabort=null}
}
