import {cabin} from "./cabin.js";
import {deckScreens} from "./transom.js";

const seat=({x,y,w,h})=>rect([x,y,w,h]);
const rect=([x,y,w,h])=>"vec4("+[x+w/2,y+h/2,w/2,h/2].map(n=>n.toFixed(2)).join(",")+")";
const sockets=deckScreens.flatMap(({yaw,feet})=>feet.map(({x,y,turn})=>({
  x,y,glsl:"vec4("+[x,y,Math.cos(yaw+turn),Math.sin(yaw+turn)].map(n=>n.toFixed(5)).join(",")+")"
})));
const split=i=>((sockets[i].x+sockets[i+1].x)/2).toFixed(2);
// Soft feet and fabric contact at deck height, independent of the oblique
// height map. Only the aft room has a chart table.
export const upholstery=`
float falloffBox(vec2 p,vec4 footprint,float radius,float spread){
  vec2 q=abs(p-footprint.xy)-footprint.zw+radius;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
  return 1.-smoothstep(-2.,spread,d);
}
// Near-field occlusion below the iron shoes, including the lip beside
// the deck. Select the nearest of the four sockets in world space.
float socketShade(vec2 p){
  if(p.y>${(Math.max(...sockets.map(s=>s.y))+64).toFixed(2)})return 1.;
  vec4 foot=p.x<${split(1)}
    ?(p.x<${split(0)}?${sockets[0].glsl}:${sockets[1].glsl})
    :(p.x<${split(2)}?${sockets[2].glsl}:${sockets[3].glsl});
  vec2 q=mat2(foot.z,-foot.w,foot.w,foot.z)*(p-foot.xy);
  return 1.-.56*falloffBox(q,vec4(0.,2.,25.,19.),4.,18.);
}
float furnitureShade(vec2 p){
  if(p.x<1300.||p.x>3700.)return 1.;
  bool aft=p.x<2600.;
  vec4 sofa=aft?(p.x<1820.?${seat(cabin.sofas[0])}:${seat(cabin.sofas[1])}):(p.y<800.?${seat(cabin.sofas[2])}:${seat(cabin.sofas[3])});
  float ambient=falloffBox(p,sofa,17.,22.);
  vec2 offsetPos=p-vec2(16.,13.);
  float shadow=falloffBox(offsetPos,sofa,15.,32.);
  if(aft){
    vec4 table=${rect(cabin.tables[0])};
    ambient+=falloffBox(p,table,25.,20.);
    shadow+=falloffBox(offsetPos,table,24.,27.);
  }
  float shade=(1.-.56*ambient)*(1.-.43*shadow);
  if(aft&&p.y<480.){
    shade*=1.-.65*falloffBox(p,vec4(2300.,325.,121.,46.),18.,18.);
    shade*=1.-.66*(1.-smoothstep(74.,105.,length(p-vec2(2493.,354.))));
    shade*=1.-.42*falloffBox(p,vec4(1278.,317.,165.,39.),7.,38.);
  }
  return max(.17,shade);
}
`;

