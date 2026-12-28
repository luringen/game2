import {worldHeader} from "./quay-shaders.js";
import {shipEffects,surfaceNoise} from "./lounge-shaders.js";
import {joinery,wake,upholstery} from "./lounge-finish.js";
import {pbr} from "./pbr-shading.js";

import {nightLights,conductor} from "./ship-radiance.js";
export const contactLight=`
uniform int loungeQuality;
float roomAO(vec2 p){
  vec2 st=(p-extent.xy)/extent.zw*.5+.5;
  // High rigging and the tip of the bowsprit project beyond the baked
  // deck map. Fade contact off before UV wrap repeats the opposite rail.
  float edge=max(abs(st.x-.5),abs(st.y-.5));
  float contact=min(textureLod(shipLight,st,.16).r,textureLod(shipLight,st,1.3).r);
  if(loungeQuality>=2){
    float wide=textureLod(shipLight,st,2.7).r;
    contact*=mix(.67,1.,wide);
  }
  return mix(contact,1.,smoothstep(.489,.499,edge));
}
`;
const shipLight=contactLight+nightLights+upholstery;

// One submission for the continuous hull fan. The 2K tile's native scale
// and derivative footprint are fixed in the world, even across doorways.
export const teakFragment=worldHeader+pbr+shipLight+joinery+`
uniform highp sampler2DArray colors,properties,orm;
uniform vec4 lid;
Surface teak(vec2 p){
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
  return Surface(albedo,normal,max(.085,packedData.g),packedData.b,packedData.r);
}
void main(){
  vec2 p=pos.xy;
  Surface m;
  if(refit)m=planking(p);
  else m=teak(p);
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec2 st=(p-extent.xy)/extent.zw*.5+.5;

  float occlusion=roomAO(p),ao=m.ao*occlusion;
  float sun=mix(textureLod(shipLight,st,1.4).g,textureLod(shipLight,st,4.4).g,.64);
  // Soft projection of the moving lid, from its hinge to the front edge.
  if(p.x<850.&&abs(p.y-vaultCenter.y)<240.){
    vec2 delta=mat2(lid.z,-lid.w,lid.w,lid.z)*vec2(116.,39.);
    vec2 start=vec2(lid.x,vaultCenter.y)+lid.y*vec2(.73,.48);
    vec2 span=vec2(delta.x,0.)+delta.y*vec2(.73,.48);
    vec2 q=p-start;
    q.y-=span.y*clamp(q.x/span.x,0.,1.);
    vec2 d=abs(q-vec2(.5*span.x,0.))-vec2(.5*span.x,91.);
    float shade=1.-smoothstep(0.,32.,length(max(d,vec2(0.))));
    ao*=1.-.33*shade;
    sun*=1.-.87*shade;
  }
  if(refit){
    // Broad occlusion layer beneath the close contact map. Both are
    // static and reuse the shadow bake, including the moving chest lid.
    float broad=textureLod(shipLight,st,3.45).r;
    float weight=occlusion*mix(.55,1.,broad)*mix(.49,1.,sun);
    vec3 fill=indirect(m,eye)*ao*vec3(.29,.418,.32);
    fill+=direct(m,eye,sunDir(),vec3(.46,.51,.51)*gain_moon)*(.24+.76*sun);
    fill+=direct(m,eye,normalize(vec3(-.2,-.91,.24)),vec3(.2,.41,.39))*occlusion;
    fill+=accents(m,eye)*mix(.15,1.,ao);
    fill*=mix(.45,1.,weight);
    fill+=nearby(m,eye,ao,2.77)*mix(.52,1.,occlusion)+shotLight(m,eye,p);
    fill+=tideReflection(m,eye)*ao;
    fill*=furnitureShade(p)*socketShade(p);
    outColor=finishPBR(fill+cabinAir(p));
    return;
  }
  vec3 albedo=m.color,normal=m.n;
  // Moonlit grain and clearcoat retain the authored microstructure. Use
  // the full warm albedo under firelight and cooler diffuse at night.
  m.color=mix(albedo,vec3(dot(albedo,vec3(.31,.53,.16))),loungeQuality>=2?.51:.68);
  if(loungeQuality>=2){
    // Cool the lacquer away from the lamps. Grain remains warm where
    // the lantern pass below restores the original linear wood colour.
    m.color*=vec3(.72,.85,1.08)*mix(.87,1.06,m.ao);
    m.n=normalize(normal*vec3(1.19,1.19,1.));
    m.rough=clamp(m.rough+.048,.22,.93);
  }
  vec3 light=indirect(m,eye)*ao*vec3(.29,.375,.595);
  light+=direct(m,eye,sunDir(),vec3(.218,.18,.39)*gain_moon)*(.39+.61*sun);
  vec3 grazing=normalize(vec3(-.25,-.94,.085));
  light+=direct(m,eye,grazing,vec3(.49,.54,.99)*gain_moon)*occlusion;
  light+=accents(m,eye)*mix(.23,1.,ao);
  m.color=albedo;
  light+=nearby(m,eye,ao,2.65)+shotLight(m,eye,p);
  outColor=finishPBR(light+cabinAir(p));
}`;

