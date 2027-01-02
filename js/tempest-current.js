import {linkAsync} from "./captain-pass.js";

// One batch of depth-tested swept strips. Start, end and quadratic bend are
// in the same camera basis as the skinned mesh, including depth. Both forks
// sample the parent spine before splitting, so they cannot drift apart.
const vertex=`#version 300 es
layout(location=0) in vec4 root;
layout(location=1) in vec4 tip;
layout(location=2) in vec4 curve;
layout(location=3) in vec4 params;
uniform float time;
out vec2 uv;
out vec4 style;
float hash(float n){return fract(sin(mod(n,623.17))*4375.21);}
float noise(float x){
  float n=floor(x),k=fract(x);
  return mix(hash(n),hash(n+1.),k*k*(3.-2.*k));
}
vec3 path(float u){
  vec3 p=mix(root.xyz,tip.xyz,u);
  float seed=params.x;
  vec3 bend=curve.xyz;
  float scale=4.*u*(1.-u);
  float t=time*6.+seed;
  vec3 r=vec3(noise(t+u*5.),noise(t*.81-u*6.),noise(t+u*6.+17.))-.5;
  r+=.45*(vec3(noise(3.*t+u*15.),noise(t*2.-u*18.),noise(t-u*16.))-.5);
  return p+scale*(bend+abs(params.y)*r);
}
void main(){
  float s=float(gl_VertexID/2)/18.;
  float side=float(gl_VertexID%2)*2.-1.;
  float u=mix(params.z,params.w,s);
  vec3 p=path(u);
  float fork=curve.w;
  vec2 dir=normalize(tip.xy-root.xy+vec2(.0001));
  vec2 perp=vec2(-dir.y,dir.x);
  // Fork origins share both the displacement and depth of their parent.
  p.xy+=fork*s*(perp+dir*.27);
  float w=root.w*(1.-.52*s);
  p.xy+=side*perp*w*(.23+.77*sqrt(max(0.,4.*s*(1.-s))));
  gl_Position=vec4(p.xy/2.5,-p.z/4.,1.);
  uv=vec2(s,side);
  style=vec4(params.x,root.w,tip.w,params.y);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
in vec4 style;
uniform float time;
out vec4 pixel;
void main(){
  float seed=style.x;
  float x=uv.x;
  // Negative displacement marks broad Stormflight ribbons. Warp three
  // filaments inside a single tapered strip, leaving a soft amber wake.
  if(style.w<0.){
    float t=5.1*time+seed;
    float swell=sin(x*9.-t+1.3*sin(6.*x+t*.38));
    float curl=sin(x*23.-t*1.82+2.3*swell);
    float v=uv.y+.23*swell+.093*curl;
    float w=abs(v);
    float fold=abs(v-.32+.21*sin(x*14.-t));
    float filaments=exp(-19.*w)+.54*exp(-21.*fold)+.27*exp(-26.*abs(v+.4+.08*curl));
    float flow=.55+.45*pow(.5+.5*cos(x*14.-t*2.7+.61*swell),3.);
    float k=style.z*smoothstep(0.,.09,x)*(1.-smoothstep(.21,1.,x))*(1.-smoothstep(.71,1.,abs(uv.y)));
    vec3 silk=vec3(.71,.133,.008)*exp(-4.2*v*v)+vec3(1.48,.57,.046)*exp(-26.*v*v)*flow;
    pixel=vec4((silk+vec3(1.69,1.18,.54)*filaments)*k,.69*k*exp(-4.*v*v));
    return;
  }
  float w=abs(uv.y);
  float noise=sin(x*14.+time*5.+seed+sin(x*24.-time*6.));
  float width=style.y;
  float haze=smoothstep(.075,.145,width);
  float envelope=smoothstep(0.,.16,x)*(1.-smoothstep(.72,1.,x));
  float a=abs(uv.y+.095*noise);
  float hot=exp(-a*a*100.);
  float plasma=exp(-a*a*12.);
  float vapor=exp(-w*w*3.)*(.76+.24*noise);
  float flicker=.84+.16*sin(seed*4.+time*7.+x*3.);
  vec3 ion=vec3(.98,.19,.012)*vapor*.58+vec3(1.46,.60,.056)*plasma+vec3(1.73,1.39,.76)*hot;
  vec3 mist=vec3(.91,.18,.008)*vapor;
  float k=envelope*flicker*(1.-smoothstep(.75,1.,w));
  float gain=style.z;
  pixel=vec4(mix(ion,mist,haze)*k*gain,min(.85,k*gain*mix(plasma*.43,vapor*.18,haze)));
}`;

