import {linkAsync} from "./captain-pass.js";

// Original painted albedo doubles as a material ID map. Rest positions keep
// the woven motifs distinct from the light wraps as the hands cross the belt.
export const lunarMaterial=`
uniform vec3 lunar; // mesh (off, body, blade), charge, spirit
uniform vec3 fists[2];
const vec3 amethyst=vec3(.573,.357,1.), quartz=vec3(.894,.847,1.);
vec3 lunarSurface(vec3 base,vec3 lit,vec3 N,vec2 rm,float key,float rim,float glint){
  float t=storm.x,energy=lunar.y;
  float v=dot(base,vec3(.23,.66,.11));
  float shade=.62+.65*smoothstep(-.65,.83,key);
  float cold=min(base.g,base.b)-base.r;
  vec3 emission=vec3(0.);
  if(lunar.x>1.5){
    float gold=smoothstep(.04,.19,base.r-base.b)*smoothstep(.2,.52,base.g);
    float grip=smoothstep(.08,.38,base.r-base.g);
    float crystal=smoothstep(.09,.43,cold);
    float along=dot(rest.xz-vec2(.026,.328),vec2(.682,.732));
    float flow=.51+.29*sin(13.*along-t*3.7)+.2*sin(29.*along+t*2.6);
    crystal*=.32+.68*(1.-smoothstep(.043,.112,abs(dot(rest.xz-vec2(.026,.328),vec2(.732,-.682)))));
    vec3 graphite=mix(vec3(.169,.146,.231),vec3(.58,.443,.357),gold);
    graphite=mix(graphite,vec3(.31,.17,.42),grip);
    lit=graphite*(.17+1.53*v)*shade+vec3(.12,.10,.15)*(glint+rim*.45);
    rm=mix(vec2(.39,.8),rm,.33);
    vec3 vein=mix(vec3(.398,.134,1.),quartz,smoothstep(.46,.93,v)*(.66+.26*flow));
    emission=vein*crystal*(1.04+.63*flow+.4*energy);
  }else{
    float pearl=smoothstep(.036,.16,base.g-max(base.r,base.b*.93))*smoothstep(.17,.28,rest.z);
    float brocade=(1.-smoothstep(-.17,-.09,rest.z))*smoothstep(-.69,-.58,rest.z);
    float cloth=max(brocade,smoothstep(.01,.08,cold)*(1.-smoothstep(.23,.31,rest.z)));
    float scroll=brocade*smoothstep(.35,.8,v);
    float brass=smoothstep(.048,.22,base.r-base.g)*smoothstep(.12,.35,base.g-base.b);
    brass=max(brass,smoothstep(.71,.91,v)*(1.-smoothstep(-.11,-.06,rest.z))*(1.-smoothstep(.15,.205,abs(rest.x))));
    vec3 fabric=mix(vec3(.090,.082,.122),vec3(.224,.137,.310),scroll);
    fabric*=.65+1.08*v;
    fabric=mix(fabric,vec3(.58,.443,.357)*(.46+.83*v),brass);
    lit=mix(lit,shade*fabric+vec3(.062,.04,.092)*(glint+.52*rim),cloth);
    rm=mix(rm,mix(vec2(.85,.02),vec2(.44,.67),brass),cloth);
    vec3 stone=vec3(.065,.049,.107)*(.4+v)*shade+vec3(.28,.22,.46)*pow(max(0.,dot(N,normalize(vec3(-.29,.43,1.)))),28.);
    lit=mix(lit,stone,pearl);
    rm=mix(rm,vec2(.26,.25),pearl);
    emission=pearl*amethyst*(.23*rim+.04*glint);
    float knuckle=smoothstep(.42,.91,handWeight);
    float charge=.27+.052*sin(t*3.7+rest.x)+.16*energy;
    lit*=1.-.39*knuckle;
    emission+=knuckle*mix(amethyst,quartz,smoothstep(.27,.96,v))*(.36+v)*charge;
  }
  lit=paintLight(lit,N,rm,key,rim)+emission;
  if(lunar.z>0.){
    vec3 tint=mix(amethyst,quartz,.16*lunar.z);
    return tint*(.17+.84*dot(lit,vec3(.24,.62,.14))+.56*rim)+lit*.21;
  }
  // Light from the hands falls off in view-space, independent of zoom.
  for(int i=0;i<2;i++){
    vec3 d=fists[i]-world;
    float r=dot(d,d);
    float diffuse=max(0.,dot(N,d)*inversesqrt(r+.002));
    lit+=vec3(.43,.21,1.)*(.46+.42*energy)*(.3+.81*diffuse)*pow(max(0.,1.-r*8.9),3.);
  }
  return lit;
}
`;

