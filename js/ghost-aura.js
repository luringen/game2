import {combat} from "./combat-rules.js";
import {linkAsync} from "./captain-pass.js";
import {clawFinisher,clawOffset} from "./warlord.js";

// Ground plane in units of the server radius. The skirt outside r=1
// holds only the diffused edge light and a few drifting embers.
const vertex=`#version 300 es
out vec2 p;
void main(){
  vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
  gl_Position=vec4(q,0.,1.);
  p=q*vec2(1.25,-1.25);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D ink;
uniform vec4 timing; // local time, charge progress, release progress, motion
uniform vec4 field;  // edge width, inner boundary, hostile, swing
uniform bool eclipse;
in vec2 p;
out vec4 result;
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
float bell(float d){return exp(-d*d);}
void main(){
  float r=length(p);
  float t=timing.x,charge=timing.y,release=timing.z,motion=timing.w;
  float impact=step(0.,release);
  float u=max(0.,release);
  float heat=impact*(1.-smoothstep(.0,.4,u))*motion;
  float fade=(1.-smoothstep(.12,1.,u))*(.58+.42*smoothstep(0.,.19,charge));
  float width=field.x;
  vec2 polar=p/max(.0001,r);
  // Counter-rotating veils cut from the painted plasma. Use the same
  // density at all detail levels so the hit boundary stays readable.
  vec2 drift=turn(-1.32*t+.94*r)*p;
  vec3 a=texture(ink,.5+.416*drift).rgb;
  vec2 curl=turn(1.73*t-1.42*r+.56*a.b)*p;
  vec3 b=texture(ink,.5+.421*curl+.028*(a.bg-.35)).rgb;
  float fog=.64*a.b+.53*b.b;
  float inside=1.-smoothstep(.91,1.055,r);
  float shadow=inside*(.5+.18*fog+.15*bell((r-.78)*5.));
  float heart=bell(2.07*r);
  vec3 light=vec3(.112,.014,.046)*inside*(.49+fog)+
    vec3(.48,.062,.141)*heart*(.66+.56*fog+.29*charge);
  light+=vec3(.225,.036,.088)*fog*fog*inside;
  shadow+=.11*inside;
  if(abs(field.w)>.5){
    // Let the sweep cross the aim axis at the same instant as the paw.
    float edge=cos(radians(${combat.hammerArc.toFixed(1)}*.5));
    float sector=smoothstep(edge-.032,edge+.032,polar.x)*(1.-smoothstep(.97,1.,r));
    float strength=smoothstep(.145,.18,t)*(1.-smoothstep(.191,.32,t));
    float reach=.32+.64*smoothstep(.147,.215,t);
    float side=p.y+field.w*clamp((t-.18)*4.,-.14,.22)+.055*(a.b-b.b);
    float line=bell(side*37.)+.32*bell(side*11.);
    float streak=line*smoothstep(.06,.32,p.x)*(1.-smoothstep(reach-.09,reach,p.x));
    float splash=bell((r-reach+.065)*13.)*(.25+fog);
    if(field.w>1.5){
      // The spin sweeps the same forward sector as the two claw hits.
      float arc=atan(p.y,p.x+.0001)-clamp((t-.18)*22.,-1.3,1.3);
      float edgeLight=bell((r-.72+.08*arc)*31.)*bell(arc*1.6);
      vec3 tint=eclipse?vec3(1.,.026,.08):vec3(1.,.24,.028);
      vec3 trail=tint*(.31*splash+.52*bell((r-.72)*9.)*bell(arc*.86));
      result=vec4((trail+vec3(1.,.55,.31)*edgeLight)*sector,.35*splash*sector)*strength;
      return;
    }
    if(eclipse){
      float bend=side+.31*(p.x-.56)*(p.x-.56)-.07;
      float prongs=bell(78.*bend)+bell(78.*(bend+.085))+bell(78.*(bend-.085));
      float taper=smoothstep(.04,.31,p.x)*(1.-smoothstep(reach-.21,reach,p.x));
      vec3 gleam=vec3(2.7,.58,.42)*prongs+vec3(1.7,.022,.09)*bell(bend*9.);
      result=vec4((gleam*taper+vec3(.69,.018,.032)*splash)*.25,.36*splash)*strength*sector;
      return;
    }
    vec3 wake=mix(vec3(.91,.17,.015),vec3(1.,.51,.045),step(.0,field.w))*(splash+.29*fog);
    vec3 fire=vec3(1.,.87,.46)*streak*(.7+fog);
    result=vec4((wake+fire)*.25,.25*splash+.17*streak)*strength*sector;
    return;
  }
  // Flame tongues curve up from the perimeter. The wisps flow
  // independently of the hit boundary, which stays at the exact radius.
  vec2 n=turn(-t*2.35)*polar;
  float s=2.*n.x*n.y,c=n.x*n.x-n.y*n.y;
  float twist=(2.*s*c)*n.y+(c*c-s*s)*n.x;
  float lobes=.5+.5*twist;
  float crest=1.006-.124*lobes+.032*s+.024*(b.b-.25);
  float flame=bell((r-crest)*57.)*(.18+lobes)*(.28+.89*a.b);
  flame+=.3*bell((r-crest+.041)*26.)*lobes;
  float rim=bell((r-1.)/width);
  float haze=exp(-19.*abs(1.-r));
  float shimmer=.82+.20*c+.24*fog;
  float flare=(.67+.27*charge+.33*heat)*shimmer*(1.-smoothstep(.0,.45,u));
  vec3 edge=mix(vec3(2.15,.71,.64),vec3(2.35,.206,.171),field.z);
  light+=edge*rim*flare+vec3(.58,.095,.135)*haze*flare;
  light+=vec3(1.08,.22,.295)*flame*(.82+.39*charge);
  // Growing arc doubles as a wind-up clock. Shipbreaker's 140-unit inner
  // damage tier stays readable even when the image is in reduced motion.
  float arc=atan(p.x,p.y+.00001)*.15915494+.5;
  light+=vec3(.47,.23,.26)*rim*step(arc,charge)*(1.-impact);
  if(field.y>0.)light+=vec3(1.32,.47,.54)*bell((r-field.y)/(width*.89))*(.52+.42*lobes);
  float pressure=1.-pow(1.-min(1.,u*2.05),3.);
  float shock=bell((r-pressure)*10.)*heat;
  light+=vec3(1.,.285,.32)*shock*(.41+fog);
  light+=vec3(.42,.067,.129)*heat*inside*(.49+fog);
  // The smoke breaks into brush strokes on release, leaving the floor clear.
  float dissolve=1.-smoothstep(.86,1.33,u*.95+.26*r+.23*(1.-fog));
  float gain=fade*dissolve;
  result=vec4(light*.25*gain,shadow*gain);
}`;

