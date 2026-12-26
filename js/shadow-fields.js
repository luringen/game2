import {linkAsync} from "./captain-pass.js";
import {gridMesh} from "./vfx-pass.js";

// Both effects use the same local space. One unit is exactly one server radius.
// Charge ends on the server event. The subsequent pull lasts 300 ms.
const header=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 clock; // charge, seconds after impact (-1 during wind-up), spin, seed
uniform vec4 settings; // vortex, enemy, motion, world-space pixel width
uniform int part;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float bell(float x){return exp(-x*x);}
float pull(){return settings.x*smoothstep(0.,.30,clock.y);}
float falloff(){return 1.-smoothstep(.24,.59,clock.y);}
`;
const vertex=header+`
layout(location=0) in vec3 shape;
layout(location=1) in vec2 uv;
out vec3 local;
out vec2 st;
flat out vec4 payload;
float hash(float n){return fract(sin(29.14*n+clock.w)*11731.51);}
void main(){
  float i=float(gl_InstanceID),h=hash(i),k=hash(i+37.),s=hash(i+48.);
  float t=clock.z,seed=clock.w,age=max(0.,clock.y),charge=clock.x;
  vec3 p=vec3(0.);
  st=uv;
  payload=vec4(0.);
  if(part==0){
    // Curved mouth of the well. Only its interior sinks below the floor.
    vec2 xy=shape.xy*1.36;
    float r=length(xy),size=1.-.91*pull();
    float dent=(1.-smoothstep(.08,.84,r))*(.16+.38*charge);
    p=vec3(xy*size,-dent*settings.x*size);
  }else if(part==1){
    // Torn streamers twist through the side of the funnel and peel back
    // above the deck. Their twist, depth and widths differ at each height.
    float u=uv.x,v=uv.y*2.-1.,size=1.-.91*pull();
    float phase=i*2.39996+seed+t*(1.85+.61*k);
    float phi=phase+u*(2.08+1.6*h);
    vec2 outward=vec2(cos(phi),sin(phi));
    float flow=phi*3.-5.*t+k;
    float width=(.036+.113*k)*sin(u*3.14159);
    float d=.86+.139*h-.76*u+.051*sin(flow);
    p.xy=outward*(d+v*width);
    p.z=(.1+.19*h+.114*sin(flow*.74))*sin(u*3.14159)-.34*u*u;
    p.z+=v*width*.55;
    p*=size;
    payload=vec4(k,h,s,0.);
  }else if(part==2){
    // Curved, fluted, tapered obsidian splinters. The central spine leads
    // two staggered crowns up through the floor, exposing the long facets.
    float row=i<.5?0.:i<6.?1.:2.;
    float theta=seed+(row<1.5?i*1.256637:(i-6.)*.785398)+.21*h;
    float v=uv.y;
    float u=clamp((age-.023*row-.026*k)/(.117+.046*s),0.,1.);
    float rise=1.-pow(1.-u,3.);
    float decay=smoothstep(.19+.067*k,.565,age);
    float growth=rise*(1.-decay*.76);
    float radius=row*(.28+.079*h);
    float thick=(row<.5?.24:.113+.071*h)*(.36+.64*growth);
    float width=thick*pow(max(0.,1.-v),.68)*(1.+.102*cos(3.*shape.z+v*5.));
    float height=(row<.5?2.16:(1.08+.91*k)*(1.12-.178*row));
    vec2 bend=vec2(radius+.24*v*v*row-.14*v,.21*v*v+.13*sin(v*4.4)*v);
    p.xy=turn(theta)*(bend+turn(v*(.6+h))*shape.xy*width);
    p.z=height*(v-1.+growth)*mix(.66,1.,settings.z);
    payload=vec4(growth,h,k,decay);
  }else if(part==3){
    // A dense ash current gets sucked down into E. R ejects the fragments.
    float u=fract(t*(.73+.67*k)+s);
    float phase=i*2.39996+seed+u*2.63+t;
    float radius=1.03-.91*u;
    float z=(.1+.47*h)*sin(3.14159*u)-.28*u;
    float opacity=sin(u*3.14159);
    float angle=phase+1.94;
    float len=.004+.027*s;
    if(settings.x<.5){
      if(clock.y<0.){
        radius=.16+.72*h;
        phase=i*2.4+seed+.47*t;
        z=.57*u*charge;
        angle=1.68;opacity*=.9*charge;
      }else{
        u=clamp(age/(.28+.32*h),0.,1.);
        phase=i*2.4+seed+.13*u;
        radius=.22+.94*sin(1.7*u)*(.4+.56*k);
        z=sin(3.14159*u)*(.23+.94*h);
        angle=phase+u*2.5;
        len*=1.83;
        opacity=1.-u*u;
      }
    }
    p=vec3(vec2(cos(phase),sin(phase))*radius,z);
    p.xy+=turn(angle)*(shape.xy*vec2(len,.004+.009*k));
    p*=1.-.91*pull();
    payload=vec4(opacity,h,k,s);
  }else{
    // Painted smoke volumes share a flipbook, with staggered births.
    float life=clamp((age-.04*h)/(.44+.15*k),0.,1.);
    float theta=i*2.39996+seed+t*.64;
    float radius=(.27+.42*k)*(1.-pull())+.11*life;
    p.xy=vec2(cos(theta),sin(theta))*radius;
    p.xy+=turn(theta*.33)*shape.xy*(.27+.24*s+.19*life);
    p.z=.17+life*(.34+.67*h);
    payload=vec4(life,k,h,s);
  }
  local=p;
  vec2 projected=vec2(p.x,p.y-.46*p.z);
  gl_Position=vec4(projected*vec2(1.,-1.)/1.53,-(p.z+.28*p.y)*.32,1.);
}`;
const fragment=header+`
uniform sampler2D ink,cloud;
in vec3 local;
in vec2 st;
flat in vec4 payload;
out vec4 result;
float density(vec2 uv){return dot(texture(ink,uv).rgb,vec3(.31,.17,.52));}
float smoke(float frame){
  vec2 cell=vec2(mod(frame,4.),floor(frame*.25));
  return texture(cloud,.25*(cell+clamp(st,.03,.97))).b;
}
void main(){
  float t=clock.z,seed=clock.w,age=max(clock.y,0.),charge=clock.x;
  float motion=settings.z;
  bool well=settings.x>.5;
  float collapse=pull();
  float shade=0.,silver=0.,warning=0.;
  float fade=falloff();
  if(part==0){
    vec2 p=local.xy/(1.-.91*collapse);
    float r=length(p);
    vec2 q=turn(seed-t*(well?2.36:.37))*p;
    float veil=density(.5+.4*q);
    float swirl=well?2.24*r+.63*veil:.5*veil;
    vec2 flow=turn(swirl)*q;
    float ink1=density(.5+.446*flow);
    float ink2=density(.5+.415*turn(-.63*t+2.9*r)*p+vec2(.031*veil));
    float brush=ink1*.77+ink2*.54;
    float edge=1.-smoothstep(.85,1.12,r-.117*brush);
    shade=edge*(.75+.32*brush+.12*charge);
    // Cold edge catches sit on pitch black, never a luminous filled disc.
    if(well){
      float mouth=.179+.067*charge+.021*veil;
      float inner=smoothstep(mouth-.05,mouth+.08,r);
      float streak=bell((r-mouth)*39.)*(.032+.32*brush);
      silver=(.148*brush*brush*inner+streak)*edge;
      shade=mix(1.,shade,inner);
    }else{
      // Worn fault lines widen in the last quarter of the warning.
      vec2 n=p/max(.0001,r);
      vec2 j=turn(.39*ink1+.21*ink2+.31*r+seed)*n;
      float a=atan(n.y,n.x+.00001)+seed+.13*r+.041*sin(r*19.+j.y*4.)+.06*veil;
      float fracture=abs(sin(4.*a+.29*sin(7.*a)));
      float fissure=1.-smoothstep(.018,.138,fracture);
      float split=smoothstep(.03,.23,r)*(1.-smoothstep(.23+.52*charge,.98,r));
      float breaking=smoothstep(.36,1.,charge);
      silver=edge*(.085*brush+.33*fissure*split*breaking+.082*brush*breaking);
      float seal=.16+.62*(1.-charge)+.063*brush;
      silver+=bell((r-seal)*23.)*(.17+.28*brush)*charge;
      silver+=bell((r-.17-.87*(1.-exp(-13.*age)))*16.)*.31*exp(-7.*age)*step(0.,clock.y)*motion;
    }
    // A continuous boundary and a fill clock disappear at the capture tick.
    float rim=bell((r-1.)/settings.w);
    float prog=atan(p.x,p.y+.00001)*.15915494+.5;
    float life=1.-smoothstep(0.,.11,age);
    warning=rim*(.25+.35*step(prog,charge)+.14*brush)*life;
    silver+=.08*bell((r-.976)*31.)*life*(.24+veil);
    shade+=.33*bell((r-.99)*18.);
    fade*=.72+.28*smoothstep(0.,.14,charge);
  }else if(part==1){
    float u=st.x,v=st.y;
    float grain=density(vec2(.12+.73*u,.17+.62*v+.05*sin(11.*u-t*3.)));
    float torn=sin(3.14159*u)*smoothstep(.05,.46,grain+.16*payload.z);
    float edge=bell(32.*(v-.88+.107*grain));
    silver=(.025*grain+edge*(.17+.54*grain))*torn;
    shade=torn*(1.-smoothstep(.67,.97,v))*.96;
  }else if(part==2){
    if(local.z<0.||payload.x<.006)discard;
    vec3 n=normalize(cross(dFdx(local),dFdy(local)));
    vec3 viewDir=normalize(vec3(0.,.46,1.));
    if(dot(n,viewDir)<0.)n=-n;
    float grazing=1.-dot(n,viewDir);
    float key=max(0.,dot(n,normalize(vec3(-.69,.13,.84))));
    vec2 uv=vec2(.12+.75*st.x,.14+.67*st.y);
    float grain=density(uv+vec2(.02*sin(8.*st.y),-.127*t));
    float erosion=grain+.43*(1.-st.y);
    if(erosion+.12<payload.w*.79)discard;
    float bevel=bell(9.*abs(fract(st.x*9.+.5)-.5));
    // Stepped value groups on the flutes keep each blade readable in motion.
    float facet=.009+.062*smoothstep(.25,.36,key)+.097*smoothstep(.71,.81,key);
    silver=(facet+.31*bevel*key+.45*pow(grazing,3.2))*(.61+.84*grain);
    silver+=.31*smoothstep(.89,.998,st.y);
    shade=1.;
  }else if(part==3){
    float chip=1.-smoothstep(.52,1.,abs(st.y*2.-1.)+.83*abs(st.x*2.-1.));
    shade=chip*payload.x;
    silver=shade*(payload.y>.71?.72:.039);
  }else{
    float frame=payload.x*15.;
    float body=mix(smoke(floor(frame)),smoke(min(15.,floor(frame)+1.)),fract(frame));
    vec2 e=min(st,1.-st);
    float opacity=smoothstep(.03,.16,min(e.x,e.y))*sin(3.14159*payload.x);
    shade=body*opacity*.89;
    silver=body*body*opacity*.125;
  }
  vec3 rim=mix(vec3(.94,.97,1.),vec3(1.,.32,.22),settings.y);
  vec3 light=silver*vec3(.91,.956,1.)+warning*rim;
  result=vec4(light*.25,min(1.,shade))*fade;
}`;

export async function makeShadowEmitter(gl){
  const program=await linkAsync(gl,vertex,fragment);
  gl.useProgram(program);
  const loc=name=>gl.getUniformLocation(program,name);
  const clock=loc("clock"),part=loc("part"),settings=loc("settings");
  gl.uniform1i(loc("ink"),0);gl.uniform1i(loc("cloud"),1);
  const flat=(u,v)=>[u*2-1,v*2-1,0];
  const floor=gridMesh(gl,32,32,flat),quad=gridMesh(gl,1,1,flat);
  const streamer=gridMesh(gl,41,4,flat);
  const thorn=gridMesh(gl,9,10,u=>[Math.cos(6.283185*u),Math.sin(6.283185*u),6.283185*u]);
  return (fx,detail,calm,count)=>{
    const {charge,age,seed,well}=fx,full=detail>=2&&count<=5;
    const time=charge+Math.max(0,age);
    gl.useProgram(program);
    gl.uniform4f(clock,charge,age,calm?0:time,seed);
    gl.uniform4f(settings,well?1:0,fx.enemy?1:0,calm?0:1,Math.max(full?.008:.015,1.52/fx.r));
    function paint(id,mesh,n=1){gl.uniform1i(part,id);mesh(n)}
    gl.disable(gl.BLEND);
    paint(0,well?floor:quad);
    if(!well&&age>=0)paint(2,thorn,full?14:6);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(well)paint(1,streamer,full?8:5);
    if(!calm&&detail>0){
      if(age>=0)paint(4,quad,full?8:4);
      paint(3,quad,full?84:36);
    }
  };
}

export function collectShadows(g,view){
  const batch=[];
  function add(owner,slot,x,y,r,charge,age){
    const extent=r*1.53;
    if(view&&(Math.abs(x-view.camX)>view.halfW+extent||Math.abs(y-view.camY)>view.halfH+extent))return;
    const well=slot==="blackVortex"||slot==="collapse";
    const seed=(Math.round(x)*.379+Math.round(y)*.721)%6.283;
    batch.push({shadow:true,well,x,y,a:0,r,extent,seed,charge,age,enemy:owner!==g.netId});
  }
  const elapsed=Math.min(.1,Math.max(0,g.time-(g.battleAt??g.time)));
  for(const [owner,slot,x,y,r,left] of g.battle?.zones||[]){
    if(slot!=="blackVortex"&&slot!=="darkfall")continue;
    const event=slot==="blackVortex"?"collapse":"darkfall";
    if(left<=elapsed&&g.heroFX?.some(m=>m.kind===event&&m.id===owner&&m.start>=g.battleAt&&
      Math.abs(m.x-x)<1&&Math.abs(m.y-y)<1))continue;
    add(owner,slot,x,y,r,Math.max(0,Math.min(1,1-left+elapsed)),-1);
  }
  for(const m of g.heroFX||[]){
    if(m.kind!=="collapse"&&m.kind!=="darkfall")continue;
    const age=g.time-m.start;
    if(age>=0&&age<.59)add(m.id,m.kind,m.x,m.y,m.r,1,age);
  }
  return batch;
}
