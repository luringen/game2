import {clawFinisher,clawOffset} from "./warlord.js";

export const eclipseFang=Object.freeze({
  id:"eclipse_fang",hero:"rift",name:"Eclipse Fang",rarity:"Legendary",forSale:false,
  art:"img/entry/citadel/eclipse-fang.webp",face:"img/entry/citadel/eclipse-fang-face.webp",
  accent:"#ff3851",rim:[1,.34,.28]
});

// Meshy's painted pigment and metal/roughness textures encode the trim,
// recessed leather and hair fibres. Use bind space to disambiguate matching
// pigments on the claws and muzzle, and keep each shoulder seal on the plate.
export const eclipseMaterial=`
uniform float eclipsePower;
vec3 eclipseSurface(vec3 pigment,vec3 N,float key,float rim,inout vec2 rm){
  float x=abs(rest.x),y=rest.y,z=rest.z;
  float tone=dot(pigment,vec3(.27,.53,.2));
  float warm=pigment.r-pigment.b;
  float gold=smoothstep(.009,.079,warm+.061*rm.y)*smoothstep(.105,.32,tone);
  float cold=smoothstep(.012,.065,-warm);
  float mane=(1.-smoothstep(.19,.278,x))*smoothstep(.46,.61,z);
  float snout=(1.-smoothstep(.153,.215,x))*(1.-smoothstep(-.32,-.235,y))*smoothstep(.34,.48,z);
  float hair=max(mane,snout)*(1.-smoothstep(.14,.41,rm.y));
  float leather=(1.-smoothstep(.06,.32,rm.y))*smoothstep(.42,.79,rm.x);
  float obsidian=smoothstep(.01,.22,rm.y+.35*cold);
  float ruby=clamp(.17+.71*leather-.56*obsidian+.29*smoothstep(-.23,-.14,z),0.,1.);
  vec3 armor=mix(vec3(19,17,22),vec3(66,13,25),ruby);
  armor=mix(armor,vec3(120,22,39),ruby*smoothstep(.08,.38,tone));
  armor=armor*(.59+1.73*tone)+vec3(79,66,74)*tone*tone;
  vec3 trim=mix(vec3(177,113,80),vec3(253,222,189),smoothstep(.22,.82,tone));
  vec3 dye=mix(armor,trim,gold);
  float strands=smoothstep(.018,.192,tone);
  vec3 snow=mix(vec3(119,116,131),vec3(200,197,206),strands);
  snow=mix(snow,vec3(244,241,240),smoothstep(.18,.48,tone));
  snow*=.52+.48*smoothstep(.017,.068,tone);
  float muzzle=1.-smoothstep(-.507,-.48,y);
  hair*=1.-muzzle*(1.-smoothstep(.11,.23,tone));
  float paw=smoothstep(.48,.62,x)*(1.-smoothstep(-.21,-.105,z))*smoothstep(-.52,-.41,z);
  float blade=paw*max(smoothstep(.14,.34,pigment.b-pigment.r),1.-smoothstep(.31,.44,rm.x));
  float tip=blade*smoothstep(.245,.435,-z)*(.42+.68*pigment.b);
  vec3 socket=(vec3(x,y,z)-vec3(.063,-.434,.517))/vec3(.029,.031,.019);
  float iris=snout*exp(-dot(socket,socket));
  float eyes=max(iris,snout*smoothstep(.22,.44,pigment.g-pigment.r));
  hair*=1.-smoothstep(.007,.38,iris);
  vec2 seal=vec2(x-.430,z-.578+.31*(x-.43)+.49*(y+.09));
  float front=1.-smoothstep(.027,.096,y);
  float crescent=front*(1.-smoothstep(.066,.077,length(seal)))*
                   smoothstep(.057,.071,length(seal-vec2(.015,.018)));
  float aura=front*exp(-155.*dot(seal,seal));
  rm=mix(vec2(.38+.24*leather,.65*obsidian),vec2(.39,.8),gold);
  rm=mix(rm,vec2(.78,.02),hair);
  float shine=pow(max(0.,dot(N,normalize(vec3(-.32,.44,1.)))),mix(38.,9.,rm.x));
  vec3 lit=mix(dye,snow,hair)/255.*(.61+.52*smoothstep(-.58,.81,key));
  lit+=mix(vec3(.29,.25,.32),vec3(.44,.33,.23),gold)*(shine*(1.-rm.x)*.74+rim*.52);
  // Warm bounce keeps the pauldrons and red leather readable on a shaded deck.
  lit+=vec3(.113,.066,.048)*(1.-hair)*(.48+rim+.44*gold);
  float pulse=.9+.1*sin(storm.x*3.4);
  lit=mix(lit,vec3(.25,.012,.044)*(.54+pigment.b),blade);
  lit+=vec3(1.,.092,.17)*(pulse+.65*eclipsePower)*(crescent*1.48+eyes*1.35+tip+.29*aura+.075*paw);
  lit+=vec3(1.,.43,.30)*(smoothstep(.59,.98,tip)*(.74+eclipsePower)+.58*crescent+.23*eyes+tip*eclipsePower);
  return lit;
}
`;
const tau=Math.PI*2;
const saturate=x=>Math.min(1,Math.max(0,x));
function shine(c,x,y,r){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,"#ff693bce");light.addColorStop(.28,"#ff123891");light.addColorStop(1,"#a5053200");
  c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
}
function slash(c,w){
  c.strokeStyle="#ac062950";c.lineWidth=w*5;c.stroke();
  c.strokeStyle="#ff1638db";c.lineWidth=w*1.94;c.stroke();
  c.strokeStyle="#ffe0bf";c.lineWidth=w*.61;c.stroke();
}
function ashes(c,t,r,n,life){
  for(let i=0;i<n;i++){
    const a=2.4*i+t*.7,d=r*(.6+.38*Math.cos(23*i+t*3));
    c.save();c.translate(Math.sin(a)*d,Math.cos(a)*d-7*t);c.rotate(a-t*6);
    c.scale(life,life);c.beginPath();c.moveTo(-.8,0);c.lineTo(0,-3);c.lineTo(1,.6);c.lineTo(0,4);c.closePath();
    c.fillStyle=i%3?"#130919":"#ff7041";c.fill();
    c.strokeStyle="#ff3859";c.lineWidth=.38;c.stroke();c.restore();
  }
}
function sun(c,r,k){
  shine(c,0,0,r*2.7);
  c.beginPath();c.arc(0,0,r,0,tau);
  slash(c,k);c.fillStyle="#130913";c.fill();
  c.beginPath();c.arc(0,0,r,-2.8,-1.3);c.strokeStyle="#fff4cc";c.lineWidth=.9*k;c.stroke();
}
export function eclipseImpact(c,m,age,calm){
  const u=age/(m.lethal?.41:.25);
  if(u>=1||!m.n)return;
  c.save();c.translate(m.x,m.y-13);c.globalAlpha*=1-u*u;
  const r=m.lethal?23*(1-u*u):10*(1-saturate((u-.22)*3));
  if(r>0)sun(c,r,1.9);
  if(!calm)ashes(c,age,(m.lethal?63:39)*Math.sqrt(u),m.lethal?21:10,1-u*u);
  c.restore();
}
export function eclipseBolt(c,s,t){
  c.save();c.translate(s.x,s.y);c.rotate(s.a);
  const r=Math.max(9,s.r);
  shine(c,0,0,r*2.2);
  for(let i=-1;i<=1;i++){
    const y=i*r*.66;
    c.beginPath();c.moveTo(-r*4.3,y*1.5+3*Math.sin(t*23+i));c.quadraticCurveTo(-r,y*.3,.24*r,y);slash(c,1.8);
  }
  c.translate(r*.1,0);sun(c,r*.61,1.6);c.restore();
}
export function eclipseVeil(c,f,t){
  const age=t-f.riftCast?.time;
  if(f.riftCast?.slot!=="r"||age<0||age>1.01)return;
  const k=saturate(Math.min(age*4,(1.01-age)*2.8));
  c.save();c.translate(0,-21);c.globalAlpha*=k;
  sun(c,(31+4*Math.sin(5*age))*k,1.8);
  if(!f.quietFX)ashes(c,age,57,14,k);
  c.restore();
}

