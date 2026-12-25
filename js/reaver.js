import {link} from "./captain-pass.js";

// Two histories per fighter, each with sixteen heel/tip pairs in camera
// space. A cast can end or be interrupted without connecting separate cuts.
const capacity=16,stride=capacity*8;
export function sampleEdges(history,f,m,a,t){
  const cast=f.riftCast;
  if(cast?.slot!=="a"||!m.bladeDraw||f.fallPhase||f.stun)return null;
  const age=t-cast.time,spin=cast.swing===3;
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
  for(let hand=0;hand<2;hand++){
    const j=pose.length-32+16*hand,k=hand*stride;
    for(let i=0;i<2;i++){
      const v=i?.83:spin?.43:.15;
      const x=pose[j+12]+pose[j+8]*v,y=pose[j+13]+pose[j+9]*v,z=pose[j+14]+pose[j+10]*v;
      const depth=-d*x-s*y;
      data[k+i*4]=s*x-d*y;
      data[k+i*4+1]=.875*z-.484*depth;
      data[k+i*4+2]=.484*z+.875*depth;
    }
    const distance=Math.hypot(data[k+4]-data[k+12],data[k+5]-data[k+13],data[k+6]-data[k+14]);
    const speed=path.count>1?distance/Math.max(.001,age-data[k+11]):0;
    const active=spin?m.spin:m.cut*(1-Math.max(0,hand?-m.lead:m.lead));
    data[k+3]=age;
    data[k+7]=active*Math.min(1,Math.max(0,(speed-2)/(spin?13:19)));
  }
  path.at=age;path.life=life;path.spin=spin;
  return path.count>1?path:null;
}

export function hammerCharge(gl,bodyJoints){
  const program=link(gl,`#version 300 es
layout(std140) uniform Warrior { mat4 joints[130]; };
uniform vec2 view;
uniform vec2 charge;
uniform vec4 path[64];
uniform vec4 sweep;
out vec3 uv;
out float gain;
flat out float ribbon;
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
  vec3 p=(socket*vec4(local,1.)).xyz;
  vec3 side=vec3(view.y,-view.x,0.), forward=vec3(-view.x,-view.y,0.);
  mat3 cam=transpose(mat3(side,.875*vec3(0,0,1)-.484*forward,.484*vec3(0,0,1)+.875*forward));
  vec3 q=cam*p, axis=cam*socket[2].xyz;
  ribbon=gl_InstanceID>=3?1.:0.;
  gain=1.;
  if(gl_InstanceID>=3){
    float sampleID=u*(sweep.x-1.);
    int n=int(floor(sampleID)),offset=32*(gl_InstanceID-3);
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
  float t=charge.x,u=uv.y,seed=uv.z;
  float warp=noise(vec2(uv.x*1.77+seed,9.*u-3.1*t));
  float curl=noise(vec2(uv.x*3.1+warp,14.*u+seed-5.*t));
  float x=uv.x+.47*(warp-.5);
  if(ribbon>.5){
    float current=uv.x+.14*(curl-.5);
    float core=exp(-134.*(current-.78)*(current-.78));
    float body=smoothstep(-1.,.68,current)*(1.-smoothstep(.73,1.,current))*(.5+.65*warp);
    float filament=exp(-125.*pow(abs(current-.22-.19*warp),2.))*curl;
    vec3 crimson=vec3(.69,.001,.031)*body+vec3(1.,.17,.1)*core
                 +vec3(.87,.014,.078)*filament;
    color=vec4(crimson,.48*body+.32*core)*gain*mix(.89,1.42,sweep.w);
    return;
  }
  float falloff=smoothstep(0.,.17,u)*(1.-smoothstep(.76,1.,u));
  float flux=.53+.19*sin(seed+u*5.-3.5*t)+.70*charge.y;
  float smoke=(1.-smoothstep(.04,1.,abs(x)))*(.23+.81*curl);
  float filament=exp(-x*x*57.)*smoothstep(.31,.85,curl);
  vec3 light=vec3(.42,.001,.056)*smoke+vec3(.58,.031,.067)*filament;
  color=vec4(light,.19*smoke)*falloff*flux;
}`);
  gl.uniformBlockBinding(program,gl.getUniformBlockIndex(program,"Warrior"),0);
  const view=gl.getUniformLocation(program,"view"),charge=gl.getUniformLocation(program,"charge");
  const history=new WeakMap(),samples=gl.getUniformLocation(program,"path[0]");
  const sweep=gl.getUniformLocation(program,"sweep");
  return (f,m,a,t,calm)=>{
    const trail=calm?null:sampleEdges(history,f,m,a,t);
    gl.useProgram(program);gl.bindVertexArray(null);
    gl.uniform2f(view,Math.cos(a),Math.sin(a));
    gl.uniform2f(charge,calm?0:t,m.power*m.draw);
    if(trail){
      gl.uniform4fv(samples,trail.samples);
      gl.uniform4f(sweep,trail.count,trail.at,trail.life,trail.spin?1:0);
    }
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,98,trail?5:3);
    gl.disable(gl.BLEND);gl.depthMask(true);
  };
}

