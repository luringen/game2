import {combat} from "./combat-rules.js";
import {captainAsset,makeCaptain} from "./captains.js";
import {drawEffects} from "./spell-vfx.js";
import {eclipseBolt,eclipseClaws,eclipseFang} from "./eclipse-fang.js";
import {collectAuras} from "./ghost-aura.js";
import {clawFinisher,clawOffset} from "./warlord.js";
export const riftPortrait=new Image();
riftPortrait.src=captainAsset("moonclaw","moonclaw-face.png");
const celestialPortrait=new Image();
celestialPortrait.src="img/celestial-face.webp";
const eclipsePortrait=new Image();
eclipsePortrait.src=eclipseFang.face;
export function bloodfangFace(skin){
  if(skin==="celestial_bronze"&&celestialPortrait.naturalWidth)return celestialPortrait;
  return skin===eclipseFang.id&&eclipsePortrait.naturalWidth?eclipsePortrait:riftPortrait;
}
function elementalModel(key){
  const portrait=new Image();
  portrait.src=captainAsset(key,key+"-face.png");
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
import {legends} from "./legends.js";
export const legendModels=Object.fromEntries(Object.keys(legends).map(k=>[k,elementalModel(k)]));
export const {portrait:sirenPortrait,ready:sirenReady,draw:drawSiren}=elementalModel("siren");
export const {portrait:amoraPortrait,ready:amoraReady,draw:drawAmora}=elementalModel("amora");
export const kingPortrait=new Image();
kingPortrait.src=captainAsset("shadowform","shadowform-face.png");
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
export const suncoilFace="img/entry/citadel/suncoil-face.webp?v=original1";
export const suncoilPortrait=new Image();
suncoilPortrait.src=suncoilFace;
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
wickPortrait.src="img/juggernaut-face.png";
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
// Sample the skinned claws, compensating for deck travel in the local
// drawing space. A short tapered pair of ribbons follows each wrist.
function clawTrails(c,f,t,claws,scale){
  const cast=f.riftCast,trail=cast?.trail;
  if(!trail||f.echo||f.fallen)return;
  const {x,y}=f.leap||f;
  while(trail.length&&t-trail[0].t>.085)trail.shift();
  if(!trail.length||t-trail.at(-1).t>.005)trail.push({t,x,y,claws});
  if(trail.length<2)return;
  const after=cast.claw?clawOffset(cast,t):t-(cast.contact??(cast.time+cast.duration));
  const alpha=c.globalAlpha*(cast.claw?clamp((after+.14)*12)*(1-clamp(after/.14)):
    clamp((t-cast.time-.11)*12)*(1-clamp(after/.072)));
  c.save();
  c.globalCompositeOperation="lighter";
  c.lineCap="round";
  for(let hand=0;hand<2;hand++){
    if(cast.claw&&!clawFinisher(cast)&&hand!==Number(cast.swing===1))continue;
    let last;
    for(const frame of trail){
      const p=frame.claws[hand];
      const px=p.x+(frame.x-x)/scale,py=p.y+(frame.y-y)/scale;
      const k=1-(t-frame.t)/.085;
      if(last){
        const dx=px-last.x,dy=py-last.y;
        const r=Math.hypot(dx,dy);
        if(r>.1&&r<60){
          c.globalAlpha=alpha*k*k;
          c.beginPath();c.moveTo(last.x,last.y);c.lineTo(px,py);
          stroke(c,"#ff254640",3.9*k);stroke(c,"#ffb1b8c0",1.02*k);
          const ox=dy/r*2.35,oy=-dx/r*2.35;
          c.beginPath();c.moveTo(last.x+ox,last.y+oy);c.lineTo(px+ox,py+oy);
          stroke(c,"#ff8c8396",.74*k);
        }
      }
      last={x:px,y:py};
    }
  }
  c.restore();
}
export function drawRift(c,f,t,flash,scale=1){
  if(!render)riftReady();
  if(render){
    const tip=render(c,f,t,null,flash);
    if(f.skin==="eclipse_fang")eclipseClaws(c,f,t,tip.claws,scale);
    else if(tip.claws&&f.skin!=="celestial_bronze")clawTrails(c,f,t,tip.claws,scale);
    return tip;
  }
  const face=bloodfangFace(f.skin);
  if(face.naturalWidth)c.drawImage(face,-33,-48,85,85);
  return {x:0,y:0};
}
let riftLoad;
export const riftReady=()=>riftLoad??=makeCaptain("moonclaw",{}).then(fn=>render=fn).catch(console.warn);

// Match the server's radii and warning clocks in world units.
const tau=2*Math.PI;
const clamp=n=>Math.min(1,Math.max(0,n));
function stroke(c,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function halo(c,x,y,r,color,edge="#47201300"){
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
  c.fillStyle=ruby?"#010507":"#472013";c.fill();stroke(c,ruby?"#24beaf":"#ff5812",.95);
  c.beginPath();c.moveTo(0,-h);c.lineTo(w,0);c.lineTo(-w*.5,h*.22);
  c.fillStyle=ruby?"#061f23":"#ff9e26";c.fill();c.beginPath();c.moveTo(-w,0);c.lineTo(0,-h);
  stroke(c,ruby?"#75e9d8":"#ffe5a0",1.3);c.restore();
}

export function riftAuras(c,g,view){
  const fields=collectAuras(g,view);
  if(drawEffects(c,fields,g))return;
  // Keep the warning visible during context restoration.
  for(const fx of fields){
    if(fx.slot==="a")continue;
    c.save();c.translate(fx.x,fx.y);
    c.globalAlpha*=1-Math.max(0,fx.release);
    halo(c,0,0,fx.r,"#8d204a96");
    ring(c,fx.r,fx.enemy?"#ff453d":"#ff8b89",2.5);
    ring(c,fx.r-3,"#ffd4cb",1.5,fx.charge*tau);
    if(fx.slot==="r")ring(c,combat.shipbreaker.innerRadius,"#ff8196bf",1.5);
    c.restore();
  }
}

// Sample alternating footfalls by distance so remote interpolation and frame rate
// don't change the spacing. The smoke and sparks stay on the deck.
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
    c.globalAlpha=.56*(1-u);c.fillStyle="#180c08";
    c.beginPath();c.ellipse(-5*u,0,13+7*u,6+3*u,0,0,Math.PI*2);c.fill();
    c.shadowColor="#f2500b";c.shadowBlur=6;
    for(let i=-1;i<=1;i++){
      c.save();c.translate(-12*u-6*Math.abs(i),i*(3+7*u));c.rotate(.77);
      c.fillStyle=i?"#e65e15":"#ffe695";c.fillRect(-2,-2,4,4);c.restore();
    }
    c.restore();
  }
  const swing=f.riftWave;
  if(swing&&!f.stun&&!f.down){
    const u=(t-swing.time)/.38;
    if(u>=0&&u<1)releaseWave(c,f.x,f.y,swing.a,u,calm);
  }
}

