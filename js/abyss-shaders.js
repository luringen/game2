import {linkAsync} from "./captain-pass.js";

// Local units are radii. All decals share the same HDR absorption/emission
// resolve as the rest of the spell atlas. Only the noise field is refracted.
const common=`
precision highp float;
precision highp int;
uniform vec4 clock; // signed impact age, charge, release progress, seed
uniform vec4 bounds; // radius/extent, segment half length/radius, hostile, quality
uniform int spell;
uniform bool nether,emerald;
uniform vec3 jewel;
bool colored(){return jewel.r+jewel.g+jewel.b>0.;}
const float tau=6.2831853;
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
float pulse(float d){return exp(-d*d);}
float sat(float v){return clamp(v,0.,1.);}
bool water(){return (spell&1)==1;}
`;
const fieldVertex=`#version 300 es
${common}
out vec2 p;
void main(){
  vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
  gl_Position=vec4(q,0.,1.);
  p=q*vec2(1.,-1.)/bounds.x;
  p.x*=1.+bounds.y*bounds.x;
}`;
const fieldFragment=`#version 300 es
${common}
uniform sampler2D ink;
in vec2 p;
out vec4 outColor;
void main(){
  float t=clock.x,u=clock.z,fill=clock.y,hit=step(0.,t);
  float span=bounds.y;
  vec2 q=p-vec2(clamp(p.x,-span,span),0.);
  float r=length(q);
  if(r>1.38)discard;
  float fade=1.-smoothstep(.17,1.,u);
  float beat=hit*exp(-7.*u);
  float angle=atan(q.y,q.x+.0001);
  float travel=span>0.?(p.x+span)/(2.*span):0.;
  float phase=t*(bounds.w<0.?0.:1.)+.48*clock.w;
  vec2 uv=span>0.?vec2(travel*1.6-.61*phase,p.y*.31):turn(.9*phase-1.6*r)*q*.33;
  vec3 flow=texture(ink,.5+.38*sin(uv*3.1)).rgb;
  vec3 noise=texture(ink,.5+.392*sin(uv.yx*4.8+.28*flow.br+phase)).rgb;
  float clouds=.56*flow.b+.44*noise.b;
  float edge=pulse((r-1.)*59.);
  float inside=1.-smoothstep(.95,1.015,r);
  float mask=inside*(1.-smoothstep(.49,1.18,u+.36*noise.r));
  float reach=.11+.86*(1.-pow(1.-min(1.,u*1.7),3.));
  float wake=pulse((r-reach+.045*(clouds-.5))*24.)*hit;
  float absorb=0.;
  vec3 light=vec3(0.);
  if(water()){
    // Two counter-flowing sheets. Fold the gradient along the crest so
    // caustics narrow to bright seams while the trough stays translucent.
    vec2 v=uv*17.+1.4*flow.rb;
    float caustic=pulse(3.9*(sin(v.x+sin(1.7*v.y-phase*5.))+cos(v.y+sin(v.x+phase*6.))));
    float rolling=sin(angle*4.+r*13.-phase*11.+2.*clouds);
    float lane=p.y-.22*sin(14.*travel-19.*phase+clouds);
    float crest=spell==3?p.x+.54-1.7*u+.44*p.y*p.y:
                spell==5?abs(lane)-.5+.09*sin(travel*29.):r-.67+.12*rolling+.17*fill-.4*u;
    float curl=pulse((crest+.08*(clouds-.44))*10.);
    float lip=pulse((crest+.047*noise.b)*41.);
    float streak=spell==5?pulse(lane*13.)*.72:pulse((r-.7+.18*rolling)*21.);
    float foam=(lip+curl*.52)*(.37+1.23*noise.b)*(.2+.8*fill);
    float heart=spell==1?pulse(r*3.7):spell==3?curl:.13;
    absorb=mask*(.32+.41*clouds+.16*curl);
    light=mask*(vec3(.004,.25,.29)*(.46+clouds)
        +vec3(.015,.66,.68)*(.55*caustic+.28*rolling+.33*streak+.7*curl)
        +vec3(.34,1.39,1.2)*foam+vec3(.54,1.,.94)*wake);
    light+=mask*vec3(.29,1.13,1.24)*heart*(.2+.65*fill+beat);
  }else{
    // Fracture direction varies with each volley. Facets pull toward the
    // trap before impact, then the fissure front propagates outwards.
    float a=angle+.73*clock.w;
    float w=sin(a*5.+r*6.+phase*4.+noise.b);
    float shard=cos(6.*a+1.88*floor(r*4.)+.36*flow.r);
    float fissure=pulse((sin(4.*a+.24*floor(r*16.)+.43*noise.r)-.13)*21.);
    float fault=pulse((fract(travel*9.+.47*abs(p.y)+.07*floor(p.y*8.))-.5)*35.);
    float gash=span>0.?fault:fissure;
    float star=max(abs(q.x),abs(q.y))+.4*min(abs(q.x),abs(q.y));
    float rune=spell==2?pulse((star-.72+.18*fill)*49.):0.;
    float bend=spell==6?abs(p.y+.06*w)-.43:r-.57+.18*w+.21*fill-.35*u;
    float vein=pulse((bend+.12*noise.b)*24.);
    float hood=pulse((bend-.04)*6.);
    float shock=spell==4?1.27:.66;
    absorb=mask*(.6+.34*clouds+.19*hood);
    light=mask*(vec3(.12,.018,.35)*(.44+1.6*clouds*clouds)
        +vec3(.45,.066,1.04)*(.34*hood+vein*(.27+.79*fill)+.26*max(0.,shard))
        +vec3(.94,.18,1.46)*(.63*rune+shock*gash*(.24+hit+.72*beat))
        +vec3(.57,.23,1.1)*wake*(.8+.65*shard));
    light+=mask*vec3(1.,.29,.98)*beat*pulse(r*3.5);
    if(colored())light=jewel*light.b+light.g*.45;
    else if(emerald)light=vec3(light.g*.42,light.b,light.b*.77+light.g*.33);
    else if(nether)light=vec3(light.g*.55,light.b,light.r*.82+light.g*.45);
  }
  if(water()&&colored()){
    float white=min(light.r,min(light.g,light.b));
    light=white+jewel*(max(light.g,light.b)-white);
  }
  float clocked=step(fract(angle/tau+.25),fill);
  vec3 edgeColor=mix(colored()?jewel*1.9:water()?vec3(.11,1.56,1.34):emerald?vec3(.08,1.93,1.61):nether?vec3(.21,1.93,.77):vec3(1.31,.45,1.93),vec3(2.4,.36,.19),bounds.z);
  light+=edgeColor*(edge*(.75+.48*clocked)+.18*pulse((r-1.)*14.))*(1.-smoothstep(0.,.44,u));
  outColor=vec4(max(vec3(0.),light)*.25,min(.94,absorb))*fade;
}`;

