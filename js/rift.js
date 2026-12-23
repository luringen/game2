import {makeCaptain} from "./captains.js";
export const riftPortrait=new Image();
riftPortrait.src="img/ghoststep-face.png";
export const wraithPortrait=new Image();
wraithPortrait.src="img/wraith-face.png";
let wraith;
export function drawWraith(c,f,t,flash){
  if(!wraith)wraith=makeCaptain("wraith",{}).then(fn=>{wraith=fn}).catch(console.warn);
  if(typeof wraith==="function")return wraith(c,f,t,null,flash);
  if(wraithPortrait.naturalWidth)c.drawImage(wraithPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
export const kingPortrait=new Image();
kingPortrait.src="img/king-face.png";
let king,kingReady;
export function loadKing(){
  return kingReady??=makeCaptain("king",{}).then(fn=>king=fn).catch(console.warn);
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
export const emberPortrait=new Image();
emberPortrait.src="img/ember-face.png";
let ember;
export const emberReady=makeCaptain("ember",{}).then(fn=>ember=fn).catch(console.warn);
export function drawEmber(c,f,t,flash){
  if(ember)return ember(c,f,t,null,flash);
  if(emberPortrait.naturalWidth)c.drawImage(emberPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
export const wickPortrait=new Image();
wickPortrait.src="img/wick-face.png";
let wick;
export const wickReady=makeCaptain("wick",{}).then(fn=>wick=fn).catch(console.warn);
export function drawWick(c,f,t,flash){
  if(wick)return wick(c,f,t,null,flash);
  if(wickPortrait.naturalWidth)c.drawImage(wickPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
let render;
export function drawRift(c,f,t,flash){
  if(render)return render(c,f,t,null,flash);
  if(riftPortrait.naturalWidth)c.drawImage(riftPortrait,-33,-48,85,85);
  return {x:0,y:0};
}
export const riftReady=makeCaptain("ghoststep",{}).then(fn=>render=fn).catch(console.warn);

// Match the server's radii and warning clocks in world units.
const tau=2*Math.PI;
const duration={q:.35,e:.5,r:.65};
const clamp=n=>Math.min(1,Math.max(0,n));
function stroke(c,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function halo(c,x,y,r,color,edge="#b8000300"){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,edge);
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function ring(c,r,color,width,end=tau){
  c.beginPath();c.arc(0,0,r,-tau/4,end-tau/4);stroke(c,color,width);
}
// A cut ruby, with one hot edge and a darker face so it reads on bright floors.
function shard(c,x,y,w,h,a,ruby=false){
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.moveTo(0,-h);c.lineTo(w,0);c.lineTo(0,h*.56);c.lineTo(-w,0);c.closePath();
  c.fillStyle=ruby?"#85001c":"#661831";c.fill();stroke(c,ruby?"#ff1641":"#ff693b",.95);
  c.beginPath();c.moveTo(0,-h);c.lineTo(w,0);c.lineTo(-w*.5,h*.22);
  c.fillStyle=ruby?"#ee0035":"#ff4435";c.fill();c.beginPath();c.moveTo(-w,0);c.lineTo(0,-h);
  stroke(c,ruby?"#ffd7e0":"#ffdc96",1.3);c.restore();
}

// Keep the actual edge and remaining wind-up legible under the ornament.
export function riftZone(c,z,mine,elapsed,calm){
  const [,slot,x,y,r,left,a]=z,key=slot.slice(-1),u=clamp(1-(left-elapsed)/duration[key]);
  const big=key==="r",jump=key==="e",bright=mine?"#ffdb98":"#ff846b";
  c.save();c.translate(x,y);
  c.fillStyle=mine?"#aa072724":"#fa26182c";
  ring(c,r,bright,1.8);c.fill();
  ring(c,r-4,"#fe603d69",7);
  ring(c,r-4,bright,3.8,u*tau);
  if(big){
    // Shipbreaker's inner damage tier.
    c.setLineDash([12,6]);ring(c,140,"#ffad79",1.8);c.setLineDash([]);
    ring(c,r-16,"#ed884e99",1.5);
  }
  if(!calm){
    c.globalCompositeOperation="lighter";
    halo(c,0,0,r*(1.25-u*.81),big?"#fb0f297a":"#ff363b56");
    c.rotate(a);
    const n=big?16:jump?4:8;
    for(let i=0;i<n;i++){
      c.rotate(tau/n);
      const d=r*(.91-.63*u),k=big?i%4?8:20:12;
      c.beginPath();c.moveTo(r-k-4,-6);c.lineTo(r-3,0);c.lineTo(r-k-4,6);
      c.lineTo(r-k+2,0);c.closePath();
      c.fillStyle=bright;c.fill();
      if(jump){
        c.beginPath();c.moveTo(d-13,-15);c.lineTo(d,0);c.lineTo(d-13,15);stroke(c,bright,3);
        c.beginPath();c.moveTo(d,0);c.lineTo(r-17,0);stroke(c,"#ff623e9f",1.5);
      }else{
        const phase=(u+.618*i)%1;
        const rad=r*(.14+.7*(1-phase));
        c.beginPath();c.arc(0,0,rad,-.65+phase*1.6,-.26+phase*1.6);
        stroke(c,"#ff383b5f",big?3:2);
        shard(c,rad*Math.cos(-.26+phase*1.6),rad*Math.sin(-.26+phase*1.6),2,7,phase*1.6);
      }
    }
  }
  c.restore();
}

// Sample alternating footfalls by distance so remote interpolation and frame rate
// don't change the spacing. The smoke and red slivers stay on the deck.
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
    c.globalAlpha=.88*(1-u);c.fillStyle="#050109";
    c.beginPath();c.ellipse(-5*u,0,13+7*u,6+3*u,0,0,Math.PI*2);c.fill();
    c.shadowColor="#ff1637";c.shadowBlur=6;
    for(let i=-1;i<=1;i++){
      c.save();c.translate(-12*u-6*Math.abs(i),i*(3+7*u));c.rotate(.77);
      c.fillStyle=i?"#ef1133":"#ff7862";c.fillRect(-2,-2,4,4);c.restore();
    }
    c.restore();
  }
  if(!f.hero?.blood)return;
  c.save();c.translate(x,y-20);c.scale(1,.76);
  const a=calm?0:t*3;
  const aura=c.createRadialGradient(0,0,5,0,0,83);
  aura.addColorStop(0,"#ff1a3599");aura.addColorStop(.52,"#50001799");aura.addColorStop(1,"#07000b00");
  c.fillStyle=aura;c.fillRect(-84,-84,168,168);
  for(let j=0;j<7;j++){
    c.rotate(Math.PI*2/7);const r=50+6*Math.cos(a+j);
    c.beginPath();c.arc(0,0,r,a,a+.66);
    c.strokeStyle="#100310ce";c.lineWidth=11;c.stroke();
    c.strokeStyle="#ff3445cf";c.lineWidth=2;c.stroke();
  }
  c.restore();
}

// World-space ribbons behind the axe. Sample rendered travel, not network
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
      stroke(c,b.rush?"#ff53116b":"#e30b3d87",10*opacity);
      stroke(c,b.rush?"#ffdc92":"#ff746f",2*opacity);
    }
    if(i%3===0)shard(c,b.x,b.y-b.lift+10-55*(1-opacity),2,6,angle+.5);
  }
  c.restore();
}

// Each ruby round trails its own split wake. Keep the primary tails shorter
// than the gap between rounds, even while the facets roll in flight.
export function rubyRound(c,x,y,angle,t,id){
  c.save();
  c.translate(x,y);c.rotate(angle);
  const len=54,width=6, phase=t*19+id*2;
  const wake=c.createLinearGradient(-len,0,6,0);
  wake.addColorStop(0,"#69002200");wake.addColorStop(.5,"#ce001aa8");
  wake.addColorStop(.9,"#ff0033");wake.addColorStop(1,"#ffe4ec");
  c.globalCompositeOperation="lighter";
  halo(c,-4,0,23,"#ff062caa","#a9001100");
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

// A forged, split-edged crescent. The wing tips track the server hit radius.
export function shockBlade(c,x,y,angle,r,t){
  c.save();
  c.translate(x,y);c.rotate(angle);c.scale(r/28,r/28);
  c.save();
  c.globalCompositeOperation="lighter";
  halo(c,-7,0,43,"#ff172a90");
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const u=(t*3.4+i/3)%1;
      const x=-22-94*u, y=sign*(21+9*Math.sin(u*4+i+t*6));
      c.globalAlpha=1-u;
      c.beginPath();c.moveTo(-2,sign*17);
      c.quadraticCurveTo(-47,sign*42,x,y);stroke(c,"#ff334867",3-i*.6);
      shard(c,x,y,1.8,6,1.57+sign*u);
    }
  }
  c.restore();
  const trail=c.createLinearGradient(-68,0,17,0);
  trail.addColorStop(0,"#b8003000");trail.addColorStop(.72,"#f6253899");trail.addColorStop(1,"#ffbc63");
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    c.fillStyle=trail;c.beginPath();c.moveTo(15,0);
    c.quadraticCurveTo(8,21,-24,28);c.lineTo(-64,23);c.lineTo(-17,16);
    c.lineTo(-75,4);c.lineTo(-16,0);c.fill();
    c.beginPath();c.moveTo(20,0);c.quadraticCurveTo(11,22,-24,28);
    c.lineTo(-8,15);c.lineTo(-16,14);c.quadraticCurveTo(-3,12,2,0);
    c.fillStyle="#85233e";c.fill();
    c.lineWidth=2;c.strokeStyle="#ff4b3b";c.stroke();
    c.beginPath();c.moveTo(20,0);c.quadraticCurveTo(11,22,-24,28);
    c.quadraticCurveTo(3,18,11,0);c.fillStyle="#ffe4a9";c.fill();
    c.strokeStyle="#fff6de";c.lineWidth=1.1;c.stroke();
    c.globalCompositeOperation="lighter";
    for(let i=0;i<4;i++){
      const u=(i*.25+t*3)%1;
      c.fillStyle="#ff6a2c";c.fillRect(-14-42*u,4+i*6+Math.sin(7*u+i)*2,7*(1-u),1.6);
    }
    c.restore();
  }
  c.beginPath();c.moveTo(13,0);c.lineTo(0,-8);c.lineTo(-12,0);c.lineTo(0,8);c.closePath();
  c.fillStyle="#ff3532";c.fill();c.strokeStyle="#ffd78d";c.lineWidth=2;c.stroke();
  c.fillStyle="#fff";c.fillRect(-2,-2,5,4);c.restore();
}

// Split the deck along branching seams. Each fork keeps its shape while
// the pressure front expands and the orange core cools.
function splitDeck(c,r,big,count,flight){
  c.save();
  halo(c,0,0,r,"#b61a24ba");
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
    stroke(c,"#140817d9",width*2.7+1);stroke(c,"#bc1329d8",width*1.35+.3);
    stroke(c,"#ff923f",width*.52+.32);stroke(c,"#ffedb07a",.78);
    // Detached chunks rise on the lit edge of the fault.
    for(let j=0;j<3;j++){
      const x=(j+1)*len*.245,h=width*(1.4+Math.sin(j*95+i*2.8));
      const y=.1*len*Math.sin(i*19+j*2.4)-h*2;
      c.beginPath();c.moveTo(x-h*1.4,y);c.lineTo(x-.5*h,y-h);
      c.lineTo(x+h*1.6,y-.74*h);c.lineTo(x+h*.3,y+h*.8);c.closePath();
      c.fillStyle=j%2?"#341327":"#150f22";c.fill();
      c.beginPath();c.moveTo(x-h*1.4,y);c.lineTo(x+h*.3,y+h*.8);
      c.lineTo(x+h*1.6,y-.74*h);stroke(c,"#ed5537",1.3);
    }
  }
  c.restore();
}