const solids=`
uniform highp sampler2DArray albedoMaps,surfaceMaps;
uniform int style,axis;
uniform vec3 tint;
uniform vec3 selfLit;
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
  if(refit&&style==1){
    // Reflect alternate runs to hide the longitudinal join at beam ends.
    vec2 g=st*vec2(.73,.251);
    vec2 q=.012+.976*(1.-abs(mod(g,2.)-1.));
    vec3 oak=texture(cabinArt,vec3(q,0.)).rgb;
    float l=sqrt(dot(oak,vec3(.38,.48,.14)));
    m.color=mix(color,oak,.63)*vec3(1.,.85,.72)*(.39+1.07*base.r)*(.56+1.39*l);
    slope=clamp(vec2(dFdx(l),dFdy(l))*.84,vec2(-.14),vec2(.14));
    m.rough=clamp(.65-.24*l+.07*grain,.32,.78);
  }else if(style==1){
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
    if(refit&&pos.z<3.&&kind==1){
      m.color=mix(m.color,paint,.56)*.78;
      m.rough=.52;
    }
    if(refit&&style==2){
      // Preserve the artist's dark bronze, pale gold and blackened iron
      // within a single batched material. Brushed edges stay smoother.
      float gilt=smoothstep(.1,.45,base.r-base.b);
      float polish=smoothstep(.48,.92,base.r);
      m.color=mix(m.color,paint,.47)*mix(vec3(.74,.81,.87),vec3(1.02,1.02,.92),gilt);
      m.color*=.8+.26*wear;
      m.rough=clamp(.51-.18*polish+.07*grain+.084*etch,.32,.6);
      slope*=.72;
    }
    if(refit&&m.color.r>1.3*m.color.g){
      float tarnish=smoothstep(.57,.84,wear+.18*grain);
      m.color=mix(m.color*vec3(1.08,1.04,.84),vec3(.04,.068,.054),.41*tarnish);
      m.rough=clamp(m.rough+.12*tarnish,.27,.68);
    }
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
    m.color=mix((refit?vec3(.006,.068,.054):hue_burgundy)*(.72+dye+fold),hue_gold*2.35,gold);
    if(refit){
      // Embroider a carved wave border on the moving lower hem.
      vec2 thread=vec2(uv.x*(kind==25?6.:1.),(uv.y-.843)*7.);
      vec2 at=vec2(.01+.98*fract(thread.x),.267+.21*clamp(thread.y,0.,1.));
      vec3 edge=texture(cabinArt,vec3(at,2.)).rgb;
      float band=smoothstep(.0,.08,thread.y)*(1.-smoothstep(.92,1.,thread.y));
      m.color=mix(m.color,edge*.81,band*.85*(1.-gold));
      float ridge=sin(uv.x*54.+sin(uv.y*5.)*1.6)+.61*sin(uv.x*94.-uv.y*3.);
      m.color*=.83+.18*ridge+.18*gold;
    }
    float lap=uv.x*52.+sin(uv.y*4.+2.*uv.x)*2.1;
    float crease=sin(lap+sin(uv.x*15.+uv.y*3.))*.075+.043*cos(lap*2.7);
    m.color*=(.96-.19*seam+crease+.085*grain)*(.69+.31*smoothstep(0.,.26,uv.y));
    m.rough=.87-.36*gold;
    m.metal=.24*gold;
    slope=vec2(grain*.085+.05*seam,fold*.5);
  }else if(style==4){
    vec2 atlas=(vec2(1901.,1.)+uv*vec2(146.,346.))/2048.;
    vec3 dye=decodeSRGB(texture(inlayAtlas,atlas).rgb);
    m.color=(refit?mix(dye.r*vec3(.053,.42,.33),dye,smoothstep(.02,.19,dye.g)):dye*vec3(1.47,.65,.53))*(.93+.15*grain);
    m.metal=.44*smoothstep(.13,.5,dye.r);
    m.rough-=.3*m.metal;
  }else if(refit&&style==5){
    // Rug UVs occupy the unit square. A separate range indexes joinery
    // bands on the same batched material without touching the old atlas.
    bool relief=uv.x>1.5;
    vec3 dye=texture(cabinArt,vec3(relief?uv-vec2(2.,0.):uv,relief?2.:1.)).rgb;
    float thread=smoothstep(.032,.19,dye.g);
    if(!relief&&pos.x>2310.)dye=mix(dye.r*vec3(.057,.48,.43),dye,thread);
    float h=sqrt(max(dye.r,dye.g));
    if(relief&&pos.z<3.)dye*=vec3(.47,.44,.28);
    m.color=dye*(relief?1.13:1.03)*(.96+.15*grain);
    m.metal=thread*(relief?.56:.19);
    m.rough=mix(relief?.59:.93,.39,thread);
    slope=vec2(dFdx(h),dFdy(h))*(relief?1.35:.34)+.061*grain;
  }else if(style==5||style==11){
    vec3 pattern=decodeSRGB(texture(inlayAtlas,uv).rgb);
    float gilt=smoothstep(.14,.56,pattern.r);
    m.color=pattern*(style==11?1.22:1.04)*(.96+.15*grain);
    m.metal=.64*gilt;
    m.rough-=.34*gilt;
    slope=.065*vec2(grain,lace(pos.xy*.31)-.5);
    if(loungeQuality>=2&&style==5){
      // Low-pile navy cloth. Separate the silk inlay from the rough
      // fabric without lifting the whole rug into a glossy plane.
      float silk=smoothstep(.04,.18,pattern.g);
      float nap=lace(pos.xy*vec2(.042,.29))-.5;
      float weave=sin(dot(pos.xy,vec2(1.39,1.86)))*clamp(1.-fwidth(pos.x)*.83,0.,1.);
      m.color*=mix(vec3(.64,.67,.91),vec3(1.07,.97,1.),max(silk,gilt));
      m.color*=1.+nap*.12+weave*.027;
      m.rough=mix(.93,.65,silk)-.22*gilt;
      slope+=vec2(.028*weave,.046*nap);
    }
  }else if(style==6){
    m.color=paint*(1.05+.28*grain);
    slope=.075*vec2(grain,lace(pos.xz*.42)-.5);
  }else if(style==10){
    if(refit)m.color=mix(vec3(.009,.051,.041),vec3(.019,.112,.087),lace(3.2*st));
    m.color*=vec3(.73,1.26,1.14)*(1.08+.36*grain);
    m.rough+=.16*grain;
    slope=.13*vec2(grain,lace(st*96.)-.5);
    if(refit){
      float hide=lace(st*vec2(13.,8.));
      m.color*=vec3(.88,1.03,1.11)*(.81+.34*hide);
      m.rough=clamp(.61+.12*grain-.14*hide,.45,.72);
      slope*=.65;
    }
  }else if(style==12){
    float fleck=lace(st*13.);
    m.color=paint*(.76+.56*fleck+.43*grain);
    slope=vec2(.23*grain,.16*(fleck-.5));
    if(refit){
      m.color=mix(m.color,vec3(dot(m.color,vec3(.25,.55,.2))),.55)*vec3(.85,.96,.93);
      slope*=.62;
      m.rough=.66+.15*grain;
    }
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
  if(kind>=32&&any(greaterThan(selfLit,vec3(0.)))){
    float crystal=pos.x>vaultCenter.x+60.&&m.color.b>.5?2.8:1.;
    return selfLit*crystal*(1.15+.52*vaultOpening)*tidePulse(1.7);
  }
  if(kind>=32&&factors.w>0.){
    // Only the two eye inlays in the figurehead's albedo are cyan.
    float eyes=smoothstep(.018,.28,min(m.color.g,m.color.b)-m.color.r);
    return factors.w*eyes*hue_teal*3.7*tidePulse(4.);
  }
  float pulse=.95+.05*sin(time*5.2+pos.x*.035);
  if(style==7){
    if(pos.z<-83.){
      // Warm cabin light behind the grille, darker under the upper lip.
      float pane=1.-smoothstep(.05,1.,length(vec2(uv.x/57.,(pos.z+266.)/70.)));
      float cabin=.81+.19*sin(pos.x*.008+pos.y*.014);
      return factors.w*vec3(1.,.38,.006)*(.94+9.*pane*pane)*cabin*pulse;
    }
    float face=abs(dot(m.n,eye));
    if(refit)return factors.w*vec3(1.,.345,.035)*pulse*(.56+1.32*face*face);
    return factors.w*vec3(1.,.40,.061)*pulse*(.58+1.3*face*face);
  }
  if(style==8)return factors.w*m.color*pulse*(.66+.86*abs(dot(eye,m.n)));
  if(style==9)return factors.w*m.color;
  if(kind==23)return hue_teal*(.5+4.3*tidePulse(3.))*gain_kraken;
  if(style==14){
    float rim=pow(max(0.,1.-abs(dot(m.n,eye))),2.);
    return factors.w*(m.color*(.58+.81*rim)+.24*abs(m.n.z))*(.84+.16*sin(2.4*time));
  }
  vec3 chart=pos.x<2600.?loungeChart:rangeChart;
  if(style==11&&distance(pos.xy,chart.xy)<68.*chart.z){
    vec2 d=(pos.xy-chart.xy)/(65.*chart.z);
    float t=time*gain_drift,r=length(d),a=atan(d.y,d.x);
    float eddy=sin(3.*a+12.*r-t*2.+.55*sin(6.*a+t));
    float glow=pow(max(0.,eddy),6.)+1.6*exp(-abs(r-.78)*56.);
    return m.color*.85+gain_table*hue_teal*(.13+.55*glow)*tidePulse(4.);
  }
  return vec3(0.);
}
`;
// The portal, flames and screens are already distinct mesh batches. Avoid
// compiling their flow fields into the opaque material and shadow program.
export const displayFragment=worldHeader+pbr+nightLights+shipEffects+`
uniform vec4 factors;
vec3 moonrise(){
  // Only the two flat cabin TVs face due south. The curved deck screens
  // have native-aspect geometry and continuous UVs in arc length.
  vec2 st=uv;
  if(abs(N.x)<.001){
    vec2 pixels=vec2(textureSize(artwork,0));
    float aspect=length(vec2(dFdx(uv.y),dFdy(uv.y)))/length(vec2(dFdx(uv.x),dFdy(uv.x)));
    float fit=aspect*pixels.y/pixels.x;
    st=.5+(st-.5)*min(vec2(1.),vec2(fit,1./fit));
  }
  vec3 art=texture(artwork,st,-.48).rgb;
  // Only the reflected light in the foreground surf shimmers.
  float shimmer=sin(246.*st.y+4.*sin(25.*st.x+time*.72)-time*1.7);
  return art*vec3(.88,.9,.83)*(1.+.12*shimmer*smoothstep(.82,.98,st.y));
}
void main(){
  if(refit&&kind==14){
    if(uv.y<.5&&length((uv-.5)*vec2(2.07,2.08))>1.015)discard;
    outColor=finishPBR(deepTide(time*gain_drift)*gain_portal*tidePulse(2.));
    return;
  }
  vec3 content=kind==24?(refit?moonrise():broadcast()):kind==11?panes():kind==14?whirl():embers();
  if(kind==14){
    vec2 q=2.08*(uv-.5);
    float a=atan(q.y,q.x),t=time*gain_drift;
    vec2 v=vec2(cos(a-.6*t),sin(a-.6*t));
    float phase=lace(v*5.+.33*t)+.47*lace(v*16.-.83*t);
    float line=exp(-abs(length(q)-.877-.1*phase)*101.);
    float spark=line*smoothstep(.49,.94,phase);
    content=(content*vec3(.81,1.27,1.36)+spark*vec3(.72,1.55,1.67))*gain_portal*tidePulse(2.);
  }
  if(refit&&kind==11)content*=vec3(.29,.38,.32);
  outColor=finishPBR(decodeSRGB(max(content,vec3(0.)))*factors.w);
}`;