// A six-sided, double-ended shard per instance, or a tumbling ellipsoidal
// drop. Vertices are shared by all clients and no particle arrays cross JS.
const shardVertex=`#version 300 es
${common}
out vec3 local;
flat out float brightness;
void main(){
  float id=float(gl_InstanceID);
  float seed=id*2.399963+clock.w*3.31;
  float h=fract(id*.617+clock.w*.43),k=fract(id*.437+.18);
  float u=clock.z,pre=1.-clock.y;
  float flight=sat(u*(1.+.51*h));
  float arc=4.*flight*(1.-flight);
  bool rain=spell==4;
  float angle=seed+pre*.67+.23*u;
  vec2 direction=vec2(cos(angle),sin(angle));
  float reach=(.22+.65*h)*(pre>0.?.62+.5*pre:.58+.71*sqrt(flight));
  vec2 center=direction*reach;
  if(bounds.y>0.)center=vec2((2.*h-1.)*bounds.y,direction.y*(.18+.45*k));
  if(spell==3)center.x=.88*flight-.47+.2*k;
  float lift=arc*(.26+.64*k)*(spell==1?1.52:1.);
  if(rain)lift+=pre*(1.22+.4*k);
  center.y-=lift;
  center.x+=rain?pre*.38:0.;
  float len=(water()?.054:.137)*(.6+k);
  if(rain&&pre>0.)len*=1.8;
  len*=min(1.,clock.y*4.)*(1.-smoothstep(.6,1.,flight));
  if(bounds.w<0.)len*=.38;
  int i=gl_VertexID%3;
  float side=float(gl_VertexID/3);
  float a=tau*(floor(side*.5)+float(i-1))/6.;
  float tip=mod(side,2.)==0.?1.:-1.;
  local=i==0?vec3(0.,tip,0.):vec3(cos(a),0.,sin(a));
  vec2 v=local.xy*vec2(len*(water()?.42:.32),len);
  v=turn(rain&&pre>0.?.29:direction.x*(.52+flight*3.2))*v;
  vec2 point=(center+v)*bounds.x;
  point.x/=1.+bounds.x*bounds.y;
  brightness=h;
  gl_Position=vec4(point.x,-point.y,-.32+local.z*.04-.02*h,1.);
}`;
const shardFragment=`#version 300 es
${common}
in vec3 local;
flat in float brightness;
out vec4 outColor;
void main(){
  float rim=1.-smoothstep(.03,.24,abs(local.z));
  float glint=pulse((local.y+.34-.55*sin(clock.x*15.+brightness*11.))*12.);
  vec3 surface=colored()?jewel*.134:water()?vec3(.026,.56,.67):emerald?vec3(.002,.134,.108):nether?vec3(.002,.134,.068):vec3(.055,.014,.134);
  vec3 edge=colored()?jewel*2.35:water()?vec3(.78,1.77,1.63):emerald?vec3(.23,2.38,1.94):nether?vec3(.22,2.38,1.08):vec3(1.42,.25,2.38);
  vec3 light=surface*(1.2+local.x)+edge*(rim*.96+glint*.63+.28*abs(local.y));
  outColor=vec4(.25*light,.91)*(1.-smoothstep(.48,1.,clock.z));
}`;