// Thin, tumbling cinders lift off the rotating rim. Their individual lifetimes
// and the burst on impact live entirely on the GPU.
const moteVertex=`#version 300 es
uniform vec4 clock;
out vec2 st;
flat out vec2 ash;
float hash(float j){return fract(sin(53.71*j+2.55)*12703.92);}
void main(){
  float j=float(gl_InstanceID),h=hash(j),k=hash(j+71.),t=clock.x;
  float u=fract(h+t*(1.6+.94*k)),blast=max(0.,clock.y);
  float lift=sin(3.14159*u);
  float a=6.28318*k+u*.44+.66*t+h*.07;
  vec2 radial=vec2(cos(a),sin(a));
  float r=.96+.11*h-.22*u+.23*blast;
  vec2 p=r*radial;
  p.y-=(.08+.25*blast)*u;
  st=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec2 axis=normalize(vec2(-radial.y,radial.x-.44));
  p+=mat2(axis,vec2(-axis.y,axis.x))*st*vec2(.029+.023*h,.005+.004*k)*lift;
  ash=vec2(lift*(1.-smoothstep(.0,.89,blast)),h);
  gl_Position=vec4(p*vec2(.8,-.8),0.,1.);
}`;
const moteFragment=`#version 300 es
precision highp float;
in vec2 st;
flat in vec2 ash;
out vec4 result;
void main(){
  float mask=(1.-smoothstep(.12,1.,abs(st.y)+.94*abs(st.x)))*ash.x;
  float hot=smoothstep(.35,.91,ash.y);
  result=vec4(mix(vec3(.067,.009,.027),vec3(.82,.217,.202),hot),.87*(1.-hot))*mask;
}`;