// The deck is one continuous surface. Select boards in world space so they
// meet across triangles, independent of camera movement and raster scale.
export const joinery=`
float timberSeed(vec2 id){
  vec3 p=fract(id.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
// Intersect the reflected eye ray with the aperture. The short reflection
// breaks along grain and bevel normals, with a wider lobe on rough boards.
vec3 tideReflection(Surface m,vec3 eye){
  vec2 local=pos.xy-vec2(2300.,320.);
  if(abs(local.x)>194.||local.y<0.||local.y>311.)return vec3(0.);
  vec3 ray=reflect(-eye,m.n);
  vec2 at=vec2(local.x,0.)+ray.xz*(local.y/max(.31,-ray.y));
  float spread=max(.0,m.rough-.33);
  float dist=length((at-vec2(0.,110.))*vec2(1.,.53));
  float arc=exp(-abs(dist-55.)/(7.+79.*spread));
  float pool=1.-smoothstep(7.,116.,dist);
  float tail=1.-smoothstep(99.,298.,local.y);
  float shine=clamp(1.94-3.1*m.rough,.04,.94);
  float swell=.85+.15*sin(.08*at.x+.065*at.y+time*gain_drift*1.74);
  return vec3(.008,.35,.36)*gain_portal*tail*swell*shine*(.61*arc+.61*pool*pool);
}
Surface planking(vec2 p){
  // The cut water and quarterdeck share a long fore-and-aft oak run.
  // Leave two perimeter courses inside each cabin for a mitred cill.
  vec2 salon=vec2(730.,476.)-abs(p-vec2(1820.,760.));
  vec2 range=vec2(830.,476.)-abs(p-vec2(3460.,760.));
  bool aft=p.x<2600.;
  vec2 room=aft?salon:range;
  float edge=min(room.x,room.y);
  bool parquet=aft&&edge>35.;
  bool drill=!aft&&edge>35.;
  bool trim=edge>=0.&&edge<=35.;
  vec2 size=vec2(472.,48.),u=vec2(1.,0.),v=vec2(0.,1.);
  vec2 id,local;
  if(parquet){
    // Split each eight-cell diagonal into two interlocked four-cell
    // battens. Both orientations hash the origin, not individual cells.
    float unit=36.;
    vec2 h=vec2(.70710678),k=vec2(-h.x,h.y);
    vec2 q=vec2(dot(p,h),dot(p,k))/unit;
    vec2 cell=floor(q);
    float s=mod(cell.x+cell.y,8.);
    bool vertical=s>=4.;
    u=vertical?k:h;
    v=vertical?h:k;
    vec2 off=vertical?vec2(0.,s-4.):vec2(s,0.);
    id=cell-off;
    size=vec2(4.,1.)*unit;
    local=(vertical?(fract(q)+off).yx:fract(q)+off)*unit;
  }else{
    if(drill){u=vec2(0.,1.);v=vec2(1.,0.);size=vec2(339.,42.);}
    if(trim){
      if(room.x<room.y){u=vec2(0.,1.);v=vec2(1.,0.);}
      size=vec2(420.,35.);
    }
    vec2 q=vec2(dot(p,u),trim?edge:dot(p,v));
    q.x+=size.x*timberSeed(vec2(floor(q.y/size.y),66.));
    id=floor(q/size);
    local=mod(q,size);
  }
  float seed=timberSeed(id+17.6),tone=timberSeed(id-3.1);
  // Actual painted row boundaries in the source. Keep a gutter for mips.
  const float cut[13]=float[13](0.,115.,228.,341.,446.,550.,653.,748.,845.,940.,1043.,1141.,1254.);
  int j=min(int(seed*12.),11);
  vec2 span=vec2(parquet?.43:.83,(cut[j+1]-cut[j]-14.)/1254.);
  vec2 mirror=step(vec2(.5),fract(vec2(seed,tone)*22.73))*2.-1.;
  vec2 at=vec2(.05+(.9-span.x)*tone,(cut[j]+7.)/1254.)+span*(.5+mirror*(local/size-.5));
  vec2 scale=span*mirror/size;
  vec2 dx=vec2(u.x,v.x)*scale*dFdx(p.x),dy=vec2(u.y,v.y)*scale*dFdy(p.y);
  // Match the footprint of the painted board, even across a mitre. The
  // derivative of the final pixel colour would turn a seam into a ridge.
  dx*=.84;dy*=.84;
  vec3 grain=textureGrad(cabinArt,vec3(at,0.),dx,dy).rgb;
  const vec3 lum=vec3(.34,.53,.13);
  float l=dot(grain,lum);
  vec3 stain=parquet?vec3(.94,.78,.62):drill?vec3(.66,.65,.64):vec3(.73,.65,.56);
  vec3 color=mix(grain,vec3(l),drill?.42:.2)*stain*(.72+.57*tone);
  vec2 d=min(local,size-local);
  float joint=min(d.x,d.y),w=parquet?.48:.93;
  float cavity=smoothstep(.04,w+1.,joint);
  vec2 slope=sign(.5*size-local)*(1.-smoothstep(vec2(.2),vec2(w+2.),d));
  float wear=smoothstep(w,1.9+w,joint)*(1.-smoothstep(w+1.9,w+4.,joint));
  float pore=sqrt(max(0.,l));
  vec2 relief=vec2(dFdx(pore),-dFdy(pore));
  if(loungeQuality>=2){
    vec2 sampleStep=scale*vec2(1.38,.91);
    float along=dot(textureGrad(cabinArt,vec3(at+vec2(sampleStep.x,0.),0.),dx,dy).rgb,lum);
    float across=dot(textureGrad(cabinArt,vec3(at+vec2(0.,sampleStep.y),0.),dx,dy).rgb,lum);
    vec2 grad=sqrt(max(vec2(0.),vec2(along,across)))-pore;
    relief=u*grad.x*.46+v*grad.y*1.24;
  }
  vec2 bevel=(slope.x*u+slope.y*v)*.30+clamp(relief,vec2(-.12),vec2(.12));
  bevel+=v*(tone-.5)*.046;
  color*=mix(.93,1.08,smoothstep(.04,.25,pore));
  float nail=parquet||trim?0.:1.-smoothstep(1.35,2.4,length(d-vec2(9.,8.)));
  color*=mix(.12,1.,cavity)*(.88+.12*smoothstep(0.,5.,joint))*(1.+wear*.31);
  color=mix(color,vec3(.032,.023,.016),nail);
  float metal=.71*nail;
  if(trim){
    float gold=1.-smoothstep(.64,1.72,abs(abs(edge-17.5)-11.));
    color=mix(color*vec3(.44,.38,.32),vec3(.61,.32,.086),gold);
    metal=gold*.77;
  }
  float rough=clamp((parquet?.487:drill?.68:.625)+.108*(seed-.5)-.23*pore-.19*metal,.32,.85);
  return Surface(color,normalize(vec3(-bevel,1.)),rough,metal,.65+.35*cavity);
}
`;

