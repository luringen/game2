import {linkAsync} from "./captain-pass.js";
import {atmosphere} from "./mystic-electric.js";
import {radianceCodec,outputTransform} from "./pbr-shading.js";

const triangle=`#version 300 es
void main(){
  vec2 st=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*st-1.,0.,1.);
}`;
export const bloomHeader=`#version 300 es
precision highp float;
precision highp int;
uniform ivec2 offset;
uniform highp sampler2D scene;
out vec4 result;
`+atmosphere+radianceCodec;

// Pool all four samples in linear space before reducing resolution. A
// shoulder limits isolated specular glints on moving, subpixel geometry.
const extract=bloomHeader+`
void main(){
  ivec2 origin=2*ivec2(gl_FragCoord.xy)-offset,last=textureSize(scene,0)-1;
  if(any(lessThan(origin,ivec2(-1)))||any(greaterThan(origin,last))){
    result=vec4(0.,0.,0.,1.);
    return;
  }
  vec3 total=vec3(0.);
  for(int i=0;i<4;i++){
    ivec2 pixel=clamp(origin+ivec2(i&1,i>>1),ivec2(0),last);
    vec3 c=decodeLight(texelFetch(scene,pixel,0).rgb);
    float peak=max(c.r,max(c.g,c.b));
    float l=max(0.,peak-gain_threshold);
    total+=c*(l/(.3+l))/(1.+.26*peak);
  }
  result=vec4(total/16.,1.);
}`;

const resolve=bloomHeader+outputTransform+`
uniform highp sampler2D glow;
uniform bool moored,island,cabin;
// Neutral black point for Campaign slate. Roll off only the brightest
// amber and cyan radiance, leaving dark pigment differences legible.
vec3 islandGrade(vec3 light){
  vec3 c=tone(light);
  float l=dot(c,vec3(.2126,.7152,.0722));
  float toe=smoothstep(.001,.061,l);
  vec3 balance=mix(vec3(1.015,.993,.94),vec3(1.035,1.,.965),toe);
  return max(vec3(0.),mix(vec3(l),c,1.04-.08*smoothstep(.39,.94,l)))*
         balance*mix(.83,1.07,toe)+vec3(.00052,.00061,.00058);
}
uniform int loungeQuality;
// Scene-referred grade. Use the same soft shoulder as the deck, then
// a split tone before the single sRGB conversion, never on the HUD.
vec3 cabinGrade(vec3 light){
  vec3 c=tone(light);
  float l=dot(c,vec3(.2126,.7152,.0722));
  float mid=smoothstep(.006,.22,l);
  // Walnut shadows, warm brass above mid grey and a protected cyan shoulder.
  vec3 balance=mix(vec3(.94,.94,.975),vec3(1.05,1.,.945),mid);
  float contrast=mix(.82,1.065,smoothstep(.002,.17,l));
  vec3 pigment=mix(vec3(l),c,1.06-.065*smoothstep(.18,.8,l));
  return max(pigment,vec3(0.))*balance*contrast+vec3(.00055,.00072,.00105)*(1.-mid);
}
vec3 grade(vec3 linearRGB){
  vec3 c=tone(linearRGB);
  float l=dot(c,vec3(.2126,.7152,.0722));
  float lift=smoothstep(.015,.31,l);
  vec3 tint=mix(vec3(.85,.91,1.04),vec3(1.035,1.,.945),lift);
  vec3 vibrant=mix(vec3(l),c,1.055-.072*smoothstep(.38,.93,l));
  return max(vibrant,vec3(0.))*tint+vec3(.0009,.001,.0024)*(1.-lift);
}
uniform vec4 lenses[4],worldRect;
uniform int lensCount;
void main(){
  vec2 at=gl_FragCoord.xy;
  vec2 size=vec2(textureSize(scene,0));
  // Only bend the lit ship. The HUD, characters and hit coordinates stay fixed.
  if(lensCount>0){
    vec2 world=worldRect.xy+vec2(at.x/size.x,1.-at.y/size.y)*worldRect.zw;
    for(int i=0;i<lensCount;i++){
      vec2 d=world-lenses[i].xy;
      float k=(lenses[i].w-1.)*(1.-smoothstep(100.,5200.,dot(d,d)));
      at+=(d*.29+vec2(-d.y,d.x)*.15)*vec2(1.,-1.)*size/worldRect.zw*k;
    }
  }
  vec4 pixel=lensCount==0?texelFetch(scene,ivec2(at),0):textureLod(scene,at/size,0.);
  vec3 light=decodeLight(pixel.rgb);
  vec2 st=(at+vec2(offset))*.5/vec2(textureSize(glow,0));
  // Hardware trilinear reconstruction blends six mip levels with three taps.
  vec3 spill;
  if(island){
    spill=1.77*textureLod(glow,st,.49).rgb+1.09*textureLod(glow,st,1.92).rgb+
          .47*textureLod(glow,st,3.62).rgb;
  }else{
    spill=1.44*textureLod(glow,st,.83).rgb+1.56*textureLod(glow,st,2.45).rgb+
          textureLod(glow,st,4.22).rgb;
  }
  float coverage=moored?pixel.a:1.;
  if(loungeQuality>=2){
    if(loungeQuality>=3&&pixel.a>.99){
      // Sharpen in the bounded radiance encoding. Limit the residual
      // near exposed lamps and the edge of the transparent deck.
      vec2 uv=at/size,d=1./size;
      vec3 softness=.25*(textureLod(scene,uv+vec2(d.x,0.),0.).rgb+
        textureLod(scene,uv-vec2(d.x,0.),0.).rgb+
        textureLod(scene,uv+vec2(0.,d.y),0.).rgb+
        textureLod(scene,uv-vec2(0.,d.y),0.).rgb);
      vec3 detail=clamp((island?.42:.24)*(pixel.rgb-softness),island?-.015:-.009,island?.017:.012);
      light=decodeLight(clamp(pixel.rgb+detail,0.,1.));
    }
  }
  vec3 mapped=island?islandGrade(light+gain_bloom*.42*spill):
    cabin?cabinGrade(light+gain_bloom*.49*spill):
    loungeQuality>=2?grade(light+gain_bloom*.74*spill):tone(light+gain_bloom*spill);
  result=vec4(display(mapped)*coverage,coverage);
}`;

