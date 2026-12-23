import {worldHeader,shotLighting} from "./quay-shaders.js";
import {loungeSurface} from "./lounge-shaders.js";

// The dedicated deck program contains no legacy saloon shader.
const shading=`
uniform highp sampler2DArray colors,properties;
uniform highp samplerCube roomProbe;
uniform highp sampler2DArrayShadow lampDepth;
uniform sampler2D brdfTable,closeContact;
uniform vec4 contactArea;
uniform ivec4 localLights[32];
uniform int layers[7];
uniform float exposure;
const float PI=3.14159265;
vec3 decodeSRGB(vec3 c){
  return mix(pow((max(c,vec3(0.))+.055)/1.055,vec3(2.4)),c/12.92,lessThanEqual(c,vec3(.04045)));
}
vec3 display(vec3 c){
  c=max(c,vec3(0.));
  return mix(1.055*pow(c,vec3(1./2.4))-.055,12.92*c,lessThanEqual(c,vec3(.0031308)));
}
vec3 tone(vec3 light){
  vec3 c=max(vec3(0.),light*exposure);
  float peak=max(max(c.r,c.g),c.b);
  if(peak<=.48)return c;
  float roll=1.-.52/(1.+(peak-.48)/.52);
  return mix(c*(roll/peak),vec3(roll),.24*(1.-exp(-.65*(peak-.48))));
}
struct Surface {vec3 color;vec3 n;float rough;float metal;float ao;};
`;
const propSurface=`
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
Surface surface(vec3 n){
  Surface m=Surface(decodeSRGB(base),n,.64,0.,1.);
  vec2 coords=uv;
  int layer=-1;
  bool top=abs(n.z)>.65,side=abs(n.x)>.65;
  vec2 plane=top?pos.xy:(side?pos.yz:pos.xz);
  if(kind==5){
    layer=layers[0];
    coords=pos.xy/vec2(932.,819.);
    if(layer<0){
      vec4 plank=texture(timber,coords);
      float board=noise(vec2(floor(coords.y*16.),17.));
      vec3 teak=mix(vec3(.325,.202,.139),vec3(.395,.26,.18),board);
      float nail=smoothstep(.78,.96,plank.a);
      m.color=decodeSRGB(mix(teak*pow(2.*plank.a,1.24),vec3(.38,.30,.22),nail));
      m.metal=.84*nail;
      m.rough=clamp(plank.b-.10+.07*board-.17*nail,.25,.83);
      m.n=normalize(n+vec3((plank.rg*2.-1.)*.86,0.));
      m.ao=.53+.47*smoothstep(.06,.39,plank.a);
    }
  }else if(kind==2){
    bool panel=pos.y<236.&&pos.z<325.;
    bool rope=pos.y>=286.&&pos.y<=297.&&pos.z>206.;
    layer=rope?layers[6]:panel?layers[1]:layers[2];
    bool upright=!top&&(panel||abs(pos.x-3120.)<34.||abs(pos.x-2591.)<34.);
    vec2 fiber=upright?plane.yx:plane;
    coords=fiber/vec2(512.,128.);
    if(rope)coords=vec2(pos.x/86.,pos.z/24.);
    if(layer<0){
      // Continuous bands along the timber, without folding a thin strip.
      float bend=lace(fiber*vec2(.014,.032))*4.2;
      float rings=sin(.94*fiber.y+bend+.9*sin(.032*fiber.x));
      float fine=lace(vec2(fiber.x*.057,fiber.y*.78+.4*bend));
      float variation=.71+.3*fine+.076*rings+.21*lace(fiber*.038);
      m.color=decodeSRGB((base*.96+vec3(.053,.027,.014))*variation);
      m.rough=.52+.19*(fine-.5);
      if(rope){
        float twist=sin(pos.x*1.52+pos.z*.68+pos.y*.72);
        m.color=vec3(.38,.201,.066)*(.81+.19*twist);
        m.rough=.77;
      }
      m.n=normalFromUV(n,coords,vec2(.018*(fine-.5),.062*rings+.075*(fine-.5)));
    }
  }else if(kind==1){
    bool brass=base.r>base.b*1.42;
    layer=brass?layers[3]:layers[4];coords=plane/128.;
    vec3 wear=texture(slate,coords).rgb;
    m.color=brass?mix(vec3(.42,.194,.045),vec3(.95,.60,.21),smoothstep(.38,.93,base.r)):vec3(.115,.097,.083);
    m.rough=clamp((brass?.315:.5)+.28*(wear.b-.5),.22,.68);
    m.metal=.96;
    m.n=normalFromUV(n,coords,(wear.rg-.5)*.11);
  }else if(kind==9){
    layer=layers[5];coords=uv;
    vec3 dye=texture(inlayAtlas,(vec2(1901.,1.)+uv*vec2(146.,346.))/2048.).rgb;
    m.color=decodeSRGB(dye*vec3(1.14,.91,.76));
    m.rough=.84;
  }else if(kind>=32){
    layer=kind-32;
  }
  if(layer>=0){
    vec4 c=texture(colors,vec3(coords,float(layer)));
    vec4 d=texture(properties,vec3(coords,float(layer)));
    m.color=c.rgb;m.ao=c.a;m.rough=d.b;m.metal=d.a;
    m.n=normalFromUV(n,coords,(d.rg*2.-1.)*vec2(1.,-1.));
  }
  m.rough=clamp(m.rough,.085,1.);
  return m;
}
`;
const brdf=`
vec3 fresnel(vec3 f0,float vh){
  return f0+(1.-f0)*pow(1.-clamp(vh,0.,1.),5.);
}
// Trowbridge-Reitz GGX, correlated Smith masking and Schlick Fresnel.
vec3 direct(Surface m,vec3 v,vec3 l,vec3 flux){
  float nl=max(0.,dot(m.n,l));
  if(nl<=0.)return vec3(0.);
  float nv=max(.001,dot(m.n,v));
  vec3 h=normalize(l+v);
  float nh=max(0.,dot(m.n,h)),vh=max(0.,dot(v,h));
  float a=m.rough*m.rough,a2=a*a;
  float d=nh*nh*(a2-1.)+1.;
  float distribution=a2/(PI*d*d);
  float vis=.5/max(.0001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  vec3 F=fresnel(mix(vec3(.04),m.color,m.metal),vh);
  vec3 diffuse=(1.-F)*(1.-m.metal)*m.color/PI;
  return (diffuse+F*distribution*vis)*nl*flux;
}
vec3 radiance(vec3 d,float level){
  vec3 c=textureLod(roomProbe,d,level).rgb;
  return 8.*c*c;
}
vec3 indirect(Surface m,vec3 v){
  float nv=clamp(dot(m.n,v),0.,1.);
  vec3 f0=mix(vec3(.04),m.color,m.metal);
  vec2 split=texture(brdfTable,vec2(nv,m.rough)).rg;
  vec3 diffuse=radiance(m.n,5.)*m.color*(1.-m.metal)*(1.-fresnel(f0,nv));
  vec3 reflected=radiance(reflect(-v,m.n),4.*m.rough);
  return diffuse+reflected*(f0*split.x+split.y);
}
float visibility(int id,vec3 delta,float nearZ){
  int ix=localLights[id/4][id%4];
  if(ix<0)return 1.;
  vec3 a=abs(delta);
  int axis=a.x>a.y&&a.x>a.z?0:(a.y>a.z?1:2);
  vec3 q=axis==0?delta.yzx:axis==1?delta.zxy:delta;
  float z=abs(q.z);
  if(z<nearZ+2.)return 1.;
  vec2 st=.5+.5*q.xy/z;
  float layer=float(6*ix+axis*2+(q.z<0.?1:0));
  float compare=1.-nearZ/(z-1.05);
  vec2 r=vec2(.004,.0015);
  return .25*(texture(lampDepth,vec4(st+r,layer,compare))+texture(lampDepth,vec4(st-r,layer,compare))
    +texture(lampDepth,vec4(st+vec2(-r.y,r.x),layer,compare))+texture(lampDepth,vec4(st+vec2(r.y,-r.x),layer,compare)));
}
`;
const localLighting=`
vec3 nearby(Surface m,vec3 eye,float ao,float intensity){
  vec3 light=vec3(0.);
  uvec4 nearLights=texelFetch(cells,ivec2((pos.xy+2048.)/96.),0);
  for(int j=0;j<4;j++){
    int i=int(nearLights[j])-1;if(i<0)break;
    vec3 delta=pos-lights[i].xyz;
    float k=lights[i].w,r2=dot(delta,delta),radius=265.*k;
    if(r2>=radius*radius)continue;
    float fade=1.-r2/(radius*radius);
    float falloff=fade*fade*k*51000./(r2+1200.);
    float flicker=1.+.037*sin(time*5.+lights[i].x);
    float shadow=visibility(i,delta,24.*k);
    vec3 flux=vec3(1.,.51,.163)*falloff*flicker*intensity;
    light+=direct(m,eye,normalize(-delta),flux)*shadow+.037*flux*m.color*ao;
  }
  return light;
}
`;

