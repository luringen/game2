import {walls} from "./model-wall-atlas.js";

// Model Map only. The texture samplers decode sRGB; all lighting is linear.
export const surface={
  floor:0,plain:1,emblem:2,lamp:3,cap:4,brass:5,terrace:6,
  prism:7,barrel:8,rail:9,tread:10,skirt:11,post:12,ring:13,grey:14,arena:15,
  fern:18,flowers:19,ocean:20,surf:21,amethyst:22,tideLamp:23,
  outcrop:24,bed:25,tuft:27,planter:28,rope:29,badge:30,globe:31,
  pendant:32,garland:36,helm:38,shelf:39,smuggler:40,
  palm:41,thicket:42,chain:43,ensign:44,emberFern:45,
  quayPanel:46,quayPost:47,spring:48,cleats:49,hawser:50,fishnet:51,coil:52,
  redBank:53,redCorner:54,redGate:55,emberWall:56,
  frostLantern:57,frostPlain:58,frostCorner:59,frostPillar:60,frostReturn:61,
  gemPier:65,gemGate:66,gemVault:67,gemLode:68,gemFacet:69,gemWall:70,
  snowLedge:71,bloomLedge:72,dragon:73,mooring:74,anchorWreck:75,redRun:76,shard:77,mapleFace:78,
  fernBank:79,flatBank:80,lilyBank:81,geode:82,sedge:83,bracken:84,
  gemIslet:85,gemCourt:86,gemSteps:87,wisp:88,plume:89,bud:90,
  pitTorch:91,pitAnchor:92,pitFrieze:93,pitSeal:94,
  pitStone:95,pitSilver:96,pitCap:97,pitRail:98,pitTread:99,
  mapleRim:100,mapleShelf:101,mapleShoal:102,lilacRim:103,lilacShelf:104,lilacShoal:105,
  iceRim:106,iceSpur:107,iceShelf:108,iceShoal:109,
  quayWave:110,quayLid:111,quayMoss:112,quayCliff:113,quayNet:114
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
export const maxLights=112;
export const fragment=`#version 300 es
precision highp float;
in vec2 light;
in vec3 world;
in vec2 uv;
flat in int kind;
out vec4 color;
uniform bool painted;
uniform sampler2D parquet,admiralty,lumen,cooper,biomes,routes,basalt,reefs,ocean,salon;
uniform sampler2D slate,reliefMap,leaves,orrery,crest,haven;
uniform vec2 chart;
uniform float clock;
uniform vec2 archOpacity;
uniform float unit;
uniform int lightCount;
uniform vec4 lamps[${maxLights}]; // XYZ, inverse radius (negative for cyan, +1 for violet)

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

// The RG phase runs along a Catmull-Rom spline. Its length controls
// reversion to the unbroken ground near junctions. B crosses the road,
// A measures signed distance from the smoothly joined shoulders.
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 h=fract((i.x+vec4(0,1,0,1))*.1031+(i.y+vec4(0,0,1,1))*.1573);
  h*=h+33.33;
  h=fract(h*(h+7.13));
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)-.5;
}
vec3 layFloor(vec2 loc,vec2 dx,vec2 dy,vec3 oak,out vec4 stone,out float shoulder){
  vec2 a=abs(loc);
  vec2 zone=smoothstep(vec2(-115.),vec2(115.),loc);
  vec4 plan=textureGrad(routes,loc/1280.+.5,dx/1280.,dy/1280.);
  vec2 phase=(plan.rg*255.-128.)/127.;
  float lateral=(plan.b*255.-128.)*.5;
  float edge=(.5-plan.a)*64.;
  shoulder=edge;
  float grit=noise2(loc*.47),wash=noise2(loc*.084);
  float weather=wash*2.7+grit*.84+noise2(loc*.029)*4.;
  float width=1.-smoothstep(-9.,8.,edge+weather*1.65);
  float worn=1.-smoothstep(-21.,-2.,edge+weather);

  // The gradients come from the phase vector instead of the discontinuous
  // wrapped angle. This also supplies a local tangent frame for the normal.
  vec2 phaseAxis=vec2(-phase.y,phase.x)*.159155/max(.08,dot(phase,phase));
  vec2 ux=vec2(dot(phaseAxis,dFdx(phase)),dFdx(lateral)/108.);
  vec2 uy=vec2(dot(phaseAxis,dFdy(phase)),dFdy(lateral)/108.);
  vec2 tangent=vec2(ux.x,-uy.x);
  float strength=length(phase);
  float flow=width*smoothstep(.04,.9,strength)*(1.-smoothstep(1.7,3.8,
    max(length(ux),length(uy))*128./max(length(dx),length(dy))));
  vec2 road=vec2(atan(phase.y,phase.x+.00001)*.159155,lateral/108.);
  road+=.038*sin(loc*.043+sin(loc.yx*.016));
  vec3 face=textureGrad(slate,road,ux,uy).rgb;
  vec3 faceData=textureGrad(reliefMap,road,ux,uy).rgb;

  // Skew and warp only the world coordinates. The cracks stay still as
  // the camera crosses a district or the game scales the terrain.
  mat2 bond=mat2(.00763,.00155,-.00126,.00848);
  vec2 st=bond*loc+.055*sin(loc.yx*.039+sin(loc*.019));
  vec3 slab=textureGrad(slate,st,bond*dx,bond*dy).rgb;
  vec3 slabData=textureGrad(reliefMap,st,bond*dx,bond*dy).rgb;
  float flake=textureGrad(slate,loc/38.,dx/38.,dy/38.).g;
  vec2 axis=tangent/max(.000001,length(tangent));
  vec2 normal=mix(slabData.rg-.5,mat2(axis,-axis.y,axis.x)*(faceData.rg-.5),flow);
  float rough=clamp(mix(slabData.b,faceData.b,flow)+.085*(1.-width)+.08*wash,.31,.89);
  float facet=clamp(.96+3.1*(flake-.043)+dot(normal,vec2(-1.,-1.3))+.072*grit,.65,1.39);
  vec3 rock=mix(slab,face,flow)*facet*(1.+.18*noise2(loc*.011));
  vec3 tint=mix(mix(vec3(1.31,1.57,1.29),vec3(1.7,2.11,2.2),zone.x),
                mix(vec3(1.9,1.18,.88),vec3(1.76,.99,1.44),zone.x),zone.y);
  vec3 color=rock*(1.+.49*worn)*mix(tint,vec3(2.42,2.38,1.87),.50*width+.41*worn);
  // Fine deposits grow in lower joints. Traffic clears the lane centre.
  vec3 deposit=mix(mix(vec3(.109,.119,.024),vec3(.24,.32,.38),zone.x),
                   mix(vec3(.179,.059,.013),vec3(.112,.034,.18),zone.x),zone.y);
  float cracks=1.-smoothstep(.013,.029,rock.g);
  float flecks=smoothstep(.03,.46,grit+.78*wash+noise2(loc*.021)-.1);
  float moss=(1.-zone.x)*(1.-zone.y)*(1.-width);
  color=mix(color,deposit,.7*cracks*flecks*(1.-width*.85));
  color*=mix(vec3(1.),vec3(.92,1.08,.67),moss);
  color*=mix(.65,1.04,smoothstep(.011,.046,rock.g));
  // Narrow, chipped reveal. The two sides join into one outline at forks.
  float aa=clamp(max(length(dx),length(dy))*.78,.10,2.);
  float groove=edge+.32*weather;
  color*=1.-.38*lineAt(groove,.22,aa+.38)-.08*lineAt(groove,.5,2.);
  vec3 trim=mix(vec3(.39,.192,.076),vec3(.39,.43,.50),zone.x*(1.-zone.y*.45));
  float wear=smoothstep(.012,.065,rock.g+grit*.025+wash*.046);
  color=mix(color,trim,lineAt(groove+1.1,.15,aa)*wear*.29);
  color+=vec3(.028,.023,.013)*lineAt(groove+2.,.09,aa+.23)*wear;

  // Timber remains on the seaward galleries, outside the footpaths.
  float hall=max(a.x-525.,min(a.y-429.,a.x-300.));
  // Hide the cold gallery join beneath the eastern stone return.
  float icePier=smoothstep(208.,294.,loc.x)*smoothstep(220.,320.,-loc.y);
  hall=mix(hall,max(a.x-497.,min(a.y-412.,a.x-303.)),icePier);
  float deck=smoothstep(-aa,aa,hall);
  oak*=mix(mix(vec3(1.),vec3(.85,1.13,1.45),zone.x),
           mix(vec3(1.14,.90,.76),vec3(.81,.8,1.62),zone.x),zone.y);
  color=mix(color,oak*1.23,deck);
  color=mix(color,trim*(.66+4.*slab.g),lineAt(hall+1.75,.17,aa)*.73);
  // Cold reflected light from the snow on the northeastern gallery.
  float frost=smoothstep(220.,355.,loc.x)*smoothstep(128.,292.,-loc.y);
  color*=mix(vec3(1.),mix(vec3(.26,1.03,1.52),vec3(.36,.68,1.),deck),frost);
  stone=vec4(normal*2.15,max(.295,rough-.09+.046*grit),1.-deck);
  return color;
}
// The continuous marble painting follows the pit. Retain the relief
// and worn cracks of the surrounding flagstones.
vec3 marble(vec2 uv,vec2 dx,vec2 dy){
  vec4 box=vec4(${walls.haven.arena[2]})/2048.;
  return textureGrad(haven,box.xy+box.zw*clamp(uv,.004,.996),dx*box.zw,dy*box.zw).rgb;
}
vec3 pitFloor(vec2 local,vec2 dx,vec2 dy,out vec4 stone){
  vec2 flow=local/158.+.044*sin(local.yx*.039+sin(local*.019));
  vec3 slab=textureGrad(slate,flow,dx/158.,dy/158.).rgb;
  vec3 data=textureGrad(reliefMap,flow,dx/158.,dy/158.).rgb;
  stone=vec4((data.rg-.5)*1.36,max(.32,data.b-.13),.84);
  vec2 scale=vec2(470.,336.);
  vec3 vein=marble(local/scale+.5,dx/scale,dy/scale);
  float glint=smoothstep(.038,.125,vein.g);
  return vec3(.45,.17,.81)*(vein.g*.43+slab.g*.61)+vec3(.072,.029,.11)*glint;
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
  float shade=nw.x*nw.y;
  float dapple=noise2(world.xy/(unit*52.))*.17+noise2(world.xy/(unit*21.))*.085;
  diffuse*=mix(vec3(1.),vec3(.75,.74,.62)+dapple,shade);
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
      float power=warm?1.+.046*sin(clock*3.7+lamp.y*.12+sin(clock*4.9+lamp.x)):.97;
      if(warm&&lamp.x< -72.&&lamp.y>80.)power*=1.53;
      vec3 l=normalize(vec3(-d.xy,max(.22,-d.z)));
      float gleam=reflection(n,l,stone.z);
      // Leaf shade absorbs the outer penumbra in the western grove.
      float rim=fall*power*(.6+.4*fall)*mix(1.,fall*(warm?1.24:.96),shade);
      diffuse+=hue*rim*(min(wood,vec3(.19))*(1.+1.2*max(dot(l,n),0.))+vec3(.032));
      spec+=hue*rim*mix(.017,min(.82,gleam*10.1),stone.w)*(warm?1.:.52);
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
  vec4 stone=vec4(0.);
  float shoulder=0.;
  if(paving||kind==${surface.terrace})p=world.xy/(unit*157.);
  else if(kind==${surface.outcrop})p=world.xy/(unit*39.);
  else if(kind==${surface.skirt})p=vec2((world.x+world.y)*.0015,world.z*.0025);
  else if(kind==${surface.cap})p=mix(vec2(.016,.017),vec2(.134,.116),uv);
  else if(kind==${surface.lamp}||kind==${surface.amethyst}||kind==${surface.tideLamp})p=mix(vec2(.011,.022),vec2(.141,.489),uv);
  else if(kind==${surface.emblem})p=mix(vec2(.138,.022),vec2(.862,.492),uv);
  else if(kind==${surface.plain}||kind==${surface.post})
    p=mix(vec2(.03,.501),vec2(.97,.996),kind==${surface.post}?uv.yx:uv);
  else if(kind==${surface.rail}||kind==${surface.shelf})p=vec2(.1+.8*uv.x,.59+.3*uv.y);
  else if(kind==${surface.tread})p=mix(vec2(.13,.5),vec2(.87,.982),uv);
  else if(kind==${surface.brass}||kind==${surface.ring})
    p=vec2(.5,.75)+.2*sin((world.xy+world.z)/(unit*11.));

  vec2 dx=dFdx(p),dy=dFdy(p);
  vec2 loc=(world.xy-chart.x)/vec2(unit,chart.y);
  vec2 du=dFdx(loc),dv=dFdy(loc),su=dFdx(uv),sv=dFdy(uv);
  bool lantern=kind==${surface.lamp}||kind==${surface.tideLamp}||kind==${surface.amethyst};
  bool reef=kind==${surface.fern}||kind==${surface.flowers};
  bool shore=kind>=${surface.mapleRim}&&kind<=${surface.iceShoal};
  bool ornament=kind>=${surface.pitTorch}&&kind<=${surface.pitSeal};
  bool masonry=kind>=${surface.pitStone}&&kind<=${surface.pitTread};
  bool harbor=kind>=${surface.quayWave}&&kind<=${surface.quayNet};
  bool sea=kind==${surface.ocean}||kind==${surface.surf};
  bool quay=kind==${surface.quayPanel}||kind==${surface.quayPost};
  bool tackle=kind>=${surface.cleats}&&kind<=${surface.coil};
  bool autumnWall=(kind>=${surface.redBank}&&kind<=${surface.emberWall})||
                  kind==${surface.redRun}||kind==${surface.mapleFace};
  bool iceWall=kind>=${surface.frostLantern}&&kind<=${surface.frostReturn};
  bool bank=kind==${surface.spring}||(kind>=${surface.fernBank}&&kind<=${surface.geode});
  bool strand=(kind>=${surface.snowLedge}&&kind<=${surface.anchorWreck})||bank;
  bool facade=kind>=${surface.gemIslet}&&kind<=${surface.gemSteps};
  bool gem=facade||(kind>=${surface.gemPier}&&kind<=${surface.gemWall});
  bool purplePlants=kind>=${surface.wisp}&&kind<=${surface.bud};
  vec4 texel=vec4(1.);
  if(painted){
    if(paving||kind==${surface.terrace}){
      vec3 oak=textureGrad(parquet,p,dx,dy).rgb;
      texel.rgb=paving?layFloor(loc,du,dv,oak,stone,shoulder):terraceFloor(oak,su,sv);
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
          *smoothstep(-4.,camp?8.:16.,min(inner,shoulder)+fringe*1.55);
        vec3 soil=paint.rgb;
        if(cell.x+cell.y==0.){
          // Moss gives way to dry trampled soil in the open part of each camp.
          soil=soil*vec3(1.04,1.08,.72)+vec3(.021,.028,.006);
          float bare=1.-smoothstep(.055,.34,length(uv-.5)+jitter.x*.065);
          if(camp)soil=mix(soil,vec3(.12,.098,.053)*(.85+noise2(loc*.34)*.23),bare*.62);
          coverage*=smoothstep(.006,.093,rim);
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
      if(kind==${surface.terrace}&&loc.x>0.){
        vec3 cloth=texel.rgb;
        float fabric=smoothstep(.008,.066,cloth.r-cloth.g*2.5)*(1.-smoothstep(.42,.46,max(abs(uv.x-.5),abs(uv.y-.5))));
        texel.rgb=mix(cloth,(loc.y<0.?vec3(.09,.32,.49):vec3(.33,.1,.51))*cloth.r,fabric);
      }
    }else if(kind==${surface.arena})texel.rgb=pitFloor(loc,du,dv,stone);
    else if(kind==${surface.skirt})texel=textureGrad(basalt,p,dx,dy);
    else if(kind==${surface.prism}||kind==${surface.barrel}){
      float scale=1254./2048.;
      texel=kind==${surface.prism}?textureGrad(lumen,p*scale,dx*scale,dy*scale):
                                      textureGrad(cooper,p*scale,dx*scale,dy*scale);
    }
    else if(masonry){
      vec2 f=(world.xy-chart.x+vec2(.34,-1.)*world.z)/unit;
      vec2 scale=vec2(590.,428.);
      texel.rgb=marble(f/scale+.5,du/scale,dv/scale);
    }
    else if(quay||tackle||autumnWall||iceWall||gem||strand||purplePlants||reef||shore||ornament||harbor||
            kind==${surface.helm}||kind==${surface.shard}||kind==${surface.emberFern}){
      vec4 box=vec4(0.);
      ${wallRects}
      box/=2048.;
      vec2 q=uv;
      if(reef||kind==${surface.emberFern})q.x+=.005*sin(clock*1.72+world.x/unit*.035)*(1.-q.y);
      if(kind==${surface.emberFern})box=vec4(${walls.reefs.fern[2]})/2048.;
      if(purplePlants&&kind!=${surface.bud})q.x+=.006*(1.-q.y)*sin(clock*1.41+loc.x*.051+loc.y*.013);
      if(kind==${surface.redGate}||kind==${surface.redBank}||kind==${surface.emberWall})q.x+=.003*sin(clock*1.72+loc.x*.071)*(1.-smoothstep(.0,.32,q.y));
      vec2 cell=box.xy+box.zw*clamp(q,.005,.995);
      if(kind==${surface.gemGate}&&q.y<0.){
        vec4 end=vec4(${walls.leaves.gemCourt[2]})/2048.;
        vec2 stretch=vec2(.165,2.64);
        vec2 join=vec2(.825,.883)+q*stretch;
        texel=textureGrad(leaves,end.xy+join*end.zw,su*end.zw*stretch,sv*end.zw*stretch);
      }
      else if(kind==${surface.gemLode}||(kind>=${surface.dragon}&&kind<=${surface.anchorWreck}))texel=textureGrad(orrery,cell,su*box.zw,sv*box.zw);
      else if(quay||tackle||bank||kind==${surface.gemFacet}||kind==${surface.mapleFace})
        texel=textureGrad(cooper,cell,su*box.zw,sv*box.zw);
      else if(kind==${surface.pitAnchor}||kind==${surface.quayNet})texel=textureGrad(haven,cell,su*box.zw,sv*box.zw);
      else if(shore||reef||harbor||kind==${surface.emberFern})texel=textureGrad(reefs,cell,su*box.zw,sv*box.zw);
      else if(ornament||facade||purplePlants||kind==${surface.helm})texel=textureGrad(leaves,cell,su*box.zw,sv*box.zw);
      else if(iceWall||gem||kind==${surface.shard})texel=textureGrad(haven,cell,su*box.zw,sv*box.zw);
      else texel=textureGrad(lumen,cell,su*box.zw,sv*box.zw);
      // Fill the old mitred stone strips, but preserve the broken silhouette
      // along the free edges of the new paintings.
      bool joint=(kind==${surface.gemPier}&&uv.y>.66)||
                 (kind==${surface.gemSteps}&&(loc.x<412.?uv.x<.22:uv.x>.71));
      if((joint||kind==${surface.gemWall}||kind==${surface.gemLode}||kind==${surface.gemFacet})&&texel.a<1.){
        vec4 stoneBox=vec4(${walls.haven.gemWall[2]})/2048.;
        vec2 tile=stoneBox.zw*vec2(.12,.38);
        vec2 origin=stoneBox.xy+stoneBox.zw*vec2(.23,.29);
        vec3 base=textureGrad(haven,origin+tile*uv,su*tile,sv*tile).rgb;
        texel=vec4(mix(base,texel.rgb,texel.a),1.);
      }
    }
    else if(kind==${surface.outcrop})texel=textureGrad(slate,p,dx,dy);
    else if(kind>=${surface.tuft}&&kind<=${surface.rope}){
      int slot=kind-${surface.tuft}+1;
      vec2 q=uv;
      if(slot==1)q.x+=.006*sin(clock*1.53+world.x/unit*.031)*(1.-q.y);
      float scale=627./2048.;
      texel=textureGrad(leaves,(vec2(slot%2,slot/2)+clamp(q,.005,.995))*scale,su*scale,sv*scale);
    }

    else if(kind==${surface.sedge}||kind==${surface.bracken}){
      vec2 q=uv;
      q.x+=.009*(1.-q.y)*sin(clock*1.41+loc.x*.051+loc.y*.013);
      vec2 origin=vec2(1764.,kind==${surface.sedge}?340.:465.);
      vec2 span=vec2(268.,94.);
      texel=textureGrad(crest,(origin+span*clamp(q,.005,.995))/2048.,su*span/2048.,sv*span/2048.);
    }
    else if(kind>=${surface.palm}){
      vec2 q=uv;
      if(kind<=${surface.thicket}||kind==${surface.ensign}){
        float weight=kind==${surface.ensign}?q.y:1.-q.y;
        q.x+=.008*weight*sin(clock*1.3+loc.x*.036);
      }
      vec4 box=kind==${surface.palm}?vec4(1764,32,268,268):
               kind==${surface.thicket}?vec4(1764,600,268,268):
               kind==${surface.chain}?vec4(37,659,225,140):vec4(52,327,191,250);
      box/=2048.;
      texel=textureGrad(crest,box.xy+box.zw*clamp(q,.005,.995),su*box.zw,sv*box.zw);
    }
    else if(kind==${surface.badge}||kind==${surface.smuggler}){
      vec4 box=(kind==${surface.badge}?vec4(300.,32.,1448.,1086.):vec4(32.,1200.,1983.,793.))/2048.;
      texel=textureGrad(crest,box.xy+uv*box.zw,su*box.zw,sv*box.zw);
    }
    else if(kind==${surface.globe}||kind==${surface.pendant}){
      vec4 box=kind==${surface.globe}?vec4(.119,0.,.333,.594):vec4(.631,.01,.208,.56);
      box*=1254./2048.;
      texel=textureGrad(orrery,box.xy+box.zw*uv,su*box.zw,sv*box.zw);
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
        float foam=(1.-smoothstep(.17,.95,uv.y))*(.66+.34*sin(uv.y*17.+clock*1.4+q.x*22.));
        texel.rgb+=foam*vec3(.23,.94,.87)*(.004+1.88*breakwater.g);
      }
    }else texel=textureGrad(admiralty,p,dx,dy);
  }
  float grain=dot(texel.rgb,vec3(.30,.58,.12));
  float relief=clamp(dFdx(grain)-dFdy(grain),-.065,.065);
  vec3 rgb=vec3(light.x);
  float opacity=light.y;
  bool cutout=(kind>=${surface.outcrop}&&!masonry)||reef||sea||kind==${surface.prism}||kind==${surface.barrel};
  // The orthographic projection flips Y. Back and bottom faces would
  // otherwise show through the chipped silhouette of the facing stone.
  if(painted&&gem&&gl_FrontFacing)discard;
  bool post=kind==${surface.pitAnchor}||kind==${surface.pitTorch};
  if((!painted&&cutout&&!gem&&!post)||(painted&&(kind==${surface.grey}||texel.a<(kind==${surface.garland}?.59:.45))))discard;

  if(painted){
    vec3 wood=texel.rgb,alloy=metal(wood);
    vec2 zone=smoothstep(vec2(-90.),vec2(90.),loc);
    if(light.y<1.){
      rgb=vec3(0);opacity=min(.87,light.y*1.25);
    }else if(paving||kind==${surface.arena}||kind==${surface.terrace})rgb=floorLight(wood,relief,stone);
    else if(kind==${surface.outcrop}){
      vec3 cold=mix(vec3(1.2,1.15,.88),vec3(3.2,3.8,4.6),zone.x);
      vec3 dark=mix(vec3(1.32,.93,.8),vec3(1.52,1.08,1.84),zone.x);
      rgb=floorLight(wood*mix(cold,dark,zone.y),relief,stone);
    }
    else if(sea)rgb=wood;
    else if(ornament){
      float glow=smoothstep(.06,.42,wood.b-wood.g);
      float fire=smoothstep(.45,.85,wood.r)*smoothstep(.15,.43,wood.r-wood.b);
      rgb=wood*vec3(.74,.74,.87);
      rgb+=wood*glow*(.21+.14*sin(clock*1.8+loc.y*.05));
      rgb+=vec3(.36,.19,.037)*fire*(.96+.04*sin(clock*4.3+loc.x));
    }
    else if(masonry){
      float l=wood.g+.35*wood.b;
      float fissure=smoothstep(.031,.091,wood.g);
      vec3 violet=vec3(.38,.30,.86)*l;
      vec3 silver=vec3(.59,.53,.69)*(.19+l*2.);
      float rim=min(uv.x,1.-uv.x),end=min(uv.y,1.-uv.y);
      if(kind==${surface.pitSilver})rgb=violet*(.61+light.x*1.94);
      else if(kind==${surface.pitTread}){
        rgb=mix(violet*(.22+.58*light.x),silver*.72,smoothstep(.79,.98,uv.y));
      }else if(kind==${surface.pitRail}||kind==${surface.pitCap}){
        float seam=kind==${surface.pitRail}?abs(fract(uv.x*4.+.5)-.5):1.;
        float edge=min(min(rim,end),seam*.47);
        rgb=violet*(.48+light.x)*(.39+.61*smoothstep(.001,.022,edge))+silver*fissure*.73;
        rgb+=silver*.24*lineAt(edge-.019,.004,.008);
      }else{
        float band=lineAt(uv.y-.15,.016,.009)+lineAt(uv.y-.83,.023,.009);
        rgb=violet*(.32+.41*light.x)+silver*band*.5;
      }
    }
    else if(harbor){
      rgb=wood*vec3(.68,.74,.72);
      if(kind==${surface.quayCliff}){
        float spray=smoothstep(.15,.55,wood.b)*smoothstep(.04,.12,wood.g-wood.r);
        rgb+=vec3(.12,.21,.23)*spray*(.75+.25*sin(uv.y*97.-clock*4.));
      }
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
    else if(kind==${surface.shelf})rgb=min(uv.y,1.-uv.y)<.13?alloy*.73:wood*.9;
    else if(kind==${surface.smuggler}||kind==${surface.garland}){
      vec2 pin=uv-vec2(.90,.44);
      if(kind==${surface.garland}){
        float index=clamp(floor((uv.x-.5)*2.99+.5),-1.,1.);
        pin=uv-vec2(.496+index*.338,.76-.107*abs(index));
        pin.y*=.79;
      }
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
    else if(gem||kind==${surface.shard}){
      // Bright mineral seams breathe slowly. Preserve the bronze chain and coins.
      float violet=smoothstep(.04,.3,wood.b-wood.g)*smoothstep(.17,.61,wood.r);
      float pulse=.93+.07*sin(clock*1.85+loc.x*.051);
      bool dressed=facade||kind==${surface.gemVault}||kind==${surface.gemPier}||kind==${surface.gemGate};
      rgb=wood*(dressed?vec3(.73,.81,1.02):vec3(.76,.80,.93))*(.82+.26*light.x);
      violet*=smoothstep(.06,.35,wood.r-wood.g);
      rgb+=vec3(.22,.045,.36)*pulse*violet;
      if(kind==${surface.shard})rgb*=vec3(1.45,1.22,1.5);
    }
    else if(iceWall){
      // Cold light on the snow, a thin turquoise glint in the clefts
      // and the same amber glass as the lamps on the other shores.
      float core=smoothstep(.64,.99,wood.r)*smoothstep(.24,.57,wood.r-wood.b);
      float pulse=.95+.05*sin(clock*4.1+loc.x*.062+sin(clock*6.6));
      float fissure=smoothstep(.09,.38,wood.g-wood.r)*smoothstep(.24,.62,wood.g);
      rgb=wood*vec3(.82,.92,1.08)*(.82+.26*light.x);
      rgb+=vec3(.015,.17,.23)*fissure*(.86+.14*sin(clock*1.65+loc.x*.09));
      rgb=mix(rgb,(wood*vec3(1.16,1.08,.94)+vec3(.25,.07,.004))*pulse,core);
    }
    else if(tackle){
      rgb=wood*(kind==${surface.coil}||kind==${surface.fishnet}?vec3(.61,.65,.67):vec3(.65,.66,.68));
    }
    else if(quay){
      // Keep lantern light off the anchor, the rope and the slate cap.
      float fire=.95+.05*sin(clock*3.65+world.x/unit*.025+sin(clock*6.1));
      float glass=kind==${surface.quayPost}?smoothstep(.39,.91,wood.r)*smoothstep(.13,.51,wood.g)
                   *smoothstep(.39,.49,uv.y)*(1.-smoothstep(.68,.76,uv.y)):0.;
      float edge=smoothstep(0.,.04,min(uv.x,1.-uv.x));
      // Amber wear on the chipped leading edge of the darker coping.
      float lip=kind==${surface.quayPost}?.143:.19;
      float rim=1.-smoothstep(.002,.026,abs(uv.y-lip));
      float wear=rim*smoothstep(.083,.32,wood.b);
      rgb=wood*vec3(.75,.79,.84)*(.92+.17*light.x)*(.78+.22*edge);
      rgb*=mix(vec3(.58,.55,.49),vec3(1.),smoothstep(lip,lip+.06,uv.y));
      rgb+=vec3(.27,.115,.028)*wear;
      rgb=mix(rgb,(wood*vec3(1.34,1.12,.87)+vec3(.27,.071,.003))*fire,glass);
    }
    else if(autumnWall){
      float warm=smoothstep(.35,.91,wood.r)*smoothstep(.045,.35,wood.g);
      float cyan=smoothstep(.032,.21,wood.g-wood.r)*smoothstep(.038,.19,wood.b);
      float fire=.93+.07*sin(clock*3.65+world.x/unit*.025+sin(clock*6.1));
      float breath=.94+.06*sin(clock*2.+world.y/unit*.035);
      vec3 ambient=wood*vec3(1.04,.96,.96)*(.82+.30*light.x);
      rgb=mix(ambient,wood*vec3(1.47,1.21,.93)*fire,warm);
      rgb=mix(rgb,wood*vec3(.53,.98,.89)*breath,cyan);
      rgb+=vec3(.31,.089,.009)*warm*fire;
      rgb+=vec3(.004,.056,.075)*cyan*breath;
      if(kind==${surface.mapleFace}){
        float base=smoothstep(.73,.995,uv.y);
        rgb*=vec3(.83,.85,.9)*(1.-.21*base);
        rgb+=vec3(.008,.003,.001)*base;
      }
    }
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
    else if(kind>=${surface.planter})rgb=wood*vec3(.87,.86,.92);

    else if(kind==${surface.prism})rgb=wood*.87;
    else if(kind==${surface.barrel})rgb=wood*.79;
    else if(kind==${surface.cap})rgb=wood*.71;
    else if(lantern){
      rgb=wood*vec3(1.13,.97,.85);
      float lamp=smoothstep(.22,.67,wood.r)*(1.-smoothstep(.095,.31,abs(uv.y-.52)));
      lamp*=.94+.06*sin(clock*3.35+loc.x*.18+sin(clock*2.67+loc.y*.21));
      rgb*=1.+lamp*.054*sin(clock*3.7+loc.y*.12+sin(clock*4.9+loc.x));
      if(kind==${surface.amethyst})rgb=mix(rgb,vec3(.58,.135,1.4)*wood.r+vec3(.41,.19,.38)*wood.g,lamp);
      if(kind==${surface.tideLamp})rgb=mix(rgb,vec3(.025,.94,.98)*wood.r+vec3(.28,.11,.08)*wood.g,lamp);
    }
    else if(kind==${surface.emblem})rgb=wood*(.48+.55*light.x);
    else if(kind==${surface.brass})rgb=alloy*.68;
    else if(kind==${surface.ring})rgb=alloy*(.53+1.3*smoothstep(.6,.81,light.x));
    else if(kind==${surface.rail})rgb=min(uv.y,1.-uv.y)<.052?alloy*.63:wood*1.9+vec3(.006,.011,.016);
    else if(kind==${surface.skirt})rgb=wood*vec3(.16,.27,.39)*(.32+light.x);
    else if(kind==${surface.tread})rgb=wood*(.68+light.x*2.35)+vec3(.005,.011,.014);
    else{
      float y=min(uv.y,1.-uv.y);
      if(kind==${surface.post}&&(y<.08||(y>.115&&y<.128)))wood=alloy*.53;
      rgb=wood*(.39+light.x*1.03);
    }
  }
  if(kind==${surface.redRun})opacity*=archOpacity.x;
  if(kind==${surface.frostReturn})opacity*=archOpacity.y;
  color=vec4(display(rgb),opacity);
}`;

// Keep full 4K mip level zero on every preset. Preserve cutout alpha.
export const assets=["parquet","admiralty","lumen","cooper","routes","biomes","basalt","salon","reefs","ocean",
  "slate","reliefMap","leaves","orrery","crest","haven"];
const cutouts=new Set(["lumen","cooper","reefs","biomes","leaves","orrery","crest","haven"]);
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
    const versions={cooper:5,biomes:4,routes:4,crest:2,orrery:3,haven:5,lumen:3,leaves:3,reefs:3};
    // Fetch compressed bytes together, decode only one 4K bitmap at a time.
    const files=await Promise.all(assets.map(async name=>{
      const file=name==="routes"?"routes.png":name==="reliefMap"?"relief.webp":name+".webp";
      const url=new URL("../img/model-map/"+file,import.meta.url);
      if(versions[name])url.search="?walls="+versions[name];
      const response=await fetch(url,{signal});
      if(!response.ok)throw Error("Missing "+name);
      return response.blob();
    }));
    for(const [i,name] of assets.entries()){
      const blob=files[i];
      // Phase, distance, normals and roughness must bypass sRGB conversion,
      // premultiplication and the luminance-optimised colour compressor.
      const linear=name==="routes"||name==="reliefMap";
      let bitmap=await createImageBitmap(blob,{premultiplyAlpha:"none",colorSpaceConversion:linear?"none":"default"});
      if(bitmap.width!==4096||bitmap.height!==4096){
        bitmap.close();throw Error("Expected 4096 x 4096 for "+name);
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
        gl.texStorage2D(gl.TEXTURE_2D,13,linear?gl.RGBA8:gl.SRGB8_ALPHA8,4096,4096);
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      bitmap.close();
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,wrap,repeated.has(name)?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,anisotropy);
      gl.uniform1i(gl.getUniformLocation(program,name),i);
      gl.activeTexture(gl.TEXTURE0);
      if(gl.getError()!==gl.NO_ERROR)throw Error("GPU upload failed for "+name);
    }
  }finally{worker?.terminate();signal.onabort=null}
}
