import {link} from "./captain-pass.js";
import {atmosphere} from "./mystic-electric.js";
import {radianceCodec,outputTransform} from "./pbr-shading.js";

const triangle=`#version 300 es
out vec2 st;
void main(){
  st=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*st-1.,0.,1.);
}`;
const header=`#version 300 es
precision highp float;
in vec2 st;
uniform highp sampler2D scene;
out vec4 result;
`+atmosphere+radianceCodec;

// Pool all four samples in linear space before reducing resolution. A
// shoulder limits isolated specular glints on moving, subpixel geometry.
const extract=header+`
void main(){
  ivec2 origin=2*ivec2(gl_FragCoord.xy),last=textureSize(scene,0)-1;
  vec3 total=vec3(0.);
  for(int i=0;i<4;i++){
    vec3 c=decodeLight(texelFetch(scene,min(last,origin+ivec2(i&1,i>>1)),0).rgb);
    float peak=max(c.r,max(c.g,c.b));
    float l=max(0.,peak-gain_threshold);
    total+=c*(l/(.3+l))/(1.+.26*peak);
  }
  result=vec4(total/16.,1.);
}`;

const resolve=header+outputTransform+`
uniform highp sampler2D glow;
void main(){
  vec3 light=decodeLight(texelFetch(scene,ivec2(gl_FragCoord.xy),0).rgb);
  // Hardware trilinear reconstruction blends six mip levels with three taps.
  vec3 spill=1.44*textureLod(glow,st,.83).rgb+1.56*textureLod(glow,st,2.45).rgb+
             textureLod(glow,st,4.22).rgb;
  result=vec4(display(tone(light+gain_bloom*spill)),1.);
}`;

// The lobby renders before characters, projectiles and UI. Resolve to the
// same canvas; no second full-resolution depth buffer or CPU readback.
export function makeBloom(gl){
  function program(code){
    const p=link(gl,triangle,code);
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p,"scene"),15);
    return p;
  }
  const down=program(extract),up=program(resolve);
  gl.uniform1i(gl.getUniformLocation(up,"glow"),4);
  const target=gl.createFramebuffer(),scene=gl.createTexture(),glow=gl.createTexture();
  function allocate(w,h,mips){
    const tex=gl.TEXTURE_2D;
    gl.texImage2D(tex,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);
    if(mips)gl.texParameteri(tex,gl.TEXTURE_MAX_LEVEL,5);
  }
  let width=0,height=0;
  return ()=>{
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const u=Math.ceil(w/2),v=Math.ceil(h/2),resize=w!==width||h!==height;
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D,scene);
    if(resize)allocate(w,h,false);
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D,glow);
    if(resize){
      width=w;height=h;
      allocate(u,v,true);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,glow,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Ship bloom target");
    }
    gl.viewport(0,0,u,v);
    gl.useProgram(down);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0,0,w,h);
    gl.useProgram(up);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
  };
}
