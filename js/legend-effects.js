import {legends} from "./legends.js";
import {combat} from "./combat-rules.js";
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
    if(f&&f.surfAt===m.start){
      const end=Math.min(m.delay,(f.surfStop??Infinity)-m.start);
      c.save();c.globalAlpha*=1-clamp((age-end)/.22);
      surf(c,f.x,f.y,m.a,t,calm);c.restore();
      if(age<end+.01)batch.push({element:"breaker",age,x:f.x,y:f.y,a:0,half:m.a,r:73,extent:122,seed:1.7});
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
  if(key==="shadowgem")arrow(c,length,p);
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
    if(m.slot==="move"){f.surfAim=m.a;f.surfStop=null}
  }
  if(f){
    f.legendSlot=m.slot;f.legendAt=g.time;
    if(m.slot==="move")f.legendBrake=null;
    if(m.look==="shadowgem"&&m.slot==="move"){
      f.rangerRoll={at:g.time,a:m.a,x:m.x,y:m.y,duration:m.delay,roll:combat.eclipseStep.roll};
    }
  }
  const list=g.legendSpells??=[];
  if(list.length>=48)list.shift();
  const tail=water?.59:m.shape==="dash"?.14:.4;
  list.push({...m,start:g.time,life:m.delay+(m.count-1)*m.gap+tail,actor:f});
  if(!f?.isPlayer)return;
  const big=m.slot==="r",rush=m.slot==="move";
  if(water){
    sfx.playEffect("siren-"+m.slot,rush?.85:big?.72:.58);
    if(!rush)sfx.brush(m.delay,210,1290,.08);
    if(big)for(let i=0;i<m.count;i++)sfx.thump(158,52,.28,.16,m.delay+i*m.gap);
    return;
  }
  if(m.look!=="shadowgem")return;
  if(rush)return sfx.playEffect("shadowgem-roll",.78);
  if(m.slot==="q")return sfx.playEffect("shadowgem-starflight",.85);
  if(m.slot==="e"){
    sfx.playEffect("shadowgem-snare",.7);
    sfx.playEffect("shadowgem-bind",.8,{delay:m.delay});
  }else if(big){
    sfx.playEffect("shadowgem-meteor-rain",.82);
    // Schedule on the audio clock using the same beats as the server strikes.
    for(let i=0;i<m.count;i++){
      const last=i===m.count-1;
      sfx.playEffect("shadowgem-meteor",last?.83:.64,{
        delay:m.delay+i*m.gap,rate:last?.84:1.1-.06*i
      });
    }
  }
}

