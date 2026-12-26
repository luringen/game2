import {linkAsync} from "./captain-pass.js";
import {gridMesh,tile} from "./vfx-pass.js";

const header=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 clock; // local age, texture time, per-launch seed, reduced motion
uniform vec4 body;  // head size, visible trail, opacity, hit radius
uniform int part,stage;
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
`;

const vertex=header+`
layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
out vec2 st;
out vec3 local;
flat out vec4 payload;
float hash(float n){return fract(sin(n*73.17+clock.z)*4375.71);}
void main(){
  float age=clock.x,t=clock.y,seed=clock.z,instance=float(gl_InstanceID);
  float size=body.x;
  vec3 p=position;
  st=uv;
  payload=vec4(0.);
  if(part==0){
    // Occluder with an actual front and back surface.
    p*=size*.271;
  }else if(part==1){
    // Two tilted plasma sheets rise out of the same throat. Their front
    // rims cross the sphere, their rear rims are depth tested against it.
    float ring=uv.y,theta=uv.x*6.2831853;
    float phase=2.3*t+seed+instance*3.;
    float wave=.071*sin(theta*3.+phase)+.046*sin(theta*5.-phase*.73);
    p.xy*=size*(1.+wave*ring)*(1.+instance*.075);
    p.z=size*(.22*ring-.174+wave+.036*sin(theta*7.+t*3.));
    p.yz=turn(.46+instance*.84+.123*sin(phase*.56))*p.yz;
    p.xy=turn(-.39+.12*sin(phase*.41)+.29*instance)*p.xy;
    payload.x=instance;
  }else if(part==2){
    // Ribbons are swept back along the actual shot vector. Their anchors
    // stay at the hand until enough path has been travelled to expose them.
    float u=uv.x,v=uv.y*2.-1.,k=instance;
    float flow=u*8.-t*8.+seed+k*2.7;
    float width=(19.-k*2.6)*(1.-.55*u)*(.81+.15*sin(flow*1.7)+.09*sin(17.*u+seed));
    float sweep=sin(flow*.91)*(.28+u)*11.+sin(flow*1.74)*3.;
    p=vec3(-u*body.y,v*width+sweep+3.*(k-1.),-9.+5.*cos(flow)+4.*k);
    payload.x=instance;
  }else if(part==3||part==4){
    // No CPU simulation or per-particle buffer uploads. Each GPU instance
    // derives one stable lifetime, trajectory and shutter streak.
    float j=instance+(.5+float(part))*71.;
    float h=hash(j),a=hash(j+3.1),b=hash(j+17.);
    float life=fract(t*(1.22+1.53*a)+h);
    float phi=b*6.283185+life*3.8+seed;
    float radius=size*(1.28-life*1.09)*(.78+.36*a);
    float vel=phi+1.95;
    float len=1.1+3.5*h;
    float thick=.46+.64*b;
    float opacity=sin(life*3.14159);
    float z=(a-.5)*size*.87+4.*sin(4.*life+phi);
    vec2 center=vec2(cos(phi),sin(phi))*radius;
    if(stage==1){
      life=clamp(age/(.24+.32*b),0.,1.);
      phi=a*6.283185+.21*sin(seed+life*4.);
      center=vec2(cos(phi),sin(phi))*(1.-pow(1.-life,3.))*(19.+54.*h);
      z=(b-.5)*37.*sin(3.14159*life);
      len*=1.81-life;
      vel=phi;opacity=1.-life*life;
    }else if(h<.27){
      center=vec2(-body.y*(1.-life),(.5-b)*57.*(1.-life));
      vel=.14*sin(16.*a+t);
    }
    if(part==4){
      float smoke=fract(h+t*(.92+.64*a));
      center=vec2(-body.y*smoke,(b-.5)*34.+7.*cos(6.*smoke+seed));
      thick=len=(19.+24.*a)*(.7+.6*smoke);
      opacity=sin(smoke*3.14159)*.66;
      z=-17.+9.*a;
      life=smoke;vel=phi*.47;
    }
    center+=turn(vel)*(position.xy*vec2(len,thick));
    p=vec3(center,z);
    payload=vec4(life,opacity,h,a);
  }else if(part==5){
    p.xy*=size;
    p.z=11.;
  }else{
    p.xy*=body.w+2.;
    p.z=57.;
  }
  local=p;
  vec2 projected=p.xy;
  if(part==1||part==3)projected.y-=.26*p.z;
  vec2 q=(projected+vec2(${tile.x.toFixed(1)},${tile.y.toFixed(1)}))/vec2(${tile.width.toFixed(1)},${tile.height.toFixed(1)});
  gl_Position=vec4(q.x*2.-1.,1.-2.*q.y,-p.z/96.,1.);
}`;

const fragment=header+`
uniform sampler2D plasma,burst;
in vec2 st;
in vec3 local;
flat in vec4 payload;
out vec4 result;