export async function makeAbyssEmitter(gl){
  const [field,shards]=await Promise.all([linkAsync(gl,fieldVertex,fieldFragment),linkAsync(gl,shardVertex,shardFragment)]);
  function bind(program){
    const uniform=name=>gl.getUniformLocation(program,name);
    const clock=uniform("clock"),bounds=uniform("bounds"),spell=uniform("spell"),nether=uniform("nether"),emerald=uniform("emerald"),jewel=uniform("jewel");
    return (fx,detail,calm)=>{
      gl.useProgram(program);
      gl.uniform4f(clock,fx.age,fx.fill,fx.fade,fx.seed);
      gl.uniform1i(nether,fx.nether?1:0);
      gl.uniform1i(emerald,fx.emerald?1:0);
      if(fx.variant)gl.uniform3fv(jewel,fx.variant.rim);
      else gl.uniform3f(jewel,0,0,0);
      gl.uniform4f(bounds,fx.r/fx.extent,fx.span,fx.enemy?1:0,calm?-1:detail);
      gl.uniform1i(spell,fx.abyss);
    };
  }
  const floor=bind(field),spray=bind(shards);
  return (fx,detail,calm,count)=>{
    gl.bindVertexArray(null);gl.disable(gl.BLEND);
    floor(fx,detail,calm);gl.drawArrays(gl.TRIANGLES,0,3);
    if(calm||detail===0||count>7)return;
    spray(fx,detail,calm);
    gl.drawArraysInstanced(gl.TRIANGLES,0,36,count>3?12:detail===1?19:detail===2?31:43);
  };
}
