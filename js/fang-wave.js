import {linkAsync} from "./captain-pass.js";
import {gridMesh} from "./vfx-pass.js";

// One travelling set of fangs, drawn in projectile space. The ridge rises
// above each cutting edge and the inner hooks tuck under the outer pair.
const vertex=`#version 300 es
layout(location=1) in vec2 uv;
uniform float phase;
out vec3 surface;
out vec2 st;
flat out int kind;
void main(){
  int i=gl_InstanceID;
  kind=(i+1)/2;
  float side=(i%2==0)?-1.:1.;
  float u=uv.x,v=uv.y*2.-1.,w=1.-u;
  float flex=sin(phase-5.*u+side*.4);
  st=vec2(u,v);
  float ridge=1.-abs(v);
  if(i==0){
    // A diamond cross-section running to a spear point at the nose.
    float h=min(1.,4.*u)*w;
    surface=vec3(-45.+u*76.,v*21.*h,18.+15.*h*ridge);
  }else if(kind<=2){
    bool outer=kind==1;
    vec2 root=outer?vec2(12.,0.):vec2(-9.,4.);
    vec2 elbow=outer?vec2(-5.,69.):vec2(-35.,48.);
    vec2 tip=outer?vec2(-90.,68.):vec2(-113.,34.);
    tip.y+=4.*flex;
    vec2 tangent=normalize(mix(elbow-root,tip-elbow,u));
    vec2 center=w*w*root+2.*u*w*elbow+u*u*tip;
    float width=(outer?19.:13.)*w*(.6+sin(u*3.14159));
    vec2 p=center+v*width*vec2(tangent.y,-tangent.x);
    surface=vec3(p.x,side*p.y,(outer?4.:-5.)+width*(ridge*.72+v*.19)+flex*2.);
  }else{
    // Three flowing wakes on either side peel away from the back bevels.
    float lane=float(kind-3);
    float y=(8.+lane*19.)*(1.-.26*u)+flex*(3.+u*9.);
    y+=v*(19.-lane*3.)*w;
    surface=vec3(-11.-lane*16.-u*(202.-lane*26.),side*y,-20.-lane);
  }
  gl_Position=vec4((surface.x+70.)/160.,-surface.y/90.,-surface.z/48.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D ink;
uniform float phase;
uniform int jade;
in vec3 surface;
in vec2 st;
flat in int kind;
out vec4 result;
void main(){
  float u=st.x,v=st.y;
  float edge=abs(v);
  if(kind>=3){
    vec2 uv=vec2(fract(u*.73-phase*.043+float(kind)*.29),.5+.43*v);
    float smoke=texture(ink,uv).r;
    float thread=abs(v+.26*sin(15.*u-phase)+.25*(smoke-.5));
    float glow=(.06+smoke*smoke*.72+1.6*(1.-smoothstep(.01,.13,thread)))*
      (1.-smoothstep(.24,1.,edge))*(1.-u)*(1.-u);
    result=vec4((jade==2?vec3(.47,.13,.98):jade==1?vec3(.012,.86,.33):vec3(.86,.012,.054))*glow,glow*.23);
    return;
  }
  vec3 n=normalize(cross(dFdx(surface),dFdy(surface)));
  float key=dot(n*sign(n.z),normalize(vec3(.59,-.34,.73)));
  float facet=.08+.21*step(.28,key)+.34*step(.74,key);
  float bevel=smoothstep(.72,.79,edge);
  float gleam=1.-smoothstep(.01,.11,abs(u-.48-.36*sin(phase)+v*.08));
  float spine=1.-smoothstep(.01,.12,edge);
  float pixel=min(.6,fwidth(v));
  float razor=smoothstep(.78,.93,edge+pixel*.27);
  float coverage=smoothstep(0.,max(.001,pixel),1.-edge);
  vec3 color=mix(vec3(.13,.001,.012),vec3(2.4,.046,.128),facet);
  color+=vec3(1.7,.06,.09)*bevel+vec3(2.5,.23,.17)*spine;
  color+=vec3(2.9,1.1,.89)*(razor+gleam*(.12+bevel*.53)+smoothstep(.68,1.,u));
  if(kind==0)color+=vec3(3.,.55,.37)*(1.-edge);
  if(jade==2)color=vec3(mix(color.g,color.r,.52),mix(color.g,color.r,.23),color.r);
  else if(jade==1)color=vec3(color.g,color.r,mix(color.b,color.r,.41));
  result=vec4(color*.25,.94)*coverage;
}`;

export async function makeFangEmitter(gl){
  const program=await linkAsync(gl,vertex,fragment);
  const surface=gridMesh(gl,28,8,()=>[0,0,0]);
  const phase=gl.getUniformLocation(program,"phase");
  const jade=gl.getUniformLocation(program,"jade");
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,"ink"),0);
  return (fx,detail,calm)=>{
    gl.useProgram(program);
    gl.uniform1f(phase,calm?0:fx.time*14);
    gl.uniform1i(jade,fx.slot==="jadePalm"?fx.source?.skin==="eclipse_monk"?2:1:0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    surface(calm||detail===0?7:11);
  };
}