const add=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
const none=[0,0,0];
const capacity=112, stride=16;

export async function stormCurrent(gl,bodyReady,anchors){
  const [program,body]=await Promise.all([linkAsync(gl,vertex,fragment),bodyReady]);
  const time=gl.getUniformLocation(program,"time");
  const vao=gl.createVertexArray(),buffer=gl.createBuffer();
  const data=new Float32Array(stride*capacity);
  const keys=Object.keys(anchors);
  const limbs=["Right","Left"].map((side,i)=>({
    sign:i?1:-1,hand:keys.indexOf(side+"Hand"),elbow:keys.indexOf(side+"ForeArm"),foot:keys.indexOf(side+"Foot"),
    knee:keys.indexOf(side+"Leg"),toe:keys.indexOf(side+"ToeBase")
  }));
  const chest=keys.indexOf("Spine2"),waist=keys.indexOf("Hips");
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<4;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,stride*4,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  const trails=new WeakMap();
  return (f,m,a,calm)=>{
    const t=calm?0:m.clock,cos=Math.cos(a),sin=Math.sin(a);
    const boost=m.power,run=calm?0:Math.min(1,f.gait||0);
    const dx=(f.walkX||0)*run,dy=(f.walkY||0)*run;
    const rush=calm?0:m.rush;
    const pulse=.66+.09*Math.sin(t*3.1)+.07*Math.sin(t*5.7)+.28*boost;
    // Let the painted lightning read at rest. The arc pass builds up on casts.
    const intensity=Math.min(1,.19+.21*run+.95*boost+.68*rush)*(f.hero?.harbor?.88:1);
    let used=0;
    const up=f.previewPitch?.[0]??.875,front=f.previewPitch?.[1]??.484;
    function project([x,y,z]){
      const fwd=x*cos+y*sin;
      return [x*sin-y*cos,up*z+front*fwd,front*z-up*fwd];
    }
    function joint(i,x=0,y=0,z=0){
      const o=i*16,p=m.pose,b=anchors[keys[i]];
      x+=b[0];y+=b[1];z+=b[2];
      return project([0,1,2].map(j=>p[o+j]*x+p[o+4+j]*y+p[o+8+j]*z+p[o+12+j]));
    }
    function strip(from,to,arc,width,gain,seed,rough=.052,fork=0){
      if(gain<.01||used>=capacity)return;
      const i=used++*stride;
      data.set(from,i);data.set(to,i+4);data.set(arc,i+8);
      data[i+3]=width;data[i+7]=gain*intensity;data[i+11]=fork;
      data[i+12]=seed;data[i+13]=rough;data[i+14]=fork?.35:0;data[i+15]=fork?.79:1;
    }
    function bolt(from,to,arc,width,gain,seed,fork){
      strip(from,to,arc,width,gain,seed,.09);
      if(fork)strip(from,to,arc,width*.64,gain*.72,seed,.09,fork);
    }
    function fog(at,r,gain,seed){
      strip(add(at,0,-r,.015),add(at,0,r,.015),none,r,gain,seed,.042);
    }
    const shoulders=m.shoulders.map(v=>project(v.p));
    const torso=joint(chest),hip=joint(waist);
    const back=joint(chest,0,.24,.14);
    const surge=Math.pow(.5+.5*Math.sin(3.43*t+1.9*Math.sin(1.34*t)),5);
    fog(add(torso,0,0,-.17),.64,.17*pulse,93);
    fog(add(hip,0,-.02,-.22),.55,.09*pulse,46);
    if(!calm&&surge+.4*boost>.12){
      for(let i=0;i<2;i++){
        const s=i?1:-1;
        bolt(shoulders[i],back,[.03*s,.095,.044],.049,surge+.35*boost,56+i,.095*s);
      }
    }
    if(boost>.21&&Math.hypot(m.hands[0].x-m.hands[1].x,m.hands[0].y-m.hands[1].y)<16){
      bolt(project(m.hands[0].p),project(m.hands[1].p),[0,.074,.12],.049,boost*.64,58,.075);
    }
    // Small sections of winding current at different heights, never a shell.
    if(boost>.1||rush>.1)for(let i=0;i<4;i++){
      const p=t*(i%2?1.82:-1.55)+i*4.25;
      const r=.36+.12*Math.sin(i+1.8*t),z=.53-i*.25;
      const at=q=>joint(waist,r*Math.cos(q),.32*Math.sin(q),z+.095*Math.sin(q*2.+t));
      const from=at(p),to=at(p+1.33),mid=at(p+.69);
      const bend=mid.map((v,k)=>v-(from[k]+to[k])*.5);
      strip(from,to,bend,.054,.21*pulse,70+i,.057);
      strip(from,to,bend,.135,.16*pulse,70+i,.084);
    }
    for(let i=0;i<2;i++){
      const {sign,hand,elbow,knee,toe,foot}=limbs[i];
      const palm=project(m.hands[i].p),guard=shoulders[i],fore=joint(elbow),ankle=joint(toe,0,-.05,-.03);
      const power=m.energy[i];
      const seed=i*17.67,beat=.7+.3*Math.sin(t*4.73+seed);
      // Rising filaments sit above the armour. The longer tails lag behind
      // movement in world direction, independently of the aiming direction.
      fog(guard,.265,.53*pulse,seed);
      for(let j=0;j<(intensity<.35?1:3);j++){
        const k=t*3.12+j*2.094;
        const u=.5+.5*Math.sin(k);
        const start=add(guard,sign*.066*(j-1),.01,.071);
        const end=add(guard,sign*(.052+.126*Math.cos(k)+.055*u)-dx*.32,(.133+.164*u)*intensity+dy*.17,.01+.07*Math.cos(k));
        const curl=[sign*(.071*Math.sin(k)+.038),.028,.051*Math.cos(k)];
        strip(start,end,curl,.11,.44*pulse,32+j,.108);
        bolt(start,end,curl,.052,(.25+.21*u+.53*boost)*pulse,32+j,j===1?.074*sign:0);
      }
      // Follow the turn with the filtered travel vector, not cursor aim.
      // Keep width and depth in the same units as the animated skeleton.
      if(rush>.01){
        const vx=f.trailX||0,vy=f.trailY||0;
        const motion=Math.min(1,Math.hypot(vx,vy));
        const wave=Math.sin(t*6.6+seed);
        const heel=joint(foot,0,.045,-.025);
        if(motion>.04){
          // Fan to opposite sides of the actual travel vector, including
          // when facing away and the body masks the centre of the wake.
          const sweep=1.79+.16*wave;
          const tail=add(guard,-vx*sweep+sign*vy*.32,vy*sweep*.98+.07+sign*vx*.32,-.17-.52*vy);
          const arc=[.27*sign*vy,.14*wave+.19*sign*vx,sign*.11];
          strip(guard,tail,arc,.238,1.13*rush*motion,seed+21,-.17);
          bolt(guard,tail,arc,.044,.74*rush*motion,seed+21,.13*sign);
          const wake=add(heel,-vx*1.42+sign*.14*vy,vy*1.24+.12,-.36*vy-.1);
          strip(heel,wake,[.13*sign,.14*wave,.075],.165,.89*rush*motion,seed+38,-.16);
          strip(palm,add(palm,-1.2*vx,.99*vy,-.44*vy),arc,.131,.84*rush*motion,seed+45,-.08);
        }
        // Twin contacts strike only at the supporting boot. Dissipating
        // embers travel away from the contact and fade between both steps.
        const support=Math.min(1,Math.max(0,(-.69-ankle[1]*up-ankle[2]*front)*6));
        fog(ankle,.246,rush*(.31+.64*support),seed+56);
        bolt(ankle,add(ankle,sign*.43-vx*.22,vy*.19+.02,-.05),[.023,.14,.08],.058,
          rush*support*(.55+.18*wave),seed+36,-.105*sign);
        for(let j=0;j<5;j++){
          const life=(t*(1.9+.23*j)+.618*j+seed)%1;
          const drift=.32*Math.sin(seed+j*1.78+life*3.);
          const at=add(heel,(drift-vx*1.57)*life,life*(.48+vy*1.17+.11*wave),life*(drift+.4*vy));
          strip(at,add(at,-vx*.13+sign*.024,vy*.1+.047,.02),none,.024,
            1.52*rush*Math.sin(Math.PI*life),seed+j,.004);
        }
      }
      if(run>.12)strip(guard,add(guard,-dx*.72,dy*.54+.12,dy*.34),[0,.13,-.1],.063,run*.45*(1-rush),39+i,.11);
      // Contract three filaments into the active palm during the wind-up.
      // The socket follows the rig even when a burst begins during a turn.
      const gather=m.coil[i];
      if(gather>0&&!calm)for(let j=0;j<3;j++){
        const q=t*16+j*2.0944,r=.29-.14*gather;
        const p=add(palm,r*Math.cos(q),r*Math.sin(q),.074*Math.sin(q*2));
        strip(p,palm,[-.09*Math.sin(q),.09*Math.cos(q),.046],.034,gather,seed+36+j,.021);
      }
      fog(palm,.16+.08*power,.49+.85*power+.52*gather,17+i);
      fog(add(palm,0,0,.087),.13,.37+.66*power,seed+7);
      bolt(fore,palm,[sign*.082,0,.105],.045,.42+.91*power,seed,.07*sign);
      bolt(guard,fore,[sign*.08,.03,.085],.043,beat*.32+.79*boost,18+seed,-.06*sign);
      for(let j=0;j<3;j++){
        const k=seed+j*2.09+4.4*t;
        const finger=joint(hand,sign*(-.014+.052*(j-1)),-.04,-.187);
        const edge=add(palm,Math.cos(k)*.154,Math.sin(k)*.156,.098);
        bolt(finger,edge,[.045*Math.sin(k),.058*Math.cos(k),.053],.043,.51+1.04*power,k*.17);
        const next=add(palm,Math.cos(k+2.09)*.15,Math.sin(k+2.09)*.15,.095);
        bolt(edge,next,[.071*Math.cos(k+1.),.071*Math.sin(k+1.),.013],.039,.38+power,k*.23);
      }
      const leg=joint(knee,sign*.084,0,.03);
      if(run>.12||boost>.1)bolt(leg,ankle,[.069*sign,.027,.047],.038,beat*.24+.24*boost,seed+6);
      const height=ankle[1]*up+ankle[2]*front;
      const planted=run*Math.min(1,Math.max(0,(-.79-height)*9));
      if(planted>.15){
        const ground=add(ankle,0,-.015,.035);
        bolt(ground,add(ground,-dx*.26+sign*.116,dy*.14,-.018),[0,.046,0],.042,planted*.58,seed+3,.048);
      }
      if(!calm&&intensity>.3){
        for(let j=0;j<(f.restingDummy?3:8);j++){
          const phase=(j*.618+seed+t*(.61+.083*(j%4)))%1;
          const angle=seed+j*3.47+phase*2.5;
          const source=j%3===0?guard:j%3===1?palm:leg;
          const p=add(source,.16*Math.cos(angle)-dx*.33*phase,.38*phase+.05*Math.sin(angle),.14*Math.sin(angle));
          strip(p,add(p,.013*sign,.035+.037*phase,0),none,.013,.88*Math.sin(phase*Math.PI)*pulse,j,.004);
        }
      }
      // Retain a fixed number of actual hand samples, including the actor's
      // movement. Reset history at teleports or when the clock is rewound.
      if(!calm&&!f.restingDummy){
        let ring=trails.get(f);
        if(!ring){
          ring=[0,1].map(()=>({at:0,points:Array.from({length:10},()=>({t:-100}))}));
          trails.set(f,ring);
        }
        const trail=ring[i],points=trail.points;
        let from=palm;
        for(let j=1;j<=points.length;j++){
          const h=points[(trail.at+points.length-j)%points.length],age=t-h.t;
          if(age<0||age>.109||Math.abs(h.x-f.x)+Math.abs(h.y-f.y)>100)break;
          const scale=f.stormStep?.scale??37.44;
          const to=add(h.p,(h.x-f.x)/scale,(f.y-h.y)/scale,0);
          const k=(1-age/.109)*Math.max(h.power,power,run*.25);
          strip(from,to,none,.04+.032*k,.57*k,8+i,.018);
          from=to;
        }
        const prev=points[(trail.at+points.length-1)%points.length];
        if(t-prev.t>=.011||t<prev.t){
          const h=points[trail.at];h.p=palm;h.x=f.x;h.y=f.y;h.t=t;h.power=power;
          trail.at=(trail.at+1)%points.length;
        }
      }
    }
    gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,used*stride);
    gl.uniform1f(time,t);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,38,used);
    gl.disable(gl.BLEND);gl.depthMask(true);gl.bindVertexArray(null);gl.useProgram(body);
  };
}
