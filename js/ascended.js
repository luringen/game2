import {linkAsync} from "./captain-pass.js";

// A small seamless noise tile shared by all instances on the actor canvas.
// Interpolate multiple octaves on the GPU, advecting the UVs continuously.
export function noiseTile(gl){
  const pixels=new Uint8Array(64*64*2);
  let seed=12719;
  for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    pixels[i]=seed>>>24;
  }
  const tile=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tile);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,64,64,0,gl.RG,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tile;
}

const vertex=`#version 300 es
layout(std140) uniform Warrior { mat4 joints[130]; };
uniform vec2 facing,drift;
uniform vec3 clock;
uniform int particles;
uniform vec4 anchors[3];
out vec2 uv;
out vec3 weight;
flat out int kind;
const float tau=6.2831853;
float rand(float x){return fract(sin(x*61.732+1.86)*4127.379);}
vec3 joint(int k){
  vec4 a=anchors[k];
  return (joints[int(a.w)]*vec4(a.xyz,1.)).xyz;
}
void main(){
  float t=clock.x,power=clock.y,i=float(gl_InstanceID);
  float seed=rand(i),x=float(gl_VertexID%2)*2.-1.;
  float u=float(gl_VertexID/2)/64.;
  vec3 right=vec3(facing.y,-facing.x,0.),look=vec3(-facing,0.);
  mat3 cam=transpose(mat3(right,.875*vec3(0,0,1)-.484*look,.484*vec3(0,0,1)+.875*look));
  vec3 root=joint(0);
  vec3 q;
  float opacity=1.,mint=0.,drag=0.;
  if(particles==1){
    kind=4;
    u=float(gl_VertexID/2);
    float life=fract(t*(.27+.25*seed)+rand(i+41.));
    float a=i*2.39996+life*1.35+.63*sin(t*.71+i*4.);
    float radius=.28+.38*rand(i+18.)+.105*life;
    q=cam*(vec3(radius*cos(a),radius*sin(a),-.86+1.99*life)+root*.33);
    vec2 quad=vec2(x,2.*u-1.);
    float size=(.016+.018*rand(i+9.)+.009*power)*(.5+.5*sin(life*3.14159));
    q.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*quad*size*vec2(.68,1.42);
    opacity=sin(life*3.14159);
    mint=step(.51,seed); drag=life*.63;
  }else if(i<5.){
    // Winding, tapered strips in model space. The outer lip rolls around
    // the centreline so a ribbon never disappears entirely edge-on.
    kind=0;
    float age=fract(t*(.134+.054*seed)+i*.214+.09);
    float a=t*(.84+.53*seed)+i*2.39996+u*(2.85+1.7*seed)+.26*sin(6.*u-t*1.27+i);
    float taper=pow(max(0.,sin(u*3.14159)),.72);
    float h=-1.24+age*1.46+u*1.02+.09*sin(a*1.8+t+i);
    float r=.495+.094*sin(a*2.-t)+.137*u+.073*power;
    float width=(.066+.093*seed+.04*power)*taper;
    vec3 n=vec3(cos(a),sin(a),0.);
    vec3 p=n*r+vec3(0,0,h);
    // Keep a soft cross-section where the ribbon turns edge-on.
    vec3 tangent=cam*vec3(-n.y*r,n.x*r,.27);
    vec2 across=vec2(-tangent.y,tangent.x)/max(.035,length(tangent.xy));
    q=cam*(p+root*.66+x*width*.22*n);
    q.xy+=across*x*width;
    opacity=taper*smoothstep(-.98,-.6,h)*(1.-smoothstep(.72,1.31,h))*sin(age*3.14159);
    mint=step(3.5,i); drag=.12+u*u*.68;
  }else if(i<9.){
    kind=1;
    // Use skinned wrist anchors, including when a cast crosses the body.
    float a=u*5.26+t*(2.32+seed)+i*3.14;
    float r=.102+(.024+.022*power)*x+.018*sin(a*2.+t);
    vec3 p=joint(i<7.?1:2)+vec3(r*cos(a),r*sin(a),-.112+.175*u+.028*x+.029*sin(a*1.6));
    q=cam*p;mint=mod(i,2.);opacity=sin(3.14159*u);
  }else if(i<11.){
    kind=2;
    float a=tau*u;
    float r=i==9.?.535:.456;
    q=cam*vec3((r+.038*x)*vec2(cos(a),sin(a)),-.941);
    mint=i==9.?1.:0.;
  }else{
    kind=3;
    float a=u*4.86+t*(.41+seed*.38)+i*2.4;
    float r=.43+.19*x+.12*sin(2.*a-t);
    q=cam*vec3(r*cos(a),r*sin(a),-.836+.063*sin(a*3.+t)+x*.103);
    opacity=sin(3.14159*u);
    drag=.38*u;
  }
  q.xy-=drift*drag;
  gl_Position=vec4(q.xy/2.5,-q.z/4.,1.);
  uv=vec2(u,x);
  weight=vec3(opacity,mint,i);
}`;

