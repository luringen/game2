import {link} from "./captain-pass.js";
import {suncoilMesh,slots,add,cross,unit} from "./suncoil-mesh.js";

// Re-map the imported fabric, hair and cyan dye in bind space. Retain
// the artist's original value variation, normal map and metallic fittings.
export const suncoilDye=`
vec3 suncoilDye(vec3 base,vec3 p,float key,float glint,float rim,float pulse,float power){
  float v=dot(base,vec3(.27,.58,.15));
  float blue=base.b-base.r;
  float cool=smoothstep(.011,.074,blue);
  float cyan=smoothstep(.033,.15,min(base.g,base.b)-base.r);
  float purple=smoothstep(.044,.12,blue)*smoothstep(.006,.078,base.r-base.g+.05);
  float x=abs(p.x);
  float hairline=max(smoothstep(.683,.711,p.z),max(smoothstep(.096,.117,x),smoothstep(-.097,-.04,p.y)));
  float braid=smoothstep(.35,.52,p.z)*max(smoothstep(.49,.54,p.z),smoothstep(.064,.12,p.y));
  float hair=hairline*braid*smoothstep(.003,.051,blue)*(1.-smoothstep(.36,.61,v));
  float wrap=smoothstep(.173,.21,p.z)*(1.-smoothstep(.499,.544,p.z));
  float sash=(1.-smoothstep(.085,.20,abs(p.z-.039)))*(1.-smoothstep(.17,.214,x));
  float cloth=purple*smoothstep(.175,.326,v);
  float arm=smoothstep(.155,.225,x)*smoothstep(.17,.24,p.z)*(1.-smoothstep(.42,.51,p.z));
  float ink=max(cyan,arm*smoothstep(.032,.16,blue)*smoothstep(.16,.33,base.b));
  vec3 dye=mix(base*vec3(1.,.945,.889),vec3(.83,.782,.825)*v*.72,cool);
  dye=mix(dye,vec3(.59,.105,.068)*(.25+1.93*v),cloth*sash);
  dye=mix(dye,vec3(1.,.891,.752)*(.16+1.67*v),cloth*wrap);
  vec3 silver=vec3(.988,.953,.929)*(.12+2.9*v);
  dye=mix(dye,silver,hair);
  vec3 metal=vec3(1.,.64,.211);
  float brass=smoothstep(.022,.095,base.r-base.b)*smoothstep(.17,.47,v)*(1.-arm)*(1.-smoothstep(.36,.58,p.z))*(1.-smoothstep(.272,.322,x));
  dye=mix(dye,metal*(v*1.14+.09),brass);
  dye=mix(dye,metal*(v+.38),ink);
  float shine=max(brass,ink);
  vec3 lit=dye*(.58+.58*smoothstep(-.55,.72,key));
  lit+=glint*mix(vec3(.16),vec3(1.,.871,.56),shine);
  lit+=vec3(1.,.58,.141)*ink*pulse*(.29+power*.65);
  return lit+vec3(1.,.62,.26)*rim*(.051+.16*shine+.22*power);
}`;

const vertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec3 binding;
layout(std140) uniform Warrior {mat4 joint[${slots.count}];};
uniform mat3 camera;
uniform float time;
out vec3 N;
out vec2 st;
flat out int kind;
void main(){
  vec3 p=point;
  mat4 base=joint[int(binding.y)];
  if(binding.z>0.){
    p.z+=uv.y*.025*sin(5.*time-7.*uv.y+p.y*21.);
    p.y+=uv.y*.022*sin(4.*time-8.*uv.y+p.z*31.);
  }
  kind=int(binding.x);
  st=uv;
  vec3 q=camera*(base*vec4(p,1.)).xyz;
  N=camera*mat3(base)*normal;
  gl_Position=vec4(q.xy/2.5,-q.z/4.,1.);
}`;

const fragment=`#version 300 es
precision highp float;
in vec3 N;
in vec2 st;
flat in int kind;
uniform float time;
out vec4 outColor;
void main(){
  vec3 n=normalize(N);
  if(n.z<0.)n=-n;
  float key=dot(n,normalize(vec3(-.57,.79,.78)));
  float rim=pow(1.-n.z,3.);
  float gleam=max(0.,dot(n,normalize(vec3(-.3,.46,1.))));
  float diff=.45+.59*smoothstep(-.59,.81,key);
  vec3 core=vec3(1.,.882,.61);
  vec3 c=vec3(.05,.042,.054)*diff;
  if(kind==1||kind==5){
    float vein=smoothstep(.35,1.,sin(41.*st.x+2.7*sin(6.*st.y-time*3.)));
    c=vec3(1.11,.425,.014)*(.57+.55*diff)+core*(rim*.96+.57*pow(gleam,12.)+.23*vein);
    if(kind==5)c+=.4*core;
  }
  if(kind==2)c=core*1.52;
  if(kind==3)c=vec3(1.,.51,.072);
  if(kind==4)c=vec3(.137,.122,.139)*diff+.26*pow(gleam,14.)+vec3(.23,.22,.25)*rim;
  outColor=vec4(c,1.);
}`;

const segments=80;
const ribbonVertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 param;
uniform mat3 camera;
uniform bool tube;
out vec2 st;
out float face;
void main(){
  vec3 p=camera*position;
  if(tube){
    face=abs((camera*param).z);
    st=vec2(float(gl_VertexID/8)/${segments}.,float(gl_VertexID%8));
  }else{
    face=0.;
    p.xy+=param.xy;
    st=vec2(param.z,gl_VertexID%2==0?-1.:1.);
  }
  gl_Position=vec4(p.xy/2.5,-p.z/4.,1.);
}`;
const ribbonFragment=`#version 300 es
precision highp float;
in vec2 st;
uniform vec2 flow;
uniform bool tube;
in float face;
out vec4 color;
void main(){
  float u=st.x,v=st.y,t=flow.x,s=flow.y;
  if(tube){
    float ripple=.5+.5*sin(u*41.-t*8.+v);
    color=vec4(mix(vec3(1.,.51,.075),vec3(1.43,1.09,.66),face*(.72+.28*ripple)),1.);
    return;
  }
  float pulse=sin(u*28.-6.*t);
  float strand=abs(v-.22*sin(u*15.-t*3.)-.09*pulse);
  float a=abs(v+.041*pulse);
  float line=exp(-14.*a);
  float edge=exp(-7.*a)*(.61+.12*sin(23.*u-4.*t));
  float split=exp(-86.*strand)+exp(-101.*abs(v+.29*cos(u*18.-2.*t)));
  float haze=.174*exp(-4.3*a)*(1.-smoothstep(.76,1.,a));
  float alpha=smoothstep(.0,.13,u);
  vec3 rgb=vec3(1.,.48,.089)*(edge+split*.74+haze)+line*vec3(.69,.74,.56);
  color=vec4(alpha*rgb*(1.17+.28*s),alpha*min(.92,line+.55*edge+.37*split+haze));
}`;

