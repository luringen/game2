import {linkAsync} from "./captain-pass.js";
import {gridMesh} from "./vfx-pass.js";

// Local VFX tile. Surface 0 is an absorbing volume, 1 a swept blade mesh,
// 2 an instanced mote. RGBA carries HDR emission and opacity independently.
const vertex=`#version 300 es
layout(location=1) in vec2 uv;
uniform vec4 clock; // progress, time, seed, intensity
uniform int surface,kind;
out vec2 st;
out float opacity;
float hash(float n){return fract(sin(n*43.29)*381.72);}
void main(){
  float u=clock.x,t=clock.y;
  vec3 p=vec3(2.*uv-1.,0.);
  st=uv;opacity=1.;
  if(surface==1){
    float k=float(gl_InstanceID);
    float sweep=mix(.14,1.,smoothstep(0.,.39,u));
    float v=uv.x*sweep,arc=kind==3?6.28:3.72;
    float a=(v-.5)*arc+(kind==5?(k-1.)*1.5708:.18*k)+.62*u;
    float taper=pow(max(0.,sin(3.14159*uv.x)),.6);
    float r=(.43+.34*u-.092*k)+(.25-.11*k)*(uv.y-.5)*taper;
    if(kind==3){
      float split=sin(a*5.+t*6.)+.62*sin(a*11.-4.*t);
      r*=.42+.8*sweep+.048*split;
      taper*=.47+.53*smoothstep(-.86,.42,split);
    }
    float h=(.3+.16*k)*sin(a*1.6+u*2.)*r;
    p=vec3(cos(a)*r,.78*sin(a)*r+.62*h,.5*h-.36*sin(a)*r);
    opacity=(kind==5?(k==1.?1.:.53):1.-k*.46)*taper;
  }
  if(surface==2){
    float i=float(gl_InstanceID)+clock.z;
    float seed=hash(i+1.),angle=hash(i+8.2)*6.2832;
    float age=kind<2?fract(t*1.7+seed):u;
    vec2 dir=vec2(cos(angle),sin(angle));
    vec2 center=dir*(.17+.65*hash(i+2.))*(1.-pow(1.-age,2.));
    if(kind==0)center=vec2(-.8*age,.24*dir.y*(.23+age));
    if(kind==1)center=dir*(1.-age)*.69;
    if(kind==4)center=vec2(dir.x*.29,age*1.28-.56);
    if(kind==0)dir=vec2(1.,.04*dir.y);
    float r=(.009+.028*seed)*(1.-age*.64);
    p.xy=center+mat2(dir,vec2(-dir.y,dir.x))*(2.*uv-1.)*r*vec2(1.85,.56);
    opacity=(1.-age)*(.3+.7*seed);
  }
  gl_Position=vec4(p,1.);
}`;

