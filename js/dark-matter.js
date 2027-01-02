import {shadeLifetime} from "./captain-motion.js";
import {linkAsync} from "./captain-pass.js";

// Dreadbeard's off-hand magic. Silhouettes and cold edges stay legible on
// the dark deck without additive bloom turning the black smoke into light.
const tau=2*Math.PI;
const {sin,cos}=Math;
const ink="#04050a",silver="#b7c5e1";
function halo(c,x,y,r,center,outer="#09091b00"){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,center);g.addColorStop(1,outer);
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function tongue(c,x,y,w,h,lean,phase){
  const k=w*sin(phase),end=x+lean+k;
  c.beginPath();c.moveTo(x,y);
  c.bezierCurveTo(x-w*2,y-h*.28,x+k+w,y-h*.42,x+k,y-h*.58);
  c.bezierCurveTo(x+k-w,y-h*.82,end-w*.65,y-h*.76,end,y-h);
  c.bezierCurveTo(end-w*.03,y-h*.76,x+k+w,y-h*.84,x+k+w*.72,y-h*.55);
  c.bezierCurveTo(x+w*.6,y-h*.31,x+w*2,y-h*.19,x,y);
  c.fillStyle=ink;c.fill();
}
// The orb shares the character's depth buffer. Its near hemisphere can
// cover a fingertip while its far orbit passes behind the hand and coat.
const orbVertex=`#version 300 es
uniform vec3 center;
uniform float radius;
out vec2 p;
void main(){
  p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*4.-2.;
  gl_Position=vec4((center.xy+p*radius)/2.5,-center.z/4.,1.);
}`;
const orbFragment=`#version 300 es
precision highp float;
uniform vec3 center;
uniform float radius;
uniform vec3 clockCast;
in vec2 p;
out vec4 result;
void main(){
  float r=length(p);
  if(r>1.98)discard;
  float t=clockCast.x,charge=clockCast.y;
  float a=r<.001?0.:atan(p.y,p.x);
  float z=sqrt(max(0.,1.-r*r));
  float wave=sin(3.*a+5.*t+6.*r);
  vec3 ice=mix(vec3(.63,.12,1.21),vec3(1.22,.65,1.64),clockCast.z);
  float shimmer=.5+.5*cos(a-3.*t+.37*wave);
  float h=r+.025*wave+.024*sin(5.*a-4.*t);
  float glow=exp(-6.*abs(h-1.));
  float corona=1.-smoothstep(.01,.085,abs(h-1.));
  // A black core, cold crescent and broken eddies spiralling into the rim.
  vec3 color=vec3(.004,.005,.014)+ice*(.08+.36*shimmer)*glow;
  color+=ice*(.28+.58*shimmer+.18*charge)*corona;
  float alpha=max(1.-smoothstep(.97,1.04,r),corona+glow*.42);
  float depth=z;
  for(int i=0;i<3;i++){
    float seed=float(i)*2.0944;
    float angle=a-3.2*t+seed;
    float arc=pow(.5+.5*cos(angle),3.);
    float curve=1.19-.11*charge+.24*sin(angle)+.078*wave+.048*sin(6.*a+seed-5.*t);
    float strand=arc*(1.-smoothstep(.018,.15,abs(r-curve)));
    color+=ice*strand*(.8+.2*charge);
    alpha=max(alpha,strand);
  }
  // The inclined stream wraps behind the sphere on its far side.
  float tilt=a+.42+.29*sin(2.6*t);
  vec2 uv=vec2(cos(tilt),sin(tilt))*r;
  float band=length(uv*vec2(.62,2.1));
  float ripple=sin(3.*atan(2.1*sin(tilt),.62*cos(tilt))-5.*t);
  float orbit=(1.-smoothstep(.02,.17,abs(band-1.+.055*ripple)))*(.62+.34*ripple);
  if(r>1. || uv.y<0.){
    color=mix(color,ice,orbit*.8);
    alpha=max(alpha,orbit);
    if(orbit>.1)depth=-uv.y*2.8;
  }
  if(alpha<.012)discard;
  gl_FragDepth=.5-(center.z+depth*radius)/8.;
  result=vec4(color,min(1.,alpha));
}`;

export async function makeMatterOrb(gl){
  const program=await linkAsync(gl,orbVertex,orbFragment);
  const center=gl.getUniformLocation(program,"center");
  const radius=gl.getUniformLocation(program,"radius");
  const clockCast=gl.getUniformLocation(program,"clockCast");
  return ({hand,lantern,cast,strike},time,drop=0,age=1)=>{
    gl.useProgram(program);
    gl.bindVertexArray(null);
    // Invert the combat projection of the exact M2 launch point.
    const source=lantern??hand;
    gl.uniform3f(center,source.x/37.44,-(source.y+9.6)/37.44-.875*drop,source.depth-.484*drop);
    const charge=age<0?0:Math.min(1,age/.033)*Math.max(0,1-(age-.033)/.125);
    gl.uniform1f(radius,(.16+.008*sin(time*4.8)+.048*cast+.115*charge)*Math.min(1,1.1-drop,cast*3)*(strike==null?1:.54*strike));
    gl.uniform3f(clockCast,time,cast,charge);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.disable(gl.BLEND);
  };
}

// Interpolate only inside the current leg. A late position update can
// hold the king below deck but can never make him surface at the casting spot.
export function submersion(f,t){
  if(!f.hero?.diveLeft)return 0;
  const left=f.hero.diveLeft-Math.max(0,t-f.heroAt);
  const u=Math.min(1,Math.max(0,f.hero.surfacing?left/.2:(.4-left)/.2));
  return u*u*(3-2*u);
}