const fragment=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D flows;
uniform vec3 clock;
in vec2 uv;
in vec3 weight;
flat in int kind;
out vec4 color;
const vec3 purple=vec3(.467,.212,.851),violet=vec3(.694,.478,1.);
const vec3 dark=vec3(.145,.071,.247),teal=vec3(.125,.91,.875),hot=vec3(.63,1.,.957);
void main(){
  float t=clock.x,power=clock.y,u=uv.x,x=uv.y;
  vec3 tint=mix(purple,teal,weight.y),core=mix(violet,hot,weight.y);
  vec3 rgb;
  float alpha=0.;
  if(kind==4){
    vec2 p=vec2(x,2.*u-1.);
    float d=abs(p.x)+abs(p.y);
    rgb=core*1.75*(1.-smoothstep(.05,.81,d))+tint*.34*exp(-dot(p,p)*3.);
  }else if(kind==2){
    float angle=6.283185*u;
    float mark=abs(sin(angle*4.-t*.52));
    float bright=pow(.5+.5*cos(angle*3.+t*.73),5.);
    float line=exp(-abs(x)*8.)*(.4+.72*bright);
    float rune=1.-smoothstep(.2,.8,abs(x)+mark*4.);
    rgb=tint*(line+.42*rune+.053*exp(-abs(x)*2.))+core*.42*rune;
  }else{
    vec2 p=vec2(8.*u-t*1.85+weight.z*17.,1.35*x+t*.47);
    vec2 n=texture(flows,p/64.).rg-.5;
    n+=.44*(texture(flows,(p*2.61+1.41*n+vec2(-t,.3*t))/64.).gr-.5);
    float warp=x+.68*n.x+.095*sin(u*13.+t*2.+weight.z);
    float haze=(1.-smoothstep(.05,.96,abs(warp)))*(.75+.46*n.y);
    float edge=exp(-10.*abs(warp-.24))*(.78+.62*n.x)+.31*exp(-16.*abs(warp+.39+n.y*.55));
    float flux=.85+.15*sin(t*2.4+weight.z+u*6.);
    if(kind==3){
      alpha=haze*.43;
      rgb=dark*.66*haze+purple*.40*haze*haze;
    }else{
      rgb=(tint*haze*.54+core*edge*1.3)*flux*(kind==1?1.43:1.28);
      alpha=haze*.18;
    }
  }
  float k=clock.z*weight.x*(.88+.53*power);
  color=vec4(rgb*k,alpha*k);
}`;

// Two bounded draws for the entire effect. Share the actor depth attachment
// and skin palette, and leave the transparent layers out of depth writes.
export async function ascended(gl,anchors){
  const program=await linkAsync(gl,vertex,fragment),tile=noiseTile(gl);
  const keys=Object.keys(anchors);
  const [facing,drift,clock,particles]=["facing","drift","clock","particles"].map(k=>gl.getUniformLocation(program,k));
  gl.uniformBlockBinding(program,gl.getUniformBlockIndex(program,"Warrior"),0);
  gl.useProgram(program);
  gl.uniform4fv(gl.getUniformLocation(program,"anchors[0]"),["Spine","LeftHand","RightHand"].flatMap(k=>[...anchors[k],keys.indexOf(k)]));
  gl.uniform1i(gl.getUniformLocation(program,"flows"),3);
  return (f,t,a,power,calm)=>{
    gl.useProgram(program);gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tile);
    gl.uniform2f(facing,Math.cos(a),Math.sin(a));
    gl.uniform2f(drift,f.trailX||0,-(f.trailY||0)*.71);
    const strength=(f.echo?.48:1)*(calm?.45:1)*(1-(f.fade||0));
    gl.uniform3f(clock,calm?0:t,power,strength);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(particles,0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,130,f.echo?9:14);
    if(!calm&&!f.echo){
      gl.uniform1i(particles,1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,32);
    }
    gl.disable(gl.BLEND);gl.depthMask(true);gl.activeTexture(gl.TEXTURE0);
  };
}