const {sin,cos,PI}=Math,tau=2*PI;
const sat=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=sat(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const up=[0,0,1];
function socket(pose,i,[x,y,z]){
  const j=i*16;
  return [0,1,2].map(k=>pose[j+k]*x+pose[j+k+4]*y+pose[j+k+8]*z+pose[j+k+12]);
}
function place(m,i,origin,dir,size=1){
  const x=unit(dir),y=unit(cross(up,x)),z=cross(x,y);
  let k=(i-slots.wyrm)*16;
  for(const axis of [x,y,z,origin]){
    for(let j=0;j<3;j++)m[k++]=axis[j]*(axis===origin?1:size);
    m[k++]=axis===origin?1:0;
  }
}
function sample(path,u){
  const v=sat(u)*(path.length-1),i=Math.min(path.length-2,Math.floor(v)),f=v-i;
  const a=path[i-1]||path[i],b=path[i],c=path[i+1],d=path[i+2]||c;
  return [0,1,2].map(j=>b[j]+.5*f*(c[j]-a[j]+f*(2*a[j]-5*b[j]+4*c[j]-d[j]+f*(3*(b[j]-c[j])+d[j]-a[j]))));
}

// Short world-space sweep history per actor. Re-express old samples in
// today's actor space so a turn never rotates an already emitted trail.
function remember(state,hand,tip,f,t,a){
  const s=sin(a),c=cos(a),x=f.x||0,y=f.y||0;
  const world=([u,v,z])=>[x/61+s*u-c*v,y/61-c*u-s*v,z];
  const local=([u,v,z])=>[s*(u-x/61)-c*(v-y/61),-c*(u-x/61)-s*(v-y/61),z];
  if(!state.path)state.path=Array.from({length:28},()=>({at:-10}));
  const path=state.path,last=path[0];
  if(t-last.at>.25||t<last.at||Math.hypot(x-last.x,y-last.y)>115){
    for(const p of path)p.at=-10;
    state.sampleAt=-10;
  }
  // The head of the queue is live. Advance it on a separate sampling
  // clock so high refresh rates never keep overwriting the first point.
  if(t-(state.sampleAt??-10)>=.007){
    path.unshift(path.pop());
    state.sampleAt=t;
  }
  Object.assign(path[0],{at:t,tip:world(tip),base:world(hand),x,y});
  return delay=>{
    const goal=t-delay;
    let i=0;
    while(i<path.length-1&&path[i+1].at>=t-.24&&path[i].at>goal)i++;
    const p=path[i],q=path[i-1]||p,k=sat((goal-p.at)/Math.max(.0001,q.at-p.at));
    return local(mix(mix(p.tip,q.tip,k),mix(p.base,q.base,k),.21*delay/.2));
  };
}
function buildPose(state,m,trail,f,motion,t,a,anchors,id,calm){
  const {pose}=motion,cast=f.veilCast,slot=cast?.slot;
  const time=calm?0:t,age=t-(cast?.at??-10),rel=age-(cast?.wind||0);
  const slash=slot==="a"||slot==="s",ult=slot==="r";
  const blink=t-(f.sunBlink?.at??-10);
  const dt=Math.max(0,Math.min(.1,t-(state.t??t)));
  const smooth=1-Math.exp(-dt*12);
  const run=f.gait||0;
  if(state.t==null||t-state.t>.5||t<state.t||f.fallen||f.fallPhase){
    state.run=run;state.turn=0;state.head=null;state.attack=0;state.a=a;
    if(state.path)for(const p of state.path)p.at=-10;
  }
  state.run+=(run-state.run)*smooth;
  const turn=state.a==null?0:Math.atan2(sin(a-state.a),cos(a-state.a));
  state.turn=Math.max(-.45,Math.min(.45,state.turn*(1-smooth)+turn*.48));
  state.a=a;state.t=t;
  const hand=socket(pose,id.RightHand,add(anchors.RightHand,[-.04,-.025,-.08]));
  const shoulder=socket(pose,id.LeftArm,anchors.LeftArm);
  const hip=socket(pose,id.Hips,anchors.Hips);
  const chest=socket(pose,id.Spine2,anchors.Spine2);
  const focus=ult?ease(age/.17)*(1-ease((rel-cast.travel)/.224)):0;
  const u=ult?sat(rel/cast.travel):0;
  const dash=Math.max(f.dashLean||0,f.dodgeT>0?1:0,1-ease(blink/.28));
  const sweep=slash?ease((rel+(slot==="s"?0:.045))/.155)*(1-ease((rel-.145)/.158)):0;
  const intensity=slash?ease(age/.062)*(1-ease((rel-.09)/.216)):focus;
  const reach=slash?ease(age/.052)*(1-ease((rel-.125)/.18)):0;
  state.attack+=((sweep||focus*u)-state.attack)*(1-Math.exp(-dt*32));
  // Phantom fires from an open palm. Sweep the spirit out of that
  // animated socket, without fitting a new weapon to the imported rig.
  const theta=.19+2.69*state.attack;
  const tip=add(hand,[-.5*cos(theta),-.48*sin(theta),-.154*intensity]);
  const recent=remember(state,hand,tip,f,t,a);
  const c=cos(a),s=sin(a),[pitch,depth]=f.previewPitch||[.875,.484];
  const linger=state.run*.48,shift=state.turn;
  const tail=add(hip,[-.11+shift,.08+linger,-.82+.17*dash]);
  // Let the spirit peer forward past the ponytail in profile.
  const profile=c*c;
  const rest=add(shoulder,[.327+.04*sin(2*time)-shift*.18,-.059-.39*profile+linger*.27,.228+.043*cos(2.5*time)]);
  const wind=slash?ease(age/.037)*(1-ease((rel+.018)/.088)):0;
  const draw=reach*ease((rel+(slot==="s"?-.021:.015))/.073);
  const lead=add(tip,[.079*sin(theta),-.1*cos(theta),.044]);
  const attack=mix(mix(rest,hand,wind),lead,draw);
  const orbit=[-.89*cos(tau*u),-.85*sin(tau*u),.3*cos(PI*u)];
  const target=mix(attack,add(chest,orbit),focus);
  if(!state.head){state.head=target;state.yaw=null}
  state.head=mix(state.head,target,1-Math.exp(-dt*(reach||focus?69:20)));
  const head=state.head;
  const idle=[tail,add(hip,[.015+shift,.01+linger,-.65]),add(hip,[-.28,-.35+linger*.6,-.49]),
    add(hip,[-.57,-.2,-.28]),add(hip,[-.594,.202,-.01]),add(hip,[-.19,.385,.088]),
    add(chest,[.38,.26,-.17]),add(chest,[.561,.11,-.048]),
    add(chest,[.393,.127,.072]),add(chest,[.12,.044,.16]),rest];
  const follow=slot==="q"?ease(rel/.08)*(1-ease((rel-.38)/.18)):0;
  const power=Math.max(focus,reach,dash,follow);
  const tangent=[.93-.54*profile,-.33-.58*profile+.21*sin(time*1.6),-.137+.16*sin(time*2.15)];
  const strike=unit([sin(theta),-cos(theta),-.08]);
  // Follow the wrapped yaw through the +/-pi boundary without flipping
  // the snout when the two directions briefly oppose each other.
  const goal=mix(mix(tangent,strike,draw),[sin(tau*u),-cos(tau*u),-.05],focus);
  const yaw=Math.atan2(goal[1],goal[0]);
  if(state.yaw==null||!dt)state.yaw=yaw;
  const delta=yaw-state.yaw;
  state.yaw+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*72));
  const heading=unit([cos(state.yaw),sin(state.yaw),goal[2]]);
  const size=.85+.42*reach+.79*focus;
  place(m,slots.wyrm,head,heading,size);
  place(m,slots.chin,head,add(heading,up,.164+.087*sin(time*3.)-.37*power),size);

  const curve=state.curve??=Array.from({length:segments+1},()=>[0,0,0]);
  for(let i=0;i<=segments;i++){
    const v=i/segments;
    let p=sample(idle,v);
    p[2]+=.038*sin(v*15.-time*2.78);
    p[1]+=.044*cos(v*19.-time*2.);
    if(reach){
      const ribbon=recent(Math.min(.181,age)*(1-v));
      p=mix(p,ribbon,draw);
    }
    if(focus){
      const b=tau*(u-(1-v)*.851);
      p=mix(p,add(chest,[-.89*cos(b),-.85*sin(b),.3*cos(PI*u)-.8*(1-v)]),focus);
    }
    if(dash||follow){
      // Project movement back onto the actor axes even during a sideways dash.
      const vx=f.dodgeT>0?f.dodgeVx??c:c,vy=f.dodgeT>0?f.dodgeVy??s:s;
      p[0]-=(1-v)*dash*(s*vx-c*vy);
      p[1]+=(1-v)*(dash*(c*vx+s*vy)-.38*follow);
    }
    p=mix(p,add(head,heading,(v-1)*1.84),ease((v-.79)/.21));
    const q=curve[i];q[0]=p[0];q[1]=p[1];q[2]=p[2];
  }
  for(let i=0;i<=segments;i++){
    const v=i/segments,p=curve[i],d=add(curve[Math.min(segments,i+1)],curve[Math.max(0,i-1)],-1);
    const dx=d[0]*s-d[1]*c,dy=depth*(d[0]*c+d[1]*s)+pitch*d[2];
    const radius=(.033+.097*v+.049*sin(v*12)**2)*(.95+power*1.21);
    const k=radius/Math.max(.024,Math.hypot(dx,dy)),j=12*i;
    trail[j]=trail[j+6]=p[0];trail[j+1]=trail[j+7]=p[1];trail[j+2]=trail[j+8]=p[2];
    trail[j+3]=-dy*k;trail[j+4]=dx*k;trail[j+5]=v;
    trail[j+9]=dy*k;trail[j+10]=-dx*k;trail[j+11]=v;
  }
  for(let j=0;j<slots.count-slots.stone;j++){
    const b=time*.92+j*2.39,v=(.13+j*.203+time*.045)%.84;
    const pos=add(curve[Math.round(v*segments)],[.088*sin(b),.099*cos(b),.107*sin(b*2)]);
    place(m,slots.stone+j,pos,[sin(b),cos(b),1.16*sin(b*2)],(.44+.24*sin(j*7.))*(1+power)*ease(v*9));
  }
  return power;
}