// Campaign's crossing swells and lace foam, sampled in projected world space.
// The mesh supplies arc length in window pitches and distance to the waterline.
export const wake=`
vec3 hullWater(vec2 bed,float d,float bay){
  vec2 q=bed/4.45;
  float t=time*gain_drift;
  vec2 flow=vec2(1.03,-.28)*t;
  vec2 shear=vec2(1.7*sin(q.y*.11+t*.33),.82*sin(q.x*.096+t*.27));
  vec2 st=(q+flow+shear)/vec2(158.,96.);
  // The atlas is sRGB. Recover the painted mask from its linear sample.
  float wind=sqrt(texture(cabinArt,vec3(st,3.)).r);
  vec2 offset=vec2(wind-.38,sin(q.x*.37-q.y*.19+t*.44)*.17);
  float waves=sqrt(texture(cabinArt,vec3(st+.012*offset,3.)).r);
  float chop=sqrt(texture(cabinArt,vec3((q-flow*.77+offset-shear)/vec2(-81.,57.),3.)).r);
  float peak=.71*waves+.48*chop;
  float facet=smoothstep(.35,.8,peak);
  vec3 sea=mix(vec3(.0003,.0036,.0054),vec3(.0006,.012,.017),smoothstep(.12,.48,peak));
  sea+=vec3(.003,.084,.093)*peak*peak;
  float surge=sin(t*1.14+q.x*.26+q.y*.31+1.9*peak);
  float depth=d/4.45+1.1*surge-6.*(peak-.26);
  float shoal=1.-smoothstep(-2.,30.,depth);
  float shadow=exp(-d*.006)*(.77+.21*sin(.005*bed.x));
  sea*=1.-shadow*.72;
  if(d<360.){
    vec2 eddy=offset*1.4+.66*shear;
    float laceMask=sqrt(texture(cabinArt,vec3((q-flow*.59+eddy)/vec2(52.,39.),3.)).g);
    float backwash=sqrt(texture(cabinArt,vec3((q+flow*1.13-eddy)/vec2(-71.,52.),3.)).g);
    float crest=1.-smoothstep(.15,2.25,abs(depth-1.42-.86*surge+.85*(laceMask-.45)));
    float inner=1.-smoothstep(.3,10.8,depth);
    float web=smoothstep(.22,.74,laceMask+.39*backwash);
    float wash=smoothstep(.28,.78,backwash+.57*peak);
    float foam=crest*(.21+.53*web)+inner*web*.49+wash*shoal*peak*.43;
    sea+=vec3(.0005,.013,.015)*shoal*(.26+2.42*peak);
    sea+=vec3(.003,.048,.056)*inner*(.65+.37*surge+.72*web);
    sea=mix(sea,vec3(.13,.49,.5),min(.93,foam*(.25+foam)));
    // A series of broken highlights, aligned to the real lantern positions
    // and repeated cabin windows, with a coherent horizontal ripple.
    float ripple=sin(q.y*1.14+wind*12.+t*1.72+q.x*.12);
    float drift=(ripple*.34+peak-.34)*.13;
    float glint=exp(-abs(fract(bay+drift)-.5)*22.)*smoothstep(600.,1150.,bed.y)
      *(1.-smoothstep(4.85,5.,abs(bay)))*exp(-d*.009);
    vec2 rail=vec2(pos.x,mix(bed.y,pos.y,smoothstep(0.,900.,bed.y)));
    uvec4 nearLights=texelFetch(cells,clamp(ivec2((rail+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
    for(int j=0;j<4;j++){
      int i=int(nearLights[j])-1;if(i<0)break;
      vec2 delta=rail-lights[i].xy;
      glint+=lights[i].w*exp(-abs(delta.x+370.*drift)*.039-abs(delta.y)*.007);
    }
    sea+=vec3(1.,.452,.092)*glint*(.018+1.37*facet*facet+.16*wash)* (1.-smoothstep(170.,359.,d));
    sea+=vec3(.15,.55,.47)*smoothstep(.79,.98,laceMask)*shoal*facet;
    // Spray catches brief pinpricks of light as the crest breaks.
    vec2 fleck=q*vec2(.31,.43)+vec2(.18,-.44)*t;
    float spark=1.-smoothstep(.025,.19,length(fract(fleck)-.5));
    sea+=vec3(.42,.91,.85)*spark*smoothstep(.57,.84,laceMask)*shoal*wash;
  }
  return sea;
}
`;