export const practiceFragment=worldHeader+loungeSurface+shading+propSurface+brdf+localLighting+`
vec3 lightBay(vec2 p,float sun){
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec3 n=dot(N,N)>.01?normalize(N):vec3(0.,0.,1.);
  if(dot(n,eye)<0.)n=-n;
  Surface m=surface(n);
  vec2 st=(p-contactArea.xy)/contactArea.zw*.5+.5;
  float close=textureLod(closeContact,st,.22).r;
  float broad=textureLod(shipLight,(p-extent.xy)/extent.zw*.5+.5,.8).r;
  float ao=m.ao*pow(min(close,broad),1.35);
  vec3 light=indirect(m,eye)*ao;
  vec3 key=normalize(vec3(-.73,-.48,1.));
  light+=direct(m,eye,key,vec3(2.35,1.94,1.54)*sun);
  vec3 window=normalize(vec3(-.79,.57,.45));
  light+=direct(m,eye,window,vec3(.46,.29,.135)*ao);
  return tone(light+nearby(m,eye,ao,1.));
}
void main(){
  vec2 p=pos.xy-vec2(0.,rise*pos.z);
  if(kind==22){outColor=vec4(openSea(pos.xy,uv.y),1.);return;}
  float sun=kind==5||kind==7?deckSun(pos.xy):shade(pos);
  vec2 edges=min(p-vec2(2632.,-53.),vec2(3380.,960.)-p);
  float blend=smoothstep(0.,88.,min(edges.x,edges.y));
  bool test=kind==1||kind==2||kind==4||kind==5||kind==9||kind>=32;
  vec3 rgb;
  if(kind>=32)rgb=display(lightBay(p,sun));
  else if(!test||blend<=0.)rgb=saloon(p,sun);
  else{
    vec3 c=lightBay(p,sun);
    if(blend<1.)c=mix(decodeSRGB(saloon(p,sun)),c,blend);
    rgb=display(c);
  }
  ${shotLighting}
}`;

