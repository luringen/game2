import {worldHeader} from "./quay-shaders.js";
import {shipEffects} from "./lounge-shaders.js";
import {pbr} from "./pbr-shading.js";

// The warm sky and reflected sea are continuous fields over the whole hull.
const shipLight=`
float coastal(vec2 p){
  vec2 edge=abs(p-vec2(2800.,670.));
  return max(smoothstep(740.,1140.,edge.y),.85*smoothstep(2030.,2750.,edge.x));
}
float roomAO(vec2 p){
  vec2 st=(p-extent.xy)/extent.zw*.5+.5;
  // High rigging and the tip of the bowsprit project beyond the baked
  // deck map. Fade contact off before UV wrap repeats the opposite rail.
  float edge=max(abs(st.x-.5),abs(st.y-.5));
  float contact=min(textureLod(shipLight,st,.16).r,textureLod(shipLight,st,1.3).r);
  return mix(contact,1.,smoothstep(.489,.499,edge));
}
vec3 accents(Surface m,vec3 eye){
  vec3 heat=vec3(1278.,359.,79.)-pos,gate=vec3(2301.,345.,106.)-pos;
  float hearth=1.+.037*sin(time*6.)+.04*sin(time*9.3);
  vec3 warm=vec3(1.,.265,.051)*hearth*pow(max(0.,1.-length(heat)/375.),3.);
  vec3 cool=vec3(.008,.71,.83)*pow(max(0.,1.-length(gate)/342.),3.);
  return direct(m,eye,normalize(heat),warm*4.4)+direct(m,eye,normalize(gate),cool*4.6)
    +m.color*(warm+cool)*.23*(1.-m.metal);
}
vec3 sunDir(){return normalize(vec3(-.73,-.48,1.));}
`;

// One submission for the continuous hull fan. The 2K tile's native scale
// and derivative footprint are fixed in the world, even across doorways.
export const teakFragment=worldHeader+pbr+shipLight+`
uniform highp sampler2DArray colors,properties,orm;
void main(){
  vec2 p=pos.xy;
  vec3 uvw=vec3(p/vec2(932.,819.),0.);
  // Hardware converts SRGB8 to linear exactly once. Both data arrays use RGBA8.
  // Keep the 2K grain legible after the world canvas is resampled by the HUD.
  vec2 du=dFdx(uvw.xy)*.68,dv=dFdy(uvw.xy)*.68;
  vec3 albedo=textureGrad(colors,uvw,du,dv).rgb;
  vec3 packedData=textureGrad(orm,uvw,du,dv).rgb;
  // U runs along world X, image rows run down world Y. The authored OpenGL
  // normal's positive bitangent therefore points towards negative world Y.
  const mat3 tbn=mat3(1.,0.,0., 0.,-1.,0., 0.,0.,1.);
  vec3 normal=normalize(tbn*(2.*textureGrad(properties,uvw,du,dv).rgb-1.));
  Surface m=Surface(albedo,normal,max(.085,packedData.g),packedData.b,packedData.r);
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec2 st=(p-extent.xy)/extent.zw*.5+.5;

  float occlusion=roomAO(p),ao=m.ao*occlusion;
  float sun=mix(textureLod(shipLight,st,1.4).g,textureLod(shipLight,st,5.).g,.70);
  float water=max(coastal(p),.82*exp(-pow(abs(p.x-4230.)/503.,2.)));
  vec2 aperture=(p-vec2(2718.,337.))/vec2(219.,213.);
  aperture.x-=.50*aperture.y;
  vec2 window2=(p-vec2(1330.,421.))/vec2(260.,340.);
  float window=exp(-dot(aperture,aperture))+.51*exp(-dot(window2,window2));
  vec3 skylight=mix(vec3(.156,.109,.081),vec3(.14,.43,.57),water);
  vec3 light=indirect(m,eye)*ao*skylight;
  light+=direct(m,eye,sunDir(),vec3(.26,.19,.15)*(1.-.67*water))*sun;
  vec3 opening=normalize(vec3(-.14,-1.,.83));
  vec3 bounce=vec3(.66,.44,.31)*(1.-.70*water)+vec3(.52,.22,.06)*window;
  light+=direct(m,eye,opening,bounce)*occlusion;
  vec3 sideLight=normalize(vec3(-.32,-.95,.042+.024*window));
  vec3 rimLight=mix(vec3(6.6,3.71,2.12),vec3(1.7,1.85,2.32),water);
  light+=direct(m,eye,sideLight,rimLight+vec3(20.2,9.95,3.8)*window)*occlusion;
  light+=nearby(m,eye,ao,1.95)+accents(m,eye)+shotLight(m,eye,p);
  outColor=finishPBR(light);
}`;