export const shipFragment=worldHeader+pbr+shipLight+surfaceNoise+solids+conductor+`
// Inset luminous glyphs on the front plane of the iron archivolt.
// The local arc length sets character spacing, independent of resolution.
vec3 archScript(){
  vec2 q=pos.xz-vec2(2300.,118.);
  q.y*=.956;
  float angle=atan(q.y,q.x);
  float pitch=angle*(19./3.14159265);
  float mark=floor(pitch);
  vec2 s=vec2((fract(pitch)-.5)*14.,length(q)-86.5);
  vec2 d=abs(s);
  float stem=max(d.x-.61,d.y-4.);
  float type=mod(mark,4.);
  float stroke=type<1.?max(abs(d.x+.72*d.y-3.)-.74,d.y-4.):
    type<2.?min(stem,max(abs(s.y-2.+d.x)-.84,d.x-3.)):
    type<3.?min(stem,max(abs(d.y-2.+.55*s.x)-.71,d.x-3.)):
    max(abs(max(d.x*.94,d.y*.72)-2.5)-.69,s.x<0.?-1.:.96-d.y);
  float line=1.-smoothstep(-.49,.47,stroke);
  float halo=exp(-1.35*max(stroke,0.));
  float f=.76+.24*cos(time*1.35-mark*.84);
  return vec3(.016,.44,.47)*f*(line+.19*halo)*smoothstep(.25,.36,abs(cos(angle)));
}
void main(){
  vec2 p=pos.xy-vec2(0.,rise*pos.z);
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 n=dot(N,N)>.01?normalize(N):vec3(0.,0.,1.);
  if(dot(n,eye)<0.)n=-n;
  Surface m=surface(n);
  float contact=roomAO(p),ao=m.ao*contact;
  vec3 light=indirect(m,eye)*ao*(refit?vec3(.36,.49,.38):vec3(.36,.43,.62));
  vec3 key=direct(m,eye,sunDir(),(refit?vec3(.84,.9,.83):vec3(.68,.68,1.34))*gain_moon);
  light+=key*(.26+.74*shade(pos));
  light+=direct(m,eye,normalize(vec3(-.71,.75,.49)),refit?vec3(.42,.52,.45):vec3(.37,.33,.68))*contact;
  light+=direct(m,eye,normalize(vec3(.28,.65,-.69)),vec3(.12,.19,.32))*ao;
  light+=nearby(m,eye,ao,.93)+accents(m,eye)*mix(.23,1.,ao)+shotLight(m,eye,p);
  if(m.metal>.3)light+=direct(m,eye,normalize(vec3(.26,-.77,1.)),vec3(.74,.67,.91))*m.metal*contact;
  // A cool edge catches the iron bindings and upper ridges of the spars.
  float edge=smoothstep(.48,.97,1.-dot(m.n,eye));
  light+=gain_moon*(refit?vec3(.102,.205,.185):vec3(.19,.28,.59))*edge*(.23+.6*m.metal);
  // Soft deck-side fill on the iron, brass, leather and sail embroidery.
  if(duelDeck&&pos.z>3.){
    light+=direct(m,eye,normalize(vec3(-.25,.48,.84)),vec3(1.34,.83,.4))*contact;
    light+=m.metal*edge*vec3(.3,.15,.043);
    if(kind==25)light+=m.color*vec3(.72,.41,.13);
  }
  if(refit){
    if(kind==1&&abs(pos.y-321.)<.02&&abs(pos.x-2300.)<101.&&pos.z>=118.)light+=archScript();
    if(style==3)light+=m.color*vec3(.24,.155,.05);
    if(style==7&&pos.z>0.)light=light*.12+vec3(1.6,.59,.042);
    if(style==10)light*=vec3(.76,1.01,.91);
    if(kind==0&&pos.z>0.&&pos.z<=30.&&abs(pos.x-2300.)<122.&&abs(pos.y-324.)<50.){
      // A broken reflection from the gate grazes the three worn stone treads.
      vec2 stepUV=(pos.xy-vec2(2300.,314.))/vec2(61.,47.);
      float through=exp(-dot(stepUV,stepUV))*smoothstep(.38,.95,m.n.z);
      float ripples=lace(pos.xy*vec2(.045,.147)+vec2(.19*time*gain_drift,0.));
      float textureWeight=.57+.49*ripples+clamp(m.n.x,-.14,.14);
      light=light*textureWeight+vec3(.008,.24,.21)*through*ripples;
    }
    if(style==2){
      // Constrain the hottest point-light response without lifting iron.
      float gold=smoothstep(.058,.29,m.color.r-m.color.b);
      float hot=max(light.r,max(light.g,light.b));
      light/=1.+.71*hot;
      light*=mix(.63,1.,contact)*mix(vec3(.86,.87,.9),vec3(1.14,1.01,.79),gold);
      float facet=smoothstep(.42,.93,dot(m.n,normalize(vec3(.38,.84,.38))));
      light+=vec3(.106,.066,.023)*(edge+.72*facet*gold)*m.metal*contact;
      // Local grazes across the curved bronze rings and their fasteners.
      if(abs(pos.x-2300.)<321.&&pos.y<421.){
        float band=.5+.5*cos(pos.x*.071+pos.z*.11+1.1*m.n.z);
        float glint=pow(band,5.)*gold;
        light*=1.-.38*smoothstep(.72,.99,m.n.z);
        light+=vec3(.23,.144,.049)*glint*(.27+.73*facet)*contact;
      }
    }
    if(pos.z>20.&&style!=7)light*=mix(.58,1.,contact);
    if(pos.z>=0.&&pos.z<20.)light*=mix(.62,1.,contact);
    if(pos.z>=0.&&pos.z<=28.)light*=socketShade(pos.xy);
  }
  light+=currents(m,eye);
  if(kind>=32&&abs(pos.x-vaultCenter.x)<160.){
    // Occlusion inside the case, moving glints on the coin stacks and
    // turquoise scattering in the narrow gap between the rim and the lid.
    vec2 d=pos.xy-vaultCenter;
    if(abs(d.x)<45.&&abs(d.y)<95.&&pos.z<64.){
      float top=smoothstep(22.,46.,pos.z);
      float glint=sin(.108*d.x+.06*d.y+pos.z*.61+1.9*time);
      light*=mix(.48,1.,top)*(.67+.33*vaultOpening);
      light+=vec3(.62,.27,.045)*smoothstep(.85,1.,glint)*top*m.metal;
      light+=hue_teal*(.13+.14*vaultOpening)*(1.-m.metal)*tidePulse(1.7);
    }
    float gap=length(vec2(d.x-54.,pos.z-68.)*vec2(.72,1.));
    light+=hue_teal*.44*exp(-.0022*gap*gap)*tidePulse(1.7);
  }
  if(kind>=25&&kind<=27){
    // Thin cloth transmits moonlight from the back.
    light+=m.color*(.072+.17*max(0.,dot(-n,sunDir())));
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
  if(refit&&style==5){
    light+=m.color*vec3(.22,.19,.16)*contact;
    if(pos.z<3.)light*=mix(.43,1.,contact)*mix(.66,1.,shade(pos))*furnitureShade(p);
  }
  if(!refit&&style==5)light*=mix(vec3(.53,.71,.87),vec3(1.),smoothstep(.007,.065,m.color.g));
  if(loungeQuality>=2){
    if(!refit&&style==5){
      float stitch=smoothstep(.01,.054,m.color.g);
      float thread=(1.-smoothstep(.013,.077,m.color.r))*smoothstep(.003,.052,m.color.g);
      light*=mix(vec3(.55,.63,.74),vec3(.61,.57,.60),stitch);
      light=mix(light,vec3(.0013,.005,.014),thread*.84);
    }
    // Broad sky reflection on the upper edge of bevels. Suppress the
    // near-white glints from the much rougher textile and leather.
    float bevel=smoothstep(.06,.68,m.metal)*smoothstep(.23,.91,m.n.z);
    light+=(refit?vec3(.057,.048,.035):vec3(.087,.132,.197))*bevel*(1.-m.rough)*contact;
    if(style==6||style==10)light*=vec3(.87,.86,.98);
    light*=.81+.19*contact;
  }
  outColor=finishPBR(light+emission(m,eye)+cabinAir(p));
}`;

