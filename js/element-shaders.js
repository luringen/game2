import {magicShader,noDye} from "./legendary.js";
import {linkAsync} from "./captain-pass.js";
import {gridMesh,tile} from "./vfx-pass.js";
import {strikeVertex,strikeFragment} from "./sky-strikes.js";
import {streamVertex,streamFragment} from "./spell-streams.js";
import {infernoVertex,infernoFragment,twisterVertex,twisterFragment} from "./firestorm.js";
import {tideVertex,tideFragment} from "./tide-shaders.js";
import {makeDrake} from "./fire-drake.js";

const header=`#version 300 es
precision highp float;
precision highp int;
${magicShader}
uniform vec4 frame,anim,params;
uniform int part,spell;
const int THUNDER=0,CINDER=1,SHATTER=2,SPLASH=3,WRATH=4,PIERCE=5,SOUL=6,BREATH=7;
const float TAU=6.2831853;
const vec3 ice=vec3(.11,.96,2.1),blue=vec3(.065,.24,1.12),hot=vec3(2.,.40,.032);
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float bell(float v){return exp(-v*v);}
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
vec2 unit(float a){return vec2(cos(a),sin(a));}
vec4 project(vec3 p){
  return vec4(((p.xy+frame.xy)/frame.zw*2.-1.)*vec2(1.,-1.),-p.z/512.,1.);
}
`;
const vertex=`
layout(location=0) in vec3 shape;
layout(location=1) in vec2 uv;
out vec2 st;
out vec3 local;
flat out vec4 meta;
float hash(float n){return fract(sin(29.14*n+anim.z)*11731.51);}
uniform vec4 souls[7];
void main(){
  float i=float(gl_InstanceID),h=hash(i),k=hash(i+37.),s=hash(i+48.);
  float t=anim.y,age=anim.x,seed=anim.z,r=params.x;
  float u=uv.x,v=uv.y*2.-1.;
  vec3 p=vec3(0.);
  st=uv;meta=vec4(i,h,k,s);
`;
const fragment=`
in vec2 st;
in vec3 local;
flat in vec4 meta;
uniform sampler2D plasma,burst,flames;
uniform float reach[25];
out vec4 result;
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float flow(vec2 q){
  float n=noise(q);
  return .58*n+.29*noise(q*2.15+n)+.13*noise(q*4.4);
}
float atlas(sampler2D tex,vec2 uv,float f,vec2 dims){
  vec2 index=vec2(mod(f,dims.x),floor(f/dims.x));
  vec4 c=texture(tex,(index+clamp(uv,.012,.988))/dims);
  return max(c.r,c.b)*c.a;
}
float flip(sampler2D tex,vec2 uv,float life,float rows){
  vec2 dims=vec2(4.,rows);
  float last=4.*rows-1.,f=sat(life)*last;
  return mix(atlas(tex,uv,floor(f),dims),atlas(tex,uv,min(last,floor(f)+1.),dims),fract(f));
}
// High contrast ramps keep a dark red outer tongue around the amber core.
vec3 fire(float x){
  return mix(vec3(.62,.031,.009),hot,smoothstep(.15,.55,x))*sat(x*3.)
    +smoothstep(.59,.82,x)*vec3(.79,.93,.055)+vec3(1.,1.43,.98)*smoothstep(.79,1.1,x);
}
void main(){
  float u=st.x,v=st.y*2.-1.,i=meta.x,t=anim.y,age=anim.x,r=params.x,seed=anim.z;
  vec3 light=vec3(0.),warning=vec3(0.);
  float shade=0.;
`;

