import {linkAsync} from "./captain-pass.js";
import {gridMesh} from "./vfx-pass.js";

// Local axes: +X follows the cast, Y crosses the lanes, +Z rises from the
// floor. Project only after building the meshes so wrists stay upright.
const common=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 clock; // seconds, fade, seed, reduced motion
uniform vec4 field; // radius, visible length, offset to crest, tile half-size
uniform vec2 dir;
uniform vec4 palms;
uniform int part,lanes,mask;
uniform bool hit,hostile;
const float tau=6.2831853;
float hash(float n){return fract(sin(n*43.13+clock.z)*12683.43);}
float sat(float x){return clamp(x,0.,1.);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
`;

const vertex=common+`
layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
out vec2 st;
out vec3 local;
out vec3 normal;
flat out vec4 payload;

vec3 arm(float instance,float u,float v){
  // One tube for the arm and palm, five tapering tubes for the fingers.
  // Curve length, roll, opposition and flexion are independent per digit.
  float i=floor(instance/6.),finger=mod(instance,6.)-1.;
  float t=clock.x;
  float rand=hash(i+1.),flip=mod(i,2.)*2.-1.;
  float age=hit?sat(t/.36):fract(t*4.85+i*.337+rand*.16);
  float raise=smoothstep(.0,.30,age)*(1.-smoothstep(.64,1.,age));
  float reach=smoothstep(.16,.76,age);
  float size=(.82+.31*rand)*(1.-clock.w*.13);
  float side=(i-2.)*.336+.083*(rand-.5);
  float along=-age*168.+reach*22.;
  if(hit){
    side=flip*(.32-.16*reach);
    along=-23.+reach*18.;
    size*=.88;
  }else{
    size*=smoothstep(.0,58.,field.y+along);
    along=max(along,-field.y);
  }
  float elev=.12+.88*raise;
  float yaw=flip*(.13+.48*rand)+.15*sin(age*4.+i);
  // Splay the palms slightly towards camera on side-on casts.
  yaw+=dir.x*.41;
  mat2 rotate=turn(yaw);
  float roll=flip*(.12+.37*rand)*sin(age*4.);
  vec3 root=vec3(along,side*field.x,2.);
  vec3 wrist=vec3(3.+18.*reach,flip*(5.+5.*rand),32.*elev);
  vec3 bend=vec3(-12.-9.*rand,flip*3.,17.*elev);
  vec3 palm=vec3(5.+6.*reach,roll*13.,14.*elev);
  vec3 knuckle=wrist+palm;
  float theta=tau*u;
  vec3 ring=vec3(cos(theta),sin(theta),0.);
  vec3 p,n;
  if(finger<0.){
    float a=sat(v*1.5),b=sat((v-.66667)*3.);
    vec3 shaft=mix(mix(vec3(0.),bend,a),mix(bend,wrist,a),a);
    vec3 center=shaft+b*palm;
    float fan=smoothstep(.61,.82,v)*(1.-.52*smoothstep(.94,1.,v));
    float radius=5.+9.*(1.-a)*(1.-a)+1.2*sin(3.14*a);
    vec3 slope=normalize(mix(mix(bend,wrist-bend,a),palm,smoothstep(.59,.75,v)));
    n=normalize(vec3(ring.x,ring.y*(1.-fan*.48),-dot(slope,ring)*.66));
    p=center+vec3(ring.x*(radius-1.6*fan),ring.y*(radius+6.6*fan),n.z*radius);
  }else{
    bool thumb=finger>3.5;
    float s=thumb?-2.25:finger-1.5;
    float len=thumb?15.:25.-abs(s-.35)*3.1+2.*hash(instance+51.);
    float curl=smoothstep(.34,.86,age+.073*sin(i*8.+finger*1.7));
    vec3 base=knuckle+vec3(0.,s*4.43,-1.7-abs(s));
    if(thumb)base=wrist+palm*.41+vec3(0.,-7.,0.);
    // The distal joint folds later. Tips end in swept, hooked talons.
    float kn=curl*.83+.20+rand*.13;
    float mid=kn+.18+curl*.74;
    float tip=mid+.42+curl*.68;
    float spread=s*(.28-.16*curl);
    float a=min(v,.43),b=clamp(v-.43,0.,.32),d=max(0.,v-.75);
    vec3 f=vec3(sin(kn),spread,cos(kn)*elev);
    vec3 g=vec3(sin(mid),spread*.57,cos(mid)*elev);
    vec3 h=vec3(sin(tip),-.19*spread,cos(tip)*elev);
    vec3 tangent=normalize(v<.43?f:v<.75?g:h);
    vec3 across=normalize(cross(tangent,vec3(0.,1.,0.)));
    n=across*ring.x+cross(tangent,across)*ring.y;
    float r=(thumb?2.9:2.22)*(1.-.32*v)*(1.-.98*smoothstep(.67,1.,v));
    p=base+len*(a*f+b*g+d*h)+n*r;
  }
  if(hit){p.y*=flip;n.y*=flip;}
  p.xy=rotate*p.xy;
  n.xy=rotate*n.xy;
  normal=n;
  payload=vec4(age,raise,rand,finger);
  return root+p*size;
}

void main(){
  float i=float(gl_InstanceID);
  float t=clock.x*(1.-clock.w*.66),phase=t*17.+clock.z;
  vec3 p=vec3(0.);
  normal=vec3(0.,0.,1.);
  payload=vec4(0.);
  st=uv;
  if(part==4){
    float u=uv.x,k=uv.y*2.-1.,signY=mod(i,2.)*2.-1.;
    vec2 start=signY<0.?palms.xy:palms.zw;
    vec2 side=vec2(-dir.y,dir.x);
    vec2 dst=side*signY*22.;
    float mid=sin(3.14159*u);
    vec2 arc=side*signY*(11.+5.*sin(7.*u+phase+i))-vec2(0.,14.);
    vec2 width=normalize(side+vec2(.01,.12))*(i<2.?7.:3.);
    vec2 point=mix(start,dst,u)+arc*mid+width*k+side*mid*6.*sin(i*3.+phase+u*5.);
    local=vec3(point,0.);
    gl_Position=vec4(point*vec2(1.,-1.)/field.w,0.,1.);
    return;
  }else if(part==0){
    // Floor pool or the impact shock ring.
    p.xy=hit?position.xy*86.:vec2(mix(-field.y-14.,36.,uv.x),position.y*field.x);
    if(hit)p.z=22.;
  }else if(part==1){
    // A curled lip rolling over a lower, trailing sheet.
    float s=uv.x*2.-1.,v=uv.y;
    float w=sin(s*7.+phase)+.58*sin(s*16.-phase*.68)+.35*sin(27.*s+phase*.6);
    float arch=(1.-s*s)*smoothstep(0.,48.,field.y);
    float k=(1.-.42*i)*arch;
    p.x=mix(-min(field.y,118.-41.*i),5.-25.*i,v)+k*(17.*sin(v*3.94)+7.*w*v)-s*s*19.;
    p.y=s*field.x;
    p.z=1.5+max(0.,k*(19.+7.*w+7.*sin(s*9.+phase*.51+i))*sin(2.42*v)+v*v*arch*14.);
    payload.x=i;
  }else if(part==2){
    p=arm(i,uv.x,uv.y);
  }else{
    // Fragments shed from the moving crest and radial shards at the victim.
    float life=hit?sat(clock.x*(2.9+hash(i+2.)*1.8)):fract(t*4.5+hash(i));
    float seed=hash(i+18.);
    float theta=tau*hash(i+35.);
    if(hit){
      p.xy=vec2(cos(theta),sin(theta))*(8.+life*(31.+seed*36.));
      p.z=18.+sin(3.14*life)*(8.+37.*hash(i+9.));
    }else{
      p=vec3(-life*field.y,field.x*(seed*1.94-.97),6.+life*(20.+56.*hash(i+4.)));
    }
    vec2 d=turn(theta)*vec2((1.3+seed*3.)*position.x,.95*position.y);
    p.x+=d.x;p.z+=d.y;
    payload=vec4(life,seed,0.,0.);
  }
  local=p;
  mat2 basis=mat2(dir,vec2(-dir.y,dir.x));
  normal.xy=basis*normal.xy;
  vec2 ground=basis*(p.xy+vec2(field.z,0.));
  vec2 xy=ground+vec2(0.,37.-p.z*.96);
  gl_Position=vec4(xy*vec2(1.,-1.)/field.w,-(ground.y*.43+p.z)/240.,1.);
}`;

const fragment=common+`
in vec2 st;
in vec3 local;
in vec3 normal;
flat in vec4 payload;
out vec4 result;
float random2(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(random2(i),random2(i+vec2(1,0)),f.x),
             mix(random2(i+vec2(0,1)),random2(i+1.),f.x),f.y);
}
float laneFade(){
  if(hit||part==4)return 1.;
  float ix=(local.y/field.x+1.)*.5*float(lanes);
  int k=int(floor(ix));
  if(k<0||k>=lanes||(mask&(1<<k))==0)return 0.;
  float width=min(1.,field.x*.065);
  float lo=k==0||(mask&(1<<max(k-1,0)))==0?fract(ix):1.;
  float hi=(mask&(1<<(k+1)))==0?1.-fract(ix):1.;
  return smoothstep(.0,.79*width,min(lo,hi));
}
void main(){
  float lane=laneFade();
  if(lane<.005)discard;
  float t=clock.x*(1.-clock.w*.66);
  float fade=clock.y*lane;
  vec3 purple=hostile?vec3(.95,.048,.42):vec3(.49,.07,1.);
  vec3 flame=vec3(.98,.19,.82),core=vec3(.022,.003,.054);
  vec3 glint=vec3(.93,.69,1.);
  vec3 color=vec3(0.);
  float alpha=0.;
  if(part==4){
    float width=abs(st.y*2.-1.);
    float w=sin(st.x*3.14159)*(1.-smoothstep(.0,.96,width));
    float surge=smoothstep(.05,.88,noise(vec2(st.x*7.-t*22.,st.y)));
    color=(purple*.62+glint*pow(w,3.)*.28)*w*surge;
    alpha=.65*w;
  }else if(part==3){
    vec2 p=st*2.-1.;
    float ember=pow(max(0.,1.-dot(p,p)),1.6)*sin(payload.x*3.14159);
    color=mix(purple,glint,payload.y*payload.y)*ember*1.35;
    alpha=.42*ember;
  }else if(part==0&&hit){
    vec2 p=local.xy;
    float d=length(p);
    float k=sat(clock.x/.30);
    float w=noise(p*.058+t*4.)-.5;
    float shock=exp(-.30*abs(d-(10.+50.*sqrt(k)+7.*w)));
    float burst=exp(-d*.052)*(1.-k);
    float spike=pow(abs(cos(atan(p.y,p.x)*6.+w)),7.)*exp(-d*.045);
    color=glint*burst*(1.9+3.1*spike)+purple*(.73*shock+1.4*spike);
    alpha=smoothstep(.04,.44,k)*.62*(1.-smoothstep(8.,39.,d+13.*w));
  }else{
    vec2 p=local.xy*vec2(.029,.049)+vec2(-7.*t,clock.z);
    p.x+=.68*sin(p.y*1.3+6.*t);
    float h=noise(p);
    float f=.62*h+.27*noise(p*2.7+h)+.11*noise(6.7*p+3.*t);
    if(part==0){
      float y=local.y/field.x;
      float u=(local.x+field.y)/max(1.,field.y+22.);
      float shape=length(vec2((u-.56)*1.79,y*1.11));
      float dist=shape+.38*(f-.5)+.058*sin(y*13.+t*11.);
      float fog=1.-smoothstep(.72,1.08,dist);
      float vein=exp(-35.*abs(dist-.87));
      float thread=exp(-45.*abs(dist-.72-h*.09));
      alpha=fog*.96;
      float whorl=exp(-19.*abs(f-.47+.095*sin(p.x*3.+p.y)))*fog;
      color=core*fog+purple*(.39*vein+.17*thread+.041*fog+.084*whorl);
      fade*=smoothstep(.0,.19,st.x)*(1.-smoothstep(.80,1.,st.x))*(1.-smoothstep(.77,1.,abs(y)));
    }else if(part==1){
      float v=st.y;
      float d=(v-.79)+.32*(f-.46);
      float arc=exp(-23.*abs(d));
      float folds=exp(-36.*abs(d+.17+.05*sin(local.y*.21+t*7.)));
      float roll=smoothstep(.0,.47,v)*(1.-smoothstep(.00,.22,d));
      vec3 rim=mix(purple,flame,smoothstep(.51,.91,f));
      color=core*roll+rim*(.12*roll+.89*arc+.41*folds)*(.45+.93*f);
      color+=glint*pow(arc,3.)*smoothstep(.46,.79,h)*.86;
      alpha=.88*roll;
      fade*=smoothstep(.0,.12,st.x)*(1.-smoothstep(.88,1.,st.x))
        *smoothstep(.0,.22,v)*(1.-smoothstep(.88,1.,v))*(1.-.4*payload.x);
    }else{
      vec3 N=normalize(normal);
      float rim=pow(1.-abs(dot(N,normalize(vec3(0.,.75,.65)))),2.2);
      float key=.5+.5*dot(N,normalize(vec3(-.44,-.38,.83)));
      float erode=payload.y-.85*(f-.23)+.1;
      float claw=step(-.5,payload.w)*smoothstep(.54,.97,st.y);
      float hot=rim*1.32+pow(key,6.)*.29+claw*.70;
      color=core*.50+purple*(.021+.97*hot)+glint*(.65*claw*rim+.14*rim);
      color+=flame*.36*exp(-17.*abs(erode-.105));
      alpha=.995;
      float root=smoothstep(.0,18.,local.z+(f-.5)*8.);
      color+=purple*(.08+.25*f)*(1.-root);
      fade*=smoothstep(0.,.22,erode)*root;
    }
  }
  if(fade<.012)discard;
  // The shared HDR pass resolves absorption and radiance independently.
  result=vec4(color*.25,alpha)*fade;
}`;

export async function makeUndertowEmitter(gl){
  const program=await linkAsync(gl,vertex,fragment);
  const loc=key=>gl.getUniformLocation(program,key);
  const uniforms=Object.fromEntries(["clock","field","dir","part","lanes","mask","hit","hostile","palms"].map(k=>[k,loc(k)]));
  const plane=gridMesh(gl,1,1,(u,v)=>[u*2-1,v*2-1,0]);
  const param=(u,v)=>[u,v,0];
  const lip=gridMesh(gl,42,12,param),tube=gridMesh(gl,10,12,param),coarse=gridMesh(gl,7,9,param);
  const ribbon=gridMesh(gl,18,1,param);
  return (fx,detail,calm,count)=>{
    const {dir,age,hit=false}=fx;
    const full=detail>=2&&!calm&&count<=2;
    gl.useProgram(program);
    gl.uniform4f(uniforms.clock,age,fx.fade,fx.seed,calm?1:0);
    gl.uniform4f(uniforms.field,fx.r||100,fx.length||0,fx.back||0,fx.extent);
    gl.uniform2f(uniforms.dir,Math.cos(dir),Math.sin(dir));
    gl.uniform1i(uniforms.hit,hit);
    gl.uniform1i(uniforms.hostile,!!fx.enemy);
    gl.uniform1i(uniforms.lanes,fx.lanes||0);
    gl.uniform1i(uniforms.mask,fx.mask||0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const draw=(id,mesh,n=1)=>{gl.uniform1i(uniforms.part,id);mesh(n)};
    gl.depthMask(false);
    if(fx.hands){
      const {right,left}=fx.hands;
      gl.uniform4f(uniforms.palms,right[0]-fx.x,right[1]-fx.y,left[0]-fx.x,left[1]-fx.y);
      draw(4,ribbon,full?4:2);
      return;
    }
    draw(0,plane);
    if(!hit)draw(1,lip,full?2:1);
    gl.depthMask(true);
    draw(2,full?tube:coarse,(hit?2:5)*6);
    if(!calm&&detail){
      gl.depthMask(false);
      gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      draw(3,plane,hit?(full?42:19):(full?74:31));
    }
  };
}
