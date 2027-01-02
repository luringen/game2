import {linkAsync} from "./captain-pass.js";

// One instanced quad batch per equipped captain. Everything uses the
// existing actor depth buffer. Smoke never writes a silhouette or covers
// the face, and the distant hand stays hidden behind an opaque torso.
const vertex=wolf=>`#version 300 es
uniform vec4 clock; // seconds, run, attack, density
uniform vec2 drift;
out vec2 uv;
out vec4 stamp;
const float tau=6.283185307;
${wolf?"uniform vec3 history[16];":"uniform mat3 bowView; uniform vec3 tint;"}
void main(){
  int i=gl_InstanceID;
  uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float t=clock.x,run=clock.y,hit=clock.z;
  vec3 p;
  vec2 extent;
  float angle=0.;
  float seed=fract(float(i)*.618034+.28);
  ${wolf?`
    int hand=i%2;
    if(i<16){
      float age=float(i/2)/8.;
      p=history[i];
      float radius=(.39+.083*hit)*(1.-age*.77);
      float fade=i<2?1.:pow(1.-age,2.)*(.46*run+.85*hit);
      stamp=vec4(0.,fade,seed,hit);
      extent=vec2(fade<.005?0.:radius);
    }else{
      float age=fract(.93*t+seed*3.);
      p=history[hand];
      p+=vec3(cos(seed*tau)*(.08+.27*age),age*(.28+seed*.19)-.095,.13*sin(float(i)));
      p.xy+=drift*age*.24;
      extent=vec2(.017,.036+.051*hit);
      angle=.54*sin(seed*54.);
      stamp=vec4(1.,sin(age*3.14159),seed,hit);
    }
  `:`
    // The smoke and flying bow sparks share this single instanced pass.
    seed=fract(seed+dot(tint,vec3(.21,.57,.33)));
    if(i%3==2){
      float age=fract(t*(.69+.34*seed)+seed*6.);
      // Hot embers rise, violet shards spiral and blue sparks streak away.
      float ember=step(.85,tint.r),violet=step(.5,tint.r)*step(.9,tint.b);
      float ice=step(.9,tint.b)*(1.-violet)*step(tint.g,.70);
      float side=i%2==0?1.:-1.;
      float reach=.10+.57*age;
      float bend=-.048+.267*smoothstep(.31,.68,reach);
      float arc=seed*46.+age*(4.+4.7*violet);
      p=bowView*vec3(bend,.039+side*reach,1.);
      p+=vec3(cos(arc),sin(arc),.63)*(.033+age*.055);
      p.y+=ember*age*age*.105;
      p.xy+=drift*age*.085;
      float pulse=sin(age*3.14159);
      extent=vec2(.061-.022*ice,.082+.043*ice)*(.73+.43*seed+.43*hit);
      angle=.39*sin(arc)+violet*arc;
      stamp=vec4(-1.,pulse*clock.w,ember,hit);
    }else{
      // Stagger the two banks of smoke so there is always a curl at
      // the boots, waist and shoulders, even with just six instances.
      float side=i%3==0?-1.:1.;
      float age=fract(t*(.41+.034*side)+float(i/3)*.382+.21*side+.055*sin(t*1.25+seed*tau));
      float a=seed*tau+age*5.4+t*.66;
      float lift=sin(3.14159*age);
      float spread=.20+.105*age+.062*sin(a)+.041*hit*lift;
      // Some curls wrap the calves before passing behind the torso.
      float low=1.-smoothstep(.16,.47,age);
      p=vec3(side*spread,-.86+1.61*age,-.24+.32*cos(a)+low*.44);
      p.xy+=drift*(.026+.19*age);
      float opacity=lift*(.76+.24*seed)*(1.+.21*hit);
      extent=vec2(.17+.064*seed,.26+.16*seed+.046*run);
      angle=side*(.44*cos(a)-.11+.54*low)+drift.x*.24;
      stamp=vec4(age,opacity*clock.w,seed,p.z);
    }
  `}
  vec2 offset=uv*extent;
  p.xy+=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*offset;
  gl_Position=vec4(p.xy/2.5,-p.z/4.,1.);
}`;