const spells=["thunder","cinderfall","boltHit","soulHit","wrath","piercer","scatter","breath","twister","inferno","geyser","breaker"];
async function material(gl,vs,fs){
  const program=await linkAsync(gl,header+vertex+vs+"\nlocal=p;gl_Position=project(p);}",
    header+fragment+fs+"\nresult=vec4((enchantedLight(light)+warning)*.25*mix(.63,1.,anim.w),shade);}");
  gl.useProgram(program);
  const loc=n=>gl.getUniformLocation(program,n);
  for(const [unit,name] of ["plasma","burst","flames"].entries())gl.uniform1i(loc(name),unit);
  const uniforms=Object.fromEntries(["frame","anim","params","part","spell","souls","reach","dye"].map(n=>[n,loc(n)]));
  return {
    use(fx,box,calm){
      gl.useProgram(program);
      gl.uniform4fv(uniforms.dye,fx.look?.dye??noDye);
      gl.uniform4f(uniforms.frame,box.x,box.y,box.width,box.height);
      gl.uniform4f(uniforms.anim,fx.age,calm?0:fx.age,fx.seed,calm?0:1);
      gl.uniform4f(uniforms.params,fx.r||fx.n||0,fx.sign||1,fx.enemy?1:0,fx.half||0);
      gl.uniform1i(uniforms.spell,spells.indexOf(fx.element));
      if(fx.shots)gl.uniform4fv(uniforms.souls,fx.shots);
      if(fx.clip)gl.uniform1fv(uniforms.reach,fx.clip);
    },
    draw(id,mesh,count=1){gl.uniform1i(uniforms.part,id);mesh(count)}
  };
}

export async function makeElementEmitter(gl){
  const [field,stream,drake,inferno,twister,tide]=await Promise.all([
    material(gl,strikeVertex,strikeFragment),material(gl,streamVertex,streamFragment),
    makeDrake(gl,header),material(gl,infernoVertex,infernoFragment),
    material(gl,twisterVertex,twisterFragment),material(gl,tideVertex,tideFragment)
  ]);
  const plane=(u,v)=>[u*2-1,v*2-1,0];
  const quad=gridMesh(gl,1,1,plane),ribbon=gridMesh(gl,52,2,plane);
  const fan=gridMesh(gl,30,22,plane);
  const shard=gridMesh(gl,5,3,(u,v)=>{
    const a=6.283185*u,d=v===0||v===1?0:v<.5?1:.64;
    return [d*Math.cos(a),v*2-1,d*Math.sin(a)];
  });
  return (fx,detail,calm,count)=>{
    const {element,age,extent}=fx;
    const box=fx.frame||(extent?{x:extent,y:extent,width:2*extent,height:2*extent}:tile);
    const full=!calm&&detail>=2&&count<=4;
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    switch(element){
      case "geyser":case "breaker":
        tide.use(fx,box,calm);
        tide.draw(0,fan);
        if(!calm)tide.draw(1,quad,full?54:24);
        break;
      case "inferno":
        inferno.use(fx,box,calm);
        inferno.draw(0,quad);
        break;
      case "twister":
        twister.use(fx,box,calm);
        twister.draw(0,quad);
        twister.draw(1,ribbon,full?8:5);
        if(!calm)twister.draw(2,quad,full?42:19);
        break;
      case "thunder":case "cinderfall":{
        const storm=element==="thunder";
        field.use(fx,box,calm);
        field.draw(0,quad);
        if(storm&&age<.32)field.draw(1,ribbon,age<0?5:full?10:6);
        if(!storm&&age>-.38&&age<.048)field.draw(2,quad);
        if(!storm&&age>=0)field.draw(3,fan,full?7:4);
        if(age>=0)field.draw(4,shard,full?30:14);
        if(!calm)field.draw(5,quad,full?66:23);
        break;
      }
      case "boltHit":case "soulHit":
        field.use(fx,box,calm);field.draw(6,quad);
        field.draw(4,shard,full?17:8);
        break;
      case "piercer":case "wrath":
        stream.use(fx,box,calm);
        stream.draw(0,ribbon,full?7:4);
        stream.draw(1,quad);
        if(!calm)stream.draw(2,quad,full?57:19);
        break;
      case "scatter":
        stream.use(fx,box,calm);
        stream.draw(3,ribbon,fx.n*3);
        stream.draw(4,quad,fx.n);
        if(!calm)stream.draw(5,quad,fx.n*(full?10:4));
        break;
      case "breath":
        stream.use(fx,box,calm);
        stream.draw(6,fan);
        stream.draw(7,ribbon,full?12:7);
        if(!calm)stream.draw(8,quad,full?105:45);
        drake(fx,box,calm);
        break;
    }
  };
}