// Transport the cross-section down the spine, including straight segments
// where a curvature-based normal would flip. A second translucent envelope
// carries the moving filaments across the core and off into the air.
function spine(out,curve,power){
  let x=up,k=0;
  for(let i=0;i<=segments;i++){
    const p=curve[i],v=i/segments;
    const d=unit(add(curve[Math.min(segments,i+1)],curve[Math.max(0,i-1)],-1));
    let y=cross(d,x);
    if(Math.hypot(...y)<.00001)y=cross(d,Math.abs(d[2])>.94?[1,0,0]:up);
    y=unit(y);x=unit(cross(y,d));
    const r=(.003+.012*v+.033*ease((v-.77)/.23))*ease(v*6)*(1+.85*power);
    for(let j=0;j<8;j++){
      const s=sin(j*PI/4),c=cos(j*PI/4);
      for(let h=0;h<3;h++){
        const n=x[h]*c+y[h]*s;
        out[k+h]=p[h]+n*r;
        out[k+3+h]=n;
      }
      k+=6;
    }
  }
}
export function createSuncoil(gl,anchors,program){
  const mesh=suncoilMesh();
  const solid=link(gl,vertex,fragment),ribbon=link(gl,ribbonVertex,ribbonFragment);
  gl.uniformBlockBinding(solid,gl.getUniformBlockIndex(solid,"Warrior"),0);
  const uniforms=(p,names)=>Object.fromEntries(names.map(k=>[k,gl.getUniformLocation(p,k)]));
  const body=uniforms(solid,["time","camera"]),band=uniforms(ribbon,["flow","camera","tube"]);
  const mat=new Float32Array(16*(slots.count-slots.wyrm)),trail=new Float32Array((segments+1)*12);
  const states=new WeakMap(),id=Object.fromEntries(Object.keys(anchors).map((k,i)=>[k,i]));
  function layout(data,fields,usage){
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,data,usage);
    const stride=fields.reduce((n,k)=>n+4*k,0);
    let offset=0;
    fields.forEach((n,i)=>{
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride,offset);
      offset+=4*n;
    });
    return {vao,vbo};
  }
  const model=layout(mesh.vertices,[3,3,2,3],gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
  const strip=layout(trail,[3,3],gl.STREAM_DRAW);
  const surface=new Float32Array((segments+1)*8*6),core=layout(surface,[3,3],gl.STREAM_DRAW);
  const elements=[];
  for(let i=0;i<segments;i++)for(let j=0;j<8;j++){
    const p=i*8+j,q=i*8+(j+1)%8;
    elements.push(p,q,p+8,q,q+8,p+8);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(elements),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const camera=new Float32Array(9);
  return (f,motion,t,a,calm)=>{
    if(f.echo||f.fallen||f.fallPhase||f.trialDepth){states.delete(f);return}
    if(!states.has(f))states.set(f,{});
    const state=states.get(f);
    const power=buildPose(state,mat,trail,f,motion,t,a,anchors,id,calm);
    const s=sin(a),c=cos(a),[pitch,depth]=f.previewPitch||[.875,.484];
    camera.set([s,depth*c,-pitch*c,-c,depth*s,-pitch*s,0,pitch,depth]);
    gl.bufferSubData(gl.UNIFORM_BUFFER,slots.wyrm*64,mat);
    gl.useProgram(solid);
    gl.uniformMatrix3fv(body.camera,false,camera);
    gl.uniform1f(body.time,calm?0:t);
    gl.bindVertexArray(model.vao);
    const shards=calm||f.quietFX?0:f.sceneDetail===0?2:power>.1?11:5;
    gl.drawElements(gl.TRIANGLES,mesh.headCount+shards*mesh.shardCount,gl.UNSIGNED_SHORT,0);
    gl.useProgram(ribbon);
    gl.uniformMatrix3fv(band.camera,false,camera);
    gl.uniform2f(band.flow,calm?0:t,power);
    spine(surface,state.curve,power);
    gl.uniform1i(band.tube,1);
    gl.bindVertexArray(core.vao);gl.bindBuffer(gl.ARRAY_BUFFER,core.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,surface);
    gl.drawElements(gl.TRIANGLES,elements.length,gl.UNSIGNED_SHORT,0);
    gl.uniform1i(band.tube,0);
    gl.bindVertexArray(strip.vao);gl.bindBuffer(gl.ARRAY_BUFFER,strip.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,trail);
    gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,trail.length/6);
    gl.depthMask(true);gl.disable(gl.BLEND);
    gl.bindVertexArray(null);gl.useProgram(program);
  };
}