// World-space ribbons during Hellrush and dodges. Sample travel, not network
// steps, and discard older samples on a teleport.
export function ghostWake(c,f,t){
  const leap=f.leap,x=leap?.x??f.x,y=leap?.y??f.y;
  const rush=leap?.cast.slot==="move";
  if(!leap&&!f.dodgeT&&!f.ghostTrail?.length)return;
  const trail=f.ghostTrail??=[];
  while(trail.length&&t-trail[0].t>.25)trail.shift();
  const prev=trail.at(-1);
  if(prev&&Math.hypot(x-prev.x,y-prev.y)>165)trail.length=0;
  if((rush||f.dodgeT)&&(!prev||t-prev.t>.012))trail.push({x,y,t,rush});
  if(trail.length<2)return;
  c.save();c.globalCompositeOperation="lighter";
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],opacity=clamp(1-(t-b.t)/.25);
    const angle=Math.atan2(b.y-a.y,b.x-a.x);
    c.globalAlpha=opacity*.75;
    const eclipse=f.skin==="eclipse_fang";
    if(eclipse){
      c.save();c.globalCompositeOperation="source-over";
      halo(c,b.x,b.y-8,43*opacity,"#150918c9","#3a001400");c.restore();
    }
    for(const side of [-1,1]){
      const dx=-Math.sin(angle)*side*17,dy=Math.cos(angle)*side*17;
      c.beginPath();c.moveTo(a.x+dx,a.y+dy);
      c.lineTo(b.x+dx,b.y+dy);
      stroke(c,eclipse?"#ef093889":b.rush?"#ff58126b":"#ff9e2687",10*opacity);
      stroke(c,eclipse?"#ff91a4":b.rush?"#fff0b0":"#ffe5a0",2*opacity);
    }
    if(i%3===0)shard(c,b.x,b.y+10-55*(1-opacity),2,6,angle+.5);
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