const fragment=wolf=>`#version 300 es
precision highp float;
uniform vec4 clock;
uniform sampler2D turbulence;
uniform vec3 tint;
in vec2 uv;
in vec4 stamp;
out vec4 result;
void main(){
  float d=dot(uv,uv);
  if(d>=1.)discard;
  ${wolf?`
  float heat=(.85+.074*sin(2.78*clock.x)+stamp.w*.57)*stamp.y;
  vec3 gold=vec3(1.,.51,.075);
  if(stamp.x>.5){
    float point=exp(-5.4*d);
    result=vec4(vec3(1.46,1.04,.38),.68)*heat*point;
  }else{
    float core=exp(-13.*d);
    float corona=exp(-4.2*d);
    float arc=sin(uv.y*8.+clock.x*3.+uv.x*3.);
    vec3 plasma=vec3(.18,.022,.39)*corona*(1.-core)*(.52+.3*arc);
    vec3 aura=plasma+vec3(1.,.38,.041)*corona*.39+gold*core*.37;
    result=vec4(aura,.43*corona+.40*core)*heat;
  }
  `:`
  if(stamp.x<0.){
    float point=exp(-19.*d);
    vec2 flare=exp(-120.*uv*uv);
    float rays=(flare.x+flare.y)*pow(1.-d,3.);
    vec3 shine=mix(tint,vec3(1.,.62,.11),stamp.z)*(.42*exp(-4.2*d)+.71*rays)+vec3(1.,.94,.83)*point;
    result=vec4(shine,.64*point)*stamp.y*(.86+.68*stamp.w);
    return;
  }
  float t=clock.x;
  vec2 q=uv*vec2(.24,.32)+vec2(stamp.z,stamp.x*.13-t*.09);
  vec2 curl=texture(turbulence,q*.71+vec2(.026*t,0.)).rg-.5;
  vec2 folds=texture(turbulence,q+curl*.34).rg;
  float fine=texture(turbulence,2.24*q+curl*.23-vec2(.022*t,.04*t)).g;
  // Two wisps share the underlying billow but shear apart as it rises.
  float arc=uv.y*(3.75+1.8*stamp.z)+stamp.z*24.-t*1.28;
  float line=uv.x+.32*sin(arc)+curl.x*.87+(folds.y-.5)*.49;
  float split=line-.27*cos(arc*.79)+curl.y*.52;
  float density=smoothstep(.19,.81,dot(folds,vec2(.44,.33))+.23*fine);
  float wisps=exp(-48.*line*line)*(.20+.89*fine)+.71*exp(-148.*split*split)*folds.r;
  float veil=(1.-d)*(1.-d)*stamp.y;
  float alpha=veil*(.58*density+.33*wisps);
  vec3 soot=mix(vec3(.018,.014,.025),tint*.34,density);
  vec3 light=mix(tint,vec3(1.),.17*wisps)*wisps*(.62+.16*clock.y+.33*clock.z);
  // Embedded sparks drift in the same quads, without a second emitter.
  vec2 mote=uv-vec2(.35*sin(stamp.z*37.),stamp.x-.5);
  float spark=exp(-610.*dot(mote,mote))*smoothstep(.40,.74,folds.g);
  light+=mix(tint,vec3(1.),.38)*spark;
  result=vec4(soot*alpha+light*veil,alpha);
  `}
}`;

let grain;
function noise(){
  if(grain)return grain;
  grain=new Uint8Array(128*128*2);
  let seed=127;
  // Tileable low-frequency curl and progressively finer billows.
  for(let n=4;n<=32;n*=2){
    const cells=new Uint8Array(n*n*2),scale=n/128;
    for(let i=0;i<cells.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      cells[i]=seed>>>24;
    }
    const fade=t=>t*t*(3-2*t);
    for(let i=0;i<grain.length;i++){
      const u=((i>>1)%128)*scale,v=(i>>8)*scale,x=Math.floor(u),y=Math.floor(v);
      const a=fade(u-x),b=fade(v-y);
      const row=j=>cells[2*(x+j*n)+(i&1)]*(1-a)+cells[2*((x+1)%n+j*n)+(i&1)]*a;
      grain[i]+=Math.round((row(y)*(1-b)+row((y+1)%n)*b)*2.12/n);
    }
  }
  return grain;
}
const clip=x=>Math.min(1,Math.max(0,x));
const trailCount=8;
const samples=new WeakMap();
let glow;
function footprint(){
  if(glow)return glow;
  glow=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(96,96):document.createElement("canvas");
  glow.width=glow.height=96;
  const c=glow.getContext("2d"),g=c.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,"#ff9b36b8");g.addColorStop(.38,"#ff721d66");g.addColorStop(1,"#fa550000");
  c.fillStyle=g;c.fillRect(0,0,96,96);
  return glow;
}