// The coarsest glow texel covers 2 * 2^5 scene pixels. Anchor all six
// levels to the shipRaster grid, including at negative deck coordinates.
// GL starts at bottom left, while world Y increases down the screen.
const lastLevel=5,period=2<<lastLevel;
export function bloomGrid(x,y,w,h){
  const align=n=>Math.ceil((n+period-1)/period)*(period/2);
  return [x&(period-1),(-y-h)&(period-1),align(w),align(h)];
}

// Pool HDR highlights on the same world-aligned grid.
// Each renderer owns its sampler bindings and final colour transform.
export function prepareBloom(gl,resolveShader=resolve){
  return Promise.all([linkAsync(gl,triangle,extract),linkAsync(gl,triangle,resolveShader)]);
}

export function bloomPyramid(gl,sceneUnit,glowUnit,[down,up]){
  for(const p of [down,up]){
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p,"scene"),sceneUnit);
  }
  const downOffset=gl.getUniformLocation(down,"offset"),upOffset=gl.getUniformLocation(up,"offset");
  gl.uniform1i(gl.getUniformLocation(up,"glow"),glowUnit);
  const target=gl.createFramebuffer(),scene=gl.createTexture(),glow=gl.createTexture();
  function allocate(w,h,mips){
    const tex=gl.TEXTURE_2D;
    gl.texImage2D(tex,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    if(mips)gl.texParameteri(tex,gl.TEXTURE_MAX_LEVEL,lastLevel);
  }
  let width=0,height=0;
  function capture(x,y,spanX,spanY){
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const [dx,dy,u,v]=bloomGrid(Math.round(x*w/spanX),Math.round(y*h/spanY),w,h);
    const resize=w!==width||h!==height;
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0+sceneUnit);
    gl.bindTexture(gl.TEXTURE_2D,scene);
    if(resize)allocate(w,h,false);
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.activeTexture(gl.TEXTURE0+glowUnit);
    gl.bindTexture(gl.TEXTURE_2D,glow);
    if(resize){
      width=w;height=h;
      allocate(u,v,true);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,glow,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Ship bloom target");
    }
    gl.viewport(0,0,u,v);
    gl.useProgram(down);
    gl.uniform2i(downOffset,dx,dy);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0,0,w,h);
    gl.useProgram(up);
    gl.uniform2i(upOffset,dx,dy);
  }
  function finish(){
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
  }
  function dispose(){
    gl.deleteFramebuffer(target);gl.deleteTexture(scene);gl.deleteTexture(glow);
    gl.deleteProgram(down);gl.deleteProgram(up);
  }
  return {up,capture,finish,dispose};
}

// The lobby renders before characters, projectiles and UI.
export function makeBloom(gl,programs){
  const {up,capture,finish}=bloomPyramid(gl,15,4,programs);
  const island=gl.getUniformLocation(up,"island"),cabin=gl.getUniformLocation(up,"cabin");
  const mooring=gl.getUniformLocation(up,"moored"),quality=gl.getUniformLocation(up,"loungeQuality");
  const lenses=gl.getUniformLocation(up,"lenses[0]"),count=gl.getUniformLocation(up,"lensCount");
  const rect=gl.getUniformLocation(up,"worldRect"),fields=new Float32Array(16);
  return (x,y,spanX,spanY,moored,positions,detail=0,campaign=false,lobby=false)=>{
    capture(x,y,spanX,spanY);
    let n=0;
    for(let i=0;i<16;i+=4)if(positions?.[i+3]>1){
      fields.set(positions.subarray(i,i+4),4*n++);
    }
    gl.uniform1i(count,n);
    if(n){
      gl.uniform4f(rect,x,y,spanX,spanY);
      gl.uniform4fv(lenses,fields);
    }
    gl.uniform1i(mooring,moored?1:0);
    gl.uniform1i(island,campaign?1:0);
    gl.uniform1i(cabin,lobby?1:0);
    gl.uniform1i(quality,detail);
    finish();
  };
}