// Two sweeps meet at the fists, then open into the travelling wave.
export function releaseWave(c,x,y,angle,u,calm,jade=false){
  const reach=1-(1-u)**3,r=26+72*reach;
  c.save();c.translate(x,y-8);c.rotate(angle);
  c.globalAlpha*=Math.sin(Math.PI*(u**.63))*(calm?.42:.88);
  c.globalCompositeOperation="lighter";
  halo(c,r*.68,0,52,jade?"#04ff879c":"#ff04299c");
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    const start=.95*(1-reach),end=1.64-.37*reach;
    c.beginPath();c.arc(-6,0,r,start,end);
    const mid=(start+end)*.5,bend=r/Math.cos((end-start)*.5)-32*reach*(1-u);
    c.quadraticCurveTo(-6+bend*Math.cos(mid),bend*Math.sin(mid),-6+r*Math.cos(start),r*Math.sin(start));
    const glow=c.createLinearGradient(0,0,0,r);
    glow.addColorStop(0,jade?"#ecfff7":"#fff1e0");glow.addColorStop(.42,jade?"#19ff8d":"#ff193b");
    glow.addColorStop(1,jade?"#00cf5500":"#cf002100");c.fillStyle=glow;c.fill();
    if(!calm){
      for(let j=0;j<3;j++){
        c.beginPath();c.arc(-6,0,r+6-13*j,.08+.17*j,end);
        stroke(c,jade?"#00ef7844":"#ef002844",7);stroke(c,glow,2-j*.45);
      }
    }
    c.restore();
  }
  c.restore();
}

export function drawFangWaves(c,batch,g,t){
  for(const s of batch)s.time=t;
  const gpu=drawEffects(c,batch,g);
  for(const s of batch){
    if(!gpu){
      c.save();
      if(s.source?.skin==="eclipse_monk")c.filter="hue-rotate(119deg)";
      shockBlade(c,s.x,s.y,s.a,s.r,t,g.calm,s.slot==="jadePalm");
      c.restore();
    }
    if(s.source?.skin==="eclipse_fang")eclipseBolt(c,s,t);
  }
}

export function fangImpact(c,x,y,a,age,calm,jade=false){
  const u=age/.36;
  if(u>=1)return;
  const burst=1-(1-u)**4;
  c.save();c.translate(x,y);c.rotate(a);
  c.globalAlpha*=(1-u)*(calm?.52:1);
  c.globalCompositeOperation="lighter";
  halo(c,0,0,40+34*burst,jade?"#09ff84cb":"#ff092dcb");
  halo(c,0,0,28*(1-u),jade?"#ddfff1":"#fff5ce");
  for(let i=-1;i<=1;i++){
    const h=(46-10*Math.abs(i))*burst;
    c.beginPath();c.moveTo(-h,i*14-h*.46);
    c.quadraticCurveTo(8,i*17+10,1.3*h,i*14+h*.46);
    c.quadraticCurveTo(8,i*17+28*(1-u),-h,i*14-h*.46);
    c.fillStyle=jade?"#05e878":"#e80529";c.fill();stroke(c,jade?"#c9ffed":"#ffd2c9",1.6*(1-u));
  }
  if(!calm)for(let i=0;i<12;i++){
    const b=Math.sin(i*4.8)*1.47,d=(31+i*4)*burst;
    c.save();c.rotate(b);c.translate(d,0);
    c.beginPath();c.moveTo(-12*(1-u),0);c.lineTo(1,-2);c.lineTo(7,0);c.lineTo(1,2);
    c.fillStyle=jade?(i%3?"#14ff91":"#ccffec"):(i%3?"#ff1438":"#ffd6cc");c.fill();c.restore();
  }
  c.restore();
}

