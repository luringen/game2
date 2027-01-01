// The dedicated additive surface uses the battle camera in the XY plane.
// Red stores a linear coverage mask, independent of the UI colour space.
const vs = `#version 300 es
layout(location=0) in vec3 origin;
layout(location=1) in vec3 rightHalf;
layout(location=2) in vec3 upHalf;
layout(location=3) in vec4 tint;
layout(location=4) in float kind;
uniform mat4 vp;
out vec2 v;
out vec4 color;
flat out int shape;
void main(){
  v=vec2(float(gl_VertexID & 1),float((gl_VertexID>>1)&1))*2.-1.;
  gl_Position=vp*vec4(origin+v.x*rightHalf+v.y*upHalf,1.);
  color=tint; shape=int(kind);
}`;
const fs = `#version 300 es
precision highp float;
in vec2 v;
in vec4 color;
flat in int shape;
uniform sampler2D atlas;
out vec4 frag;
void main(){
  float d=length(v), a;
  if (shape<=3 || shape==7){
    int i=min(shape,3);
    vec2 uv=vec2(v.x,-v.y)*.496+.5;
    float m=texture(atlas,(vec2(i&1,i>>1)+uv)*.5).r;
    a=max(0.,m-.018)*1.018*(1.-smoothstep(.93,1.,max(abs(v.x),abs(v.y))));
    if(shape==7) a*=smoothstep(.61,.67,v.x/max(.001,d)); // forward sector
  }else if(shape==8){
    // Curl three tapered blades around the sweep, with a bright edge and a
    // separate translucent inner wake. The instance rotates with the kick.
    float p=fract(atan(v.y,v.x)*.47746483+d*.39);
    float edge=d-.68-.25*p;
    float tail=smoothstep(.02,.94,p)*(1.-smoothstep(.955,1.,p));
    float width=.014+.052*tail;
    a=tail*(.96*exp(-abs(edge)*104.)+.63*exp(-edge*edge/(width*width))
      +.22*exp(-abs(edge+.095)*13.));
  }else if(shape==4){
    a=exp(-5.4*d*d)*(1.-smoothstep(.8,1.,d));
  }else if(shape==5){
    float dd=abs(d-.87);
    a=exp(-dd*47.)*.9+exp(-dd*10.)*.14;
  }else{
    a=exp(-5.*v.y*v.y)*(1.-smoothstep(.65,1.,abs(v.x)));
  }
  float k=a*color.a;
  frag=vec4((color.rgb+.15*max(vec3(0.),color.rgb-.5)*a)*k,k);
}`;
export function makeJadeBatch(gl,image,capacity=1500){
  const prog=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(kind);
    gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  const vp=gl.getUniformLocation(prog,'vp'), tex=gl.createTexture(), buffer=gl.createBuffer(), vao=gl.createVertexArray();
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  const oldFlip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,oldFlip);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);gl.bindVertexArray(vao);
  const data=new Float32Array(14*capacity);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  [3,3,3,4,1].forEach((size,i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,56,[0,12,24,36,52][i]);
    gl.vertexAttribDivisor(i,1);
  });
  gl.bindVertexArray(null);
  let count=0;
  return {
    add(kind,center,side,up,rgb,brightness){
      if(count>=capacity || brightness<=.001)return;
      let p=count++*14;
      data.set(center,p);data.set(side,p+3);data.set(up,p+6);data.set(rgb,p+9);
      data[p+12]=brightness;data[p+13]=kind;
    },
    // This dedicated context is shared by the additive instances only.
    draw(matrix){
      if(!count)return 0;
      gl.useProgram(prog);gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniformMatrix4fv(vp,false,matrix);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count*14);
      gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
      gl.bindVertexArray(null);
      const n=count;count=0;return n;
    },
    dispose(){
      gl.deleteTexture(tex);gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);gl.deleteProgram(prog);
    }
  };
}