export async function makeSkinFX(gl,actor,anchors,wolf){
  const prog=await linkAsync(gl,vertex(wolf),fragment(wolf));
  const uniform=k=>gl.getUniformLocation(prog,k);
  const clock=uniform("clock"),drift=uniform("drift"),history=uniform("history[0]");
  const joints=["LeftHand","RightHand"].map(k=>16*Object.keys(anchors).indexOf(k));
  const points=new Float32Array(trailCount*6),hands=points.subarray(0,6);
  let smoke;
  if(!wolf){
    smoke=gl.createTexture();
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D,smoke);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,128,128,0,gl.RG,gl.UNSIGNED_BYTE,noise());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.useProgram(prog);gl.uniform1i(uniform("turbulence"),4);gl.useProgram(actor);
  }
  const tint=wolf?null:uniform("tint");
  const bowView=wolf?null:uniform("bowView"),bow=new Float32Array(9);
  const grip=16*Object.keys(anchors).length;
  let time,windX,windY,hidden,quiet,detail,hue;
  return {
    update(f,{pose,power},t,a,calm,color){
      hue=color;
      time=calm?0:t;
      hidden=f.fallen||f.trialDepth||f.echo||f.down||(!wolf&&f.unarmed);
      quiet=calm||f.quietFX;
      detail=f.previewRim?3:f.sceneDetail||0;
      const pos=f.leap||f;
      let s=samples.get(f);
      if(!s){
        s={t:t-.016,x:pos.x,y:pos.y,hit:0,dx:0,dy:0,at:-10,buffer:wolf?new Float32Array(trailCount*6):null};
        samples.set(f,s);
      }
      const dt=t-s.t,dx=pos.x-s.x,dy=pos.y-s.y;
      const reset=dt<0||dt>.15||dx*dx+dy*dy>85*85||hidden;
      const rate=reset?1:1-Math.exp(-dt*13);
      this.run=calm?0:clip(f.gait||0);
      s.hit+=(clip(power||0)-s.hit)*(power>s.hit?clip(rate*2.7):rate*.62);
      this.attack=calm?0:s.hit;
      const speed=Math.max(.1,Math.hypot(dx,dy));
      s.dx+=((reset?0:-dx/speed*this.run)-s.dx)*rate;
      s.dy+=((reset?0:dy/speed*this.run)-s.dy)*rate;
      windX=s.dx;windY=s.dy;
      s.t=t;s.x=pos.x;s.y=pos.y;
      if(hidden)return;
      const up=f.previewPitch?.[0]??.875,depth=f.previewPitch?.[1]??.484,sin=Math.sin(a),cos=Math.cos(a);
      if(!wolf){
        // Transform the original bow's X/Z plane and grip into the
        // same camera basis as the character, including roll and aim.
        for(let j=0;j<3;j++){
          const i=grip+(j===0?0:j===1?8:12);
          const x=pose[i],y=pose[i+1],z=pose[i+2],forward=x*cos+y*sin;
          bow[3*j]=x*sin-y*cos;
          bow[3*j+1]=z*up+forward*depth;
          bow[3*j+2]=z*depth-forward*up;
        }
        return;
      }
      for(let j=0;j<2;j++){
        // Knuckles in the same bind space and camera as the original mesh.
        const i=joints[j],x=j?-.697:.697,y=-.119,z=-.17;
        const u=x*pose[i]+y*pose[i+4]+z*pose[i+8]+pose[i+12];
        const v=x*pose[i+1]+y*pose[i+5]+z*pose[i+9]+pose[i+13];
        const w=x*pose[i+2]+y*pose[i+6]+z*pose[i+10]+pose[i+14];
        const forward=u*cos+v*sin;
        points[j*3]=u*sin-v*cos;
        points[j*3+1]=w*up+forward*depth;
        points[j*3+2]=w*depth-forward*up+.125;
      }
      const h=s.buffer;
      if(reset||t-s.at>.16){
        for(let i=0;i<h.length;i+=6)h.set(hands,i);
        s.at=t;
      }else{
        // Keep the ribbon attached to the deck as the fighter runs.
        for(let i=0;i<h.length;i+=3){h[i]-=dx/37.44;h[i+1]+=dy/37.44}
        if(t-s.at>=.012){
          h.copyWithin(6,0,h.length-6);h.set(hands);s.at=t;
        }
      }
      for(let i=6;i<points.length;i++)points[i]=h[i-6];
    },
    floor(c){
      if(!wolf||hidden)return;
      c.save();c.globalCompositeOperation="lighter";
      const alpha=c.globalAlpha;
      for(let i=0;i<6;i+=3){
        c.globalAlpha=alpha*(.22+.22*this.attack)*clip(1.1-points[i+1]);
        c.drawImage(footprint(),points[i]*31.2-21,10,42,18);
      }
      c.restore();
    },
    draw(span){
      if(hidden)return;
      const lod=quiet?0:span<175?1:detail>=2?3:2;
      if(!wolf&&!lod)return;
      gl.useProgram(prog);gl.bindVertexArray(null);
      gl.uniform4f(clock,time,this.run,this.attack,lod===3?.79:1.);
      gl.uniform2f(drift,windX,windY);
      if(wolf)gl.uniform3fv(history,points);
      else{
        gl.uniform3fv(tint,hue);
        gl.uniformMatrix3fv(bowView,false,bow);
        gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,smoke);
      }
      gl.depthMask(false);gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,wolf?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,wolf?(lod?16+lod*6:2):lod*9);
      gl.disable(gl.BLEND);gl.depthMask(true);gl.useProgram(actor);
    }
  };
}
