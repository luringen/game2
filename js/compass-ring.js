import {linkAsync} from "./captain-pass.js";

// Bake a seamless revolution into the existing VFX surface before spells
// use it. All fighters share the same texture, including the soft falloff.
const vertex=`#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
out vec4 outColor;
void main(){
  vec2 cell=vec2(gl_FragCoord.x,1152.-gl_FragCoord.y)/vec2(168.,144.);
  float phase=(floor(cell.x)+6.*floor(cell.y))*.130899694;
  vec2 q=(fract(cell)-.5)*2.76;
  float r=length(q);
  vec2 n=q/max(.001,r);
  float sweep=dot(n,vec2(cos(phase),sin(phase)));
  float bright=pow(abs(sweep),9.);
  float d=abs(r-1.);
  float wire=1.-smoothstep(.009,.051,d);
  float edge=1.-smoothstep(.0,.018,abs(r-.966));
  float flare=exp(-d*8.)*(.17+.18*bright);
  float focus=.79+.16*abs(n.y)+.21*bright;
  vec3 light=vec3(.01,.95,.93)*wire*focus+vec3(.0,.53,.52)*edge*
    (.19+.15*bright)+vec3(.0,.82,.86)*flare;
  float alpha=max(max(wire,edge*.8),flare);
  // Small turquoise compass points, flush with the wire.
  vec2 a=abs(q);
  vec2 p=vec2(min(a.x,a.y),max(a.x,a.y)-1.);
  float dist=p.x+abs(p.y)*.71;
  float gem=1.-smoothstep(.132,.156,dist);
  float face=step(0.,q.x*q.y);
  vec3 top=mix(vec3(.02,.62,.65),vec3(.38,1.,.96),face);
  vec3 low=mix(vec3(.0,.25,.32),vec3(.03,.76,.71),face);
  vec3 jewel=mix(low,top,step(0.,p.y));
  jewel+=.19*exp(-abs(p.y)*36.)+.15*bright;
  jewel=mix(jewel,vec3(.03,1.,1.),.61);
  light=mix(light,jewel,gem);
  alpha=max(alpha,gem);
  light+=vec3(.0,.21,.23)*exp(-dist*8.);
  outColor=vec4(min(light,vec3(alpha)),alpha);
}`;

let sheet;
export async function bakeCompass(gl){
  if(sheet)return;
  const program=await linkAsync(gl,vertex,fragment);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.viewport(0,0,1008,1152);
  gl.useProgram(program);
  gl.bindVertexArray(null);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.drawArrays(gl.TRIANGLES,0,3);
  const texture=document.createElement("canvas");
  texture.width=1008;texture.height=1152;
  texture.getContext("2d").drawImage(gl.canvas,0,0);
  gl.deleteProgram(program);
  sheet=texture;
}

export function compass(c,x,y,local,time){
  c.save();
  c.translate(x,y);
  c.globalAlpha*=local?1:.48;
  const r=local?56:46,h=r*.575;
  if(sheet){
    const i=Math.floor(time*12)%48;
    c.drawImage(sheet,i%6*168,Math.floor(i/6)*144,168,144,-r,-h,r*2,h*2);
  }else{
    c.scale(1,.53);
    c.strokeStyle="#26e9dc";c.lineWidth=1.6;
    c.beginPath();c.arc(0,0,r/1.38,0,Math.PI*2);c.stroke();
    c.fillStyle="#79ffec";
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);
      c.beginPath();c.moveTo(0,r*.58);c.lineTo(5,r*.72);
      c.lineTo(0,r*.87);c.lineTo(-5,r*.72);c.fill();
    }
  }
  c.restore();
}
