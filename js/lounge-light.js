import {link} from "./captain-pass.js";
import {RISE} from "./quay-geometry.js";
import {mountVertex} from "./quay-shaders.js";

// The ship and the orthographic pitch are fixed. Bake contact shadows in
// projected world space once so they stay anchored as the camera travels.
const heightVertex=`#version 300 es
layout(location=0) in vec3 position;
${mountVertex}
uniform vec4 extent;
void main(){
  vec3 v=mounted(position);
  vec2 p=v.xy-vec2(0.,${RISE}*v.z);
  gl_Position=vec4((p-extent.xy)/extent.zw,-v.z/850.,1.);
}`;
const resolveVertex=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const resolveFragment=`#version 300 es
precision highp float;
uniform highp sampler2D heights;
uniform highp sampler2DShadow depths;
uniform bool recessed;
uniform vec4 extent;
in vec2 uv;
out vec2 light;
void main(){
  // Compare paired horizons. Their slopes cancel on continuous surfaces,
  // including the vertical paneling. Recesses retain the nearby occlusion.
  ivec2 at=ivec2(gl_FragCoord.xy);
  float z=texelFetch(heights,at,0).r;
  if(z==1.){light=vec2(1.);return;}
  vec2 spacing=2.*extent.zw/vec2(textureSize(heights,0));
  float cavity=0.;
  vec2 axis=vec2(1.,0.);
  for(int i=0;i<16;i++){
    float r=3.+float(i*i)*.16;
    ivec2 offset=ivec2(round(axis*r/spacing));
    vec2 h=1700.*(z-vec2(texelFetch(heights,at+offset,0).r,texelFetch(heights,at-offset,0).r));
    vec2 slope=h*inversesqrt(h*h+r*r);
    cavity+=max(0.,slope.x+slope.y);
    axis=mat2(-.7374,.6755,-.6755,-.7374)*axis;
  }
  // The second channel stores sun visibility just above deck level.
  // Filtering it at several scales softens tall structures' cast shadows.
  // Campaign stores its lower floor on the same viewing ray. Move
  // the lookup to the receiver in sun space before filtering the atlas.
  float dz=recessed?min(0.,(.5-z)*1700.):0.;
  vec2 sun=uv+vec2(.73,.48+${RISE})*dz/(2.*extent.zw);
  light=vec2(1.-min(.74,cavity*.069),texture(depths,vec3(sun,.497-dz/1700.)));
}`;

export function bakeShipLight(gl,draw,extent,depthFragment,recessed=false){
  const width=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)),height=width>>1;
  const fbo=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.viewport(0,0,width,height);
  const target=(unit,format,attachment,levels)=>{
    const map=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,map);
    gl.texStorage2D(gl.TEXTURE_2D,levels,format,width,height);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,levels===1?gl.NEAREST:gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,levels===1?gl.NEAREST:gl.LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,attachment,gl.TEXTURE_2D,map,0);
    return map;
  };
  const pass=(vs,fs)=>{
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Ship light atlas");
    const program=link(gl,vs,fs);
    gl.useProgram(program);
    gl.uniform4fv(gl.getUniformLocation(program,"extent"),extent);
    return program;
  };
  const heights=target(13,gl.DEPTH_COMPONENT16,gl.DEPTH_ATTACHMENT,1);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  const caster=pass(heightVertex,depthFragment);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  draw();
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,null,0);
  const map=target(12,gl.RG8,gl.COLOR_ATTACHMENT0,6);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
  const resolve=pass(resolveVertex,resolveFragment);
  gl.uniform1i(gl.getUniformLocation(resolve,"recessed"),recessed);
  gl.uniform1i(gl.getUniformLocation(resolve,"heights"),13);
  gl.uniform1i(gl.getUniformLocation(resolve,"depths"),5);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.deleteFramebuffer(fbo);
  gl.deleteTexture(heights);
  gl.deleteProgram(caster);
  gl.deleteProgram(resolve);
  return map;
}