const solids=`
uniform highp sampler2DArray albedoMaps,surfaceMaps;
uniform int style,axis;
uniform vec3 tint;
uniform vec2 tile;
uniform vec4 factors;
uniform bvec4 channels;
uniform bool mapped;
vec3 normalFromUV(vec3 n,vec2 coord,vec2 slope){
  vec3 dx=dFdx(pos),dy=dFdy(pos);
  vec2 a=dFdx(coord),b=dFdy(coord);
  float signUV=sign(a.x*b.y-b.x*a.y);
  vec3 t=signUV*(dx*b.y-dy*a.y);
  t-=n*dot(n,t);
  if(dot(t,t)<1.e-12)return n;
  t=normalize(t);
  vec3 bitan=cross(n,t);
  bitan*=sign(dot(bitan,signUV*(dy*a.x-dx*b.x)));
  return normalize(t*slope.x+bitan*slope.y+n*sqrt(max(.001,1.-dot(slope,slope))));
}

vec2 coordinates(vec3 n){
  if(axis==4)return uv;
  vec3 a=abs(n);
  bool top=a.z>=max(a.x,a.y);
  vec2 plane=top?pos.xy:(a.x>a.y?pos.yz:pos.xz);
  if((axis==3&&!top)||(axis==2&&top))plane=plane.yx;
  return plane/tile;
}

// World-oriented grain and material response until authored sets are present.
// Band-limit fine detail as the projected footprint grows.
Surface surface(vec3 n){
  vec2 st=coordinates(n);
  vec3 paint=decodeSRGB(base);
  vec3 color=tint.r<0.?paint:tint;
  Surface m=Surface(color,n,factors.x,factors.y,1.);
  float grain=lace(st*vec2(171.,147.))-.5;
  vec2 slope=vec2(0.);
  if(style==1){
    vec2 fiber=st*vec2(4.,24.);
    float warp=lace(fiber*vec2(.45,.32))+.15*lace(fiber*.91);
    fiber.y+=2.6*warp+.11*sin(5.*fiber.x);
    float fine=lace(fiber*vec2(4.,2.8))-.5;
    float veins=sin(fiber.y*3.6+1.6*fine);
    float band=lace(fiber*vec2(.41,.44))-.5;
    float line=1.-.15*pow(.5+.5*veins,4.);
    m.color*=line*(.74+.92*base.r)*max(.36,1.+.52*band+.56*fine+.21*grain);
    slope=vec2(.036*grain,.055*veins+.125*fine+.075*grain);
    m.rough+=.09*fine-.045*veins;
  }else if(style==2||style==13){
    float wear=lace(st*3.4),etch=lace(st*vec2(11.,155.))-.5;
    m.color*=.70+.49*base.r+.21*grain;
    m.rough+=.12*grain+.08*etch;
    slope=vec2(etch,grain)*.079;
    if(style==13){
      float oxide=smoothstep(.57,.84,wear+.18*grain);
      m.color=mix(paint*1.36,vec3(.026,.11,.095),.51*oxide);
      m.rough+=.16*oxide;
    }
  }else if(style==3){
    float strand=sin(pos.x*1.38+pos.y*.95+pos.z*.76);
    m.color*=.89+.31*strand+.19*grain;
    slope=vec2(.13*strand,.25*grain);
  }else if(kind>=25&&kind<=27){
    // The last strip of the lounge atlas stores sail embroidery. Read the
    // green channel as a yarn mask, independent of the colour of the cloth.
    vec2 art=kind==25?vec2(12.,1840.)+uv*vec2(1188.,192.):
      vec2(12.,1840.)+vec2(min(310.,uv.x*420.),uv.y*192.);
    float gold=texture(inlayAtlas,art/2048.).g;
    if(kind==26)gold=.27*smoothstep(.964,.986,uv.y);
    if(kind==27)gold*=1.-smoothstep(.48,.71,uv.x);
    vec2 stitch=vec2(uv.x*(kind==25?14.:5.),uv.y);
    float seam=1.-smoothstep(.0,.024+fwidth(stitch.x),abs(fract(stitch.x+.5)-.5));
    float fold=sin(uv.x*38.+4.*uv.y+1.6*grain)*.035+grain*.19;
    float dye=lace(stitch*vec2(2.,7.))*.19+lace(stitch*vec2(16.,62.))*.14;
    m.color=mix(vec3(.152,.014,.021)*(.84+dye+fold),vec3(.77,.347,.081),gold);
    float lap=uv.x*52.+sin(uv.y*4.+2.*uv.x)*2.1;
    float crease=sin(lap+sin(uv.x*15.+uv.y*3.))*.075+.043*cos(lap*2.7);
    m.color*=(.96-.19*seam+crease+.085*grain)*(.69+.31*smoothstep(0.,.26,uv.y));
    m.rough=.87-.36*gold;
    m.metal=.24*gold;
    slope=vec2(grain*.085+.05*seam,fold*.5);
  }else if(style==4){
    vec2 atlas=(vec2(1901.,1.)+uv*vec2(146.,346.))/2048.;
    vec3 dye=decodeSRGB(texture(inlayAtlas,atlas).rgb);
    m.color=dye*vec3(1.47,.65,.53)*(.93+.15*grain);
    m.metal=.44*smoothstep(.13,.5,dye.r);
    m.rough-=.3*m.metal;
  }else if(style==5||style==11){
    vec3 pattern=decodeSRGB(texture(inlayAtlas,uv).rgb);
    float gilt=smoothstep(.14,.56,pattern.r);
    m.color=pattern*(style==11?1.22:1.04)*(.96+.15*grain);
    m.metal=.64*gilt;
    m.rough-=.34*gilt;
    slope=.065*vec2(grain,lace(pos.xy*.31)-.5);
  }else if(style==6){
    m.color=paint*(1.05+.28*grain);
    slope=.075*vec2(grain,lace(pos.xz*.42)-.5);
  }else if(style==10){
    m.color*=vec3(.73,1.26,1.14)*(1.08+.36*grain);
    m.rough+=.16*grain;
    slope=.13*vec2(grain,lace(st*96.)-.5);
  }else if(style==12){
    float fleck=lace(st*13.);
    m.color=paint*(.76+.56*fleck+.43*grain);
    slope=vec2(.23*grain,.16*(fleck-.5));
  }
  if(mapped){
    vec4 c=texture(albedoMaps,vec3(st,0.)),d=texture(surfaceMaps,vec3(st,0.));
    if(channels.x)m.color=c.rgb;
    if(channels.y)slope=d.xy*2.-1.;
    if(channels.z)m.rough=d.z;
    if(channels.w)m.metal=d.w;
    m.ao=c.a;
  }
  // Imported glTF UVs use the mesh bitangent. World texture rows run down.
  if(kind<32)slope.y=-slope.y;
  m.n=normalFromUV(n,st,slope*factors.z);
  m.rough=clamp(m.rough,.12,1.);
  return m;
}
vec3 emission(Surface m,vec3 eye){
  if(kind>=32&&factors.w>0.){
    // Only the two eye inlays in the figurehead's albedo are cyan.
    float eyes=smoothstep(.018,.28,min(m.color.g,m.color.b)-m.color.r);
    return factors.w*eyes*vec3(.008,1.,.86);
  }
  float pulse=.95+.05*sin(time*5.2+pos.x*.035);
  if(style==7){
    if(pos.z<-83.){
      // Warm cabin light behind the grille, darker under the upper lip.
      float pane=1.-smoothstep(.05,1.,length(vec2(uv.x/57.,(pos.z+266.)/70.)));
      float cabin=.81+.19*sin(pos.x*.008+pos.y*.014);
      return factors.w*vec3(1.,.29,.004)*(.47+8.2*pane*pane)*cabin*pulse;
    }
    float face=abs(dot(m.n,eye));
    return factors.w*vec3(1.,.40,.061)*pulse*(.58+1.3*face*face);
  }
  if(style==8)return factors.w*m.color*pulse*(.66+.86*abs(dot(eye,m.n)));
  if(style==9)return factors.w*m.color;
  if(style==14){
    float rim=pow(max(0.,1.-abs(dot(m.n,eye))),2.);
    return factors.w*(m.color*(.58+.81*rim)+.24*abs(m.n.z))*(.84+.16*sin(2.4*time));
  }
  if(style==11&&distance(pos.xy,vec2(1820.,720.))<68.)
    return m.color*(.64+.1*sin(time*1.7+pos.x*.06));
  return vec3(0.);
}
`;
export const shipFragment=worldHeader+pbr+shipLight+shipEffects+solids+`
void main(){
  // Self-lit displays and volumetric effects supply their own radiance.
  if(style==15){
    vec3 content=kind==24?broadcast():kind==11?panes():kind==14?whirl():embers();
    outColor=vec4(display(decodeSRGB(max(content,vec3(0.)))*factors.w*exposure),1.);
    return;
  }
  vec2 p=pos.xy-vec2(0.,rise*pos.z);
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 n=dot(N,N)>.01?normalize(N):vec3(0.,0.,1.);
  if(dot(n,eye)<0.)n=-n;
  Surface m=surface(n);
  float contact=roomAO(p),ao=m.ao*contact;
  vec3 light=indirect(m,eye)*ao*mix(vec3(.51,.42,.34),vec3(.33,.51,.63),coastal(p));
  vec3 key=direct(m,eye,sunDir(),vec3(1.71,1.43,1.14));
  light+=key*(.26+.74*shade(pos));
  light+=direct(m,eye,normalize(vec3(-.71,.75,.49)),vec3(1.15,.85,.58))*contact;
  light+=direct(m,eye,normalize(vec3(.28,.65,-.69)),vec3(.37,.23,.145))*ao;
  light+=nearby(m,eye,ao,.58)+accents(m,eye)+shotLight(m,eye,p);
  // Soft reflection from the overhead opening on bevelled metal edges.
  if(m.metal>.3)light+=direct(m,eye,normalize(vec3(.26,-.77,1.)),vec3(.49,.39,.24))*m.metal*contact;
  if(kind>=25&&kind<=27){
    // Thin cloth transmits the afternoon light from the back.
    light+=m.color*(.105+.23*max(0.,dot(-n,sunDir())));
  }
  if(pos.z<-83.&&kind<32){
    light*=mix(vec3(.23,.39,.45),vec3(1.),smoothstep(-620.,-304.,pos.z));
    light*=.35+.65*smoothstep(83.,183.,-pos.z);
    if(kind==4)light=light*1.35+m.color*.63;
    if(kind==2){
      light*=mix(vec3(.52,.54,.56),vec3(.74,.78,.85),step(.3,base.r));
    }
    if(kind==2&&abs(N.z)<.45&&abs(uv.x)<5.){
      vec2 offset=vec2((fract(uv.x)-.5)*400.,pos.z+255.);
      light+=m.color*vec3(2.4,.91,.15)*exp(-dot(offset,offset)/8200.);
    }
  }
  if(style==5)light*=mix(vec3(.53,.71,.87),vec3(1.),smoothstep(.007,.065,m.color.g));
  outColor=finishPBR(light+emission(m,eye));
}`;