// Waves advect in world space. Shore distance affects foam and absorption,
// while the shared probe and roughness determine the reflected sky.
export const seaFragment=worldHeader+pbr+surfaceNoise+nightLights+wake+`
uniform vec3 tint;
uniform vec4 factors;
void main(){
  vec2 p=pos.xy;
  float t=time;
  if(refit){
    outColor=finishPBR(hullWater(p-vec2(0.,rise*pos.z),max(0.,uv.y),uv.x));
    return;
  }
  vec2 q=p*vec2(.005,.010);
  // Filter subpixel wave detail with a stable world footprint. Keep the
  // advection and wavelengths independent of camera scale.
  float footprint=log2(max(.01,fwidth(q.y)*float(textureSize(slate,0).y)));
  vec2 a=textureLod(slate,q*.42+vec2(.017,-.027)*t,max(.65,footprint-1.6)).rg-.5;
  float swell=sin(q.x*4.+q.y*.94+t*1.26)+.57*sin(6.*q.y-q.x*2.7-t*1.34);
  vec2 v=q+vec2(.12*swell,.49*a.x+.054*swell);
  vec2 b=textureLod(slate,v*vec2(.69,1.22)-vec2(.031,.084)*t,max(.6,footprint-.32)).gb-.5;
  float ripples=sin(v.y*19.+v.x*4.2+t*2.6+7.*b.x+2.*a.y);
  float veil=lace(.74*v-vec2(.044*t,0.));
  float chop=lace(v*vec2(4.,8.)+vec2(.11,-.37)*t);
  float facet=.38*a.y+.62*b.x+.34*b.y+.17*chop+.06*ripples;
  float light=smoothstep(.22,.62,facet+.049*swell);

  float d=max(0.,uv.y);
  vec3 n=normalize(vec3(a.x*.56+b.y*.26,.70*facet+.15*ripples,1.));
  vec3 eye=normalize(vec3(0.,rise,1.));
  float clarity=clamp(.19+.41*veil+.1*swell+.32*a.x+.63*facet,.01,1.);
  vec3 deep=hue_midnight*.22;
  vec3 water=mix(deep,tint*.225,clarity*clarity);
  float curl=lace(v*vec2(2.4,5.6)+b*.41-vec2(.09,.34)*t);
  float caustic=pow(max(0.,1.-abs(curl+.07*ripples-.64)*4.7),5.);

  water+=hue_teal*.051*caustic*smoothstep(.35,.8,veil)*(.24+.78*chop);
  water*=.46+.54*smoothstep(-5.,90.,d);
  float wash=d+7.*swell+32.*b.y+18.*a.x+7.*ripples;
  float surge=.48+.42*sin(.022*p.x-.017*p.y+t*1.6)+.28*chop;
  float roll=exp(-abs(wash-19.-16.*surge)*.067);
  float bubbles=smoothstep(.41,.82,chop+.57*b.y+.13*ripples);

  float foam=clamp(roll*(.15+.93*bubbles)*(.41+.73*surge)
    +smoothstep(.76,.98,chop)*exp(-d*.014)+.65*exp(-abs(wash-5.)*.17),0.,1.);
  Surface m=Surface(water,n,clamp(factors.x+.16*facet,.16,.63),0.,1.);
  vec3 sea=water+indirect(m,eye)*vec3(.046,.124,.166);
  sea+=direct(m,eye,normalize(vec3(-.14,-1.,.51)),vec3(.18,.43,.68))*(.13+light);
  float drift=t*gain_drift;
  vec2 screen=p-vec2(0.,rise*pos.z);
  // Long current filaments ride the original normals, with advection and
  // hue varying on independent spatial and temporal scales.
  vec2 stream=screen*vec2(.0021,.0051)+vec2(.054,-.032)*drift;
  stream.y+=.31*sin(stream.x*2.7+.23*drift)+.22*sin(4.5*stream.x-.14*drift)+a.x*.18;
  float field=lace(stream)+.19*lace(stream*3.1)+.075*facet;
  float ribbon=abs(field-.595+.028*ripples);
  float pocket=smoothstep(.46,.79,lace(stream*vec2(1.7,.8)+4.));
  float trail=abs(field-.595+.033*sin(v.x*1.72+v.y*2.4+drift)+.018*ripples+.026*(chop-.5));
  vec3 tintFlow=mix(hue_teal,hue_violet,smoothstep(.49,.69,lace(.83*stream+9.)));
  float crest=smoothstep(.14,.57,facet+.08*caustic+.064*swell);
  sea+=gain_streams*tintFlow*pocket*(.083*exp(-ribbon*16.)+
    exp(-ribbon*73.)*(.16+1.86*crest)+.36*crest*crest+
    exp(-trail*144.)*(.12+1.35*chop*chop));
  sea+=gain_surf*hue_teal*(.11+.18*crest)*exp(-d*.011)*(.4+veil);
  sea=mix(sea,vec3(.18,.68,.85),foam);
  sea+=gain_surf*hue_teal*foam*foam*(1.15+.48*surge);
  // Soft shafts from the opening above the port quarter.
  vec2 shaftPos=screen-vec2(-290.,-1900.);
  shaftPos.x-=.76*shaftPos.y;
  float rays=shaft(shaftPos,320.,.22,1990.)+.31*shaft(shaftPos-vec2(314.,0.),25.,.06,1610.);
  rays+=.46*shaft(shaftPos-vec2(1200.,23.),282.,.14,1360.);
  float dust=lace(vec2(shaftPos.x/(130.+.18*abs(shaftPos.y))+.047*drift,.57));
  sea+=gain_shafts*mix(vec3(.18,.13,.11),vec3(.074,.109,.21),smoothstep(250.,990.,shaftPos.x))*rays*(.19+.71*dust*dust);
  if(d<330.){
    vec3 distant=sea;
    float cell=(p.x-328.)/696.;
    float id=floor(cell)+.5*sign(p.y-670.);
    vec3 mirrored=mix(shoreHue(id),shoreHue(id+1.),smoothstep(.2,.8,fract(cell)));
    sea+=mirrored*gain_railPools*(duelDeck?.32:1.)*exp(-d*.009)*(.02+.46*crest);
    vec2 bow=(screen-vec2(5610.,1040.))/vec2(304.,384.);
    sea+=gain_kraken*hue_teal*exp(-dot(bow,bow))*(.108+1.7*crest)*tidePulse(4.);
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
    sea=mix(sea,distant,smoothstep(133.,330.,d));
  }
  outColor=finishPBR(sea);
}`;