export async function makeAuraEmitter(gl){
  const [motes,program]=await Promise.all([linkAsync(gl,moteVertex,moteFragment),linkAsync(gl,vertex,fragment)]);
  const clock=gl.getUniformLocation(motes,"clock");
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,"ink"),0);
  const timing=gl.getUniformLocation(program,"timing"),field=gl.getUniformLocation(program,"field");
  const eclipse=gl.getUniformLocation(program,"eclipse");
  return (fx,detail,calm,count)=>{
    gl.useProgram(program);gl.bindVertexArray(null);
    gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    gl.uniform4f(timing,calm?0:fx.time,fx.charge,fx.release,calm?0:1);
    gl.uniform1i(eclipse,fx.eclipse?1:0);
    gl.uniform4f(field,Math.max(.009,2.1/fx.r),fx.slot==="r"?combat.shipbreaker.innerRadius/fx.r:0,fx.enemy?1:0,fx.side||0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(!calm&&fx.slot!=="a"&&detail>0){
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(motes);
      gl.uniform4f(clock,fx.time,fx.release,0,0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count<=2?48:22);
    }
  };
}

const wind={q:.35,e:.5,r:.65};
const decay={q:.39,e:.43,r:.56};
export function collectAuras(g,view){
  const batch=[];
  const age=Math.min(.1,Math.max(0,g.time-(g.battleAt??g.time)));
  function add(id,slot,x,y,r,charge,release,time,a=0,side=0){
    if(view&&(Math.abs(x-view.camX)>view.halfW+r*1.25||Math.abs(y-view.camY)>view.halfH+r*1.25))return;
    const owner=g.fighters.find(f=>f.id===id);
    const enemy=g.place!=="hub"&&id!==g.netId&&!(owner?.team&&owner.team===g.player?.team);
    batch.push({slot,x,y,r,a,extent:r*1.25,enemy,charge,release,time,side,eclipse:owner?.skin==="eclipse_fang"});
  }
  if(!g.calm)for(const f of g.fighters){
    const cast=f.riftCast;
    if(cast?.slot!=="a"||f.look.key!=="rift"||f.respawn||f.stun||f.down)continue;
    // The slash shader peaks at .18. Align it to the server's contact frame.
    const spin=clawFinisher(cast);
    const seconds=.18+clawOffset(cast,g.time)/(spin?1.55:1.05);
    const side=spin?2:cast.swing===1?1:-1;
    if(seconds>.145&&seconds<.32)add(f.id,"a",f.x,f.y-14,combat.fangCombo.reach,0,-1,seconds,cast.a,side);
  }
  for(const z of g.battle.zones){
    const [id,kind,x,y,r,left]=z;
    if(!kind.startsWith("rift_"))continue;
    const slot=kind.slice(5);
    if(!wind[slot])continue;
    const seconds=Math.min(wind[slot],Math.max(0,wind[slot]-left+age));
    if(g.heroFX?.some(m=>m.kind==="riftHit"&&m.slot===slot&&m.id===id&&m.start>=g.battleAt))continue;
    add(id,slot,x,y,r,seconds/wind[slot],-1,seconds);
  }
  for(const m of g.heroFX||[]){
    if(m.kind!=="riftHit"||!decay[m.slot])continue;
    const seconds=g.time-m.start;
    if(seconds<0||seconds>=decay[m.slot])continue;
    add(m.id,m.slot,m.x,m.y,m.r,1,seconds/decay[m.slot],wind[m.slot]+seconds);
  }
  return batch;
}