float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 f=fract(p),i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
vec3 cell(vec2 uv,float frame){
  vec2 index=vec2(mod(frame,4.),floor(frame*.25));
  return texture(burst,(clamp(uv,.026,.974)+index)*.25).rgb;
}
vec3 animation(vec2 uv,float progress){
  float frame=clamp(progress,0.,1.)*15.;
  vec3 ink=mix(cell(uv,floor(frame)),cell(uv,min(15.,floor(frame)+1.)),fract(frame));
  vec2 e=min(uv,1.-uv);
  return ink*smoothstep(.02,.135,min(e.x,e.y));
}
void main(){
  float t=clock.y,seed=clock.z,fade=body.z;
  vec3 light=vec3(0.);
  float dark=0.;
  if(part==0){
    vec3 n=normalize(local);
    float rim=pow(1.-abs(n.z),2.1);
    light=vec3(.38,.095,.79)*rim*(1.12+.41*sin(4.*t+seed+n.x*5.));
    dark=1.;
  }else if(part==1){
    float k=payload.x;
    float theta=st.x*6.283185;
    vec2 q=vec2(cos(theta),sin(theta))*st.y;
    float a=seed+(1.-k*.44)*t*2.95+k*1.9;
    vec2 w=turn(a)*q;
    vec2 flow=vec2(noise(w*3.+.73*t),noise(w*4.3-.58*t))-.5;
    float warp=noise(w*7.+flow-t*.59);
    w=turn((warp-.5)*.24+.23*sin(t*3.+q.y*2.))*w+.117*flow;
    vec3 ink=texture(plasma,.5+.49*w).rgb;
    float edges=smoothstep(.145,.327,st.y)*(1.-smoothstep(.85,1.,st.y));
    float coverage=edges*smoothstep(.05,.4,warp+.6*ink.b);
    float bands=mix(1.0,.73,k)*(.9+.28*warp);
    // Keep an uneven hot inner lip where the painted plasma meets the void.
    float lip=exp(-abs(.315+.027*flow.y+.035*warp-st.y)*30.);
    light=(ink*ink*vec3(1.85,1.66,2.52)+ink*vec3(.18,.06,.36)
      +lip*vec3(1.22,.72,1.68)*(.19+ink.b))*bands*coverage;
    dark=coverage*(.64*ink.b+.19)*(1.-.7*k);
  }else if(part==2){
    float u=st.x,v=st.y*2.-1.,k=payload.x;
    float n=noise(vec2(7.*u-t*4.3,v*1.34+.67*k));
    float curl=noise(vec2(11.*u-t*6.,v+n*2.8+seed));
    vec2 q=vec2(.13+.73*u,.28+.15*v+.1*(n-.5));
    vec3 ink=texture(plasma,q+vec2(.025*curl,.04*sin(u*6.-t*6.+k))).rgb;
    float soft=(1.-smoothstep(.55,1.,abs(v)))*(1.-smoothstep(.42,.99,u));
    float dissolve=smoothstep(.18,.59,n*.45+curl*.55+.33*(1.-u)-u*.25);
    float hot=soft*dissolve*pow(max(0.,1.-abs(v+.31*(n-.5))),1.8);
    light=(ink*ink*vec3(.85,.55,1.62)+vec3(.11,.018,.22))*hot;
    dark=soft*(.37+.44*dissolve)*(.92-.18*k);
  }else if(part==3){
    vec2 q=st*2.-1.;
    float spark=pow(max(0.,1.-dot(q,q)),1.6);
    light=mix(vec3(.78,.32,2.9),vec3(3.2,2.17,3.3),payload.z)*payload.y*spark;
  }else if(part==4){
    vec3 ink=animation(st,.35+.49*payload.x);
    light=ink*ink*vec3(.43,.11,.73)*payload.y;
    dark=ink.b*payload.y*1.25;
  }else if(part==5){
    float life=stage==1?clock.x/.54:clock.x/.2;
    vec2 flow=st+.045*(noise(st*6.+t)-.5);
    vec3 ink=animation(flow,life);
    float erode=smoothstep(life*.84-.39,life*.84+.12,noise(flow*8.-t*.62)+ink.b*.6);
    light=(ink*ink*vec3(2.28,1.48,2.4)+ink*.22)*erode;
    dark=ink.b*erode*.72;
  }else{
    // A restrained broken silver glint at the server's actual radius.
    float d=length(local.xy);
    float mark=(1.-smoothstep(.16,.87,abs(d-body.w)))*smoothstep(.21,.76,abs(local.y)/max(.1,d));
    light=vec3(.56,.39,.82)*mark;
  }
  // Preserve the plasma sheet's fine detail while matching the arm's teal emission.
  float energy=max(light.r,max(light.g,light.b));
  vec3 tide=mix(vec3(.10,.94,.86),vec3(.73,1.,.96),smoothstep(1.2,3.2,energy));
  result=vec4(tide*energy*.22*fade,dark*fade);
}`;
export async function makeMatterEmitter(gl){
  const program=await linkAsync(gl,vertex,fragment);
  gl.useProgram(program);
  const loc=name=>gl.getUniformLocation(program,name);
  const parts=loc("part"),stage=loc("stage"),body=loc("body"),clock=loc("clock");
  gl.uniform1i(loc("plasma"),0);gl.uniform1i(loc("burst"),1);
  const quad=gridMesh(gl,1,1,(u,v)=>[u*2-1,v*2-1,0]);
  const ribbon=gridMesh(gl,36,2,(u,v)=>[u,v,0]);
  const surface=gridMesh(gl,56,10,(u,v)=>[Math.cos(u*6.283185)*v,Math.sin(u*6.283185)*v,0]);
  const sphere=gridMesh(gl,32,20,(u,v)=>{
    const a=6.283185*u,z=Math.PI*v;
    return [Math.sin(z)*Math.cos(a),Math.sin(z)*Math.sin(a),Math.cos(z)];
  });
  return (fx,detail,calm,count)=>{
    const {age,kind,seed}=fx;
    const full=detail>=2&&!calm&&count<=4;
    gl.useProgram(program);
    gl.uniform4f(clock,age,calm?0:age,seed,calm?1:0);
    gl.uniform4f(body,fx.size,fx.tail,fx.fade*(calm?.78:1),fx.r);
    gl.uniform1i(stage,kind);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    function draw(id,shape,n=1){gl.uniform1i(parts,id);shape(n)}
    if(kind===0||kind===2){
      draw(0,sphere);
      gl.depthMask(false);
      if(fx.tail>1){
        if(!calm&&detail)draw(4,quad,full?8:4);
        draw(2,ribbon,full?3:2);
      }
      draw(1,surface,2);
      if(!calm)draw(3,quad,full?80:30);
      if(kind===0)draw(6,quad);
    }else{
      gl.depthMask(false);
      draw(5,quad);
      if(!calm&&kind===1)draw(3,quad,full?60:24);
    }
  };
}