const vs=`#version 300 es
layout(location=0) in vec3 centre;
layout(location=1) in vec2 radius;
layout(location=2) in vec3 style;
out vec2 uv;
flat out vec3 fx;
void main(){
  uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec3 q=centre+vec3(uv*radius,0.);
  gl_Position=vec4(q.xy/2.5,-q.z/4.,1.);
  fx=style;
}`;
const fs=`#version 300 es
precision highp float;
in vec2 uv;
flat in vec3 fx;
out vec4 result;
uniform float time;
void main(){
  float t=time+fx.y,alpha=fx.z,r2=dot(uv,uv);
  vec3 violet=vec3(.41,.095,1.);
  if(fx.x<.5){
    // Wind two fine illuminated filaments through a darker transparent plume.
    float h=uv.y-t*.77;
    float path=.37*sin(h*4.1+sin(h*2.4+t))+.16*sin(h*7.9-t*.76)+.09*sin(h*12.7+t*.85);
    float w=uv.x-path-.12*sin(uv.x*6.+h*4.);
    float curl=sin(uv.y*5.7-t*1.6+w*4.);
    float mist=exp(-6.*w*w)*(.65+.31*curl);
    float strand=exp(-83.*w*w)+.64*exp(-190.*pow(abs(w+.19*curl),2.))+.4*exp(-240.*pow(abs(w-.3*curl),2.));
    float fall=alpha*(1.-smoothstep(.24,1.,r2));
    result=fall*vec4(vec3(.031,.01,.068)*mist+violet*strand*(.27+.11*curl),mist*.96+strand*.08);
  }else if(fx.x<1.5){
    float r=sqrt(r2),a=atan(uv.y,uv.x);
    float kink=sin(7.*a+t*6.)+.61*sin(17.*a-t*8.)+.31*sin(37.*a+t*12.);
    float arc=abs(r-.54-.043*kink-.086*sin(3.*a+t*5.));
    float crack=exp(-41.*arc)*smoothstep(-.51,.5,cos(3.*a-t*4.));
    float glow=exp(-4.9*r2)*(1.-smoothstep(.64,1.,r2)),hot=exp(-21.*r2);
    result=alpha*vec4(violet*glow+vec3(.8,.59,1.)*(.66*hot+crack),glow*.21+crack*.38);
  }else if(fx.x>2.5){
    float haze=max(0.,1.-r2);
    result=alpha*haze*haze*vec4(.49,.21,.94,.13);
  }else{
    float star=max(0.,1.-abs(uv.x)-abs(uv.y));
    result=alpha*star*vec4(.8,.55,1.3,.6);
  }
}`;

