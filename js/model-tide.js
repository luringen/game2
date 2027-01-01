import {bloomHeader,bloomPyramid,prepareBloom} from "./ship-bloom.js";
import {outputTransform} from "./pbr-shading.js";

// Keep the waterline spray and its drifting mist at the same rock feet.
export const fountain={x:-657,y:-145,width:119,height:169};
export const grotto={x:681,y:311,width:154,height:192};
export const waterfallOffset=p=>`(${p}.x<0.?vec2(${fountain.x-32}.,${fountain.y-7}.):vec2(${grotto.x+32}.,${grotto.y-32}.))`;

// Both the cliff mist and the low banks between walls move in chart units.
// Advect the detail through a slower, cross-wind layer to avoid rigid sliding.
export const driftField=`
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 h=fract((i.x+vec4(0,1,0,1))*.1031+(i.y+vec4(0,0,1,1))*.1573);
  h*=h+33.33;
  h=fract(h*(h+7.13));
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)-.5;
}
float drift(vec2 p,float t){
  vec2 eddy=vec2(noise2(p*.021+t*.045),noise2(p.yx*.035-t*.062));
  vec2 q=mat2(.97,.235,-.235,.97)*(p+eddy*16.)*vec2(.016,.031);
  vec2 u=vec2(.059,-.048)*t;
  float roll=noise2(q+u);
  float veil=noise2(q*2.47-u+roll*1.35);
  float fray=noise2(q*5.2+veil+u*1.6)+.39*noise2(p*.23-u+roll);
  return smoothstep(-.28,.6,roll+.52*veil+.25*fray);
}`;

// Sample the cutout silhouettes of the actual island. The finest levels
// follow individual toes of rock. The coarse levels guide the sea haze
// even when most of the cliff is outside the player's viewport.
const extent=1792;
const resolve=bloomHeader+outputTransform+driftField+`
uniform highp sampler2D glow,coast;
uniform vec4 rect;
uniform float time;
uniform bool calm;
void main(){
  vec2 at=gl_FragCoord.xy,size=vec2(textureSize(scene,0));
  vec4 pixel=texelFetch(scene,ivec2(at),0);
  vec3 light=decodeLight(pixel.rgb);
  vec2 st=(at+vec2(offset))*.5/vec2(textureSize(glow,0));
  vec2 p=rect.xy+vec2(at.x/size.x,1.-at.y/size.y)*rect.zw;
  float lod=log2(size.x/rect.z);
  vec4 nearLight=textureLod(glow,st,clamp(.97+lod,.25,3.));
  vec4 middle=textureLod(glow,st,clamp(2.84+lod,1.,4.7));
  vec4 farLight=textureLod(glow,st,5.);
  vec3 spill=1.17*nearLight.rgb+1.32*middle.rgb+.82*farLight.rgb;
  vec2 uv=.5+p*vec2(1.,-1.)/${extent}.;
  float foot=textureLod(coast,uv,3.8).r;
  if(pixel.a<.999){
    float sea=1.-pixel.a;
    vec2 delta=p-${waterfallOffset("p")};
    float spray=exp(-dot(delta/46.,delta/46.));
    float fog=drift(p,time);
    float ripple=noise2(p*.135+vec2(.21,-.19)*time);
    float curl=noise2(p*.062+vec2(-.18,.15)*time+.65*ripple);
    float band=textureLod(coast,uv,5.48).r;
    float distant=textureLod(coast,uv,6.84).r;
    float shelf=smoothstep(.04,.44,band);
    // Turbulent streaks and a broken moving swash, with the brightest
    // flecks carried by the two actual animated swell samples.
    float wave=smoothstep(.011,.045,light.g+.006*ripple);
    float surge=.22+.083*sin(time*1.25+p.x*.18+p.y*.09+curl*3.);
    float swash=1.-smoothstep(.0,.072,abs(foot-surge+.21*ripple+.16*curl));
    float lace=textureLod(coast,uv,1.54).r;
    float breakage=smoothstep(-.26,.46,curl+.51*ripple+wave*.32);
    float foam=(swash*.38+wave*.84+lace*1.26)*(.1+breakage)*shelf;
    float haze=smoothstep(.003,.40,distant)*(.076+fog)*(.51+.57*fog)+.42*spray*fog;
    float lit=wave*(.31+.8*breakage);
    float current=smoothstep(-.16,.52,noise2(.036*p+time*.072)+.35*curl);
    // Let the underglow collect in notches below the cliff lip.
    light+=sea*(vec3(.047,1.25,.913)*foam*(.29+current)+
               vec3(.034,.175,.174)*haze+
               vec3(0.,.226,.145)*shelf*(.046+lit+.52*current)+
               vec3(.017,.36,.25)*spray*(.22+lit+.26*ripple));
  }else if(foot<.999){
    light+=vec3(.001,.18,.118)*(1.-foot)*(.21+drift(p,time));
  }
  light+=spill*(calm?.12:.56);
  // Keep the small hot cores of lanterns, seals and team gems clear.
  result=vec4(display(mix(tone(light),min(vec3(1.),light),.73)),1.);
}`;

export const prepareTide=gl=>prepareBloom(gl,resolve);

export function tidePass(gl,unit,programs){
  const {up,capture,finish,dispose}=bloomPyramid(gl,unit,unit+1,programs);
  const rect=gl.getUniformLocation(up,"rect"),time=gl.getUniformLocation(up,"time");
  const calm=gl.getUniformLocation(up,"calm");
  const coast=gl.createTexture(),target=gl.createFramebuffer();
  const tex=gl.TEXTURE_2D,dim=2048;
  gl.uniform1i(gl.getUniformLocation(up,"coast"),unit+2);
  gl.activeTexture(gl.TEXTURE0+unit+2);
  gl.bindTexture(tex,coast);
  gl.texStorage2D(tex,9,gl.R8,dim,dim);
  gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(tex,axis,gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,coast,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Coast mask target");
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return {
    // Rebuild only when the mesh or materials change. The R8 union does
    // not need a depth attachment or a CPU readback.
    bake(layout,view,mask,count){
      const {k,sy}=layout[7].model,mid=layout[2]/2;
      const w=extent*k,h=extent*sy;
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.viewport(0,0,dim,dim);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(view,mid-w/2,mid-h/2,2/w,-2/h);
      gl.uniform1i(mask,1);
      gl.drawArrays(gl.TRIANGLES,0,count);
      gl.uniform1i(mask,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.activeTexture(gl.TEXTURE0+unit+2);
      gl.generateMipmap(tex);
      gl.activeTexture(gl.TEXTURE0);
    },
    draw(x,y,w,h,t,layout,reduced){
      const {k,sy}=layout[7].model,mid=layout[2]/2;
      capture(x,y,w,h);
      gl.uniform4f(rect,(x-mid)/k,(y-mid)/sy,w/k,h/sy);
      gl.uniform1f(time,t);gl.uniform1i(calm,reduced);
      finish();
      gl.activeTexture(gl.TEXTURE0);
    },
    dispose(){
      gl.deleteTexture(coast);gl.deleteFramebuffer(target);
      dispose();
    }
  };
}