// Separate histories prevent streaks between a blade and the back sling.
const trails=[new WeakMap(),new WeakMap(),new WeakMap()];

function aftercut(c,f,t,heel,edge,cut,trails){
  let frames=trails.get(f);
  if(!frames){
    if(cut<.02)return;
    trails.set(f,frames=[]);
  }
  const last=frames.at(-1);
  if(last&&(t<last.t||t-last.t>.09||last.cast!==f.riftCast))frames.length=0;
  while(frames.length&&t-frames[0].t>.118)frames.shift();
  // Keep the tip current but cap the history at 120 samples/s, even on
  // unlocked displays. Cache the gradient in local coordinates per sample.
  if(cut>.02&&(!frames.length||last.t!==t)){
    if(frames.length>1&&t-frames.at(-2).t<1/120)frames.pop();
    frames.push({t,heel,edge,cut,cast:f.riftCast});
  }
  if(frames.length<2)return;
  c.save();
  const alpha=c.globalAlpha;
  // Catmull–Rom controls keep consecutive samples tangent even at 30 Hz.
  // Stroke one continuous edge so additive joins never form bright beads.
  function curve(k,key,reverse=false){
    const a=frames[k-1][key],b=frames[k][key];
    const p=frames[k-2]?.[key]||a,q=frames[k+1]?.[key]||b;
    const ax=a[0]+(b[0]-p[0])/6,ay=a[1]+(b[1]-p[1])/6;
    const bx=b[0]-(q[0]-a[0])/6,by=b[1]-(q[1]-a[1])/6;
    if(reverse)c.bezierCurveTo(bx,by,ax,ay,a[0],a[1]);
    else c.bezierCurveTo(ax,ay,bx,by,b[0],b[1]);
  }
  for(let k=1;k<frames.length;k++){
    const a=frames[k-1],b=frames[k];
    c.globalAlpha=alpha*b.cut*(1-(t-b.t)/.118)**2;
    c.beginPath();c.moveTo(...a.edge);curve(k,"edge");
    c.lineTo(...b.heel);curve(k,"heel",true);
    if(!b.wash){
      const wash=c.createLinearGradient(b.heel[0],b.heel[1],b.edge[0],b.edge[1]);
      wash.addColorStop(0,"#47001700");wash.addColorStop(.38,"#93001666");
      wash.addColorStop(.78,"#da032477");wash.addColorStop(.95,"#ff224bb7");
      wash.addColorStop(1,"#e41d3400");
      b.wash=wash;
    }
    c.fillStyle=b.wash;c.fill();
  }
  const start=frames[0].edge,end=frames.at(-1);
  const streak=c.createLinearGradient(start[0],start[1],end.edge[0],end.edge[1]);
  streak.addColorStop(0,"#7c001600");streak.addColorStop(.63,"#db142fad");
  streak.addColorStop(1,"#ff8391");
  c.globalAlpha=alpha*end.cut*(1-(t-end.t)/.118)**2;
  c.beginPath();c.moveTo(...start);
  for(let k=1;k<frames.length;k++)curve(k,"edge");
  c.strokeStyle=streak;c.lineCap="round";
  c.shadowBlur=6;c.shadowColor="#fc002d";c.lineWidth=.78;c.stroke();
  c.restore();
}

function glow(c,x,y,r,ink){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,ink+"a4");light.addColorStop(.38,ink+"43");light.addColorStop(1,ink+"00");
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}