// One reusable instance buffer per renderer, including the picker worker.
// Depth testing hides the knuckles on rear views without writing outlines.
export async function makeLunar(gl,body){
  const [main,program]=await Promise.all([body,linkAsync(gl,vs,fs)]);
  const params=gl.getUniformLocation(main,"lunar"),points=gl.getUniformLocation(main,"fists[0]");
  const clock=gl.getUniformLocation(program,"time");
  // Five plumes, two cores, up to 15 motes and five trail samples per fist.
  const hands=new Float32Array(6),data=new Float32Array(32*8);
  const vao=gl.createVertexArray(),buffer=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(const [i,n,offset] of [[0,3,0],[1,2,12],[2,3,20]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  let count,energy;
  const clocks=new WeakMap();
  function add(x,y,z,w,h,kind,seed,alpha){
    const j=count++*8;
    data[j]=x;data[j+1]=y;data[j+2]=z;data[j+3]=w;data[j+4]=h;
    data[j+5]=kind;data[j+6]=seed;data[j+7]=alpha;
  }
  return {
    prepare(f,motion,t,calm){
      count=0;
      if(f.monkSpirit)return;
      const sockets=motion.tip.monk;
      const gait=f.gait||0;
      let state=clocks.get(f);
      if(!state){
        state={last:t,speed:0,phase:t,trail:0,history:new Float32Array(30),head:0,used:0,next:t};
        clocks.set(f,state);
      }
      const dt=Math.max(0,Math.min(.1,t-state.last));
      state.last=t;
      const charge=f.spirits?1:Math.min(.88,.22*gait+.79*motion.power);
      state.speed+=(charge-state.speed)*(1-Math.exp(-dt*(charge>state.speed?37:9)));
      energy=calm?.12:state.speed;
      state.phase+=dt*(1+.79*energy);
      const time=calm?0:t;
      const target=calm?0:-.16*gait*(f.walkX||0);
      state.trail+=(target-state.trail)*(1-Math.exp(-dt*12));
      for(let i=0;i<2;i++){
        const p=sockets[i];
        hands[3*i]=p.x/37.44;hands[3*i+1]=-(p.y+9.6)/37.44;hands[3*i+2]=p.depth;
      }
      gl.uniform3fv(points,hands);
      const chest=sockets[4],cx=chest.x/37.44,cy=-(chest.y+9.6)/37.44;
      for(let i=0;i<4;i++){
        const side=i%2?1:-1,y=(i<2?.04:-.53)+.094*Math.cos(time*1.1+i*3.7);
        add(cx+state.trail+side*(.44+.095*Math.sin(time+i*2.51)),cy+y,chest.depth-.07,.282,.45+i*.036,0,i*3.9,.64+.24*energy);
      }
      const blade=motion.tip.blade;
      add(blade.x/37.44,-(blade.y+9.6)/37.44+.18,blade.depth+.04,.25,.46,0,1.4,.51);
      for(let i=0;i<2;i++){
        const size=.216+.014*Math.sin(3.2*time+i)+.057*energy;
        add(hands[3*i],hands[3*i+1],hands[3*i+2]+.115,size,size,1,i*2,.68+.19*energy);
      }
      // Sample at a fixed cadence independent of refresh rate. Reuse the
      // depth-tested pass so arm trails never draw through the back or face.
      if(calm||gait<.1||f.monkCast||dt>=.1){
        state.used=0;state.next=t;
      }else{
        const h=state.history;
        for(let i=0;i<state.used;i++){
          const j=((state.head+4-i)%5)*6;
          const weight=(5-i)*.024*gait,lag=(i+1)*.031;
          for(let offset=0;offset<=3;offset+=3){
            const x=h[j+offset]-lag*(f.walkX||0),y=h[j+offset+1]+lag*(f.walkY||0);
            add(x,y,h[j+offset+2]+.06,.105,.105,3,0,weight);
          }
        }
        if(t>=state.next){
          h.set(hands,state.head*6);state.head=(state.head+1)%5;
          state.used=Math.min(5,state.used+1);state.next=t+.015;
        }
      }
      const n=f.previewRim||f.sceneDetail>=2?15:8;
      if(!calm)for(let i=0;i<n;i++){
        const h=(state.phase*(.34+.035*(i%4))+i*.38197)%1,a=i*2.4+state.phase*.78;
        const r=.009+.007*Math.sin(a)**2;
        add(cx+.68*Math.cos(a),cy-.85+1.39*h,chest.depth+.37*Math.sin(a),r,r*1.49,2,i,Math.sin(h*Math.PI)*(.78+energy));
      }
    },
    bind(enabled,blade,spirit){
      gl.uniform3f(params,enabled?blade?2:1:0,spirit?1:energy||0,spirit||0);
    },
    draw(t,calm){
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count*8);
      gl.uniform1f(clock,calm?0:t);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
      gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.useProgram(main);
    }
  };
}
