import {direction} from "./crew.js";
import {deckSky} from "./voyage.js";
// Composited 2.5D lighting. Sprites are cached and shared by every room.
const blooms=new Map();
function pool(c,x,y,r,color,alpha){
  if(!(alpha>0))return;
  let sprite=blooms.get(color);
  if(!sprite){
    sprite=document.createElement("canvas");sprite.width=sprite.height=192;
    const b=sprite.getContext("2d"),grad=b.createRadialGradient(96,96,0,96,96,96);
    grad.addColorStop(0,color);grad.addColorStop(.38,color+"83");grad.addColorStop(1,color+"00");
    b.fillStyle=grad;b.fillRect(0,0,192,192);blooms.set(color,sprite);
  }
  c.globalAlpha=Math.min(1,alpha);c.drawImage(sprite,x-r,y-r,r*2,r*2);
}
const fire="#ff9e38",ice="#43ecff",blood="#ff2946";
const tone={sniper:"#ad80ff",arc:ice,fire,blade:"#a74aff",golden:"#ffd64a",ak:"#ffbb53"};
export function lightDeck(c,g,left,top,w,h){
  const t=g.calm?0:g.time,q=g.detail,night=g.chase,hub=g.place==="hub",mid=g.room.width/2;
  const drift=Math.sin(t*.21);
  const visible=(x,y,r)=>x+r>left&&y+r>top&&x-r<left+w&&y-r<top+h;
  c.save();
  c.beginPath();c.rect(g.bank,0,g.room.width-2*g.bank,g.room.height);c.clip();
  const phase=g.sky;
  const strength=phase?.strength??0;
  {
    const sky=c.createLinearGradient(0,0,0,g.room.height);
    sky.addColorStop(0,night?"#12083073":hub?"#ff8e3630":"#ffe1a134");
    sky.addColorStop(.55,night?"#30123833":"#ffd89108");
    sky.addColorStop(1,night?"#050f3066":"#07204a41");
    c.fillStyle=sky;c.fillRect(left,top,w,h);
  }
  if(phase)deckSky(c,g,left,top,w,h,pool);
  // Project down-sun silhouettes and contact shadows outside actual cover.
  for(const b of g.blocks){
    if(!visible(b.x,b.y,Math.max(b.w,b.h)+44)||b.w>470||b.h>470)continue;
    const z=Math.min(28,Math.min(b.w,b.h)*.7);
    c.save();c.beginPath();c.rect(b.x-40,b.y-40,b.w+80,b.h+80);c.rect(b.x,b.y,b.w,b.h);c.clip("evenodd");
    c.fillStyle="#09082144";
    for(let i=1;i<=3;i++){
      c.globalAlpha=.88/i;
      c.fillRect(b.x-i*2,b.y-i*2,b.w+i*4,b.h+i*4);
    }
    c.globalAlpha=.74;
    c.translate(b.x+z*(.52+.22*drift),b.y+z*(.75+strength*((phase?.pulse??.5)-.5)*.35));c.fillRect(0,0,b.w,b.h);
    c.restore();
  }
  if(phase){
    c.globalAlpha=strength*(.38+phase.flash*.5);
    c.fillStyle=phase.light;
    for(const b of g.blocks){
      if(!visible(b.x,b.y,Math.max(b.w,b.h)+10))continue;
      c.fillRect(b.x,b.y,b.w,2);
      c.fillRect(b.x,b.y,1.5,b.h);
    }
    c.globalAlpha=1;
  }
  c.globalCompositeOperation="screen";
  for(const f of g.fighters){
    if(f.respawn>0)continue;
    const x=f.x,y=f.y;
    if(f.monster)pool(c,x,y,265,blood,.43+.09*Math.sin(t*5));
    if(f.wall||f.dodgeT||f.active||f.grapple)pool(c,x,y,104,f.gold?fire:ice,.28);
    if(f.hitFlash)pool(c,x,y,95,blood,.35);
    if(f.recoil>0){
      const a=f.angle,kind=f.slots?.[f.slot]?.kind;
      pool(c,x+Math.cos(a)*53,y+Math.sin(a)*53,kind==="sniper"?165:102,tone[kind]||fire,g.calm?.1:f.recoil*.09);
    }
  }
  for(const b of g.blasts){
    const u=1-b.life/b.max;
    pool(c,b.x,b.y,1.8*b.r,fire,(g.calm?.24:1)*(1-u));
    if(q&&!g.calm){
      c.save();c.globalCompositeOperation="source-over";
      for(let j=0;j<q*4;j++){
        const a=j*2.4,r=b.r*(.28+u*.44);
        const x=b.x+Math.sin(a)*r,y=b.y+Math.cos(a)*r-36*u;
        pool(c,x,y,18+u*43,"#392338",.44*Math.sin(Math.PI*u));
        pool(c,x,y,9,fire,1-u);
      }
      c.restore();
    }
  }
  if(q)for(const b of g.bullets)if(visible(b.x,b.y,55))pool(c,b.x,b.y,43,tone[b.weapon]||fire,.22);
  if(!hub&&g.mode==="hill"){
    const owner=g.fighters.find(f=>f.id===g.control);
    const color=g.control==="contested"?blood:owner?.look?.body||"#ffd166";
    pool(c,mid,672,420,color,.26+.08*Math.sin(4*t));
  }
  if(!hub&&g.mode==="ctf"){
    for(const flag of g.flags){
      const p=g.fighters.find(f=>f.id===flag.carrier)||flag;
      pool(c,p.x,p.y,220,flag.team==="blue"?"#367aff":blood,.38);
    }
  }
  for(const y of [62,g.room.height-62]){
    for(let x=g.bank+128;x<g.room.width-g.bank-60;x+=394){
      if(!visible(x,y,190))continue;
      pool(c,x,y,170,night?blood:fire,(1-strength)*(.38+.05*Math.sin(t*9+x)));
      if(phase){
        const flicker=strength*(.41+.09*Math.sin(t*9+x)+.06*Math.sin(t*17+x));
        for(const [color,weight] of [[phase.a.light,1-phase.k],[phase.b.light,phase.k]]){
          pool(c,x,y,205,color,weight*flicker);
          c.save();c.translate(x,y);c.scale(.28,1);
          pool(c,0,y<100?82:-82,158,color,weight*flicker*.52);c.restore();
        }
      }
      c.globalAlpha=1;c.globalCompositeOperation="source-over";
      c.fillStyle="#211a29";c.fillRect(x-9,y-14,18,26);
      c.fillStyle="#e6993e";c.fillRect(x-7,y-10,14,18);
      c.fillStyle="#fff6ad";c.fillRect(x-4,y-8,8,14);
      c.fillStyle="#683825";c.fillRect(x-8,y-2,16,2);
      c.globalCompositeOperation="screen";pool(c,x,y,38,fire,.95);
    }
  }
  if(q>0){
    for(let i=0;i<4;i++){
      const x=mid+840*Math.cos(i*1.63+t*.12),y=g.room.height*(.5+.39*Math.sin(i*1.3+t*.18));
      pool(c,x,y,night?380:495,night?"#8899c7":"#ffcf83",night?.14:.096*(1-strength));
    }
  }
  c.restore();
}