// The glowing wings are a wake. Only the bright central jewel marks the
// projectile itself, including when a PvE bounce changes direction.
export function shockBlade(c,x,y,angle,r,t,calm=false,jade=false){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(1.14,1.46);
  const pulse=calm?0:Math.sin(t*23);
  const wake=c.createLinearGradient(-115,0,r,0);
  wake.addColorStop(0,jade?"#03754a00":"#75031700");wake.addColorStop(.55,jade?"#00e36744":"#e3002d44");
  wake.addColorStop(.89,jade?"#15ff8cb8":"#ff1534b8");wake.addColorStop(1,jade?"#e0fff1":"#fff1e0");
  const molten=c.createLinearGradient(-58,0,r,0);
  molten.addColorStop(0,jade?"#00bb5a00":"#bb001700");molten.addColorStop(.29,jade?"#00ed85":"#ed0025");
  molten.addColorStop(.72,jade?"#38ffae":"#ff3851");molten.addColorStop(1,jade?"#ecfff9":"#fff9ec");
  c.save();c.globalCompositeOperation="lighter";
  halo(c,-12,0,58,jade?"#00ff729c":"#ff001c9c");c.restore();
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign*(1+pulse*.028));
    c.beginPath();c.moveTo(r,0);c.bezierCurveTo(-3,34,-42,49,-119,38);
    c.quadraticCurveTo(-74,34,-34,19);c.lineTo(-110,5);c.lineTo(-7,0);
    c.fillStyle=wake;c.fill();
    // A dark spine between a hot edge and the curling secondary arc.
    c.beginPath();c.moveTo(r,0);c.bezierCurveTo(2,24,-22,42,-55,46);
    c.quadraticCurveTo(-29,36,-23,23);c.lineTo(-42,26);
    c.quadraticCurveTo(-16,15,-14,0);c.fillStyle=jade?"#05462a":"#460519";c.fill();
    stroke(c,molten,1.4);
    c.beginPath();c.moveTo(r,0);c.bezierCurveTo(2,24,-22,42,-55,46);
    c.quadraticCurveTo(-13,31,-4,0);c.fillStyle=molten;c.fill();
    c.globalCompositeOperation="lighter";
    c.beginPath();c.moveTo(r,0);c.bezierCurveTo(2,24,-22,42,-55,46);
    stroke(c,wake,5);stroke(c,molten,1.4);
    c.beginPath();c.moveTo(-13,4);c.quadraticCurveTo(-23,32,-91,32+pulse*5);
    stroke(c,wake,2);
    if(!calm)for(let i=0;i<8;i++){
      const u=(i*.373+t*3.1+sign*.16+1)%1;
      const d=(i*17)%47,px=-d*.68-88*u,py=d+13*u+3*Math.sin(i+u*7);
      c.fillStyle=jade?(i%2?"#16ff8c":"#98ffda"):(i%2?"#ff1633":"#ffb298");
      c.globalAlpha=1-u;c.fillRect(px,py,(5+i)*(1-u),i%3?.95:1.9);
    }
    c.restore();
  }
  c.beginPath();c.moveTo(r,0);c.lineTo(-3,-r);c.lineTo(-20,0);c.lineTo(-3,r);c.closePath();
  c.fillStyle=jade?"#24ff92":"#ff2438";c.fill();stroke(c,jade?"#effff4":"#fff4ef",2);
  c.globalCompositeOperation="lighter";halo(c,-2,0,17,jade?"#25ffa2":"#ff2556");
  c.restore();
}

// Split the deck along branching seams. Each fork keeps its shape while
// the pressure front expands and the molten core cools.
function splitDeck(c,r,big,count,flight){
  c.save();
  halo(c,0,0,r,"#472013ba");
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
    stroke(c,"#190e0cd9",width*2.7+1);stroke(c,"#ff5812d8",width*1.35+.3);
    stroke(c,"#ff9e26",width*.52+.32);stroke(c,"#ffe5a07a",.78);
    // Detached chunks rise on the lit edge of the fault.
    for(let j=0;j<3;j++){
      const x=(j+1)*len*.245,h=width*(1.4+Math.sin(j*95+i*2.8));
      const y=.1*len*Math.sin(i*19+j*2.4)-h*2;
      c.beginPath();c.moveTo(x-h*1.4,y);c.lineTo(x-.5*h,y-h);
      c.lineTo(x+h*1.6,y-.74*h);c.lineTo(x+h*.3,y+h*.8);c.closePath();
      c.fillStyle=j%2?"#472013":"#201412";c.fill();
      c.beginPath();c.moveTo(x-h*1.4,y);c.lineTo(x+h*.3,y+h*.8);
      c.lineTo(x+h*1.6,y-.74*h);stroke(c,"#ff9e26",1.3);
    }
  }
  c.restore();
}