export const teakFragment=worldHeader+shading+brdf+localLighting+`
uniform highp sampler2DArray orm;
uniform sampler2D shipLight;
void main(){
  vec2 p=pos.xy;
  vec3 uvw=vec3(p/vec2(932.,819.),0.);
  // Hardware converts SRGB8 to linear exactly once. Both data arrays use RGBA8.
  // Keep the 2K grain legible after the world canvas is resampled by the HUD.
  vec2 du=dFdx(uvw.xy)*.45,dv=dFdy(uvw.xy)*.45;
  vec3 albedo=textureGrad(colors,uvw,du,dv).rgb;
  vec3 packedData=textureGrad(orm,uvw,du,dv).rgb;
  // U runs along world X, image rows run down world Y. The authored OpenGL
  // normal's positive bitangent therefore points towards negative world Y.
  const mat3 tbn=mat3(1.,0.,0., 0.,-1.,0., 0.,0.,1.);
  vec3 normal=normalize(tbn*(2.*textureGrad(properties,uvw,du,dv).rgb-1.));
  Surface m=Surface(albedo,normal,max(.085,packedData.g),packedData.b,packedData.r);
  vec3 eye=normalize(vec3(0.,rise,1.));
  vec2 st=(p-extent.xy)/extent.zw*.5+.5;
  vec2 nearUV=(p-contactArea.xy)/contactArea.zw*.5+.5;
  float occlusion=min(textureLod(closeContact,nearUV,.27).r,textureLod(shipLight,st,.85).r);
  float ao=m.ao*occlusion;
  float sun=mix(textureLod(shipLight,st,2.).g,textureLod(shipLight,st,4.7).g,.76);
  // Soft window light across the training lane, cooler sky towards the bow.
  float water=smoothstep(3480.,4180.,p.x);
  vec2 aperture=(p-vec2(2718.,337.))/vec2(219.,213.);
  aperture.x-=.50*aperture.y;
  float window=exp(-dot(aperture,aperture));
  vec3 skylight=mix(vec3(.156,.109,.081),vec3(.12,.49,.59),water);
  vec3 light=indirect(m,eye)*ao*skylight;
  vec3 key=normalize(vec3(-.73,-.48,1.));
  vec3 energy=vec3(.26,.19,.15)*(1.-.86*water);
  light+=direct(m,eye,key,energy)*sun;
  // The opposite opening is reflected in the convex metal fasteners.
  vec3 opening=normalize(vec3(-.14,-1.,.83));
  vec3 bounce=vec3(.66,.44,.31)*(1.-.93*water)+vec3(.52,.22,.06)*window;
  light+=direct(m,eye,opening,bounce)*occlusion;
  // Warm light from the open side falls across the grain at a grazing angle.
  vec3 sideLight=normalize(vec3(-.32,-.95,.042+.024*window));
  vec3 rimLight=mix(vec3(6.6,3.71,2.12),vec3(.9,1.65,2.31),water);
  light+=direct(m,eye,sideLight,rimLight+vec3(20.2,9.95,3.8)*window)*occlusion;
  light+=nearby(m,eye,ao,1.95);
  for(int j=0;j<4;j++){
    if(flash[j].w<.5)break;
    float falloff=max(0.,1.-distance(p,flash[j].xy)/flash[j].z);
    vec3 dir=normalize(vec3(flash[j].xy-p,35.));
    light+=direct(m,eye,dir,decodeSRGB(flashColor[j]/255.)*3.6*falloff*falloff);
  }
  // A soft luminance toe keeps grazing glints and gives crevices depth.
  float luminance=dot(light,vec3(.2126,.7152,.0722));
  light*=1.26*luminance/(luminance+.016);
  outColor=vec4(display(tone(light)),1.);
}`;
