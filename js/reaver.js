import {linkAsync} from "./captain-pass.js";
import {headZ,headWidth,headDepth,headHeight,neck} from "./warhammer.js";

// Two histories per fighter, each with sixteen heel/tip pairs in camera
// space. A cast can end or be interrupted without connecting separate cuts.
const capacity=16,stride=capacity*8;
export function sampleEdges(history,f,m,a,t){
  const cast=f.riftCast;
  const hammer=!!cast?.hammer;
  if(cast?.slot!=="a"||!(hammer?m.draw:m.bladeDraw)||f.fallPhase||f.stun)return null;
  const age=t-cast.time,spin=cast.swing===(hammer?2:3);
  const life=spin?.208:.102;
  if(age<0||age>(spin?.61:.375))return null;
  let path=history.get(f);
  if(!path){
    path={samples:new Float32Array(2*stride)};
    history.set(f,path);
  }
  const data=path.samples;
  if(cast!==path.cast||age<path.at||age-path.at>.09){
    path.cast=cast;path.count=0;
  }
  if(path.count&&age===path.at)return path.count>1?path:null;
  // Keep the most recent point live at high frame rates without shortening
  // the trail. On slow frames measure velocity over the actual sample time.
  if(path.count<2||age-data[11]>=life/(capacity-1)){
    for(const k of [0,stride])data.copyWithin(k+8,k,k+stride-8);
    path.count=Math.min(capacity,path.count+1);
  }
  while(path.count>2&&age-data[(path.count-2)*8+3]>life)path.count--;
  const s=Math.sin(a),d=Math.cos(a),pose=m.pose;
  for(let hand=0;hand<(hammer?1:2);hand++){
    const j=pose.length-(hammer?48:32)+16*hand,k=hand*stride;
    for(let i=0;i<2;i++){
      const v=hammer?(i?headZ(1.19):.704):i?.83:spin?.43:.15;
      const x=pose[j+12]+pose[j+8]*v,y=pose[j+13]+pose[j+9]*v,z=pose[j+14]+pose[j+10]*v;
      const depth=-d*x-s*y;
      data[k+i*4]=s*x-d*y;
      data[k+i*4+1]=.875*z-.484*depth;
      data[k+i*4+2]=.484*z+.875*depth;
    }
    const distance=Math.hypot(data[k+4]-data[k+12],data[k+5]-data[k+13],data[k+6]-data[k+14]);
    const speed=path.count>1?distance/Math.max(.001,age-data[k+11]):0;
    const active=hammer?m.cut*m.draw:spin?m.spin:m.cut*(1-Math.max(0,hand?-m.lead:m.lead));
    data[k+3]=age;
    data[k+7]=active*Math.min(1,Math.max(0,(speed-2)/(spin?13:19)));
  }
  path.at=age;path.life=life;path.spin=spin;
  return path.count>1?path:null;
}

