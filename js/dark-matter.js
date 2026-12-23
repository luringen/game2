import {shadeLifetime} from "./captain-motion.js";
import {link} from "./captain-pass.js";
import {bolt,skyStrike} from "./storm-weather.js";

// Crimson King's off-hand magic. Silhouettes and cold edges stay legible on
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
// Two small cuts set into the existing necklace. Render the facets with
// the body joints and depth buffer so hair, beard and coat can occlude them.
export function makeRubyClasp(gl,spine){
  const vertices=[];
  function setting(z,rx,rz,sides){
    // Section through the bevelled silver rim and inset ruby crown.
    const rings=[[1,-.256],[1,-.287],[.89,-.298],[.71,-.294],[.66,-.302],[.38,-.311],[0,-.314]];
    function point(i,j){
      const [r,y]=rings[j],a=tau*i/sides;
      return [(-.022+rx*r*sin(a))*16384,y*16384,(z+rz*r*cos(a))*16384];
    }
    for(let i=0;i<sides;i++)for(let j=1;j<rings.length;j++){
      const a=point(i,j-1),b=point(i+1,j-1),c=point(i,j),d=point(i+1,j);
      const put=p=>vertices.push(...p,Number(j>3),.87+.13*cos(i*2.7+j));
      put(a);put(b);put(c);
      if(j<rings.length-1){put(c);put(b);put(d)}
    }
  }
  setting(.44,.037,.041,16);
  setting(.365,.022,.038,4);
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,20,12);
  return ()=>{
    gl.bindVertexArray(vao);
    gl.vertexAttrib4f(4,spine,0,0,0);
    gl.vertexAttrib4f(5,1,0,0,0);
    gl.drawArrays(gl.TRIANGLES,0,vertices.length/5);
  };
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
uniform vec2 clockCast;
in vec2 p;
out vec4 result;
void main(){
  float r=length(p);
  if(r>1.98)discard;
  float t=clockCast.x,charge=clockCast.y;
  float a=r<.001?0.:atan(p.y,p.x);
  float z=sqrt(max(0.,1.-r*r));
  float wave=sin(3.*a+5.*t+6.*r);
  vec3 ice=vec3(.62,.75,1.);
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

export function makeMatterOrb(gl){
  const program=link(gl,orbVertex,orbFragment);
  const center=gl.getUniformLocation(program,"center");
  const radius=gl.getUniformLocation(program,"radius");
  const clockCast=gl.getUniformLocation(program,"clockCast");
  return ({hand,cast},time,drop=0)=>{
    gl.useProgram(program);
    gl.bindVertexArray(null);
    // Invert the combat projection of the exact M2 launch point.
    gl.uniform3f(center,hand.x/37.44,-(hand.y+9.6)/37.44-.875*drop,hand.depth-.484*drop);
    gl.uniform1f(radius,(.16+.008*sin(time*4.8)+.048*cast)*Math.min(1,1.1-drop));
    gl.uniform2f(clockCast,time,cast);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.disable(gl.BLEND);
  };
}

// Interpolate only inside the current leg. A late position update can
// hold the king below deck but can never make him surface at the old well.
export function submersion(f,t){
  if(!f.hero?.diveLeft)return 0;
  const left=f.hero.diveLeft-Math.max(0,t-f.heroAt);
  const u=Math.min(1,Math.max(0,f.hero.surfacing?left:2-left));
  return u*u*(3-2*u);
}

export function shadowPool(c,f,t,depth,front){
  const remaining=Math.max(f.hero.phaseLeft||0,f.hero.diveLeft||0);
  const fade=Math.min(1,remaining*5);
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

export function kingMist(c,tip,f,t,glide,lift,front){
  const hand=tip.hand;
  c.save();
  // Emit from posed coat points so the wisps follow turns and trail runs.
  const opacity=c.globalAlpha;
  // Backlight the silhouette with a few soft smoke curls from the crown
  // and outer locks. Always draw behind the head to keep the face clear.
  if(!front)for(const [i,p] of tip.locks.entries()){
    for(let j=0;j<3;j++){
      const seed=i*3+j,u=(t*(.55+.08*sin(seed))+seed*.618)%1;
      const drift=(i-1)*u*3.4+1.2*sin(t*2+seed)-4*u*(f.walkX||0);
      const x=p.x/1.2+drift,y=p.y/1.2-2*u;
      c.globalAlpha=opacity*.36*sin(Math.PI*u);
      halo(c,x,y,5+2*u,"#030207cd");
      tongue(c,x,y,1.05,5+1.6*cos(seed),drift*.52,t*2.7+seed);
    }
  }
  for(const [i,p] of tip.hem.entries()){
    if((p.depth>0)!==front)continue;
    for(let j=0;j<4;j++){
      const seed=i*4+j,u=(t*(.64+.1*sin(seed))+seed*.618)%1;
      const drift=(i-1)*u*9+3*sin(t*3+seed)-12*u*(f.walkX||0);
      const x=p.x/1.2+drift,y=p.y/1.2-u*(14+10*(f.walkY||0));
      c.globalAlpha=opacity*.85*sin(Math.PI*u);
      halo(c,x,y,7+4*u,"#010005ee");
      tongue(c,x,y,1.9,10+6*cos(seed),drift*.55,t*4+seed);
      if(j===0){
        c.fillStyle="#898da0";
        c.fillRect(x,y-9,.74,1.4);
      }
    }
  }
  c.globalAlpha=opacity;
  if(!front){
    halo(c,0,1-lift,39,"#03040acc");
    if(glide){
      c.globalAlpha=opacity*glide;
      halo(c,0,-lift,43,"#37205599");
      // Keep a low veil of mist between the rising boots and deck shadow.
      c.save();c.translate(0,20-lift*.45);c.scale(1,.49);
      for(let i=0;i<7;i++){
        const a=t*(1.4+.23*sin(i))+i*2.4;
        halo(c,cos(a)*18,sin(a)*7,16+4*sin(2*a),"#11091ee0");
      }
      c.restore();
    }
    for(let i=0;i<(glide?10:4);i++){
      const u=(t*.68+i*.382)%1,a=i*2.4+.24*sin(t*2+i);
      c.globalAlpha=opacity*(i<4?.57:.6*glide)*sin(Math.PI*u);
      tongue(c,cos(a)*(17+6*u),20+6*sin(a)-28*u-lift*.65,2.6+1.18*cos(i),
        13+8*sin(a)+7*glide,6*sin(t*2+i),a+t*4);
    }
    c.globalAlpha=opacity;
  }
  // Split the orbit at the silhouette, keeping foreground smoke below the face.
  if(glide)for(let i=0;i<14;i++){
    const a=t*(1.9+.22*sin(i))+i*2.4,z=sin(a);
    if((z>0)!==front)continue;
    const x=(28+4*cos(i))*cos(a),y=3-lift+14*z+6*sin(2*a+i);
    c.globalAlpha=opacity*glide*(front?.66:.94)*Math.min(1,5*Math.abs(z));
    halo(c,x,y,12,"#020107ec");
    tongue(c,x,y,2.4,8+4*cos(i),7*z,a);
    if(i%5===0){
      halo(c,x,y,4,"#cf1026bb");
      c.fillStyle="#ff3445";
      c.beginPath();c.ellipse(x,y,.48,1.35,a,0,tau);c.fill();
    }
  }
  c.globalAlpha=opacity;
  if((hand.depth>0)===front){
    c.translate(hand.x/1.2,hand.y/1.2);
    // The smoke is part of the mesh. Only shed a few motes at the tips.
    const opacity=c.globalAlpha;
    for(let i=0;i<5;i++){
      const u=(t*.88+i*.382)%1,a=i*2.4+t*2.6;
      c.globalAlpha=opacity*(.55+.45*tip.cast)*sin(Math.PI*u);
      c.fillStyle=i%2?"#080914":tip.cast>.25?"#ccd7ee":"#626b83";
      c.beginPath();
      const spiral=1-.6*tip.cast;
      c.ellipse((7*cos(a)+2*sin(u*5))*spiral,(-3-u*13)*spiral,.55,.95+tip.cast,.56*sin(a),0,tau);
      c.fill();
    }
  }
  c.restore();
  if(front&&glide){
    c.save();c.scale(1,.38);c.lineWidth=1.6;
    c.globalAlpha*=glide;
    const onset=Math.min(1,Math.max(0,(t-(f.shadeAt??t-1))*1.5));
    if(onset<1){
      c.save();c.translate(0,44);c.globalAlpha*=1-onset;
      for(let j=0;j<8;j++)stream(c,23+36*onset,t*3+j*tau/8,.24,1.7,6,"#a98bff");
      c.restore();
    }
    // Wisps rise from the contact shadow. Leave the centre and boots visible.
    c.restore();
    c.save();
    const alpha=c.globalAlpha*glide;
    for(let j=0;j<9;j++){
      const u=(t*.72+j*.618)%1,side=j%2?1:-1;
      const x=side*(8+10*u+3*sin(j*4+t*2)),y=21+3*sin(t*3+j)-12*u;
      c.globalAlpha=alpha*sin(Math.PI*u);
      halo(c,x,y,6+3*u,"#160d25df");
      c.beginPath();c.moveTo(x-side*4,y+3);
      c.bezierCurveTo(x+side*6,y+3,x-side*3,y-3,x+side*4,y-8*u);
      c.lineWidth=.5+.4*(1-u);c.strokeStyle="#71538f88";c.stroke();
    }
    c.restore();
  }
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
    c.fillStyle=i%3?ink:"#392565ca";c.fill();
    const p=(time*2+i*.27)%1;
    c.fillStyle=i%2?silver:ink;c.fillRect(-34-78*p,dy*(1.3+p),6*(1-p),1.6);
  }
  c.beginPath();c.moveTo(19,0);c.lineTo(-8,-11);c.lineTo(-27,-5);
  c.lineTo(-53,0);c.lineTo(-27,5);c.lineTo(-8,11);c.closePath();
  c.fillStyle="#010107";c.fill();c.strokeStyle="#ac92fb";c.lineWidth=.9;c.stroke();
  for(let i=0;i<2;i++){
    const u=i*.5+t*.085%1,phase=u%1;
    c.strokeStyle=i?"#775af0":"#4e69cb";c.lineWidth=1-phase*.82;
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
export function blackVortex(c,f,[number,x,y,hp],t,selecting){
  const healing=f.isPlayer&&!f.respawn&&Math.hypot(f.x-x,f.y-y)<=118;
  const accent=healing?"#78ffcb":selecting?"#faf1ff":f.isPlayer?"#cbbafa":"#ff9ea6";
  c.save();c.translate(x,y);
  if(f.isPlayer){
    c.beginPath();c.arc(0,0,118,0,tau);
    c.strokeStyle=healing?"#65efb475":"#ad8df634";c.lineWidth=1.5;c.stroke();
    if(healing)for(let i=0;i<6;i++){
      const u=(t*.9+i*.677)%1,a=i*2.4+t*.6;
      const dx=62*cos(a),dy=45*sin(a)-24*u;
      c.globalAlpha=sin(Math.PI*u);c.fillStyle=accent;
      c.fillRect(dx-4,dy,9,2);c.fillRect(dx,dy-4,2,9);
    }
    c.globalAlpha=1;
  }
  c.save();c.scale(1,.78);
  halo(c,0,0,92,selecting?"#a480ffde":"#6347bd94");
  halo(c,0,0,68,"#010007");
  for(let i=0;i<8;i++){
    const a=t*(1.9+.3*sin(i))+i*tau/8;
    stream(c,62+6*cos(a*3),a,.23,2.4,11,i%3?"#9678ed90":"#e6deffcc","#02010cdd");
    const u=(t*.68+i*.382)%1,d=69-45*u;
    c.fillStyle=i%2?"#bbb0ff":"#b780ff";
    c.fillRect(d*cos(a+u),d*sin(a+u),2,2);
  }
  halo(c,0,0,33,"#020108","#00000000");
  c.beginPath();c.arc(0,0,21,0,tau);
  c.fillStyle="#04020d";c.fill();c.strokeStyle=accent;c.lineWidth=selecting?3:1.6;c.stroke();
  c.restore();
  // Offset the badge beside the well when the owner stands on its center.
  if(Math.hypot(f.x-x,f.y-y)<48)c.translate(57,0);
  c.font="bold 22px Georgia";c.textAlign="center";c.fillStyle=accent;
  c.lineWidth=5;c.strokeStyle=ink;c.strokeText(number,0,7);c.fillText(number,0,7);
  c.fillStyle=ink;c.fillRect(-25,20,50,7);
  c.fillStyle=accent;c.fillRect(-23,22,46*hp/36,3);
  c.restore();
}

export function darkSeal(c,x,y,r,u,t){
  c.save();c.translate(x,y);
  c.fillStyle="#05071e66";c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  halo(c,0,0,r,"#020210ef");
  c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=silver;c.lineWidth=2;c.stroke();
  c.beginPath();c.arc(0,0,r-6,-tau/4,tau*(u-.25));c.lineWidth=3;c.stroke();
  for(let i=0;i<8;i++){
    const a=i*tau/8-t*.66;
    stream(c,r-14,a,.08,1.4+u*1.2,10,"#bbc5e280");
    c.save();c.rotate(a);c.translate(r,0);
    c.beginPath();c.moveTo(-16,0);c.lineTo(0,-5);c.lineTo(8,0);c.lineTo(0,5);c.closePath();
    c.fillStyle=ink;c.fill();c.lineWidth=1.4;c.stroke();c.restore();
  }
  c.beginPath();c.arc(0,0,9+(r-18)*(1-u),0,tau);c.strokeStyle="#b6c8fe88";c.stroke();
  c.restore();
}

export function darkfall(c,m,age,calm){
  const u=age/.59,r=m.r;
  c.save();c.translate(m.x,m.y);
  c.globalAlpha*=1-u*u;
  halo(c,0,0,r*1.35,"#a4baffae");
  c.beginPath();c.arc(0,0,r*Math.min(1,.23+u*3),0,tau);
  c.lineWidth=8*(1-u);c.strokeStyle="#030314db";c.stroke();
  for(let i=0;i<14;i++){
    const a=i*2.4;
    c.save();c.rotate(a);c.beginPath();c.moveTo(0,0);
    for(let j=1;j<=6;j++)c.lineTo(r*j*(.11+.084*sin(i*8)**2),12*sin(j*4+i));
    c.lineWidth=6*(1-u);c.strokeStyle=ink;c.stroke();
    c.lineWidth=1;c.strokeStyle=silver;c.stroke();c.restore();
  }
  c.lineJoin=c.lineCap="round";
  if(!calm){
    c.save();skyStrike(c,(m.x*.73+m.y*.11)%tau,age,true);c.restore();
    for(let i=0;i<11;i++){
      const a=i*2.4,d=r*(.4+.68*Math.sqrt(u))*(.92+.19*cos(i*24));
      bolt(c,0,0,d*cos(a),d*sin(a),i*1.32+u*5,12,"#afbdf9",1.3,"#e5e9ff");
    }
    for(let i=0;i<28;i++){
      const a=2.4*i,d=r*(.47+.61*(i%9)/8)*Math.sqrt(u);
      const x=d*cos(a),y=d*sin(a)-sin(Math.PI*u)*(i%6)*14;
      c.beginPath();c.moveTo(x,y);c.lineTo(x-6*cos(a),y-6*sin(a));
      c.strokeStyle=i%4?ink:silver;c.lineWidth=2*(1-u);c.stroke();
    }
  }
  c.beginPath();c.arc(0,0,23*(1-u),0,tau);c.fillStyle=ink;c.fill();
  c.restore();
}