function seal(c,m,x,y,r,u,age,p,calm,index){
  const charge=clamp(1+u/m.delay),burst=clamp(u/.4),fade=1-burst;
  c.save();c.translate(x,y);
  c.globalAlpha*=fade;
  c.fillStyle=p.accent+"18";c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  arc(c,r,0,tau,p.accent+"c0",2.4);
  arc(c,r*.95,-1.57,tau*charge,p.rim,2);
  halo(c,0,0,r*(.42+.7*charge),p.accent+(u<0?"55":"ae"));
  const count=4;
  for(let i=0;i<count;i++){
    const a=i*tau/count+(calm?0:age*-.58);
    c.save();c.rotate(a);
    arc(c,r*.81,.05,tau/count-.12,p.accent+"ac",3);
    lens(c,r*.91,0,11,5,0,p.rim);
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
  if(m.look==="shadowgem"&&m.slot==="e"){
    const rise=charge*(1-burst);
    for(let j=0;j<7;j++){
      const a=j*tau/7,x=r*.74*Math.cos(a),y=r*.74*Math.sin(a);
      const h=rise*(49+25*Math.cos(j*2.1));
      lens(c,x,y-h*.6,14,h*.78,a*.08,"#091d33");
      lens(c,x+3,y-h*.6,10,h*.65,a*.08,p.accent+"cb");
      lens(c,x+3,y-h*.97,4,h*.3,a*.08,p.rim);
    }
  }
  if(u>=0){
    arc(c,r*(.21+.79*Math.sqrt(burst)),0,tau,p.rim+"af",8*fade+.5);
    if(!calm)for(let i=0;i<18;i++){
      const a=i*2.4,d=r*(.22+.73*burst)*(.77+.21*Math.sin(i*47));
      const h=Math.sin(Math.PI*burst)*(38+30*Math.cos(8*i));
      lens(c,d*Math.cos(a),d*Math.sin(a)-h,7,3,a,p.rim);
    }
  }
  c.restore();
}
function lane(c,m,u,p){
  c.save();c.translate(m.x,m.y);c.rotate(m.a);
  const width=m.radius,L=m.reach;
  const fade=1-clamp(u/.4),charge=clamp(1+u/m.delay);
  c.globalAlpha*=fade;
  c.beginPath();c.roundRect(-width,-width,L+width*2,width*2,width);
  c.fillStyle=p.accent+"22";c.fill();stroke(c,p.rim+"a0",1.7);
  lens(c,L/2,0,L*.53,5+charge*6,0,p.accent+"be");
  lens(c,L/2,0,L*.54,charge*4,0,white);
  for(let i=0;i<3;i++){
    c.save();c.translate(L*charge, (i-1)*width*.59);arrow(c,Math.min(L*charge,158),p);c.restore();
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
    if(!visible(view,m.x,m.y,m.reach+260))continue;
    if(m.look==="siren"){
      waterField(c,m,age,g.calm,water,!f?.isPlayer);
      continue;
    }
    const t=g.calm?0:age;
    c.save();c.globalCompositeOperation="lighter";
    if(m.shape==="dash"&&f){
      // Pin the wake to the cast ray. Turning after braking cannot drag it.
      const step=f.rangerRoll;
      if(!step?.roll||step.at!==m.start||step.stop!=null)m.life=Math.min(m.life,age+.12);
      else if(age<=m.delay){
        const along=(f.x-m.x)*Math.cos(m.a)+(f.y-m.y)*Math.sin(m.a);
        m.distance=Math.max(m.distance||0,Math.min(m.reach,along));
      }
      const d=m.distance||0,burst=clamp((age-combat.eclipseStep.roll+.03)/.1);
      const length=Math.min(d,62+burst*145);
      c.translate(m.x,m.y);c.rotate(m.a);c.translate(d,0);
      c.globalAlpha*=clamp((m.life-age)/.14)*(.31+.69*burst);
      if(length>1){
        const streak=c.createLinearGradient(-length,0,0,0);
        streak.addColorStop(0,p.accent+"00");
        streak.addColorStop(.55,p.accent+"8a");
        streak.addColorStop(1,p.rim+"00");
        c.beginPath();c.moveTo(-length,0);c.lineTo(0,0);
        stroke(c,streak,2.6);
        c.globalAlpha*=.74;
        for(const sign of [-1,1]){
          const bend=sign*(6+10*burst);
          c.beginPath();c.moveTo(-length,-bend*.5);
          c.bezierCurveTo(-length*.62,bend,-length*.2,bend,0,0);
          stroke(c,streak,4);
        }
      }
      if(!g.calm)for(let i=0;i<12;i++){
        const w=(i/12+t*1.6)%1;
        lens(c,-length*w,Math.sin(i*17)*(9+w*22),(.8+burst*14)*(1-w),1.6,0,p.rim);
      }
    }else for(let i=0;i<m.count;i++){
      const u=age-m.delay-m.gap*i;
      if(u< -m.delay||u>=.4)continue;
      if(m.shape==="line")lane(c,m,u,p);
      else seal(c,m,m.x,m.y,m.radius,u,t,p,g.calm,i);
    }
    c.restore();
  }
  if(water.length&&!drawEffects(c,water,g)){
    for(const fx of water)geyser(c,fx.x,fx.y,fx.r,fx.age,fx.age,false,g.calm);
  }
}