export async function hammerCharge(gl,anchors){
  const names=Object.keys(anchors),bodyJoints=names.length;
  const bone=name=>"joints["+names.indexOf(name)+"]*vec4("+anchors[name].join(",")+",1.)";
  const program=await linkAsync(gl,`#version 300 es
layout(std140) uniform Warrior { mat4 joints[130]; };
uniform vec2 view;
uniform vec2 charge;
uniform vec2 sparks;
uniform vec4 path[64];
uniform vec4 sweep;
out vec3 uv;
out float gain;
flat out float ribbon;
vec3 headPoint(vec3 p){
  return vec3(p.x*${headWidth},p.y*${headDepth},${neck}+(p.z-${neck})*${headHeight});
}
void main(){
  float x=float(gl_VertexID%2)*2.-1., u=float(gl_VertexID/2)/48.;
  float layer=float(gl_InstanceID%3);
  float seed=float(gl_InstanceID)*2.39996;
  float t=charge.x, h=.70+u*.48;
  float twist=h*(7.+layer*2.7)-t*(2.4+.68*layer)+seed;
  float radius=sin(3.14159*u)*(.16+.043*sin(13.*h+seed-3.*t))+.014;
  float width=(layer==0.?.17:.067)+.065*charge.y;
  vec3 local=vec3(radius*vec2(1.8*cos(twist),sin(twist)),h);
  mat4 socket=joints[${bodyJoints}];
  vec3 p=(socket*vec4(headPoint(local),1.)).xyz;
  vec3 side=vec3(view.y,-view.x,0.), forward=vec3(-view.x,-view.y,0.);
  mat3 cam=transpose(mat3(side,.875*vec3(0,0,1)-.484*forward,.484*vec3(0,0,1)+.875*forward));
  vec3 q=cam*p, axis=cam*socket[2].xyz;
  ribbon=0.;
  gain=1.;
  if(sparks.x>0.){
    bool left=gl_InstanceID%2==0;
    float phase=fract(seed+.84*t),z=sin(phase*3.14159);
    bool arm=gl_InstanceID<12;
    if(arm){
      vec4 a=left?${bone("LeftArm")}:${bone("RightArm")};
      vec4 b=left?${bone("LeftForeArm")}:${bone("RightForeArm")};
      vec4 c=left?${bone("LeftHand")}:${bone("RightHand")};
      vec3 joint=mix(mix(b.xyz,c.xyz,.35),a.xyz,.27+.72*phase);
      float spin=seed*5.+t*2.9;
      q=cam*(joint+vec3(.132*cos(spin),.132*sin(spin),.043*phase));
    }else{
      vec3 off=vec3(.32*cos(seed*8.),.128*sin(seed*8.),.94+phase*.28);
      q=cam*(socket*vec4(headPoint(off),1.)).xyz;
    }
    vec2 st=vec2(x,float(gl_VertexID/2)*2.-1.);
    q.xy+=vec2(.019,.032)*st*z;
    gain=z*(arm?sparks.y:.42+.75*charge.y);
    ribbon=3.;
    uv=vec3(st,arm?1.:0.);
    gl_Position=vec4(q.xy/2.5,-q.z/4.,1.);
    return;
  }
  if(gl_InstanceID>=5){
    ribbon=1.;
    float sampleID=u*(sweep.x-1.);
    int n=int(floor(sampleID)),offset=32*(gl_InstanceID-5);
    int end=int(sweep.x)-1;
    int i=offset+2*n,j=offset+2*min(end,n+1);
    float v=fract(sampleID);
    float age=sweep.y-mix(path[i].w,path[j].w,v);
    float fade=1.-smoothstep(.0,sweep.z,age);
    gain=fade*mix(path[i+1].w,path[j+1].w,v);
    float point=mix(.61,.5+.54*x,fade);
    vec3 heel=mix(path[i].xyz,path[i+1].xyz,point);
    vec3 tip=mix(path[j].xyz,path[j+1].xyz,point);
    int lo=max(offset,i-2),hi=min(offset+2*end,j+2);
    vec3 before=mix(path[lo].xyz,path[lo+1].xyz,point);
    vec3 after=mix(path[hi].xyz,path[hi+1].xyz,point);
    q=mix(heel,tip,v*v*(3.-2.*v))+.5*v*(1.-v)*((1.-v)*(tip-before)-v*(after-heel));
  }else if(gl_InstanceID>=3){
    // A brief discharge bridges the two corner fittings on each face.
    ribbon=2.;
    float cycle=seed+t*1.17;
    float flicker=sin(floor(cycle*22.)*5.77+floor(u*13.)*12.971);
    vec3 bolt=vec3(mix(-.29,.29,u),gl_InstanceID==3?.115:-.115,
      .95+.171*cos(cycle*2.21)+sin(u*3.14159)*(.053*flicker+.055*sin(u*19.+cycle)));
    q=cam*(socket*vec4(headPoint(bolt),1.)).xyz;
    vec2 dir=(cam*socket[0].xyz).xy;
    q.xy+=x*.023*vec2(dir.y,-dir.x)/max(.25,length(dir));
    gain=sin(3.14159*u)*(1.-smoothstep(.0,.24+.19*charge.y,fract(cycle)));
  }else q.xy+=width*x*vec2(axis.y,-axis.x)/max(.26,length(axis.xy));
  gl_Position=vec4(q.xy/2.5,-q.z/4.,1.);
  uv=vec3(x,u,seed);
}`,`#version 300 es
precision highp float;
uniform vec2 charge;
uniform vec4 sweep;
in vec3 uv;
in float gain;
flat in float ribbon;
out vec4 color;
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 h=fract((dot(i,vec2(17.,139.))+vec4(0.,17.,139.,156.))*.1031);
  h*=h+33.33; h=fract(2.*h*h);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
void main(){
  if(ribbon>2.5){
    float point=max(0.,1.-abs(uv.x)-abs(uv.y));
    color=vec4(mix(vec3(1.,.51,.06),vec3(1.,.75,.22),uv.z),.74)*point*gain;
    return;
  }
  if(ribbon>1.5){
    float e=uv.x*uv.x;
    color=vec4(vec3(.94,.27,.005)*exp(-3.*e)+vec3(1.,.79,.25)*exp(-35.*e),.42)*gain;
    return;
  }
  float t=charge.x,u=uv.y,seed=uv.z;
  float warp=noise(vec2(uv.x*1.77+seed,9.*u-3.1*t));
  float curl=noise(vec2(uv.x*3.1+warp,14.*u+seed-5.*t));
  float x=uv.x+.47*(warp-.5);
  if(ribbon>.5){
    float current=uv.x+.14*(curl-.5);
    float core=exp(-134.*(current-.78)*(current-.78));
    float body=smoothstep(-1.,.68,current)*(1.-smoothstep(.73,1.,current))*(.5+.65*warp);
    float filament=exp(-125.*pow(abs(current-.22-.19*warp),2.))*curl;
    float spin=step(1.5,sweep.w);
    float heat=spin>.5?.47+.44*sin(12.*u+4.*curl):step(.5,sweep.w);
    vec3 currentColor=mix(vec3(.92,.163,.006),vec3(1.,.47,.026),heat);
    vec3 trace=currentColor*body+vec3(1.,.81,.32)*core
               +mix(vec3(1.,.38,.01),vec3(1.,.73,.12),heat)*filament;
    color=vec4(trace,.43*body+.34*core)*gain*mix(.83,1.23,spin);
    return;
  }
  float falloff=smoothstep(0.,.17,u)*(1.-smoothstep(.76,1.,u));
  float flux=.53+.19*sin(seed+u*5.-3.5*t)+.70*charge.y;
  float smoke=(1.-smoothstep(.04,1.,abs(x)))*(.23+.81*curl);
  float filament=exp(-x*x*57.)*smoothstep(.31,.85,curl);
  vec3 light=vec3(.44,.108,.008)*smoke+vec3(.8,.33,.017)*filament;
  color=vec4(light,.19*smoke)*falloff*flux;
}`);
  gl.uniformBlockBinding(program,gl.getUniformBlockIndex(program,"Warrior"),0);
  const view=gl.getUniformLocation(program,"view"),charge=gl.getUniformLocation(program,"charge");
  const history=new WeakMap(),samples=gl.getUniformLocation(program,"path[0]");
  const sweep=gl.getUniformLocation(program,"sweep"),sparks=gl.getUniformLocation(program,"sparks");
  return (f,m,a,t,calm)=>{
    const trail=calm?null:sampleEdges(history,f,m,a,t);
    gl.useProgram(program);gl.bindVertexArray(null);
    gl.uniform2f(view,Math.cos(a),Math.sin(a));
    gl.uniform2f(charge,calm?0:t,m.power*m.draw);
    if(trail){
      gl.uniform4fv(samples,trail.samples);
      gl.uniform4f(sweep,trail.count,trail.at,trail.life,f.riftCast.swing||0);
    }
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(sparks,0,0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,98,calm?3:trail?6:5);
    if(!calm&&!f.fallPhase){
      gl.uniform2f(sparks,1,m.ink);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,19);
    }
    gl.disable(gl.BLEND);gl.depthMask(true);
  };
}