// Waves advect in world space. Shore distance affects foam and absorption,
// while the shared probe and roughness determine the reflected sky.
export const seaFragment=worldHeader+pbr+shipEffects+`
uniform vec3 tint;
uniform vec4 factors;
void main(){
  vec2 p=pos.xy;
  float t=time;
  vec2 q=p*vec2(.005,.010);
  vec2 a=textureLod(slate,q*.42+vec2(.017,-.027)*t,.65).rg-.5;
  float swell=sin(q.x*4.+q.y*.94+t*1.26)+.57*sin(6.*q.y-q.x*2.7-t*1.34);
  vec2 v=q+vec2(.12*swell,.49*a.x+.054*swell);
  vec2 b=textureLod(slate,v*vec2(.69,1.22)-vec2(.031,.084)*t,.6).gb-.5;
  float ripples=sin(v.y*19.+v.x*4.2+t*2.6+7.*b.x+2.*a.y);
  float veil=lace(.74*v-vec2(.044*t,0.));
  float chop=lace(v*vec2(4.,8.)+vec2(.11,-.37)*t);
  float facet=.38*a.y+.62*b.x+.34*b.y+.17*chop+.06*ripples;
  float light=smoothstep(.22,.62,facet+.049*swell);

  float d=max(0.,uv.y);
  vec3 n=normalize(vec3(a.x*.56+b.y*.26,.70*facet+.15*ripples,1.));
  vec3 eye=normalize(vec3(0.,rise,1.));
  float clarity=clamp(.19+.41*veil+.1*swell+.32*a.x+.63*facet,.01,1.);
  vec3 deep=vec3(.001,.008,.019);
  vec3 water=mix(deep,tint,clarity*clarity);
  float curl=lace(v*vec2(2.4,5.6)+b*.41-vec2(.09,.34)*t);
  float caustic=pow(max(0.,1.-abs(curl+.07*ripples-.64)*4.7),5.);

  water+=vec3(.022,.116,.122)*caustic*smoothstep(.35,.8,veil)*(.24+.78*chop);
  water*=.46+.54*smoothstep(-5.,90.,d);
  float wash=d+7.*swell+32.*b.y+18.*a.x+7.*ripples;
  float surge=.48+.42*sin(.022*p.x-.017*p.y+t*1.6)+.28*chop;
  float roll=exp(-abs(wash-19.-16.*surge)*.067);
  float bubbles=smoothstep(.41,.82,chop+.57*b.y+.13*ripples);

  float foam=clamp(roll*(.15+.93*bubbles)*(.41+.73*surge)
    +smoothstep(.76,.98,chop)*exp(-d*.014)+.65*exp(-abs(wash-5.)*.17),0.,1.);
  Surface m=Surface(water,n,clamp(factors.x+.16*facet,.16,.63),0.,1.);
  vec3 sea=water+indirect(m,eye)*vec3(.073,.29,.41);
  sea+=direct(m,eye,normalize(vec3(-.14,-1.,.51)),vec3(.38,.76,.9))*(.23+light);
  sea+=vec3(.005,.066,.059)*exp(-d*.011)*(.4+veil);
  sea=mix(sea,vec3(.47,.86,.92),foam);
  if(d<330.){
    // The portholes share their arc-length phase with the water mesh.
    float bay=uv.x+.077*b.x+.031*ripples+.015*swell;
    float glint=exp(-abs(fract(bay)-.5)*16.-d*.008);
    sea*=.65+.35*smoothstep(0.,92.,d);
    sea+=vec3(.34,.61,.66)*exp(-abs(wash-8.)*.061)*(.2+bubbles);
    sea+=vec3(1.,.43,.094)*glint*(.19+4.6*light+.57*bubbles)*smoothstep(600.,1150.,pos.y)*(1.-smoothstep(4.85,5.,abs(uv.x)));
    uvec4 nearLights=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
    for(int j=0;j<4;j++){
      int i=int(nearLights[j])-1;if(i<0)break;
      vec2 delta=p-lights[i].xy;
      float w=exp(-abs(delta.x+24.*b.x+7.*ripples)*.035-abs(delta.y)*.008);
      sea+=vec3(1.,.51,.15)*lights[i].w*w*(.054+.7*light+.17*bubbles);
    }
  }

  outColor=finishPBR(sea);
}`;
