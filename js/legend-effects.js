import {legends} from "./legends.js";
import {drawEffects} from "./spell-vfx.js";
import {geyser,splash,surf} from "./water-magic.js";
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
const foam="#b4fff7";
function arrow(c,len,p){
  c.beginPath();c.moveTo(-len,0);c.lineTo(0,0);
  stroke(c,p.accent,5);stroke(c,white,1.6);
  for(const sign of [-1,1]){
    lens(c,-5,sign*4,15,3,-sign*.49,p.rim);
    lens(c,-len,sign*3,9,2,sign*.40,p.accent);
  }
  lens(c,0,0,15,4,0,white);
}

function waterField(c,m,age,calm,batch,enemy){
  const t=calm?0:age,r=m.radius;
  if(m.shape==="dash"){
    const f=m.actor;
    if(f){
      c.save();c.globalAlpha*=1-clamp((age-m.delay)/.38);
      surf(c,f.x,f.y,m.a,t,calm);c.restore();
      if(age<.59)batch.push({element:"breaker",age,x:f.x,y:f.y,a:0,half:m.a,r:73,extent:122,seed:1.7});
      if(!calm)splash(c,m.x,m.y,age,calm);
    }
    return;
  }
  if(m.shape==="line"){
    const u=age-m.delay,p=clamp(1+u/m.delay);
    c.save();c.translate(m.x,m.y);c.rotate(m.a);
    c.globalAlpha*=1-clamp(u/.45);
    c.beginPath();c.roundRect(-r,-r,m.reach+2*r,r*2,r);
    c.fillStyle="#04349152";c.fill();stroke(c,enemy?"#ff8765":"#62fffe",2);
    c.clip();
    for(let i=0;i<6;i++){
      const side=i%2?1:-1;
      const path=(i/6+1)*Math.PI;
      c.beginPath();
      for(let j=0;j<=32;j++){
        const x=m.reach*j/32;
        c.lineTo(x,side*r*(.39+.29*Math.sin(path+9*j/32-13*t))*(.5+p*.5));
      }
      stroke(c,i%3?"#16f3ffb3":"#8aeaff84",12-i);stroke(c,"#ddffffd5",1.7);
    }
    if(u>=0)for(let j=0;j<12;j++){
      const sign=j%2?1:-1,x=m.reach*j/11;
      const progress=clamp((u+.055-.008*j)/.39);
      const h=(.3+.7*Math.sin(progress*Math.PI))*r*(.7+.3*Math.cos(j*11));
      const y=sign*(11+7*Math.cos(j*5));
      c.save();c.translate(x,y);c.rotate(-.43+sign*.16);
      halo(c,0,0,h*.97,"#16efffbe");
      lens(c,0,0,h*.32,h,-.07,"#126bdcb0");
      lens(c,0,0,h*.22,h,-.07,"#32d3fa");
      lens(c,0,0,h*.074,h,-.07,"#efffff");
      if(!calm)for(let i=0;i<5;i++){
        const d=(i+1)*progress*6;
        lens(c,d*Math.cos(i*2.35),h*Math.sin(i*2.35),1.6,4,.32,"#b6fff7");
      }
      c.restore();
    }
    c.restore();return;
  }
  const waves=m.shape==="stars";
  for(let i=0;i<m.count;i++){
    const u=age-m.delay-m.gap*i;
    if(u< -m.delay||u>=.59)continue;
    const d=waves?Math.max(-m.reach,(i-1)*110):0;
    const x=m.x+d*Math.cos(m.a),y=m.y+d*Math.sin(m.a);
    if(u<0)geyser(c,x,y,r,u/m.delay,t,enemy,calm);
    else{
      batch.push({element:waves?"breaker":"geyser",age:u,x,y,a:0,half:m.a,r,extent:r*1.67,seed:1.75*i});
      c.save();c.globalAlpha*=1-u/.59;c.translate(x,y);
      arc(c,r*(.31+.69*Math.sqrt(u/.59)),0,tau,foam,2.4);
      if(waves){
        // Keep the entire footprint readable even when the crest is edge on.
        c.rotate(m.a);
        const travel=r*(u/.59-.38);
        const wake=c.createLinearGradient(travel-.72*r,0,travel+.17*r,0);
        wake.addColorStop(0,"#06388700");wake.addColorStop(.8,"#067ec4a5");
        wake.addColorStop(.96,"#53f5ffbc");wake.addColorStop(1,"#75ffff00");
        c.fillStyle=wake;
        c.beginPath();c.arc(0,0,r,0,tau);c.clip();c.fill();
        for(const side of [-1,1]){
          c.beginPath();
          c.moveTo(travel+.1*r,0);
          c.bezierCurveTo(travel+.16*r,side*r*.35,travel-.26*r,side*r*.75,travel-.65*r,side*r*.88);
          stroke(c,"#a4fff7ae",2);
        }
      }else splash(c,0,-r*Math.sin(Math.PI*u/.59),u,calm);
      c.restore();
    }
  }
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
  if(key==="lyra"){
    lens(c,0,0,size*1.35,size*.66,0,"#ffbe53");
    lens(c,0,0,size*.9,size*.46,0,"#5bf9e8");
    for(const s of [-1,1])lens(c,-size*1.85,s*size*.68,size*1.23,1.8,s*.14,p.rim);
  }
  if(key==="shadowgem")arrow(c,length,p);
  if(key==="runeshell")for(let j=0;j<5;j++)lens(c,-j*7,Math.sin(j*4)*9,11,6,t*6+j,p.rim);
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
  const water=m.look==="siren";
  if(!water&&!legends[m.look])return;
  if(water&&f){
    const stamp={q:"fallAt",e:"galeAt",r:"beamAt",move:"surfAt"}[m.slot];
    f[stamp]=g.time;
  }
  if(f){
    f.legendSlot=m.slot;f.legendAt=g.time;
    if(m.look==="shadowgem"&&m.slot==="move")f.rangerRoll={at:g.time,a:m.a,duration:m.delay};
  }
  const list=g.legendSpells??=[];
  if(list.length>=48)list.shift();
  list.push({...m,start:g.time,life:m.delay+(m.count-1)*m.gap+(water?.59:.4),actor:f});
  if(!f?.isPlayer)return;
  const big=m.slot==="r",rush=m.slot==="move";
  if(water){
    sfx.playEffect("siren-"+m.slot,rush?.85:big?.72:.58);
    if(!rush)sfx.brush(m.delay,210,1290,.08);
    if(big)for(let i=0;i<m.count;i++)sfx.thump(158,52,.28,.16,m.delay+i*m.gap);
    return;
  }
  if(m.look==="lyra"){
    sfx.brush(rush?.22:.34,rush?2450:470,rush?180:2290,.11);
    for(let i=0;i<m.count;i++){
      const when=m.delay+i*m.gap;
      sfx.thump(big?170:315,big?45:94,big?.34:.17,big?.16:.09,when);
      if(!rush)sfx.brush(.23,3100,560,.07,when);
    }
  }else if(m.look==="runeshell"){
    for(let i=0;i<m.count;i++)sfx.thump(109,34,.39,.2,m.delay+i*m.gap);
    sfx.brush(rush?.46:.26,1090,120,.16);
  }else if(m.look==="shadowgem"){
    sfx.pulse(510,.19,.05);sfx.brush(.27,3210,370,.10);
    for(let i=0;i<m.count;i++)sfx.brush(.22,2380,280,.13,m.delay+i*m.gap);
  }else if(m.look==="samurai"){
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
  if(m.look==="lyra"){
    c.save();
    if(m.slot==="e"){
      // Two converging chains around the jade stone. Their outer circle
      // remains fixed on the actual stun radius until the seal breaks.
      const rise=(1-burst)*charge;
      c.translate(0,-38*rise);
      for(const sign of [-1,1]){
        for(let j=0;j<13;j++){
          const x=j/6-1;
          const h=sign*rise*52*x+20*x*x;
          const y=h+(1-charge)*26*sign;
          c.beginPath();c.ellipse(x*r*.72,y,11,j%2?3:6,.46*sign+.26*x,0,tau);
          stroke(c,j%2?"#ff962c":p.rim,2.4);
        }
      }
      // Keep the crystal's jade core opaque within the additive field.
      c.globalCompositeOperation="source-over";
      lens(c,0,0,21,34,0,p.rim);
      lens(c,0,0,17,29,0,"#049d92");
      lens(c,-3,-5,7,18,.24,"#a0fff0");
    }else{
      const k=burst**.5,orbit=r*(.21+.79*k);
      c.rotate(index*.38+(calm?0:age*.57));
      for(let j=0;j<12;j++){
        c.rotate(tau/12);
        lens(c,r*.8,0,r*.17,6,0,"#ff6c36aa");
        lens(c,orbit*.75,0,orbit*.24,4*fade,0,p.rim+"cb");
        arc(c,orbit*.83,.04,.39,"#ff6523a3",3.5);
      }
    }
    c.restore();
  }
  if(m.look==="shadowgem"&&m.slot==="r"&&!calm){
    // A volley converges on the same ground circle as its damage tick.
    for(let j=0;j<7;j++){
      const a=j*2.4+index,d=r*Math.sqrt((j+.2)/7)*.78;
      const h=185*clamp((-u+j*.008)/.28);
      c.save();c.translate(d*Math.cos(a)+h*.44,d*Math.sin(a)-h);
      c.rotate(1.99);arrow(c,35,p);c.restore();
    }
  }
  if(m.look==="runeshell"||m.look==="shadowgem"&&m.slot==="e"){
    const rise=charge*(1-burst);
    for(let j=0;j<7;j++){
      const a=j*tau/7,x=r*.74*Math.cos(a),y=r*.74*Math.sin(a);
      const h=rise*(49+25*Math.cos(j*2.1));
      lens(c,x,y-h*.6,14,h*.78,a*.08,"#091d33");
      lens(c,x+3,y-h*.6,10,h*.65,a*.08,p.accent+"cb");
      lens(c,x+3,y-h*.97,4,h*.3,a*.08,p.rim);
    }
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
    if(m.look==="lyra"){
      c.save();c.translate(L*charge,0);c.scale(1,.72);
      c.rotate(calm?0:age*12);
      const r=width*.81;
      arc(c,r,0,tau,"#ee5d2f",7);arc(c,r*.85,0,tau,p.rim,2);
      for(let i=0;i<8;i++){
        c.rotate(tau/8);lens(c,r*.79,0,r*.39,4,.57,p.rim);
      }
      halo(c,0,0,r,p.accent);lens(c,0,0,r*.35,r*.35,0,white);
      c.restore();
    }else for(let i=0;i<11;i++){
      const x=L*(i+.5)/11;
      if(m.look==="shadowgem"){
        if(i<3){
          c.save();c.translate(L*charge, (i-1)*width*.59);arrow(c,Math.min(L*charge,158),p);c.restore();
        }
      }else if(u>=0&&m.look==="aelthira")lens(c,x,0,width*(.4+.5*fade),7,1.14,p.rim);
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
  const water=[];
  for(let n=list.length-1;n>=0;n--){
    const m=list[n],age=g.time-m.start,p=legends[m.look],f=m.actor;
    if(age<0||age>=m.life||g.port?.locked||f?.down||f?.respawn){list.splice(n,1);continue}
    const moving=(m.shape==="breath"||m.shape==="quake")&&f;
    if(!visible(view,moving?f.x:m.x,moving?f.y:m.y,m.reach+260))continue;
    if(m.look==="siren"){
      waterField(c,m,age,g.calm,water,!f?.isPlayer);
      continue;
    }
    const t=g.calm?0:age;
    c.save();c.globalCompositeOperation="lighter";
    if(m.shape==="dash"&&f){
      const dx=f.x-m.x,dy=f.y-m.y,d=Math.hypot(dx,dy);
      c.translate(m.x,m.y);c.rotate(Math.atan2(dy,dx));
      c.globalAlpha*=1-age/m.life;
      if(m.look==="lyra")for(const sign of [-1,1]){
        c.beginPath();c.moveTo(0,0);
        c.bezierCurveTo(.36*d,sign*67,.69*d,-sign*54,d,0);
        stroke(c,sign>0?"#fa4841":"#ffe67b",5);
      }
      lens(c,d*.5,0,d*.5,18,0,p.accent+"9b");lens(c,d*.5,0,d*.5,3,0,p.rim);
      if(!g.calm)for(let i=0;i<21;i++){
        const w=i/21;
        lens(c,d*w,Math.sin(i*17)*33,11,2,t*3+i,p.rim);
      }
    }else for(let i=0;i<m.count;i++){
      const u=age-m.delay-m.gap*i;
      if(u< -m.delay||u>=.4)continue;
      if(m.shape==="cone"||m.shape==="line"||m.shape==="breath"){
        if(moving){m.x=f.x;m.y=f.y}
        lane(c,m,u,t,p,g.calm);
      }else{
        const shift=m.shape==="stars"?Math.max(-m.reach,(i-1)*110):0;
        const r=m.radius+(m.shape==="maelstrom"?i*14:0);
        seal(c,m,moving?f.x:m.x+shift*Math.cos(m.a),moving?f.y:m.y+shift*Math.sin(m.a),r,u,t,p,g.calm,i);
      }
    }
    c.restore();
  }
  if(water.length&&!drawEffects(c,water,g)){
    for(const fx of water)geyser(c,fx.x,fx.y,fx.r,fx.age,fx.age,false,g.calm);
  }
}