// Build soft-edged curls once per renderer, including worker previews.
// Motion stretches the coloured light around the silhouette in two layers.
let wisps;
function wisp(ink){
  const c=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(96,192):document.createElement("canvas");
  c.width=96;c.height=192;
  const g=c.getContext("2d");
  g.globalCompositeOperation="lighter";
  for(let i=0;i<42;i++){
    const u=i/42,x=48+19*Math.sin(u*6.4-1.6)+6*Math.sin(u*12),y=170-150*u;
    const strength=Math.sin(Math.PI*u);
    g.globalAlpha=.13*strength;
    glow(g,x,y,27-13*u,ink);
    g.globalAlpha=.21*strength;
    glow(g,x+3,y,9-6*u,ink);
  }
  glow(g,49,68,7,ink==="#ad002a"?"#fe3157":"#ff9b88");
  return c;
}

function mantle(c,t,power,front){
  wisps??=[wisp("#ad002a"),wisp("#7e0429")];
  const swell=.5+.5*Math.cos(t*2.53+.22*Math.sin(t*.84));
  const beat=swell**6,original=c.globalAlpha;
  if(!front){
    c.globalAlpha=original*(.29+.58*beat+.34*power);
    glow(c,0,-6,26+13*beat,"#970328");
    glow(c,-7,4,19+7*beat,"#680020");
  }
  for(let i=0;i<16;i++){
    const u=(t*(.33+.023*(i%4))+i*.38197)%1;
    const a=i*4.38+u*1.65+t*.83,depth=Math.sin(a);
    if((depth>0)!==front)continue;
    const r=12+u*8+5*beat+2*Math.sin(i+u*5);
    const x=(i%2?1:-1)*r*(.73+.37*Math.cos(a)),y=16-u*(front?29:51)+depth*6;
    c.globalAlpha=original*Math.sin(Math.PI*u)*(.52+.47*beat)*(front?.54:1);
    c.save();
    c.translate(x,y);
    c.rotate(.49*Math.cos(a)+.21*Math.sin(t+i));
    c.drawImage(wisps[i%2],-6,-14,12,22);
    c.restore();
  }
  c.globalAlpha=original;
}

export function reaver(c,f,{pose,power,cut,centre,draw,bladeDraw,lead},a,t,front){
  const s=Math.sin(a),d=Math.cos(a);
  function project(m,v,b=0){
    const x=pose[m+12]+pose[m+8]*v+pose[m]*b;
    const y=pose[m+13]+pose[m+9]*v+pose[m+1]*b;
    const z=pose[m+14]+pose[m+10]*v+pose[m+2]*b;
    return [31.2*(s*x-d*y),31.2*(-.484*(d*x+s*y)-.875*z)-8,.484*z-.875*(d*x+s*y)];
  }
  c.save();
  c.globalCompositeOperation="lighter";
  c.save();
  c.translate(...centre);
  mantle(c,t,power,front);
  c.restore();
  const m=pose.length-48; // hammer, right blade, left blade
  if(!front){
    if(draw)aftercut(c,f,t,project(m,.704),project(m,1.18),cut*draw,trails[0]);
    if(bladeDraw&&f.riftCast?.slot!=="a")for(let i=1;i<=2;i++){
      const blade=m+i*16;
      const strike=1-Math.max(0,i===1?lead:-lead);
      aftercut(c,f,t,project(blade,.18),project(blade,.83),cut*bladeDraw*strike,trails[i]);
    }
  }
  cut*=draw;
  const [x,y,depth]=project(m,.95);
  if((depth>0)===front){
    glow(c,x,y,6+Math.sin(t*3.2)+6*cut,"#a40023");
    const alpha=c.globalAlpha;
    for(let k=0;k<6;k++){
      const u=(t*(.6+.074*k)+.619*k)%1;
      const [px,py]=project(m,.714+.46*u,.24*Math.sin(6*u+2*k+t*1.6));
      c.globalAlpha=alpha*Math.sin(Math.PI*u)*(.77+.21*cut);
      c.fillStyle=k%2?"#fe3453":"#ff7b82";
      c.fillRect(px,py-u*3,.42+.19*cut,.73);
    }
    c.globalAlpha=alpha;
  }
  c.restore();
}
