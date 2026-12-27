import {atmosphere} from "./mystic-electric.js";

// Keep the existing multisampled canvas. Compand scene radiance into its
// RGB8 channels for the short interval between lighting and the HDR resolve.
export const radianceCodec=`
vec3 encodeLight(vec3 c){
  c=max(c,vec3(0.));
  return sqrt(c/(c+.5));
}
vec3 decodeLight(vec3 c){
  return .5*c*c/max(vec3(.006),1.-c*c);
}
`;
export const outputTransform=`
vec3 display(vec3 c){
  c=max(c,vec3(0.));
  return mix(1.055*pow(c,vec3(1./2.4))-.055,12.92*c,lessThanEqual(c,vec3(.0031308)));
}
vec3 tone(vec3 light){
  vec3 c=max(vec3(0.),light*gain_exposure);
  float peak=max(max(c.r,c.g),c.b);
  if(peak<=.48)return c;
  float roll=1.-.52/(1.+(peak-.48)/.52);
  return mix(c*(roll/peak),vec3(roll),.13*(1.-exp(-.65*(peak-.48))));
}
`;

// Linear-light GGX shared by opaque surfaces, wood decking and water.
const shading=`
uniform highp samplerCube roomProbe;
uniform highp sampler2DArrayShadow lampDepth;
uniform sampler2D brdfTable,shipLight;
uniform float exposure;
`;
export const directLighting=`
const float PI=3.14159265;
vec3 decodeSRGB(vec3 c){
  return mix(pow((max(c,vec3(0.))+.055)/1.055,vec3(2.4)),c/12.92,lessThanEqual(c,vec3(.04045)));
}
struct Surface {vec3 color;vec3 n;float rough;float metal;float ao;};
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
`;
const brdf=directLighting+`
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
  vec3 a=abs(delta);
  int axis=a.x>a.y&&a.x>a.z?0:(a.y>a.z?1:2);
  vec3 q=axis==0?delta.yzx:axis==1?delta.zxy:delta;
  float z=abs(q.z);
  if(z<nearZ+2.)return 1.;
  vec2 tile=vec2(float(axis),q.z<0.?1.:0.);
  vec2 st=(tile+clamp(.5+.5*q.xy/z,vec2(.012),vec2(.988)))/vec2(3.,2.);
  float layer=float(id);
  float compare=1.-nearZ/(z-1.05);
  vec2 r=vec2(.0022,.0009)*mix(1.,2.9,smoothstep(56.,184.,z));
  return .25*(texture(lampDepth,vec4(st+r,layer,compare))+texture(lampDepth,vec4(st-r,layer,compare))
    +texture(lampDepth,vec4(st+vec2(-r.y,r.x),layer,compare))+texture(lampDepth,vec4(st+vec2(r.y,-r.x),layer,compare)));
}
`;
const localLighting=`
vec3 nearby(Surface m,vec3 eye,float ao,float intensity){
  vec3 light=vec3(0.);
  uvec4 nearLights=texelFetch(cells,clamp(ivec2((pos.xy+2048.)/96.),ivec2(0),textureSize(cells,0)-1),0);
  for(int j=0;j<4;j++){
    int i=int(nearLights[j])-1;if(i<0)break;
    vec3 delta=pos-lights[i].xyz;
    float k=lights[i].w,r2=dot(delta,delta),radius=265.*k;
    if(r2>=radius*radius)continue;
    float fade=1.-r2/(radius*radius);
    float falloff=fade*fade*k*51000./(r2+1200.);
    float flicker=1.+.037*sin(time*5.+lights[i].x);
    vec3 hue=vec3(1.,.46,.146);
    #ifdef CAMPAIGN
    if(any(equal(courtLamps,ivec4(i))))hue=vec3(.028,.39,.2);
    #endif
    vec3 flux=hue*min(falloff,8.)*flicker*intensity*gain_lantern*(duelDeck?1.45:1.);
    // Back-facing surfaces only receive the indirect bounce. Skip four
    // shadow comparisons for lights on the other side of the surface.
    vec3 bounce=.021*flux*m.color*ao*(1.-.86*m.metal);
    if(dot(m.n,delta)>=0.)light+=bounce;
    else light+=direct(m,eye,normalize(-delta),flux)*visibility(i,delta,24.*k)+bounce;
  }
  return light;
}
`;


export const pbr=atmosphere+radianceCodec+shading+brdf+localLighting+`
vec3 shotLight(Surface m,vec3 eye,vec2 p){
  vec3 light=vec3(0.);
  for(int j=0;j<4;j++){
    if(flash[j].w<.5)break;
    float falloff=max(0.,1.-distance(p,flash[j].xy)/flash[j].z);
    if(falloff<=0.)continue;
    vec3 dir=normalize(vec3(flash[j].xy-p,35.));
    light+=direct(m,eye,dir,decodeSRGB(flashColor[j]/255.)*3.6*falloff*falloff);
  }

  return light;
}
vec4 finishPBR(vec3 light){
  return vec4(encodeLight(light*exposure),1.);
}
`;