const fragment=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D plasma;
uniform vec4 clock;
uniform int surface,kind;
uniform bool solar;
in vec2 st;
in float opacity;
out vec4 result;
void main(){
  vec3 amethyst=solar?vec3(1.63,.546,.052):vec3(.69,.17,1.43);
  vec3 ice=solar?vec3(1.75,1.33,.68):vec3(.04,1.48,1.14);
  float life=clock.x,t=clock.y,fade=1.-smoothstep(.32,1.,life);
  vec2 p=2.*st-1.;
  vec3 energy=vec3(0.);
  float alpha=0.;
  if(surface==2){
    float dotMask=1.-smoothstep(.0,1.,dot(p,p));
    energy=mix(ice,amethyst,step(.56,opacity))*dotMask*opacity*2.7;
  }else if(surface==1){
    vec2 uv=vec2(.1+.78*st.x,.48+.49*(st.y-.5));
    float ink=texture(plasma,uv+vec2(.084*sin(4.*t+uv.y*8.),.1*sin(uv.x*13.-t*6.))).b;
    float d=abs(st.y-.54+.18*(ink-.5));
    float edge=1.-smoothstep(.01,.12,d);
    energy=(amethyst*(1.-smoothstep(.08,.47,d))*(.4+ink*1.75)+ice*edge*1.4)*fade*opacity;
  }else if(kind==0){
    // A dense moving core and a sheared, tapering wake. Distort the
    // plasma coordinates, never the collision centre or aiming reticle.
    float back=clamp(-p.x,0.,1.);
    float width=.11+.06*clock.w;
    float bend=sin(14.*back-9.*t)*.08*back;
    float y=(p.y+bend)/(width*(1.-back*.62));
    vec2 uv=vec2(fract(.46-p.x*.58+t*.74),.5+.25*y);
    float ink=texture(plasma,uv).r;
    float d=length(vec2(p.x*4.4,y))+.16*(ink-.5);
    float wake=exp(-abs(y)*1.81)*smoothstep(0.,.14,back)*(1.-back);
    float edge=exp(-9.*abs(d-.94));
    float smoke=texture(plasma,.5+vec2(.34*p.x+t*.12,.31*p.y)).g;
    alpha=.98*(1.-smoothstep(.71,1.18,d))+.82*wake+.5*smoke*exp(-abs(y)*.44)*back*(1.-back);
    energy=ice*edge*(.66+ink)+amethyst*(.23*exp(-2.*d)+wake*(.54+2.8*ink));
    energy+=ice*(.5+.5*sin(p.x*27.-t*17.))*wake*.57;
    if(solar){
      alpha*=.54;
      energy+=ice*1.72*exp(-2.2*d);
      float point=abs(y)*.12+.92*p.x;
      energy+=ice*2.7*exp(-42.*abs(point-.21)-abs(y)*1.6);
      energy+=amethyst*1.6*exp(-15.*abs(y+.33*sin(15.*back-t*11.)))*wake;
    }
  }else{
    // Five front-to-back slices through advection-warped, lit shadow smoke.
    vec2 q=p;
    if(kind==4)q=vec2(p.x*1.74,p.y+.36-life*.57);
    if(kind==3)q.y*=1.24;
    if(kind==6){
      float front=.09+.68*life-.86*p.y*p.y;
      float shock=exp(-19.*abs(p.x-front-.047*sin(12.*p.y-16.*life)));
      energy+=mix(ice,amethyst,life)*shock*(1.-smoothstep(.2,.62,abs(p.y)))*fade;
    }
    if(kind==5){
      // A fan of eroding cuts catches the deck below the rising slash.
      vec2 deck=vec2(p.x+.24,p.y*1.34);
      float reach=smoothstep(-.4,.15,deck.x)*(1.-smoothstep(.51,1.13,deck.x));
      for(int i=-1;i<=1;i++){
        float cut=deck.y-float(i)*.138*deck.x;
        cut+=.038*sin(deck.x*7.+float(i))+.06*(texture(plasma,st).g-.45);
        energy+=mix(amethyst,ice,.38)*exp(-68.*abs(cut))*reach*fade;
      }
    }
    if(kind==1)q*=1.64-.6*life;
    float size=kind==1?.7:.32+.62*(1.-pow(1.-life,3.));
    vec2 flow=texture(plasma,.5+.47*q).rg-.5;
    q+=flow*(.12+.1*life);
    float fog=0.,rim=0.;
    for(int i=0;i<5;i++){
      float z=float(i)*.27-.54;
      vec2 uv=mat2(.75,.66,-.66,.75)*(q+.25*z*flow);
      uv+=.12*vec2(sin(uv.y*8.+t*4.+z),cos(uv.x*7.-t*3.+z));
      vec3 ink=texture(plasma,.5+.49*uv+.065*z).rgb;
      float d=length(vec3(q,z))+.36*(ink.r-.5)+.1*sin(10.*uv.y+t*6.+z);
      float density=.52*(1.-smoothstep(size*.33,size+.045,d))*(.5+ink.b);
      rim+=(1.-fog)*exp(-17.*abs(d-size*.62))*ink.g;
      fog+=(1.-fog)*density;
      q=mat2(.88,.475,-.475,.88)*q;
    }
    float strength=kind==1?.52+.68*life:fade;
    alpha=fog*strength*.9;
    // Absorbing black smoke underneath the bright edge of the veil.
    if(kind==4){
      alpha*=clock.w;
      energy+=(solar?vec3(.035,.015,.006):vec3(.014,.007,.035))*fog*strength+amethyst*rim*.38*strength;
    }else energy+=(amethyst*fog*(.18+.9*rim)+ice*rim*.77)*strength;
    if(kind==1)energy+=ice*exp(-10.*length(p))*(.36+1.4*life);
    else if(kind!=4)energy+=(solar?ice:vec3(.68,.46,1.))*exp(-8.*length(p)-10.*life)*3.;
    if(solar&&kind==6){alpha*=.34;energy*=.65;}
    if(solar&&kind==3){
      float a=atan(q.y,q.x);
      float rimDist=length(q)-size*.79-.016*sin(19.*a);
      float border=exp(-32.*abs(rimDist))*fade;
      alpha=max(alpha,border);
      energy=energy*(1.-border)+border*ice*(.23+2.6*pow(abs(sin(a*9.+rimDist*22.)),27.));
    }
  }
  result=vec4(.25*energy*clock.w,clamp(alpha,0.,1.));
}`;

export async function makeVeilEmitter(gl){
  const program=await linkAsync(gl,vertex,fragment);
  const [surface,kind,clock,solar]=["surface","kind","clock","solar"].map(k=>gl.getUniformLocation(program,k));
  const plane=gridMesh(gl,1,1,()=>[0,0,0]),slash=gridMesh(gl,54,6,()=>[0,0,0]);
  return (fx,detail,calm,count)=>{
    gl.useProgram(program);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.uniform4f(clock,fx.u,fx.clock,fx.seed,fx.strength);
    gl.uniform1i(kind,fx.veil);
    gl.uniform1i(solar,!!fx.solar);
    gl.uniform1i(surface,0);plane(1);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    if(fx.veil===3||fx.veil===5){
      gl.uniform1i(surface,1);slash(fx.veil===5?3:2);
    }
    if(!calm&&detail>0&&fx.veil!==4){
      gl.uniform1i(surface,2);plane(count>5||detail<2?11:27);
    }
  };
}
