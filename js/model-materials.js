import {walls} from "./model-wall-atlas.js";
import {radianceCodec,outputTransform} from "./pbr-shading.js";
import {driftField,waterfallOffset} from "./model-tide.js";

// Model Map only. The texture samplers decode sRGB; all lighting is linear.
export const surface={
  coffer:2,lid:7,hinge:10,fitting:13,emerald:16,gilt:17,
  floor:0,plain:1,lamp:3,cap:4,brass:5,terrace:6,
  barrel:8,rail:9,skirt:11,post:12,grey:14,arena:15,
  fern:18,flowers:19,ocean:20,surf:21,outcrop:24,bed:25,tuft:27,
  badge:30,garland:36,palm:41,thicket:42,emberFern:45,
  spring:48,gemWall:70,snowLedge:71,bloomLedge:72,dragon:73,mooring:74,anchorWreck:75,
  fernBank:79,flatBank:80,lilyBank:81,geode:82,sedge:83,bracken:84,
  wisp:88,plume:89,bud:90,
  pitAnchor:92,ashlar:93,swell:94,
  pitStone:95,copingLip:96,pitCap:97,pitRail:98,pitTread:99,
  mapleRim:100,mapleShelf:101,mapleShoal:102,lilacRim:103,lilacShelf:104,lilacShoal:105,
  iceRim:106,iceSpur:107,iceShelf:108,iceShoal:109,
  quayCliff:113,
  elder:115,aster:116,cluster:117,bluefern:118,
  lava:121,basaltVein:122,iceTeeth:123,snowberry:124,maple:125,chimney:126,smoke:127,flame:128,sconce:129,
  emberBank:130,tidalGarden:131,emberShelf:132,quartzShelf:133,southGarden:134,
  tidePost:135,emberPost:136,violetPost:137,icePost:138,icicle:139,
  emberCap:140,violetCap:141,iceCap:142,plinth:143,stairLamp:144,
  brazier:145,fireRelief:146
};
// Survey offsets of the wreck's waterline. Both the rock and the
// broken reflection below its lantern scale with the map.
export const wreck={x:610,y:514,width:146,height:96};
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
uniform bool painted,coastMask;
uniform sampler2D parquet,admiralty,lumen,cooper,biomes,basalt,reefs,ocean,salon;
uniform highp sampler2DArray routes;
uniform sampler2D slate,reliefMap,leaves,orrery,crest,haven;
uniform vec2 chart;
uniform vec4 portalRows; // north, east, south, west
uniform float clock,claim;

uniform float unit,pierOffset;
uniform vec2 ringCenters[4];
uniform int lightCount;
uniform vec4 lamps[${maxLights}]; // XYZ, signed inverse radius. +1 violet, -1 district fire.

// Use the same linear colour at the wick and on the stone around it.
vec3 districtFire(vec2 district){
  if(district.y<0.)return district.x<0.?vec3(.008,.94,.71):vec3(.08,.47,1.);
  return district.x<0.?vec3(1.,.092,.014):vec3(.54,.048,1.);
}

vec4 panelBox(){
  vec4 box=vec4(0.);
  ${wallRects}
  return box/2048.;
}
${radianceCodec}
const float gain_exposure=1.;
${outputTransform}
${driftField}
vec3 metal(vec3 tint){
  float a=clamp(light.x,0.,1.4);
  return (vec3(.30,.138,.04)+tint*2.7)*(.29+.89*a*a)+vec3(.49,.29,.12)*smoothstep(.72,1.3,a);
}
// The floor uses coordinates from the same dimensioned plan as the mesh.
// A straight brass threshold keeps wood indoors.
float lineAt(float d,float w,float aa){
  return 1.-smoothstep(w,w+aa,abs(d));
}

