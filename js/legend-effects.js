import {legends} from "./legends.js";
import {sfx} from "./audio.js";

const tau=Math.PI*2;
const clamp=t=>Math.max(0,Math.min(1,t));
const white="#ffffef";
function stroke(c,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function halo(c,x,y,r,color){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}
function lens(c,x,y,w,h,angle,color){
  c.save();c.translate(x,y);c.rotate(angle);
  c.beginPath();c.moveTo(-w,0);c.lineTo(0,h);c.lineTo(w,0);c.lineTo(0,-h);c.closePath();
  c.fillStyle=color;c.fill();c.restore();
}
function arc(c,r,start,len,color,w){
  c.beginPath();c.arc(0,0,r,start,start+len);stroke(c,color,w);
}
// A fan of staggered tapered strokes. The narrow, bright core travels with the blade.
function cut(c,r,angle,progress,p){
  c.save();c.rotate(angle);
  const x=(progress-.5)*r*.9;
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(x-.36*r,-r);
    c.quadraticCurveTo(x+.58*r,0,x-.33*r,r);
    c.quadraticCurveTo(x+(.58-[.26,.12,.04][i])*r,0,x-.36*r,-r);
    c.fillStyle=[p.accent+"55",p.accent,white][i];c.fill();
  }
  c.restore();
}
function lightning(c,r,seed,p){
  c.beginPath();c.moveTo(0,0);
  const steps=24,amp=Math.min(19,Math.abs(r)*.079);
  for(let j=1;j<=steps;j++){
    const u=j/steps,x=r*u;
    const y=(Math.sin(j*21.73+seed*3.1)*.52+Math.sin(j*5.31+seed)*.88)*amp*Math.sin(u*Math.PI);
    c.lineTo(x,y);
    if(j===9||j===17){
      const offset=amp*Math.sin(seed+5*j);
      c.lineTo(x+r*.039,y+offset*1.35);c.lineTo(x+r*.11,y+offset*1.9);c.moveTo(x,y);
    }
  }
  stroke(c,p.accent+"30",12);stroke(c,p.rim+"92",3.4);stroke(c,white,1.25);
}
export function legendBolt(c,{x,y,a,r,key},t,calm){
  const p=legends[key],size=Math.max(r,11);
  c.save();c.translate(x,y);c.rotate(a);c.globalCompositeOperation="lighter";
  const length=size*5.7;
  const fire=c.createLinearGradient(-length,0,0,0);
  fire.addColorStop(0,p.accent+"00");fire.addColorStop(.79,p.accent+"ad");fire.addColorStop(1,white);
  c.fillStyle=fire;c.beginPath();c.moveTo(-length,0);c.lineTo(0,-size*.57);c.lineTo(size,0);
  c.lineTo(0,size*.57);c.fill();
  halo(c,0,0,2.4*size,p.accent+"bf");
  if(key==="samurai")cut(c,size*1.6,0,.62,p);
  if(key==="kalestra"){
    arc(c,size*.93,0,tau,p.rim,1.8);
    arc(c,size*1.3,t*7,4.4,p.accent,2);
  }
  if(key==="drake")lightning(c,-length,Math.floor(t*28),p);
  if(key==="aelthira")lens(c,0,0,size*1.45,3,Math.PI/2,p.rim);
  lens(c,0,0,size*1.28,size*.39,0,white);
  if(!calm)for(let i=0;i<7;i++){
    const u=(t*4+i*.29)%1;
    lens(c,-length*u,Math.sin(i*7.4)*size*(1+u),5*(1-u),1.4,0,p.rim);
  }
  c.restore();
}
export function beginLegend(g,f,m){
  if(!legends[m.look])return;
  if(f){f.legendSlot=m.slot;f.legendAt=g.time}
  const list=g.legendSpells??=[];
  if(list.length>=48)list.shift();
  list.push({...m,start:g.time,life:m.delay+(m.count-1)*m.gap+.4,actor:f});
  if(!f?.isPlayer)return;
  const big=m.slot==="r",rush=m.slot==="move";
  if(m.look==="samurai"){
    sfx.brush(.24,3200,210,.17);
    for(let i=0;i<m.count;i++)sfx.brush(.17,840,3480,.13,m.delay+i*m.gap);
  }else if(m.look==="kalestra"){
    sfx.brush(big?1.8:.5,137,1420,.14);sfx.thump(175,51,.36,.19);
  }else if(m.look==="drake"){
    sfx.thump(136,31,big?.87:.42,.24);
    for(let i=0;i<m.count;i++)sfx.brush(.31,1700,126,.13,m.delay+i*m.gap);
  }else{
    sfx.brush(.39,430,3300,.11);sfx.pulse(892,.32,.052);
    sfx.brush(.32,2360,520,.08,m.delay);
  }
  if(!rush)sfx.thump(big?181:112,46,.24,big?.24:.12,m.delay);
}