// World-space socket history belongs to the actor. Reuse 32 samples and
// invalidate on a teleport, a pause or the beginning of a different sweep.
export function eclipseClaws(c,f,t,claws,scale){
  if(f.echo||f.fallen||f.quietFX||!claws)return;
  const cast=f.riftCast,age=t-cast?.time;
  const spin=clawFinisher(cast);
  const swing=cast?.slot==="a"&&!spin&&Math.abs(clawOffset(cast,t))<.12;
  const slashQ=spin?Math.abs(clawOffset(cast,t))<.20:cast?.slot==="q"&&age<.57;
  const pos=f.leap||f,run=f.gait>.24;
  const trails=f.clawHistory??=Array.from({length:2},()=>({n:0,buffer:new Float32Array(96)}));
  c.save();
  for(let j=0;j<2;j++){
    const p=claws[j],h=trails[j],buf=h.buffer;
    const cut=slashQ||swing&&j===Number(cast.swing===1);
    const x=pos.x/scale+p.x,y=pos.y/scale+p.y;
    const last=((h.n-1)&31)*3;
    if(h.n&&(t-buf[last]>.15||t<buf[last]||Math.hypot(x-buf[last+1],y-buf[last+2])>90))h.n=0;
    if(!h.n||t-buf[last]>.007){
      const offset=(h.n++&31)*3;
      buf[offset]=t;buf[offset+1]=x;buf[offset+2]=y;
    }
    // Hide the far hand's idle glow while it projects behind the torso.
    if(!cut&&Math.abs(p.x)<16&&p.y<-3)continue;
    c.save();c.translate(p.x,p.y);
    const pulse=.5+.5*Math.sin(t*4+j*2);
    c.globalCompositeOperation="lighter";
    shine(c,0,0,(cut?10:6)+pulse*2);
    const strong=cut&&age>(slashQ&&!spin?.19:.035);
    const life=strong?(swing?.105:.207):.074;
    if(strong||run)for(let k=1;k<Math.min(32,h.n);k++){
      const a=((h.n-1-k)&31)*3,b=(a+3)%96,w=1-(t-buf[a])/life;
      if(w<=0)break;
      const dx=buf[b+1]-buf[a+1],dy=buf[b+2]-buf[a+2],len=Math.hypot(dx,dy);
      if(len<.15)continue;
      c.globalAlpha=w*(strong?.91:.45);
      for(let rail=strong?-1:0;rail<=(strong?1:0);rail++){
        const d=rail*3.1/len;
        const ax=buf[a+1]-x+d*dy,ay=buf[a+2]-y-d*dx;
        c.beginPath();c.moveTo(ax,ay);c.lineTo(ax+dx,ay+dy);slash(c,.37+w*.52);
      }
    }
    c.globalAlpha=.72;
    c.beginPath();c.moveTo(-1,1);c.bezierCurveTo(6,-4,-4,-7,Math.sin(t*5+j)*3,-13-pulse*2);
    c.strokeStyle="#ff3851c2";c.lineWidth=.48;c.stroke();
    if(f.sceneDetail!==0)for(let i=0;i<3;i++){
      const a=(t*.94+.37*i+j*.42)%1;c.globalAlpha=(1-a)*.94;
      c.fillStyle="#ff643e";c.fillRect(4*Math.sin(a*6+i*9),-a*14,.69,1.07);
    }
    c.restore();
  }
  c.restore();
}
