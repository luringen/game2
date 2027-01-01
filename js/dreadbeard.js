import {linkAsync} from "./captain-pass.js";

// One instanced draw on the live knuckles (and the old gunner’s shoulders).
// Sample after posing. Test against the skin without ever
// writing the wisps into the silhouette/depth attachment.
export async function shadowFlames(gl,focused=false){
  const program=await linkAsync(gl,`#version 300 es
uniform vec3 sockets[${focused?2:4}];
uniform vec3 clock;
out vec2 p;
flat out float seed;
void main(){
  seed=float(gl_InstanceID);
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1);
  p=mix(vec2(-1.,-.53),vec2(1.,1.62),corner);
  vec3 center=sockets[gl_InstanceID];
  float size=${focused?".277+.076*clock.y":"seed<2.?.31:.225"};
  gl_Position=vec4((center.xy+size*p)/2.5,-center.z/4.,1.);
}`,`#version 300 es
precision highp float;
uniform vec3 clock;
in vec2 p;
flat in float seed;
out vec4 color;
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 q){
  vec2 a=floor(q),b=fract(q);
  b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
             mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
void main(){
  float t=clock.x*1.7+seed*3.7;
  float side=mod(seed,2.)*2.-1.;
  float y=max(p.y,0.);
  float rise=smoothstep(-.25,.48,p.y);
  float fade=(1.-smoothstep(.68,1.58,p.y))*smoothstep(-.52,-.25,p.y);
  float x=p.x-rise*side*(.21+.19*sin(6.7*y-t+.56*sin(t+y*3.)));
  vec2 uv=vec2(x*4.6,p.y*3.2-t);
  float f=noise(uv)+.42*noise(uv*2.7+t*.47)+.17*noise(uv*6.2);
  float r=length(p);
  float hands=1.-step(2.,seed);
  float w=mix(.22,.37,hands)*(1.-.52*y);
  float d=mix(r-w,abs(x)-w,rise)+(.78-f)*.39;
  float smoke=(1.-smoothstep(-.12,.10,d))*fade;
  float trail=exp(-19.*abs(d+.052))*fade*smoothstep(.35,1.18,f);
  float core=exp(-18.*abs(r-.28+.15*(.75-f)))*(1.-rise)*hands;
  float aura=exp(-8.*r*r)*hands;
  ${focused?`float pulse=.92+.10*sin(2.2*t)+.48*clock.y;
  vec3 jade=vec3(.035,.88,.55),mint=vec3(.58,1.,.85);
  float spark=trail*.74+core*.95+aura*.38;
  vec3 fire=mix(vec3(.01,.038,.033),jade*.35,f*max(.12,1.-y))*smoke;
  fire+=(jade*min(spark,.79)+mint*max(0.,spark-.79))*pulse;
  float alpha=max(smoke*.64,min(1.,spark*.74));`:`vec3 violet=vec3(.54,.034,1.25);
  vec3 fire=mix(vec3(.015,.002,.025),vec3(.19,.012,.33),f*max(.12,1.-y)*.8)*smoke;
  float spark=trail*(1.+clock.z)+core*(1.08+clock.y)+.32*aura;
  fire+=spark*violet+vec3(.47,.35,.55)*max(0.,spark-1.);
  float alpha=max(smoke*.89,min(1.,spark*.7));`}
  color=vec4(fire,alpha)*(1.-smoothstep(.78,.97,abs(p.x)))${focused?"*clock.y":""};
}`);
  const pos=gl.getUniformLocation(program,"sockets[0]"),clock=gl.getUniformLocation(program,"clock");
  const count=focused?2:4,points=new Float32Array(3*count);
  return (tip,t,glide)=>{
    if(focused&&tip.cast<.01)return;
    for(let i=0;i<count;i++){
      const p=i===0?tip.hand:i===1?tip.offhand:tip.shoulders[i-2];
      points[i*3]=p.x/37.44;
      points[i*3+1]=-(p.y+9.6)/37.44;
      points[i*3+2]=p.depth+(focused?.073:i<2?-.028:-.033);
    }
    gl.useProgram(program);gl.bindVertexArray(null);
    gl.uniform3fv(pos,points);gl.uniform3f(clock,t,tip.cast,glide);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
    gl.disable(gl.BLEND);gl.depthMask(true);
  };
}

export function sparks(c,tip,t,glide,lift,preview,focused=false){
  c.save();
  if(preview)jadeRing(c,0,20,17.4,t);
  const opacity=c.globalAlpha;
  const count=focused?8+Math.round(8*tip.cast):28;
  for(let i=0;i<count;i++){
    const u=(t*.63+.618*i)%1;
    const p=!focused&&i<8?tip.shoulders[i%2]:i%2?tip.hand:tip.offhand;
    const x=p.x/1.2+6*sin(27*i+4*u)+(i%2?1:-1)*u*3;
    c.globalAlpha=opacity*Math.sin(u*PI)*(focused?.8*tip.cast:.89);
    c.fillStyle=focused?(i%3?"#34e49b":"#9dffe2"):i%3?"#c34bff":"#f8cfff";
    c.beginPath();c.ellipse(x,p.y/1.2-(i<8?11:19)*u,.19,.38,i,0,2*PI);c.fill();
  }
  if(glide){
    c.globalAlpha=opacity*glide;
    glow(c,0,14-lift,31,"#ae34ff87");
  }
  c.restore();
}

const {sin,PI}=Math;
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(.47,"#8d0cf348");
  g.addColorStop(1,"#5500b000");
  c.fillStyle=g;
  c.fillRect(x-r,y-r,2*r,2*r);
}
export function jadeRing(c,x,y,r,t){
  c.save();c.translate(x,y);c.scale(r,r*.49);
  const halo=c.createRadialGradient(0,0,.84,0,0,1.14);
  halo.addColorStop(0,"#23ce9100");halo.addColorStop(.53,"#23ce914d");halo.addColorStop(1,"#23ce9100");
  c.fillStyle=halo;c.fillRect(-1.14,-1.14,2.28,2.28);
  const edge=c.createLinearGradient(-1,-.4,1,.4);
  edge.addColorStop(0,"#9bfadd");edge.addColorStop(.55,"#1bb887");edge.addColorStop(1,"#59ffc2");
  c.lineWidth=.024;c.strokeStyle=edge;
  c.globalAlpha*=.73+.065*sin(t*3);
  c.beginPath();c.arc(0,0,1,0,2*PI);c.stroke();
  c.restore();
}