function seal(c,m,x,y,r,u,age,p,calm,index){
  const charge=clamp(1+u/m.delay),burst=clamp(u/.4),fade=1-burst;
  c.save();c.translate(x,y);
  c.globalAlpha*=fade;
  c.fillStyle=p.accent+"18";c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  arc(c,r,0,tau,p.accent+"c0",2.4);
  arc(c,r*.95,-1.57,tau*charge,p.rim,2);
  halo(c,0,0,r*(.42+.7*charge),p.accent+(u<0?"55":"ae"));
  const ice=m.look==="aelthira",blood=m.look==="kalestra";
  const count=ice?6:blood?8:4;
  for(let i=0;i<count;i++){
    const a=i*tau/count+(calm?0:age*(blood?1.6:-.58));
    c.save();c.rotate(a);
    arc(c,r*.81,.05,tau/count-.12,p.accent+"ac",3);
    lens(c,r*.91,0,11,5,0,p.rim);
    if(ice){
      lens(c,r*.48,0,r*.34,3,0,p.rim+"a0");
      for(const sign of [-1,1])lens(c,r*.56,sign*10,14,2,sign*.77,p.rim);
    }else if(blood){
      const orbit=r*(1-.82*charge);
      c.beginPath();c.moveTo(r*.82,0);c.quadraticCurveTo(orbit,-r*.55,orbit,0);
      stroke(c,p.accent+"cc",2.6);
      if(!calm)lens(c,orbit,0,11,5,age*4,p.rim);
    }
    c.restore();
  }
  if(ice&&u<0){
    const y=-330*(1-charge*charge);
    lens(c,0,y,52,10,Math.PI/2,white);halo(c,0,y,42,p.rim+"de");
  }
  if(u>=0){
    arc(c,r*(.21+.79*Math.sqrt(burst)),0,tau,p.rim+"af",8*fade+.5);
    if(m.look==="samurai")cut(c,r*1.18,m.a+index*2.15,burst,p);
    if(m.look==="drake")for(let i=0;i<7;i++){
      c.rotate(tau/7);lightning(c,r*(.6+.4*burst),Math.floor(age*21),p);
    }
    if(!calm)for(let i=0;i<18;i++){
      const a=i*2.4,d=r*(.22+.73*burst)*(.77+.21*Math.sin(i*47));
      const h=Math.sin(Math.PI*burst)*(38+30*Math.cos(8*i));
      lens(c,d*Math.cos(a),d*Math.sin(a)-h,ice?14:7,3,ice?1.54+.33*Math.sin(i):a,p.rim);
    }
  }
  c.restore();
}
function lane(c,m,u,age,p,calm){
  c.save();c.translate(m.x,m.y);c.rotate(m.a);
  const width=m.radius,L=m.reach;
  const fade=1-clamp(u/.4),charge=clamp(1+u/m.delay);
  c.globalAlpha*=fade;
  if(m.shape==="line"){
    c.beginPath();c.roundRect(-width,-width,L+width*2,width*2,width);
    c.fillStyle=p.accent+"22";c.fill();stroke(c,p.rim+"a0",1.7);
    lens(c,L/2,0,L*.53,5+charge*6,0,p.accent+"be");
    lens(c,L/2,0,L*.54,charge*4,0,white);
    for(let i=0;i<11;i++){
      const x=L*(i+.5)/11;
      if(u>=0&&m.look==="aelthira")lens(c,x,0,width*(.4+.5*fade),7,1.14,p.rim);
      else if(charge>i/11){
        c.save();c.translate(x,0);cut(c,width*.7,0,charge,p);c.restore();
      }
    }
  }else{
    c.beginPath();c.moveTo(0,0);c.arc(0,0,L,-width,width);c.closePath();
    c.fillStyle=p.accent+"1e";c.fill();stroke(c,p.rim+"8d",2);
    const n=calm?2:5;
    for(let i=0;i<n;i++){
      c.save();c.rotate(width*((2*i+1)/n-1));
      if(u>=0&&m.shape==="cone"){
        c.translate(L*(.68+.19*(1-fade)),0);
        cut(c,L*.24,0,1-fade,p);
      }else if(u>=0)lightning(c,L*(.84+.15*Math.sin(i*14+age*9)),i+Math.floor(age*19),p);
      else lens(c,L*charge*.5,0,L*charge*.49,4,0,p.accent+"8d");
      c.restore();
    }
    if(m.shape==="cone"&&u>=0)arc(c,L*(.45+.53*(1-fade)), -width,width*2,p.rim,9*fade+.3);
  }
  c.restore();
}

export function legendFields(c,g,view,visible){
  const list=g.legendSpells;
  if(!list?.length)return;
  for(let n=list.length-1;n>=0;n--){
    const m=list[n],age=g.time-m.start,p=legends[m.look],f=m.actor;
    if(age<0||age>=m.life||g.port?.locked||f?.down||f?.respawn){list.splice(n,1);continue}
    const moving=m.shape==="breath"&&f;
    if(!visible(view,moving?f.x:m.x,moving?f.y:m.y,m.reach+260))continue;
    const t=g.calm?0:age;
    c.save();c.globalCompositeOperation="lighter";
    if(m.shape==="dash"&&f){
      const dx=f.x-m.x,dy=f.y-m.y,d=Math.hypot(dx,dy);
      c.translate(m.x,m.y);c.rotate(Math.atan2(dy,dx));
      c.globalAlpha*=1-age/m.life;
      lens(c,d*.5,0,d*.5,18,0,p.accent+"9b");lens(c,d*.5,0,d*.5,3,0,p.rim);
      if(!g.calm)for(let i=0;i<21;i++){
        const w=i/21;
        lens(c,d*w,Math.sin(i*17)*33,11,2,t*3+i,p.rim);
      }
    }else for(let i=0;i<m.count;i++){
      const u=age-m.delay-m.gap*i;
      if(u< -m.delay||u>=.4)continue;
      if(m.shape==="cone"||m.shape==="line"||moving){
        if(moving){m.x=f.x;m.y=f.y}
        lane(c,m,u,t,p,g.calm);
      }else{
        const shift=m.shape==="stars"?Math.max(-m.reach,(i-1)*110):0;
        const r=m.radius+(m.shape==="maelstrom"?i*14:0);
        seal(c,m,m.x+shift*Math.cos(m.a),m.y+shift*Math.sin(m.a),r,u,t,p,g.calm,i);
      }
    }
    c.restore();
  }
}