export function shadowPool(c,f,t,depth,front){
  const fade=Math.min(1,Math.max(0,(f.hero.diveLeft||f.hero.stepLeft)-(t-f.heroAt))*14);
  const radius=23+7*depth+sin(t*5);
  c.save();
  c.translate(0,20);
  c.globalAlpha*=fade;
  if(!front){
    halo(c,0,-18,51,"#7750dd99");
    c.save();c.scale(1,.46);
    halo(c,0,0,radius*1.7,"#6145cacc");
    c.fillStyle="#01010a";c.beginPath();c.arc(0,0,radius,0,tau);c.fill();
    for(let i=0;i<6;i++)stream(c,radius+4,t*3+i*tau/6,.14,2.1,5,
      i%2?"#8468ff":"#479de0","#090521ec");
    c.restore();
  }
  c.lineWidth=.85;
  c.strokeStyle=front?"#b8abff":"#7653ed";
  c.beginPath();c.ellipse(0,0,radius,8,0,front?0:Math.PI,front?Math.PI:tau);c.stroke();
  for(let i=0;i<15;i++){
    const a=i*2.4+t*2.75;
    if((sin(a)>0)!==front)continue;
    const u=(t*.84+i*.618)%1;
    const x=cos(a)*(radius-4*u),y=sin(a)*8;
    c.globalAlpha=fade*sin(Math.PI*u);
    tongue(c,x,y,1.7,7+11*u,6*sin(a),a+6*t);
    c.fillStyle=i%2?"#877cff":"#63ffde";
    c.fillRect(x+4*sin(a+u),y-23*u,1,1.6);
  }
  c.restore();
}

// Taper the smoke along actual travel.
// Time-based fading also lets the last curl dissipate after a sudden stop.
export function shadeWake(c,f,t,groundY){
  c.save();
  c.translate(0,groundY-f.y-14);
  const alpha=c.globalAlpha;
  c.lineCap="round";
  for(let i=0;i<3;i++){
    let {x,y}=f.shadeTrail.at(-1);
    for(let j=f.shadeTrail.length-1;j>=0;j--){
      const p=f.shadeTrail[j],u=(t-p.at)/shadeLifetime;
      const phase=t*3+i*2.1-u*(10+i*2);
      const dx=p.x+(9+9*u)*cos(phase),dy=p.y-14*u*u+7*sin(phase);
      const fade=Math.max(0,1-u);
      c.globalAlpha=alpha*fade*p.strength;
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo((x+dx)*.5+1.6*sin(phase),(y+dy)*.5,dx,dy);
      halo(c,dx,dy,18+8*fade,"#030106da");
      c.strokeStyle=i?"#27153890":"#66448689";c.lineWidth=.66+1.85*fade;c.stroke();
      x=dx;y=dy;
    }
  }
  c.restore();
}

export function darkLance(c,x,y,a,time,id){
  const t=time*13+id;
  c.save();c.translate(x,y);c.rotate(a);
  c.scale(1.28,1.55);
  halo(c,-7,0,35,"#060115ff");
  c.fillStyle="#03020b";c.beginPath();
  c.moveTo(13,0);c.bezierCurveTo(10,-19,-44,-12,-93,0);
  c.bezierCurveTo(-44,12,10,19,13,0);c.fill();
  for(let i=0;i<7;i++){
    const u=t+i*2.4,dy=(i%2?1:-1)*(8+4*sin(u));
    c.beginPath();c.moveTo(5,0);
    c.bezierCurveTo(-31,dy*2,-54,-dy,-96-17*sin(u),dy*1.64);
    c.quadraticCurveTo(-50,-dy,-12,dy*.56);
    c.fillStyle=i%3?ink:"#076a64ca";c.fill();
    const p=(time*2+i*.27)%1;
    c.fillStyle=i%2?silver:ink;c.fillRect(-34-78*p,dy*(1.3+p),6*(1-p),1.6);
  }
  c.beginPath();c.moveTo(19,0);c.lineTo(-8,-11);c.lineTo(-27,-5);
  c.lineTo(-53,0);c.lineTo(-27,5);c.lineTo(-8,11);c.closePath();
  c.fillStyle="#010107";c.fill();c.strokeStyle="#9ffff5";c.lineWidth=.9;c.stroke();
  for(let i=0;i<2;i++){
    const u=i*.5+t*.085%1,phase=u%1;
    c.strokeStyle=i?"#24efdb":"#0ba99c";c.lineWidth=1-phase*.82;
    c.beginPath();c.ellipse(-6-51*phase,0,5,12-5*phase,.22*sin(t),t+i*3,t+i*3+4);c.stroke();
  }
  c.beginPath();c.moveTo(11,0);c.lineTo(-10,-5);c.lineTo(-16,0);
  c.lineTo(-9,-2);c.fillStyle=silver;c.fill();
  c.restore();
}

// A tapered spiral with a broad black wake and a fine moving silver rim.
function stream(c,r,a,start,bend,w,edge,fill="#020309b0"){
  c.beginPath();
  for(let j=0;j<=18;j++){
    const u=j/18,d=r*(start+(1-start)*u),b=a+bend*u;
    c.lineTo(d*cos(b),d*sin(b));
  }
  c.strokeStyle=edge;c.lineWidth=1.35;c.stroke();
  for(let j=18;j>=0;j--){
    const u=j/18,d=r*(start+(1-start)*u)-w*sin(Math.PI*u),b=a+bend*u;
    c.lineTo(d*cos(b),d*sin(b));
  }
  c.fillStyle=fill;c.fill();
}