// Small tongues of burning cloth are anchored to the swept path on Hellrush.
export function hellfire(c,x,y,u,t,born){
  const n=born*541,h=(21+16*Math.sin(n))*u,lean=8*Math.sin(n*2+t*9);
  c.save();c.translate(x,y);
  c.globalCompositeOperation="lighter";
  halo(c,0,0,24*u,"#ff581253");
  c.beginPath();c.moveTo(-14,1);c.lineTo(1,-5);c.lineTo(13,0);c.lineTo(0,3);
  c.fillStyle="#ff9e2685";c.fill();
  for(let k=0;k<2;k++){
    const width=k?4:9,reach=k?h*.64:h;
    c.beginPath();c.moveTo(-width,0);
    c.bezierCurveTo(-13,-reach*.54,lean+7,-reach*.54,lean,-reach);
    c.quadraticCurveTo(lean+17,-reach*.45,width,0);
    c.fillStyle=k?"#ffe5a0ce":"#f15d0acc";c.fill();
  }
  c.fillStyle="#ffcb62";c.fillRect(lean-40*(1-u),-h-34*(1-u),1.9,3);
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
    halo(c,0,0,(spin?54:36)*(.52+.48*reach),"#ff5812bc");
    halo(c,0,0,(spin?28:20)*(1-.67*u),"#ffe5a0ec");
    if(!calm){
      for(let j=0;j<(spin?13:8);j++){
        const a=j*2.4+.22,b=a-.24;
        const d=(spin?61:43)*(.74+.26*Math.cos(j*11))*(.16+.84*reach);
        const endX=Math.cos(a)*d,endY=Math.sin(a)*d-14*u;
        c.beginPath();c.moveTo(endX,endY);
        c.quadraticCurveTo(endX*.73,endY*.84,d*Math.cos(b)*reach*.62,d*Math.sin(b)*reach*.62);
        stroke(c,j%2?"#ffcb62":"#ff5812",2.4*(1-u));
        stroke(c,"#ffe5a0",.88);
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

// Short landing accents inside the existing damage indicator.
export function fissure(c,m,age,calm){
  // This pass receives only confirmed hits. Keep the existing area cue
  // visible around the short, directional shock at the landing point.
  if(m.slot==="e"&&!calm&&age<.19){
    const u=clamp(age/.19),radius=m.r||130,r=radius*(.21+.53*(1-(1-u)**3));
    c.save();c.translate(m.x,m.y);c.rotate(m.a);
    c.globalCompositeOperation="lighter";c.globalAlpha*=(1-u)**2;
    halo(c,0,0,r*.91,"#ff547494","#9e163500");
    // Three narrow claw cuts stop inside the telegraphed hit radius.
    for(let i=-1;i<=1;i++){
      const end=radius*(.61+.28*u-.053*Math.abs(i));
      c.beginPath();
      c.moveTo(end*.39,14*i);
      c.quadraticCurveTo(end*.7,17*i-6,end,21*i+3);
      stroke(c,"#ff254659",6*(1-u));
      stroke(c,"#ffbeb3df",1.85*(1-u));
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8-.21;
      c.beginPath();c.arc(0,0,r*(1+.07*Math.sin(i*17)),a,a+.47);
      stroke(c,"#ff465449",6);stroke(c,"#ffb3bdd5",1.55);
    }
    c.restore();
  }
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
    halo(c,0,0,r*.8,"#ff9e2654");
    if(u<.5)halo(c,0,0,Math.max(1,r*(1-2*u)),"#fff0b0bd");
  }
  ring(c,size,"#ff581237",10);ring(c,size,"#ff9e2687",4);ring(c,size,"#ffe5a0b9",1.4);
  if(!calm){
    // Wind-shorn arcs shear off from the moving pressure front.
    for(let i=0;i<9;i++){
      const a=i*tau/9+u*.88;
      c.beginPath();c.arc(0,0,size*(.95+.035*Math.sin(i*49)),a,a+.47);
      stroke(c,"#ff581268",3.3);stroke(c,"#ffe5a0ba",1);
      const px=size*Math.cos(a),py=size*Math.sin(a);
      halo(c,px,py,22,"#ff9e2673");
      for(let j=0;j<4;j++){
        const d=size*(.87+.22*Math.sin(i+j*43));
        c.fillStyle=j%2?"#ffcb62":"#fff0b0";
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
      halo(c,x,y-h,13,"#ff581290");
      c.fillStyle="#ffe5a0";c.fillRect(x*.8+6,y-h*.69,1.7,4.5);
    }
  }
  c.restore();
}
