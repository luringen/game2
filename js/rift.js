import {combat} from "./combat-rules.js";
import {makeCaptain} from "./captains.js";
import {drawEffects} from "./spell-vfx.js";
import {collectAuras} from "./ghost-aura.js";
export const riftPortrait=new Image();
riftPortrait.src="img/ghoststep-face.png";
function elementalModel(key){
  const portrait=new Image();
  portrait.src="img/"+key+"-face.png";
  let paint,pending;
  const ready=()=>pending??=makeCaptain(key,{}).then(fn=>paint=fn).catch(console.warn);
  function draw(c,f,t,flash){
    if(paint)return paint(c,f,t,null,flash);
    ready();
    if(portrait.naturalWidth)c.drawImage(portrait,-36,-48,72,72);
    return {x:0,y:0};
  }
  return {portrait,ready,draw};
}
export const {portrait:sirenPortrait,ready:sirenReady,draw:drawSiren}=elementalModel("siren");
export const {portrait:magmaPortrait,ready:magmaReady,draw:drawMagma}=elementalModel("magma");
export const kingPortrait=new Image();
kingPortrait.src="img/shadowform-face.png";
let king,kingReady;
export function loadKing(){
  return kingReady??=makeCaptain("shadowform",{}).then(fn=>king=fn).catch(console.warn);
}
export function drawKing(c,f,t,flash){
  if(!king)loadKing();
  if(typeof king==="function")return king(c,f,t,null,flash);
  if(kingPortrait.naturalWidth)c.drawImage(kingPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
export const corsairPortrait=new Image();
let corsair;
export function drawCorsair(c,f,t,flash){
  if(!corsairPortrait.src)corsairPortrait.src="img/corsair-face.png";
  if(!corsair)corsair=makeCaptain("corsair",{}).then(fn=>{corsair=fn}).catch(console.warn);
  if(typeof corsair==="function")return corsair(c,f,t,null,flash);
  if(corsairPortrait.naturalWidth)c.drawImage(corsairPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
export const roguePortrait=new Image();
roguePortrait.src="img/rogue-face.png";
let rogue,rogueLoad;
export const rogueReady=()=>rogueLoad??=makeCaptain("rogue",{}).then(fn=>rogue=fn).catch(console.warn);
export function drawRogue(c,f,t,flash){
  if(rogue)return rogue(c,f,t,null,flash);
  rogueReady();
  if(roguePortrait.naturalWidth)c.drawImage(roguePortrait,-36,-48,72,72);
  return {x:0,y:0};
}

export const emberPortrait=new Image();
emberPortrait.src="img/ember-face.png";
let ember;
let emberLoad;
export const emberReady=()=>emberLoad??=makeCaptain("ember",{}).then(fn=>ember=fn).catch(console.warn);
export function drawEmber(c,f,t,flash){
  if(!ember)emberReady();
  if(ember)return ember(c,f,t,null,flash);
  if(emberPortrait.naturalWidth)c.drawImage(emberPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
export const wickPortrait=new Image();
wickPortrait.src="img/colossus-face.png";
let wick;
let wickLoad;
export const wickReady=()=>wickLoad??=makeCaptain("wick",{}).then(fn=>wick=fn).catch(console.warn);
export function drawWick(c,f,t,flash){
  if(!wick)wickReady();
  if(wick)return wick(c,f,t,null,flash);
  if(wickPortrait.width)c.drawImage(wickPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
let render;
export function drawRift(c,f,t,flash){
  if(!render)riftReady();
  if(render)return render(c,f,t,null,flash);
  if(riftPortrait.naturalWidth)c.drawImage(riftPortrait,-33,-48,85,85);
  return {x:0,y:0};
}
let riftLoad;
export const riftReady=()=>riftLoad??=makeCaptain("ghoststep",{}).then(fn=>render=fn).catch(console.warn);

// Match the server's radii and warning clocks in world units.
const tau=2*Math.PI;
const clamp=n=>Math.min(1,Math.max(0,n));
function stroke(c,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function halo(c,x,y,r,color,edge="#24204f00"){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,edge);
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function ring(c,r,color,width,end=tau){
  c.beginPath();c.arc(0,0,r,-tau/4,end-tau/4);stroke(c,color,width);
}
// A split shard, with one hot edge and a darker face so it reads on bright floors.
function shard(c,x,y,w,h,a,ruby=false){
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.moveTo(0,-h);c.lineTo(w,0);c.lineTo(0,h*.56);c.lineTo(-w,0);c.closePath();
  c.fillStyle=ruby?"#010507":"#24204f";c.fill();stroke(c,ruby?"#24beaf":"#795cff",.95);
  c.beginPath();c.moveTo(0,-h);c.lineTo(w,0);c.lineTo(-w*.5,h*.22);
  c.fillStyle=ruby?"#061f23":"#26c9c2";c.fill();c.beginPath();c.moveTo(-w,0);c.lineTo(0,-h);
  stroke(c,ruby?"#75e9d8":"#a3f7ff",1.3);c.restore();
}

export function riftAuras(c,g,view){
  const fields=collectAuras(g,view);
  if(drawEffects(c,fields,g))return;
  // Keep the warning visible during context restoration.
  for(const fx of fields){
    if(fx.slot==="a")continue;
    c.save();c.translate(fx.x,fx.y);
    c.globalAlpha*=1-Math.max(0,fx.release);
    halo(c,0,0,fx.r,"#37269688");
    ring(c,fx.r,fx.enemy?"#b8a5ff":"#26c9c2",2.5);
    ring(c,fx.r-3,"#a3f7ff",1.5,fx.charge*tau);
    if(fx.slot==="r")ring(c,combat.shipbreaker.innerRadius,"#795cffaa",1.5);
    c.restore();
  }
}

// Sample alternating footfalls by distance so remote interpolation and frame rate
// don't change the spacing. The smoke and ghost sparks stay on the deck.
export function bloodWake(c,f,t,calm){
  const x=f.leap?.x??f.x,y=(f.leap?.y??f.y)+26;
  const steps=f.bloodSteps??=[];
  if(!calm){
    const prev=f.lastFoot??={x,y,side:1};
    const d=Math.hypot(x-prev.x,y-prev.y);
    if(d>22){
      const a=Math.atan2(y-prev.y,x-prev.x);
      if(d<112&&!f.leap&&!f.air){
        steps.push({x:x-8*prev.side*Math.sin(a),y:y+8*prev.side*Math.cos(a),a,t});
        prev.side*=-1;
      }
      prev.x=x;prev.y=y;
    }
  }
  while(steps.length&&t-steps[0].t>.38)steps.shift();
  for(const foot of steps){
    const u=(t-foot.t)/.38;
    c.save();c.translate(foot.x,foot.y);c.rotate(foot.a);
    c.globalAlpha=.56*(1-u);c.fillStyle="#090817";
    c.beginPath();c.ellipse(-5*u,0,13+7*u,6+3*u,0,0,Math.PI*2);c.fill();
    c.shadowColor="#5868ea";c.shadowBlur=6;
    for(let i=-1;i<=1;i++){
      c.save();c.translate(-12*u-6*Math.abs(i),i*(3+7*u));c.rotate(.77);
      c.fillStyle=i?"#1d8b93":"#6ae5e2";c.fillRect(-2,-2,4,4);c.restore();
    }
    c.restore();
  }
  if(!f.hero?.blood)return;
  c.save();c.translate(x,y-20);c.scale(1,.76);
  const a=calm?0:t*3;
  const aura=c.createRadialGradient(0,0,5,0,0,58);
  aura.addColorStop(0,"#3f34942b");aura.addColorStop(.52,"#24204f33");aura.addColorStop(1,"#141e2a00");
  c.fillStyle=aura;c.fillRect(-84,-84,168,168);
  for(let j=0;j<7;j++){
    c.rotate(Math.PI*2/7);const r=50+6*Math.cos(a+j);
    c.beginPath();c.arc(0,0,r,a,a+.66);
    c.strokeStyle="#16132e9c";c.lineWidth=11;c.stroke();
    c.strokeStyle="#58f5e9a1";c.lineWidth=2;c.stroke();
  }
  c.restore();
}

// World-space ribbons behind the hammer. Sample rendered travel, not network
// steps, and discard older samples on a teleport.
export function ghostWake(c,f,t){
  const leap=f.leap,x=leap?.x??f.x,y=leap?.y??f.y;
  const rush=leap?.cast.slot==="move",jump=leap?.cast.slot==="e";
  if(!leap&&!f.dodgeT&&!f.ghostTrail?.length)return;
  const trail=f.ghostTrail??=[];
  while(trail.length&&t-trail[0].t>.25)trail.shift();
  const prev=trail.at(-1);
  if(prev&&Math.hypot(x-prev.x,y-prev.y)>165)trail.length=0;
  if((leap||f.dodgeT)&&(!prev||t-prev.t>.012)){
    const lift=jump?36*Math.sin(Math.PI*clamp((t-leap.cast.time)/leap.duration)):0;
    trail.push({x,y,t,lift,rush});
  }
  if(trail.length<2)return;
  c.save();c.globalCompositeOperation="lighter";
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],opacity=clamp(1-(t-b.t)/.25);
    const angle=Math.atan2(b.y-a.y,b.x-a.x);
    c.globalAlpha=opacity*.75;
    for(const side of [-1,1]){
      const dx=-Math.sin(angle)*side*17,dy=Math.cos(angle)*side*17;
      c.beginPath();c.moveTo(a.x+dx,a.y-a.lift+dy);
      c.lineTo(b.x+dx,b.y-b.lift+dy);
      stroke(c,b.rush?"#795cff6b":"#26c9c287",10*opacity);
      stroke(c,b.rush?"#b8b8ff":"#a3f7ff",2*opacity);
    }
    if(i%3===0)shard(c,b.x,b.y-b.lift+10-55*(1-opacity),2,6,angle+.5);
  }
  c.restore();
}
// Each cursed round trails its own split wake. Keep the primary tails shorter
// than the gap between rounds, even while the facets roll in flight.
export function rubyRound(c,x,y,angle,t,id){
  c.save();
  c.translate(x,y);c.rotate(angle);
  const len=54,width=6, phase=t*19+id*2;
  const wake=c.createLinearGradient(-len,0,6,0);
  wake.addColorStop(0,"#02141400");wake.addColorStop(.5,"#02070baf");
  wake.addColorStop(.9,"#031014");wake.addColorStop(1,"#24efdb");
  c.globalCompositeOperation="lighter";
  halo(c,-4,0,20,"#24efdb71","#006b6300");
  c.globalCompositeOperation="source-over";
  for(const sign of [-1,1]){
    const wing=sign*width*(1.15+.3*Math.sin(phase));
    c.beginPath();c.moveTo(6,0);
    c.quadraticCurveTo(-len*.34,wing*1.7,-len,-wing*.42);
    c.lineTo(-len*.23,0);c.fillStyle=wake;c.fill();
    c.beginPath();c.moveTo(-2,sign*width);
    c.bezierCurveTo(-len*.38,-wing,-len*.63,wing*1.24,-len,wing*.42);
    stroke(c,wake,1.3);
  }
  c.globalCompositeOperation="source-over";
  shard(c,0,0,width*(.93+.09*Math.sin(phase)),11,Math.PI/2,true);
  for(let i=0;i<3;i++){
    const u=(i*.39+t*3.1+id*.53)%1;
    c.globalAlpha=1-u;
    shard(c,-len*(.2+.77*u),width*(i%2?1:-1)*(.65+.9*u),1,2.7,1.3+.6*u,true);
  }
  c.restore();
}

// A forged, split-edged crescent around the precision shot.
export function shockBlade(c,x,y,angle,r,t){
  c.save();
  c.translate(x,y);c.rotate(angle);
  // Keep the magical trail readable around the narrower precision hit.
  const scale=(r+12)/28;
  c.scale(scale,scale);
  c.save();
  c.globalCompositeOperation="lighter";
  halo(c,-7,0,43,"#6857ef90");
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const u=(t*3.4+i/3)%1;
      const x=-22-94*u, y=sign*(21+9*Math.sin(u*4+i+t*6));
      c.globalAlpha=1-u;
      c.beginPath();c.moveTo(-2,sign*17);
      c.quadraticCurveTo(-47,sign*42,x,y);stroke(c,"#24d5c867",3-i*.6);
      shard(c,x,y,1.8,6,1.57+sign*u);
    }
  }
  c.restore();
  const trail=c.createLinearGradient(-68,0,17,0);
  trail.addColorStop(0,"#24204f00");trail.addColorStop(.72,"#795cff99");trail.addColorStop(1,"#58f5e9");
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    c.fillStyle=trail;c.beginPath();c.moveTo(15,0);
    c.quadraticCurveTo(8,21,-24,28);c.lineTo(-64,23);c.lineTo(-17,16);
    c.lineTo(-75,4);c.lineTo(-16,0);c.fill();
    c.beginPath();c.moveTo(20,0);c.quadraticCurveTo(11,22,-24,28);
    c.lineTo(-8,15);c.lineTo(-16,14);c.quadraticCurveTo(-3,12,2,0);
    c.fillStyle="#342571";c.fill();
    c.lineWidth=2;c.strokeStyle="#26c9c2";c.stroke();
    c.beginPath();c.moveTo(20,0);c.quadraticCurveTo(11,22,-24,28);
    c.quadraticCurveTo(3,18,11,0);c.fillStyle="#a3f7ff";c.fill();
    c.strokeStyle="#d9fffc";c.lineWidth=1.1;c.stroke();
    c.globalCompositeOperation="lighter";
    for(let i=0;i<4;i++){
      const u=(i*.25+t*3)%1;
      c.fillStyle="#58f5e9";c.fillRect(-14-42*u,4+i*6+Math.sin(7*u+i)*2,7*(1-u),1.6);
    }
    c.restore();
  }
  c.beginPath();c.moveTo(13,0);c.lineTo(0,-8);c.lineTo(-12,0);c.lineTo(0,8);c.closePath();
  c.fillStyle="#795cff";c.fill();c.strokeStyle="#a3f7ff";c.lineWidth=2;c.stroke();
  c.fillStyle="#fff";c.fillRect(-2,-2,5,4);c.restore();
}

// Split the deck along branching seams. Each fork keeps its shape while
// the pressure front expands and the cyan core cools.
function splitDeck(c,r,big,count,flight){
  c.save();
  halo(c,0,0,r,"#24204fba");
  const width=flight*(big?5:3),n=Math.ceil(count*.61);
  for(let i=0;i<n;i++){
    c.rotate(tau/n);
    const len=r*(.735+.22*Math.sin(i*12.98+.91));
    c.beginPath();c.moveTo(0,0);
    for(let j=1;j<=7;j++){
      const x=j*len/7,y=len*(.077*Math.sin(j*27.43+i*7.7)+.043*Math.cos(i-j*19.5));
      c.lineTo(x,y);
      if(j===3||j===5){
        const branch=len*(j===5?.13:-.11)*Math.cos(i*13.7);
        c.lineTo(x+.024*len,y+branch);c.lineTo(x+len*.17,y+branch*.87);
        c.moveTo(x,y);
      }
    }
    stroke(c,"#0b1128d9",width*2.7+1);stroke(c,"#795cffd8",width*1.35+.3);
    stroke(c,"#26c9c2",width*.52+.32);stroke(c,"#a3f7ff7a",.78);
    // Detached chunks rise on the lit edge of the fault.
    for(let j=0;j<3;j++){
      const x=(j+1)*len*.245,h=width*(1.4+Math.sin(j*95+i*2.8));
      const y=.1*len*Math.sin(i*19+j*2.4)-h*2;
      c.beginPath();c.moveTo(x-h*1.4,y);c.lineTo(x-.5*h,y-h);
      c.lineTo(x+h*1.6,y-.74*h);c.lineTo(x+h*.3,y+h*.8);c.closePath();
      c.fillStyle=j%2?"#24204f":"#141e2a";c.fill();
      c.beginPath();c.moveTo(x-h*1.4,y);c.lineTo(x+h*.3,y+h*.8);
      c.lineTo(x+h*1.6,y-.74*h);stroke(c,"#26c9c2",1.3);
    }
  }
  c.restore();
}

// Small tongues of burning cloth are anchored to the swept path on Hellrush.
export function hellfire(c,x,y,u,t,born){
  const n=born*541,h=(21+16*Math.sin(n))*u,lean=8*Math.sin(n*2+t*9);
  c.save();c.translate(x,y);
  c.globalCompositeOperation="lighter";
  halo(c,0,0,24*u,"#795cff53");
  c.beginPath();c.moveTo(-14,1);c.lineTo(1,-5);c.lineTo(13,0);c.lineTo(0,3);
  c.fillStyle="#26c9c285";c.fill();
  for(let k=0;k<2;k++){
    const width=k?4:9,reach=k?h*.64:h;
    c.beginPath();c.moveTo(-width,0);
    c.bezierCurveTo(-13,-reach*.54,lean+7,-reach*.54,lean,-reach);
    c.quadraticCurveTo(lean+17,-reach*.45,width,0);
    c.fillStyle=k?"#a3f7ffce":"#5943c3cc";c.fill();
  }
  c.fillStyle="#58f5e9";c.fillRect(lean-40*(1-u),-h-34*(1-u),1.9,3);
  c.restore();
}

// One flash per actual contact, one sound and pose hold for the whole sweep.
export function hammerImpact(c,m,age,calm){
  const spin=m.swing===2,u=age/(spin?.32:.227);
  if(u>=1||!m.contacts)return;
  const fade=(1-u)**2,reach=1-(1-u)**3;
  for(const [x,y] of m.contacts){
    c.save();c.translate(x,y-14);c.rotate(m.a);
    c.scale(1,m.swing===1?-1:1);
    c.globalAlpha*=fade;
    c.globalCompositeOperation="lighter";
    halo(c,0,0,(spin?54:36)*(.52+.48*reach),"#795cffbc");
    halo(c,0,0,(spin?28:20)*(1-.67*u),"#a3f7ffec");
    if(!calm){
      for(let j=0;j<(spin?13:8);j++){
        const a=j*2.4+.22,b=a-.24;
        const d=(spin?61:43)*(.74+.26*Math.cos(j*11))*(.16+.84*reach);
        const endX=Math.cos(a)*d,endY=Math.sin(a)*d-14*u;
        c.beginPath();c.moveTo(endX,endY);
        c.quadraticCurveTo(endX*.73,endY*.84,d*Math.cos(b)*reach*.62,d*Math.sin(b)*reach*.62);
        stroke(c,j%2?"#58f5e9":"#795cff",2.4*(1-u));
        stroke(c,"#a3f7ff",.88);
      }
      c.globalCompositeOperation="source-over";
      for(let j=0;j<5;j++){
        const a=3.46*j-.6,d=reach*(spin?49:33);
        shard(c,d*Math.cos(a),d*Math.sin(a)-19*u,1.9,4.2,a+u*5);
      }
    }
    c.restore();
  }
}

// Hellrush keeps its short ground fracture. Q, E and R resolve in the aura.
export function fissure(c,m,age,calm){
  if(m.slot!=="move")return;
  const r=59,u=clamp(age/.28);
  if(u>=1)return;
  const size=r*(1-(1-u)**3),fade=1-u*u;
  c.save();c.translate(m.x,m.y);c.globalAlpha*=fade;
  c.save();c.rotate(m.a);
  const count=5;
  if(!calm&&size>1)splitDeck(c,size,false,count,Math.sin(Math.PI*u));
  c.restore();
  c.globalCompositeOperation="lighter";
  if(!calm){
    halo(c,0,0,r*.8,"#26c9c254");
    if(u<.5)halo(c,0,0,Math.max(1,r*(1-2*u)),"#b8b8ffbd");
  }
  ring(c,size,"#795cff37",10);ring(c,size,"#26c9c287",4);ring(c,size,"#a3f7ffb9",1.4);
  if(!calm){
    // Wind-shorn arcs shear off from the moving pressure front.
    for(let i=0;i<9;i++){
      const a=i*tau/9+u*.88;
      c.beginPath();c.arc(0,0,size*(.95+.035*Math.sin(i*49)),a,a+.47);
      stroke(c,"#795cff68",3.3);stroke(c,"#a3f7ffba",1);
      const px=size*Math.cos(a),py=size*Math.sin(a);
      halo(c,px,py,22,"#26c9c273");
      for(let j=0;j<4;j++){
        const d=size*(.87+.22*Math.sin(i+j*43));
        c.fillStyle=j%2?"#58f5e9":"#b8b8ff";
        c.fillRect(d*Math.cos(a+j*.14),d*Math.sin(a+j*.14)-u*j*12,2.7,1.5);
      }
    }
    const flight=Math.sin(Math.PI*u);
    for(let i=0;i<count;i++){
      const a=i*tau/count+.22*Math.sin(i*51),d=size*(.78+.17*Math.cos(i*21.8));
      const x=d*Math.cos(a),y=d*Math.sin(a);
      const h=40*flight*(.72+.28*Math.sin(i*15));
      const k=(i%3+1)*1.35;
      c.globalCompositeOperation="source-over";
      shard(c,x,y-h,k,k*2.6,a+u*6);
      c.globalCompositeOperation="lighter";
      halo(c,x,y-h,13,"#795cff90");
      c.fillStyle="#a3f7ff";c.fillRect(x*.8+6,y-h*.69,1.7,4.5);
    }
  }
  c.restore();
}