// Small tongues of burning cloth are anchored to the swept path on Hellrush.
export function hellfire(c,x,y,u,t,born){
  const n=born*541,h=(21+16*Math.sin(n))*u,lean=8*Math.sin(n*2+t*9);
  c.save();c.translate(x,y);
  c.globalCompositeOperation="lighter";
  halo(c,0,0,24*u,"#ff182853");
  c.beginPath();c.moveTo(-14,1);c.lineTo(1,-5);c.lineTo(13,0);c.lineTo(0,3);
  c.fillStyle="#ff381385";c.fill();
  for(let k=0;k<2;k++){
    const width=k?4:9,reach=k?h*.64:h;
    c.beginPath();c.moveTo(-width,0);
    c.bezierCurveTo(-13,-reach*.54,lean+7,-reach*.54,lean,-reach);
    c.quadraticCurveTo(lean+17,-reach*.45,width,0);
    c.fillStyle=k?"#ffbb51ce":"#e10d2acc";c.fill();
  }
  c.fillStyle="#ffb167";c.fillRect(lean-40*(1-u),-h-34*(1-u),1.9,3);
  c.restore();
}

// A vertical eruption on Q, a torn landing scar on E and two concentric
// fractures on R. Hit flashes are tied to the server's slam, even on a miss.
export function fissure(c,m,age,calm){
  const big=m.slot==="r",rise=m.slot==="q",rush=m.slot==="move";
  const r=rush?59:m.r,u=clamp(age/(big?.58:rush?.28:.49));
  if(u>=1)return;
  const size=r*(1-(1-u)**(rise?5:3)),fade=1-u*u;
  c.save();c.translate(m.x,m.y);c.globalAlpha*=fade;
  c.save();c.rotate(m.a);
  const count=big?22:rise?10:rush?5:14;
  if(!calm&&size>1)splitDeck(c,size,big,count,Math.sin(Math.PI*u));
  c.restore();
  c.globalCompositeOperation="lighter";
  if(!calm){
    halo(c,0,0,r*.8,"#ff1e2954");
    if(u<.5)halo(c,0,0,Math.max(1,r*(1-2*u)),"#ff7c4cbd");
  }
  ring(c,size,"#e7133337",big?21:10);ring(c,size,"#ff573a87",4);ring(c,size,"#ffcca9b9",1.4);
  if(big)ring(c,size*.5,"#ffc989ac",1.5);
  if(!calm){
    // Wind-shorn arcs shear off from the moving pressure front.
    for(let i=0;i<9;i++){
      const a=i*tau/9+u*.88;
      c.beginPath();c.arc(0,0,size*(.95+.035*Math.sin(i*49)),a,a+.47);
      stroke(c,"#ff542d68",3.3);stroke(c,"#ffdb9cba",1);
      const px=size*Math.cos(a),py=size*Math.sin(a);
      halo(c,px,py,22,"#ff372573");
      for(let j=0;j<4;j++){
        const d=size*(.87+.22*Math.sin(i+j*43));
        c.fillStyle=j%2?"#ff9974":"#ffd68a";
        c.fillRect(d*Math.cos(a+j*.14),d*Math.sin(a+j*.14)-u*j*12,2.7,1.5);
      }
    }
    const flight=Math.sin(Math.PI*u);
    for(let i=0;i<count;i++){
      const a=i*tau/count+.22*Math.sin(i*51),d=size*(.78+.17*Math.cos(i*21.8));
      const x=d*Math.cos(a),y=d*Math.sin(a);
      const h=(rise?148:big?94:rush?40:71)*flight*(.72+.28*Math.sin(i*15));
      if(rise){
        const bend=40*Math.sin(i*3+u*5);
        c.beginPath();c.moveTo(x-5,y);c.quadraticCurveTo(x+bend,y-h*.33,x+15,y-h);
        c.quadraticCurveTo(x+bend+10,y-h*.35,x+6,y);
        c.fillStyle="#fc24377c";c.fill();stroke(c,"#ff8b458a",1.6);
        c.beginPath();c.moveTo(x,y);c.lineTo(x+2,y-h*.73);stroke(c,"#ffca84",1.3);
      }
      const k=(i%3+1)*(big?1.9:1.35);
      c.globalCompositeOperation="source-over";
      shard(c,x+(rise?15:0),y-h,k,k*2.6,rise?.17:a+u*6);
      c.globalCompositeOperation="lighter";
      halo(c,x,y-h,13,"#ff542690");
      c.fillStyle="#ffcc76";c.fillRect(x*.8+6,y-h*.69,1.7,4.5);
    }
    if(rise){
      for(const sign of [-1,1]){
        c.beginPath();
        for(let i=0;i<=24;i++){
          const a=u*6+i*.135,v=i/24;
          c.lineTo(sign*size*(.6+.26*v)*Math.cos(a),size*.43*Math.sin(a)-v*flight*117);
        }
        stroke(c,"#ff10294a",16);stroke(c,"#ff542eae",5);stroke(c,"#ffce98",1.8);
      }
    }
  }
  c.restore();
}