export function animateCrew(f,dt){
  const dx=f.x-f.frameX,dy=f.y-f.frameY,d=Math.hypot(dx,dy),run=d<65&&dt>0?Math.min(1,d/(dt*215)):0;
  const blend=1-Math.exp(-dt*22);
  f.stride=(f.stride||0)+(run?Math.min(d,dt*380)*.048:0);
  f.gait=(f.gait||0)+(run-(f.gait||0))*blend;
  const a=f.angle||0;
  f.pose=direction(a,f.pose);
  // Screen-space foot travel stays independent of aiming, even while backpedalling.
  const walkX=run?dx*run/d:0,walkY=run?dy*run/d:0;
  f.walkX=(f.walkX||0)+(walkX-(f.walkX||0))*blend;
  f.walkY=(f.walkY||0)+(walkY-(f.walkY||0))*blend;
  const turn=a-(f.lastAim??a);
  f.lastAim=a;
  const speed=dt>0?Math.atan2(Math.sin(turn),Math.cos(turn))/dt:0;
  f.turnLean=(f.turnLean||0)+(Math.max(-1,Math.min(1,speed*.08))-(f.turnLean||0))*blend;
  f.lunge=(f.lunge||0)+((f.dodgeT>0?1:f.grapple ? .65 : 0)-(f.lunge||0))*blend;
  const forward=run?(dx*Math.cos(a)+dy*Math.sin(a))/d:0;
  const side=run?(dy*Math.cos(a)-dx*Math.sin(a))/d:0;
  f.forward=(f.forward||0)+(forward-(f.forward||0))*blend;
  f.strafe=(f.strafe||0)+(side-(f.strafe||0))*blend;
}
export function floorFX(c,g){
  const t=g.time;
  const marks=g.marks??=[];
  for(const f of g.fighters){
    if(f.respawn||f.monster||!(f.gait>=.5)||t<(f.printAt||0)||!g.detail)continue;
    f.printAt=t+.15;
    marks.push({x:f.x,y:f.y+12,at:t,type:"print",angle:f.angle+Math.atan2(f.strafe,f.forward)});
  }
  if(marks.length>90)marks.splice(0,marks.length-90);
  c.save();let keep=0;
  for(const m of marks){
    const age=t-m.at,k=age/(m.type==="print"?.54:m.type==="fall"?.46:3);
    if(k>=1)continue;
    marks[keep++]=m;
    c.save();c.translate(m.x,m.y);c.globalAlpha=.66*(1-k);
    if(m.type==="fall"){
      for(let j=0;j<12;j++){
        c.rotate(2.4);c.fillStyle=j%2?"#ffe298":"#85e8ff";c.fillRect(18+62*k,j%3*3,11*(1-k),3);
      }
    }else if(m.type==="print"){
      c.rotate(m.angle);c.fillStyle="#27183070";c.fillRect(-6,-3,10,5);
      c.fillStyle="#ffd69f85";c.fillRect(-6-k*17,-k*11,3,3);
    }else{
      c.fillStyle="#21111c";c.beginPath();c.arc(0,0,3.8,0,6.29);c.fill();
      c.fillStyle="#ffdda5";c.fillRect(-2,3,5,1);
    }
    c.restore();
  }
  marks.length=keep;c.restore();
}
export function finishFrame(c,g){
  const w=g.cssW,h=g.cssH;
  c.save();
  if(g.chase&&!g.calm&&g.detail){
    const t=g.time;
    for(let i=0;i<32;i++){
      const x=w*((i*.618+t*.29)%1),y=h*((i*.773+t*.89)%1);
      c.fillStyle="#a5ceff44";c.save();c.translate(x,y);c.rotate(-.43);
      c.fillRect(0,0,1.3,9+i%9);c.restore();
    }
  }
  const v=c.createRadialGradient(w/2,h/2,h*.33,w/2,h/2,Math.hypot(w,h)*.54);
  v.addColorStop(0,"#03132a00");v.addColorStop(1,g.chase?"#0c001674":"#05143049");
  c.fillStyle=v;c.fillRect(0,0,w,h);c.restore();
}