// Subpixel motes move within their own cells. Only soil gets this pass,
// so none can cross a wall, warning decal or the player's silhouette.
float motes(vec2 p,float aa){
  vec2 grid=p/13.;
  vec2 id=floor(grid);
  float seed=noise2(id)+.5;
  vec2 phase=vec2(31.,73.)*seed+clock*vec2(.46,.79);
  vec2 d=(fract(grid)-.5)*13.+vec2(3.9,4.2)*sin(phase);
  float flash=smoothstep(.22,.96,sin(phase.y*.83));
  float core=1.-smoothstep(.12,.48+aa,length(d));
  return flash*step(.49,seed)*(core+.047*max(0.,1.-length(d)*.31));
}
// Distances in the route field are in the same units as the masonry.
float rimLine(float d,float w,float aa){
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(d));
}
float spokes(vec2 p,float count){
  float arc=6.2831853/count;
  return length(p)*abs(sin(mod(atan(p.y,p.x+.00001)+arc*.5,arc)-arc*.5));
}
const vec3 emberTint=vec3(1.13,.91,.86);
vec3 layFloor(vec2 loc,vec2 dx,vec2 dy,vec3 oak,out vec4 stone,out float shoulder,out vec3 emission){
  float aa=clamp(.62*max(length(dx),length(dy)),.075,1.35);
  vec2 a=abs(loc);
  vec2 zone=smoothstep(vec2(-85.),vec2(85.),loc);
  vec4 plan=textureGrad(routes,vec3(loc/1280.+.5,0.),dx/1280.,dy/1280.);
  float edge=(.5-plan.a)*32.;
  // A slow bend in the vein direction breaks up the repeat. Use the same
  // Jacobian for mip selection and the transformation of tangent slopes.
  vec2 phase=loc.yx*vec2(.033,.023);
  mat2 bend=mat2(1.,.13*cos(phase.y),.16*cos(phase.x),1.);
  mat2 turn=mat2(.899,.438,-.438,.899);
  vec2 lane=turn*(loc+vec2(4.85,5.65)*sin(phase))/151.;
  mat2 jac=turn*bend;
  vec3 slab=textureGrad(slate,lane,jac*dx/151.,jac*dy/151.).rgb;
  vec3 relief=textureGrad(reliefMap,lane,jac*dx/151.,jac*dy/151.).rgb;
  vec2 n=transpose(jac)*(relief.rg-.5)*.59;
  float grain=dot(slab,vec3(.31,.58,.11));
  float wear=noise2(loc*.031)+.35*noise2(loc*.127);
  vec3 paving=vec3(2.04,1.76,1.54)*grain*(1.+.21*wear);
  // Skylight is strongest along the open, central approach. The flanks
  // face the bastions, and the western route lies under higher rock.
  float approach=1.-smoothstep(16.,132.,a.x);
  float flank=smoothstep(205.,262.,a.x)*(1.-smoothstep(168.,303.,a.y));
  paving*=1.+.083*approach+.077*flank*(2.*zone.x-1.)-.18*flank*(1.-zone.x)-.11*smoothstep(180.,257.,a.y)*(1.-approach);
  emission=vec3(0);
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
  // Only the team diamond retains a brass setting. Use the signed
  // distance to the union for one continuous lip, even at junctions.
  // Extend the paving from the painted roads to the four stair landings.
  bool north=loc.y<0.;
  vec2 court=abs(a-vec2(north?406.5:403.5,408.))-vec2(north?89.:92.,85.);
  float wing=north?a.x-405.:-abs(a.x-406.);
  court.y=max(court.y,320.-a.y+max(0.,-wing-48.)*.9);
  edge=min(edge,max(max(court.x,court.y),.7071*(court.x+court.y+12.)));
  vec2 plaza=vec2(a.x-412.,abs(loc.y+.5)-440.);
  float r=length(plaza);
  vec2 gate=a.x>310.?vec2(loc.y-(loc.x>0.?portalRows.y:portalRows.w),444.-a.x):
            vec2(loc.x,loc.y-(north?portalRows.x:portalRows.z));
  float rg=length(gate);
  float border=min(min(r-73.,rg-54.),edge);
  // Cut the grass after joining the road and diamond so the round
  // paving cannot clip the square ends of the northern flower beds.
  if(a.x>290.&&a.x<372.&&a.y>335.){
    vec2 g=vec2(a.x-(north?316.:310.),loc.y+606.5-(north?123.:973.));
    float depth=north?24.:29.;
    float margin=min(g.y+1.,(north?120.:130.)-g.y);
    float v=max(max(g.x-depth,-8.-g.x),-margin);
    if(!north)v=max(v,.7071*(g.x-depth+8.-margin));
    border=max(border,-v);
    vec3 season=mix(mix(vec3(.135,1.,.86),vec3(.39,.92,1.08),zone.x),
                    mix(vec3(1.,.36,.16),vec3(.59,.38,1.),zone.x),zone.y);
    vec2 uv2=vec2(.45,.24)+g*vec2(.004,.0038);
    vec4 carpet=textureGrad(biomes,(quadrant+uv2)*.5,dx/500.,dy/500.);
    float grass=mix(.74*ground,1.44*dot(carpet.rgb,vec3(.38,.51,.11)),smoothstep(.15,.80,carpet.a));
    vec3 lawn=season*(.14+grass)*(.88+noise+.14*noise2(loc*.4));
    field=mix(field,lawn,1.-smoothstep(-2.,6.,v));
  }
  if(a.x>457.&&a.y>330.&&a.y<480.){
    vec2 p=vec2(642.-a.x,loc.y+606.5-(north?166.:949.));
    vec2 t=abs(p-vec2(112.,61.))-vec2(44.,61.);
    float d=max(max(t.x,t.y),.7071*(t.x+t.y+11.));
    border=max(border,-d);
    vec2 blades=vec2(.51,.42)+(p-vec2(119.,55.5))/210.;
    vec4 turf=textureGrad(biomes,(quadrant+blades)*.5,dx/420.,dy/420.);
    vec3 lawn;
    // Keep the painted red soil of the neighbouring Ember camp.
    if(!north&&loc.x<0.)lawn=turf.rgb*emberTint*(.96+.19*noise2(loc*.035));
    else{
      vec3 season=north?mix(vec3(.13,1.2,.89),vec3(.39,.98,1.04),zone.x):vec3(.63,.53,1.23);
      float grass=mix(.69*ground,1.58*dot(turf.rgb,vec3(.39,.5,.11)),smoothstep(.15,.80,turf.a));
      lawn=season*(.12+grass)*(.94+noise+.11*noise2(loc*.4));
    }
    field=mix(field,lawn,1.-smoothstep(-2.,8.,d));
  }
  shoulder=border;
  float chamfer=rimLine(border+2.9,.55,aa);
  float inset=rimLine(border+5.25,.56,aa);
  float occlusion=exp(-abs(border+1.)*.22);
  float joint=1.-smoothstep(.02,.085,1.-plan.r);
  vec3 path=paving*(1.-.62*occlusion)*(1.-.56*inset);
  path+=vec3(.051,.049,.045)*chamfer;
  path*=1.-.44*joint*smoothstep(-6.,-4.,border);
  float metalMask=0.;
  if(r<73.){
    float diamond=abs(plaza.x)+abs(plaza.y);
    float ring=rimLine(r-31.,.55,aa)+rimLine(r-62.,.54,aa);
    path*=1.-.57*ring-.51*rimLine(spokes(plaza,10.),.39,aa)*step(31.,r)*step(r,62.);
    path+=vec3(.27,.19,.115)*rimLine(r-30.,.49,aa);
    path=mix(path,vec3(.008,.045,.086),1.-smoothstep(19.,21.,diamond));
    metalMask+=rimLine(diamond-21.,1.16,aa)+rimLine(diamond-16.,.48,aa);
    float gem=1.-smoothstep(8.-aa,8.+aa,diamond);
    vec3 team=loc.y<0.?(loc.x<0.?vec3(.01,.87,.94):vec3(1.,.026,.018)):
                       (loc.x<0.?vec3(1.,.34,.009):vec3(.81,.021,1.));
    vec2 echo=vec2(plaza.x,sign(loc.y)*plaza.y-37.)*vec2(.108,.04);
    emission+=vec3(1.11)*gem+team*(gem*(.69+.45*step(0.,plaza.y))+
      1.38*rimLine(diamond-12.,.91,aa)+.28*exp(-r*.064)+
      exp(-dot(echo,echo))*(.084+wear*.061));
  }
  float road=1.-smoothstep(-aa,aa,border);
  float trim=clamp(metalMask,0.,1.)*road;
  vec3 color=mix(field,path,road);
  color=mix(color,vec3(.64,.31,.095),trim);
  color*=1.-.62*rimLine(border,.97,aa);
  color*=1.-.68*occlusion*(1.-road);
  emission+=vec3(.3,.15,.043)*trim;
  float rough=clamp(relief.b+.085*wear-.053,.4,.82);
  stone=vec4(n*road,mix(rough,.25,trim),.72*road+.24*trim);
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
  vec3 tile=vec3(.0021,.04,.0323)*(.53+tiles.g*3.1+vein.g*5.7)*clamp(mineral,.13,2.1);
  tile*=.84+.24*noise2(p*.05)+.29*noise2(p*.097);
  float r=length(p);
  float aa=clamp(max(length(dx),length(dy))*.60,.085,1.26);
  vec2 q=abs(p);
  float ray=max(q.x,q.y),arc=min(q.x,q.y);
  float star=abs(arc-.367*(134.-ray));
  float ring=rimLine(r-94.,.57,aa)+.69*rimLine(r-104.,.4,aa)+.25*rimLine(r-111.,.42,aa)
            +rimLine(r-68.,.55,aa)+rimLine(r-64.,.43,aa);
  float diamond=rimLine(star,.64,aa)*step(104.,ray)*step(ray,134.)
              +rimLine(arc-.57*(94.-ray),.57,aa)*step(66.,ray)*step(ray,94.);
  float axis=rimLine(arc,.38,aa)*(1.-smoothstep(132.,136.,r));
  float diagonal=rimLine((q.x-q.y)*.707,.31,aa)*smoothstep(15.,26.,r)*(1.-smoothstep(104.,106.,r));
  float level=ring+diamond+axis+diagonal;
  float pulse=1.+.075*sin(clock*.83);
  float bloom=exp(-abs(r-94.)*.19)*.17*pulse+exp(-abs(r-68.)*.23)*.1;
  tile*=1.-.24*rimLine(arc,.85,aa)*smoothstep(29.,33.,r);
  tile+=vec3(0.,.041,.033)*(.6+noise2(p*.14))*smoothstep(.06,.41,noise2(p*.06));
  tile*=.67+.33*smoothstep(0.,18.,min(211.-abs(local.x),min(local.y+116.,131.-local.y)));
  vec2 spot=(world.xy-ringCenters[0])/vec2(unit,chart.y);
  for(int i=1;i<4;i++){
    vec2 other=(world.xy-ringCenters[i])/vec2(unit,chart.y);
    if(dot(other,other)<dot(spot,spot))spot=other;
  }
  float mr=length(spot*vec2(.77,1.13));
  // Cyan seals around the four existing spawn circles.
  float seal=rimLine(mr-24.,.62,aa)+.15*exp(-abs(mr-24.)*.37);
  float spark=smoothstep(.22,.31,noise2(p*.109))*.62;
  emission=vec3(.002,.68,.59)*((.82+spark)*min(1.,level)*mix(1.,pulse,smoothstep(83.,94.,r))
      +bloom+.077*exp(-r*.021)+seal*.81);
  // Stretch the two crystal reflections across the wet stone. A moving
  // normal breaks the column at grazing angles without shifting the inlay.
  float ripple=noise2(local*vec2(.24,.91)+clock*.32);
  vec2 glint=vec2((abs(local.x)-pierOffset+3.6*ripple)*.38,(local.y+104.)*.061);
  emission+=vec3(.022,.20,.169)*exp(-dot(glint,glint))*max(0.,.92+3.75*ripple);
  float bank=smoothstep(133.,211.,abs(local.x));
  emission+=vec3(.004,.171,.143)*bank*drift(local,clock);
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
  bool pit=kind==${surface.arena};
  float grain=dot(wood,vec3(.30,.58,.12));
  vec3 diffuse=wood*vec3(.59,.71,.88)+vec3(.004,.008,.015);
  // Dappled skylight in the western grove fades before the shared roads.
  vec2 nw=smoothstep(vec2(0.,18.),vec2(229.,189.),(chart.x-world.xy)/vec2(unit,chart.y));
  float grove=pit?0.:nw.x*nw.y;
  float dapple=noise2(world.xy/(unit*52.))*.17+noise2(world.xy/(unit*21.))*.085;
  diffuse*=mix(vec3(1.),vec3(1.05,1.05,1.07)+dapple*.56,grove);
  if(pit)diffuse-=vec3(.0026,.001,.002);
  else if(kind==${surface.floor}||kind==${surface.bed}){
    float garden=1.-smoothstep(.04,.64,stone.w);
    diffuse*=mix(vec3(1.),vec3(.41,.44,.44),garden);
  }
  vec3 spec=vec3(0);
  for(int i=0;i<lightCount;i++){
    vec4 source=lamps[i];
    bool violet=source.w>1.;
    bool beacon=source.w< -1.;
    vec3 d=(world-source.xyz)*(abs(source.w)-(violet||beacon?1.:0.));
    if(dot(d,d)>=1.)continue;
    float fall=max(0.,1.-dot(d,d));
    vec3 hue=violet?vec3(.42,.112,.88):source.w<0.?vec3(.015,.84,.86):vec3(1.,.405+.057*grove,.074);
    if(beacon)hue=districtFire(source.xy-chart.x);
    if(kind==${surface.floor}||kind==${surface.bed}||kind==${surface.arena}){
      vec2 lamp=(source.xy-chart.x)/vec2(unit,chart.y);
      bool warm=source.w>0.&&!violet;
      float power=warm?1.06+.055*sin(clock*3.7+lamp.y*.12+sin(clock*4.9+lamp.x)):.97;
      vec3 l=normalize(vec3(-d.xy,max(.22,-d.z)));
      float gleam=reflection(n,l,stone.z);
      bool gate=source.w<0.&&abs(source.w)*unit<.02;
      if(gate){
        hue=vec3(.002,1.,.72);
        // The arch shades its back. Spill onto the lane, with a much
        // smaller penumbra on the planted soil beside each sill.
        bool side=abs(lamp.x)>300.;
        vec2 face=side?vec2(-sign(lamp.x),0.):vec2(0.,-sign(lamp.y));
        float reach=dot(face,d.xy);
        float across=dot(face,d.yx);
        power=(side?4.6:3.12)*mix(.1,1.,smoothstep(-.16,.33,reach));
        power*=exp(-across*across*(side?2.45:1.12))*(.33+.67*min(1.,stone.w*1.6));
      }
      float rim=fall*power*(gate?.55+.45*fall:.12+.88*fall);
      float lambert=max(dot(l,n),0.);
      diffuse+=hue*rim*(min(wood,vec3(.19))*(.68+1.28*lambert)+vec3(.018));
      float gloss=min(.53,gleam*(pit?4.7:8.6));
      spec+=hue*rim*mix(.008,gloss,stone.w)*(warm?1.:.64);
      if(gate){
        float caustic=noise2(world.xy/unit*vec2(.32,.68)+clock*.33);
        spec+=hue*rim*(.061+.071*caustic)*(.39+.61*lambert);
      }else if(warm){
        // A tight secondary reflection just beneath the lantern. Model it
        // in light space so highlights follow raised bases and stairways.
        vec2 ray=(d.xy-vec2(0.,.19)+.2*stone.xy)*vec2(6.7,3.7);
        float streak=noise2(world.xy/unit*vec2(.26,.64));
        float wick=exp(-dot(ray,ray))*(.42+.41*streak+1.63*gleam);
        spec+=vec3(1.,.53,.125)*wick*fall*power*(.41+.81*stone.w);
      }
    }else{
      diffuse+=hue*fall*fall*(min(wood,vec3(.19))*2.4+vec3(.038));
      d.y-=.26;
      float band=max(0.,1.-dot(d.xy*d.xy,vec2(16.,4.)))*max(0.,1.-d.z*d.z);
      spec+=hue*band*band*(.078+grain*.36+relief*1.6);
    }
  }
  return (diffuse*clamp(1.+relief*4.,.75,1.27)+spec)*light.x*1.38;
}
// The road field and wall fields are linear RGBA8 data. Channel packing
// keeps each drawing at full 4096 resolution using a single array sampler.
// See tools/bake_model_basalt.cjs for the artwork and channel order.
vec4 wallField(float layer,vec2 p,vec2 dx,vec2 dy){
  return textureGrad(routes,vec3(p,layer),dx*.71,dy*.71);
}
vec3 wallPigment(vec2 p,vec2 dx,vec2 dy,vec2 loc,out vec3 glow){
  glow=vec3(0.);
  vec4 block=wallField(1.,p,dx,dy);
  vec4 top=wallField(2.,p,dx,dy);
  vec4 cut=wallField(3.,p,dx,dy);
  vec4 mineral=wallField(4.,p,dx,dy);
  bool jewel=kind>=${surface.tidePost}&&kind<=${surface.icePost};
  bool leaf=kind==${surface.emberCap}||kind==${surface.violetCap};
  bool cap=kind==${surface.pitCap}||leaf||kind==${surface.iceCap};
  bool rail=kind==${surface.pitRail};
  bool frost=loc.x>0.&&loc.y<0.&&(abs(loc.x)>241.||abs(loc.y)>225.);
  float value=block.b;
  if(kind==${surface.ashlar})value=block.r;
  else if(kind==${surface.plinth})value=block.g;
  else if(kind==${surface.copingLip})value=block.a;
  else if(rail)value=top.r;
  else if(cap)value=top.g;
  else if(kind==${surface.pitTread})value=top.b;
  else if(kind==${surface.icicle})value=top.a;
  else if(kind==${surface.swell})value=cut.r;
  else if(jewel)value=cut.g;
  // Vary the cleavage independently of the carving. A second octave of
  // broad facets keeps the brushwork visible at the normal game zoom.
  vec2 seed=vec2(.13,.21)*float(kind);
  vec2 drift=.077*vec2(sin(seed.x),cos(seed.y));
  // Offset the veins in world space so adjacent stones have distinct faces.
  vec2 span=cap?vec2(.14):rail?vec2(.207,.135):
            jewel?vec2(.116,.206):vec2(.25,.099);
  vec2 sampleAt=.5+(p-.5)*span+drift+loc*.00045;
  vec2 planes=wallField(4.,sampleAt,dx*span,dy*span).rg;
  vec2 flecks=(mineral.rg-vec2(.268,.649))*.33+(planes-vec2(.268,.649))*.91;
  value+=dot(flecks,cap||rail?vec2(.32,.68):vec2(.51,.21));
  vec3 pigment=vec3(.785,1.,1.24)*value+vec3(.006,.01,.025);
  if(cap||rail){
    // Tops of the piers stop at the edge of the bevel (92.1% of the foot).
    vec2 q=cap?(p-.5)/.921+.5:p;
    vec2 nearEdge=min(q,1.-q);
    float edge=min(nearEdge.x,nearEdge.y);
    float corner=min(nearEdge.x+nearEdge.y-.074,edge);
    float chip=smoothstep(.04,.21,planes.r-.235);
    float rim=.019+.057*chip+.28*abs(flecks.y);
    float bevel=1.-smoothstep(.0,rim,corner);
    pigment*=.885;
    pigment+=vec3(.205,.198,.183)*bevel;
    pigment+=vec3(.091)*(1.-smoothstep(.0,.011,abs(corner-rim*.65)));
  }
  if(leaf){
    float shadow=wallField(3.,p-vec2(.008,.028),dx,dy).b;
    pigment*=1.-.49*shadow;
    vec3 dye=kind==${surface.emberCap}?vec3(1.,.317,.19):vec3(.79,.42,1.);
    pigment=mix(pigment,dye*(.37+cut.b*.71),smoothstep(.04,.41,cut.b));
  }
  if(frost&&(cap||rail||kind==${surface.copingLip})){
    float snow=cap?wallField(3.,(p-.5)/.921+.5,dx/.921,dy/.921).a:cut.a;
    float coat=snow*smoothstep(-.19,.18,noise2(loc*.09)+flecks.y);
    if(kind==${surface.iceCap})coat=max(coat,snow*.89);
    pigment=mix(pigment,vec3(.82,.92,1.),coat);
  }
  if(kind==${surface.icicle})pigment=vec3(.73,.92,1.)*value;
  if(jewel){
    vec3 hue=kind==${surface.emberPost}?vec3(1.,.065,.017):
             kind==${surface.violetPost}?vec3(.55,.055,1.):
             kind==${surface.icePost}?vec3(.066,.52,1.):vec3(.002,.87,.79);
    // Separate iron and gem channels preserve both the tiny studs and
    // the facets at each mip, including on the reflected jamb.
    vec2 d=(p-vec2(.5,.211))*vec2(4.14,4.92);
    float iron=1.-smoothstep(.965,1.055,abs(d.x)+abs(d.y));
    pigment=mix(pigment,vec3(.91,.97,1.)*(mineral.b+.047),iron);
    float facet=mineral.a;
    float gem=smoothstep(.05,.24,facet);
    pigment=mix(pigment,sqrt(hue)*(.14+facet*.97),gem);
    pigment+=vec3(.5)*smoothstep(.76,.985,facet);
    glow=hue*(.93+.07*sin(clock*1.46+loc.x*.051))*(.36*facet*facet+.025*exp(-dot(d,d)*.58));
  }
  // The field stores artist values. Decode once before lighting.
  return pow(clamp(pigment,0.,1.),vec3(2.2));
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
  vec2 masonryUV=(world.xy+vec2(.31,-1.)*world.z)/(unit*129.);
  vec2 wallDx=dFdx(masonryUV),wallDy=dFdy(masonryUV);
  bool lantern=kind==${surface.lamp};
  bool reef=kind==${surface.fern}||kind==${surface.flowers};
  bool shore=kind>=${surface.mapleRim}&&kind<=${surface.iceShoal};
  bool carved=kind>=${surface.tidePost}&&kind<=${surface.icePost};
  bool crown=kind>=${surface.emberCap}&&kind<=${surface.iceCap};
  bool masonry=(kind>=${surface.ashlar}&&kind<=${surface.pitTread})||kind==${surface.plinth}||carved||crown||kind==${surface.icicle};
  bool bloom=kind>=${surface.elder}&&kind<=${surface.bluefern};
  bool harbor=kind==${surface.quayCliff};
  bool sea=kind==${surface.ocean}||kind==${surface.surf};
  bool detail=kind==${surface.stairLamp}||(kind>=${surface.lava}&&kind<=${surface.southGarden});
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
        else if(cell.y>cell.x)soil*=emberTint;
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
      texel=vec4(wallPigment(uv,su,sv,loc,emission),1.);
    }
    else if(kind==${surface.stairLamp}){
      texel=wallField(5.,uv,su,sv);
      texel.rgb=pow(texel.rgb,vec3(2.2));
    }
    else if(kind==${surface.brazier}||kind==${surface.fireRelief}){
      vec4 box=panelBox();
      vec2 q=uv;
      if(kind==${surface.brazier}){
        // Curl only the fire, fading to zero before the scalloped lip.
        float plume=(1.-smoothstep(.10,.62,q.y))*(1.-smoothstep(.09,.24,abs(q.x-.52)));
        float t=clock*3.7+sign(loc.x)*1.6+loc.y*.21;
        q.x+=plume*(.052*sin(t+q.y*11.)+.021*sin(t*1.73+q.y*22.));
        q.y+=plume*.024*sin(t*1.39+q.y*8.);
      }
      texel=textureGrad(cooper,box.xy+box.zw*clamp(q,.005,.995),su*box.zw,sv*box.zw);
    }
    else if(detail){
      vec4 box=panelBox();
      vec2 q=uv;
      if(kind==${surface.smoke}){
        float rise=1.-uv.y,phase=clock*2.1+loc.y*.23;
        q.x+=rise*(.088*sin(phase+uv.y*7.)+.026*sin(phase*1.7+uv.y*16.));
        q.y+=rise*.044*sin(phase*1.32+uv.y*8.);
      }else if(kind==${surface.flame}){
        // The burner below the jewel stays seated on its stone cap.
        float tip=1.-smoothstep(.0,.51,uv.y);
        float t=clock*5.2+loc.y*.17+sign(loc.x)*1.8;
        q.x+=tip*(.107*sin(t+11.*uv.y)+.063*sin(t*1.73+19.*uv.y));
        q.y+=tip*(.042*sin(1.47*t)+.019*sin(2.4*t+9.*uv.y));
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
      vec2 span=vec2(1.,662./2048.);
      texel=textureGrad(crest,vec2(0.,1240./2048.)+uv*span,su*span,sv*span);
    }
    else if(sea){
      // Both layers use the same waterline projection. Breakers are one
      // unit above the sea, so matching their phases avoids visible seams.
      vec2 q=(loc-vec2(0.,world.z/chart.y))/vec2(236.,178.);
      vec2 velocity=vec2(.0046,-.0052)*clock;
      vec3 swell=textureGrad(ocean,q+velocity,du/203.,dv/203.).rgb;
      vec3 breakwater=textureGrad(ocean,q*1.63-velocity*.86,du/124.,dv/124.).rgb;
      texel.rgb=(swell*.83+breakwater*.39)*vec3(.33,.36,.344);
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
      vec2 falls=spray-${waterfallOffset("spray")};
      if(abs(falls.x)<55.&&abs(falls.y)<23.){
        float foam=(1.-smoothstep(.19,1.,length(falls/vec2(55.,23.))))*(swell.g+breakwater.g);
        texel.rgb+=vec3(.027,.32,.28)*foam*1.16;
      }
      if(kind==${surface.surf}){
        float foam=(1.-smoothstep(0.,.95,uv.y))*(.66+.34*sin(uv.y*13.+clock*1.4+q.x*22.));
        texel.rgb+=foam*vec3(.01,.37,.31)*(.001+.55*breakwater.g);
      }
    }else texel=textureGrad(admiralty,p,dx,dy);
  }
  float grain=dot(texel.rgb,vec3(.30,.58,.12));
  // Pixel-quad differences in the final colour change sign across some
  // edges as the camera moves. Light the world-space normal field instead.
  float relief=clamp(.27*(stone.x-stone.y),-.065,.065);
  vec3 rgb=vec3(light.x);
  float opacity=light.y;
  bool cutout=(kind>=${surface.outcrop}&&!masonry)||reef||sea||kind==${surface.barrel};
  bool blended=kind==${surface.smoke}||kind==${surface.brazier};
  if((!painted&&cutout)||(painted&&(kind==${surface.grey}||texel.a<(blended?.02:.45))))discard;
  if(coastMask){
    if(sea)discard;
    color=vec4(1.);
    return;
  }

  if(painted){
    vec3 wood=texel.rgb,alloy=metal(wood);
    vec2 zone=smoothstep(vec2(-90.),vec2(90.),loc);
    if(light.y<1.){
      rgb=vec3(0);opacity=min(.87,light.y*1.25);
    }else if(paving||kind==${surface.arena}||kind==${surface.terrace}){
      rgb=floorLight(wood,relief,stone)+emission;
      if(paving&&shoulder>1.){
        // The signed road field feathers out the mist before any tread.
        float mask=smoothstep(1.,21.,shoulder)*(1.-smoothstep(0.,7.,abs(world.z/unit)));
        float density=drift(loc,clock);
        density*=1.02+.18*noise2(loc*.41+clock*.13);
        float frost=zone.x*(1.-zone.y);
        vec3 mist=mix(vec3(.023,.126,.133),vec3(.066,.205,.207),frost);
        mist=mix(mist,vec3(.066,.024,.016),zone.y*(1.-zone.x));
        mist=mix(mist,vec3(.052,.031,.087),zone.y*zone.x);
        vec3 spark=mix(vec3(1.86,.75,.104),vec3(.04,1.57,.96),zone.x);
        float dust=motes(loc,max(length(du),length(dv))*.56);
        rgb+=mask*(density*density*(mist+rgb*.11)+spark*dust);
      }
    }
    else if(kind==${surface.outcrop}){
      vec3 cold=mix(vec3(1.2,1.15,.88),vec3(3.2,3.8,4.6),zone.x);
      vec3 dark=mix(vec3(1.32,.93,.8),vec3(1.52,1.08,1.84),zone.x);
      rgb=floorLight(wood*mix(cold,dark,zone.y),relief,stone);
    }
    else if(sea)rgb=wood;
    else if(kind==${surface.brazier}){
      float fire=smoothstep(.03,.46,wood.g-wood.r*.7);
      float flicker=.12*sin(clock*5.2+loc.y*.19+sign(loc.x));
      rgb=wood*(.9+fire*(.55+flicker));
      opacity=texel.a;
    }
    else if(kind==${surface.fireRelief})rgb=wood*vec3(.83,.86,.89);
    else if(detail){
      rgb=wood*vec3(.79,.82,.92);
      if(kind==${surface.smoke}){
        opacity=texel.a*.67*smoothstep(0.,.39,uv.y)*(.9+.1*sin(clock*1.6+loc.y*.23));
        if(abs(loc.x)<210.)rgb=rgb*1.6+vec3(.29,.32,.38);
      }else if(kind==${surface.stairLamp}){
        float wick=smoothstep(.57,.98,wood.r);
        rgb=wood*(1.+wick*(.65+.08*sin(clock*4.9+loc.x)));
      }else if(kind==${surface.flame}){
        float glow=1.-smoothstep(.46,.54,uv.y);
        float pulse=sin(clock*6.+loc.y*.17+sign(loc.x)*1.8);
        float energy=max(wood.g,wood.b);
        vec3 flame=mix(districtFire(loc),vec3(1.),smoothstep(.03,.85,wood.r));
        float gem=smoothstep(.06,.32,energy-wood.r);
        rgb=mix(wood*1.04,flame*energy*(1.16+glow*(1.3+.42*pulse)),max(glow,gem));
      }else if(kind==${surface.sconce}){
        float wick=smoothstep(.15,.55,wood.g);
        rgb=wood*(1.07+wick*2.7+.10*sin(clock*4.9+loc.x));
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
      vec3 rock=wood;
      if(kind==${surface.pitTread}){
        float t=uv.y;
        rock*=mix(.53,1.17,1.-abs(uv.x*2.-1.));
        if(abs(loc.x)<241.&&abs(loc.y)<225.){
          // The centre stairs remain flat at exactly the old height.
          rock*=mix(.68,1.06,smoothstep(.02,.58,t));
          rock*=1.-.72*smoothstep(.62,.69,t);
          rock+=vec3(.22,.24,.25)*rimLine(t-.62,.033,.036);
        }else rock+=vec3(.11,.125,.14)*smoothstep(.85,.96,t);
      }
      vec3 data=textureGrad(reliefMap,masonryUV,wallDx,wallDy).rgb;
      vec3 n=normalize(planeNormal+vec3(data.xy-.5,0.)*.35);
      if(n.y+n.z<0.)n=-n;
      float rough=clamp(.8+.19*(data.z-.6),.71,.89);
      float glint=reflection(n,normalize(vec3(-.25,-.61,.95)),rough);
      rgb=rock*(.91+.26*light.x)*clamp(1.+(data.x-data.y)*.48,.78,1.21)+vec3(.19)*glint+emission;
      // Cast a little coloured light back onto the stone supporting each fire.
      if(kind==${surface.pitCap}||crown||kind==${surface.pitRail}){
        for(int i=0;i<lightCount;i++){
          vec4 source=lamps[i];
          if(source.w>=0.||source.z<=world.z)continue;
          bool beacon=source.w< -1.;
          vec3 d=(world-source.xyz)*(-source.w-(beacon?1.:0.));
          float fall=max(0.,1.-dot(d,d));
          vec3 hue=beacon?districtFire(source.xy-chart.x):vec3(.012,.83,.72);
          rgb+=hue*fall*fall*(beacon?.26:.13)*(.94+.09*sin(clock*5.+source.y*.03));
        }
      }
    }
    else if(harbor){
      rgb=wood*vec3(.68,.74,.72);
      float spray=smoothstep(.15,.55,wood.b)*smoothstep(.04,.12,wood.g-wood.r);
      rgb+=vec3(.01,.39,.29)*spray*(.75+.25*sin(uv.y*97.-clock*4.));
    }
    else if(shore){
      float foam=smoothstep(.055,.25,wood.g-wood.r)*smoothstep(.1,.47,wood.g);
      rgb=wood*vec3(.77,.85,.96)+vec3(.008,.33,.23)*foam*(.8+.2*sin(clock*2.7+loc.x*.25+loc.y*.1));
    }
    else if(reef||kind==${surface.tuft}){
      float g=dot(wood,vec3(.31,.58,.11));
      vec3 frost=g*vec3(1.35,1.98,2.58)+wood*.15;
      vec3 autumn=g*vec3(1.11,.16,.17)+wood*.11;
      vec3 night=g*vec3(.53,.36,1.24)+vec3(.07,.01,.3)*wood.r;
      rgb=mix(mix(wood*vec3(.63,.77,.71),frost,zone.x),mix(autumn,night,zone.x),zone.y)*(.63+.45*(1.-uv.y));
    }
    else if(kind==${surface.garland}){
      vec2 pin=vec2(abs(uv.x-.5)-.255,uv.y-.76);
      float glow=max(0.,1.-length(pin*vec2(18.,5.8)));
      float jewel=smoothstep(.04,.44,wood.g-wood.r);
      rgb=wood*vec3(.94,.90,.86)+vec3(1.,.49,.07)*glow*glow*(.86+.13*sin(clock*5.+loc.x*.1));
      rgb+=vec3(.01,.52,.33)*jewel*(.82+.18*sin(2.4*clock));
    }
    else if(strand){
      rgb=wood*(bank?vec3(.62,.67,.72):vec3(.86,.91,1.));
      if(kind==${surface.spring}||kind==${surface.geode}){
        // Pick the cyan part of each cascade below the foliage.
        float water=smoothstep(.04,.31,wood.g-wood.r)*smoothstep(.025,.20,wood.b-wood.r)
                    *smoothstep(.45,.52,uv.y);
        vec2 flow=vec2(uv.x*73.,uv.y*27.-clock*4.4);
        float glint=noise2(flow)+.44*noise2(flow*2.7+clock);
        rgb+=water*vec3(.11,.9,.76)*(.53+.81*glint);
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
    if(harbor||kind==${surface.spring})weight*=1.-smoothstep(.06,.19,texel.b);
    vec3 leaves=mix(vec3(.36,.28,.96),vec3(.10,.91,1.28),smoothstep(-.35,.4,noise2(loc*.029)));
    rgb=mix(rgb,leaves*rgb.g,weight);
  }
  // The HDR resolve consumes coverage before gameplay and the HUD.
  color=painted?vec4(encodeLight(rgb),sea?0.:opacity):vec4(display(rgb),opacity);
}`;

// Keep native mip level zero on every preset. Preserve cutout alpha.
export const assets=["parquet","admiralty","lumen","cooper","routes","biomes","basalt","salon","reefs","ocean",
  "slate","reliefMap","leaves","orrery","crest","haven"];
// The gate pass reserves two combined units outside the terrain's sixteen.
export const portalAssets=["tidalArch","tidalSill"];
export const wallLayers=["blocks","crowns","carving","mineral","lantern"];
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
  // Bind the array sampler before the first untextured frame. A sampler2D
  // and a sampler2DArray cannot share the default texture unit.
  gl.uniform1i(gl.getUniformLocation(program,"routes"),assets.indexOf("routes"));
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
    const versions={cooper:7,biomes:4,routes:10,crest:3,orrery:4,haven:8,lumen:6,slate:3,reliefMap:3,leaves:4,reefs:4};
    // Fetch compressed bytes together, decode only one bitmap at a time.
    const names=[...assets,...portalAssets];
    const files=await Promise.all([...names,...wallLayers].map(async name=>{
      const file=wallLayers.includes(name)?"basalt-"+name+".png":
        name==="routes"?"routes.png":name==="reliefMap"?"relief.webp":name+".webp";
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
      const target=name==="routes"?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D;
      gl.bindTexture(target,gl.createTexture());
      if(name==="routes"){
        // Upload the PNG data without sRGB conversion, premultiplication,
        // colour compression or a reduction in source resolution.
        gl.texStorage3D(target,13,gl.RGBA8,size,size,1+wallLayers.length);
        for(let layer=0;layer<=wallLayers.length;layer++){
          if(layer>0)bitmap=await createImageBitmap(files[names.length+layer-1],
            {premultiplyAlpha:"none",colorSpaceConversion:"none"});
          if(signal.aborted){bitmap.close();return}
          if(bitmap.width!==size||bitmap.height!==size){
            bitmap.close();throw Error("Expected 4K wall field "+layer);
          }
          gl.activeTexture(gl.TEXTURE0+i);
          gl.texSubImage3D(target,0,0,0,layer,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
          bitmap.close();
        }
        gl.generateMipmap(target);
      }else if(packed){
        for(const [j,{d,start,stride}] of packed.levels.entries()){
          gl.compressedTexImage2D(gl.TEXTURE_2D,j,bptc.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT,d,d,0,
            packed.data.subarray(start,start+stride));
        }
      }else{
        gl.texStorage2D(gl.TEXTURE_2D,1+Math.log2(size),linear?gl.RGBA8:gl.SRGB8_ALPHA8,size,size);
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      if(name!=="routes")bitmap.close();
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(target,wrap,repeated.has(name)?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(af)gl.texParameterf(target,af.TEXTURE_MAX_ANISOTROPY_EXT,anisotropy);
      if(i<assets.length)gl.uniform1i(gl.getUniformLocation(program,name),i);
      gl.activeTexture(gl.TEXTURE0);
      if(gl.getError()!==gl.NO_ERROR)throw Error("GPU upload failed for "+name);
    }
  }finally{worker?.terminate();signal.onabort=null}
}
