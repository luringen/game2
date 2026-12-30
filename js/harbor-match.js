import {challengeTitle,isChallenge} from "./challenges.js";
// Match controls, camera and world effects. Only the server grants loot or changes phase.
import {omenLead,riftSound} from "./rift-audio.js";
import {isPotionKey} from "./potion.js";
import {trial} from "./trial-layout.js";
import {campaign} from "./campaign-rules.js";
import {reachSync,goldBurst} from "./maelstrom.js";
import {sfx} from "./audio.js";
import {paint} from "./harbor-sprites.js";
import {actorLight} from "./harbor-terrain.js";
import {preloadSatchel} from "./satchel-pass.js";
import {drawCollisions} from "./harbor-collision.js";

const arenaCenter=trial.center.map(n=>n*trial.unit);
const gold="#ffdc8a",ice="#64fff3",tau=Math.PI*2;
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const mix=(x,y,n)=>x+(y-x)*n;
const distance=(f,x,y)=>Math.hypot(f.x-x,f.y-y);
const mine=(p,f)=>p.ships.find(a=>a.id===f.id);
const progress=p=>p.duration?Math.min(1,1-Math.max(0,p.left-(performance.now()-p.received)/1000)/p.duration):0;
function label(c,text,x,y,size,color=gold,width=1200){
  c.textAlign="center";c.textBaseline="middle";
  c.font="bold "+size+"px Georgia, serif";c.fillStyle=color;
  c.lineWidth=3.5;c.strokeStyle="#010810e6";c.strokeText(text,x,y,width);c.fillText(text,x,y,width);
}
function plate(c,x,y,w,h,edge="#986d3a",bg="#051421ed"){
  c.beginPath();c.roundRect(x,y,w,h,Math.min(7,h/2));
  c.fillStyle=bg;c.fill();c.strokeStyle=edge;c.lineWidth=1.5;c.stroke();
}
function oval(c,x,y,w,h,col){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=col;c.fill();
}
function flare(c,x,y,r,color){
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color+"bb");grad.addColorStop(1,color+"00");
  oval(c,x,y,r,r,grad);
}

export function portSync(g,p){
  const prev=g.port;
  if(prev&&!p)g.releaseForest?.();
  riftSound(prev,p);
  if(p?.carriedBank||prev?.carriedBank)reachSync(g,prev,p,sfx);
  if(!!prev!==!!p){
    if(p&&!p.standalone&&!g.layout?.[7]?.model&&typeof createImageBitmap==="function")preloadSatchel();
    g.campaignText=null;
    g.harborActors?.clear();
    for(const f of g.fighters){
      f.goldLoss=f.pack=f.receipts=f.experience=f.bagGain=f.lootFlights=f.coinsWon=f.deposit=f.plunder=null;
      f.bountyGold=f.plunderGold=0;
      f.damageAt=-Infinity;
      f.trialHidden=false;f.trialDepth=f.trialLift=0;
    }
  }
  if(!p){g.islandModel?.dispose();g.model=g.islandModel=null;g.port=null;g.riftLord=null;g.portBlocks=g.portCollision=g.gateCollision=g.islandCollision=g.collisionOverlay=null;return}
  p.received=performance.now();
  if(p.phase!==prev?.phase){
    g.input.clear();
    g.harborHint=null;
    // Keep the island's GPU resources warm during the timed Trial. Only the
    // island uses height projection, wall masks and the WebGL terrain pass.
    if(g.islandModel)g.model=p.stage?null:g.islandModel;
    if((!prev&&!g.layout?.[7]?.model||p.stage)&&!g.trialScene)g.prepareTrial?.().catch(error=>console.warn("Trial art unavailable",error));
    if(g.portBlocks){
      g.blocks=g.baseBlocks=g.portBlocks[p.stage];
      g.portCollision[0]=p.phase==="gate"?g.gateCollision:g.islandCollision;
      g.room=p.stage?trial:{width:g.layout[2],height:g.layout[5]};
    }
    for(const f of g.fighters){f.trialHidden=p.locked&&p.phase!=="victory";f.trialDepth=f.trialLift=0}
  }
  g.port=p;
}

const directions=["North","East","South","West"];
function nearPortal(world,f){
  return world.runes.findIndex(([x,y])=>distance(f,x,y)<=world.portalReach);
}
export function harborKey(g,key){
  const p=g.port;
  if(!p)return false;
  if(key==="F8"&&g.mode==="hero")return false;
  if(key==="F8"&&g.model){
    g.model.collisions=!g.model.collisions;g.model.chart=null;
    g.model.panel.root.querySelector('[name="collisions"]').checked=g.model.collisions;
    return true;
  }
  if(key==="F8"){
    g.collisionOverlay=g.collisionOverlay?null:drawCollisions;
    return true;
  }
  if(isPotionKey(key)&&g.layout?.[7]?.model&&!p.stage){
    if(p.phase==="islands"&&g.player&&mine(p,g.player)?.potion)
      g.net.send({t:"harbor",action:"potion",voyage:p.revision,life:g.player.life});
    return true;
  }
  if(key!=="KeyF"||p.stage)return false;
  if(p.phase!=="islands"||!g.player||nearPortal(g.layout[7],g.player)<0)return false;
  g.net.send({t:"harbor",action:"portal",voyage:p.revision,life:g.player.life});
  return true;
}

function homeChest(g){
  const owner=mine(g.port,g.player);
  return owner&&g.layout[7].bases[owner.port].chest;
}

export function harborClick(g,x,y){
  const p=g.port,f=g.player;
  if(!p||p.stage||!f||g.chatOpen||g.menuOpen||g.consoleOpen||g.victory)return false;
  const pos=g.screenToWorld(x,y),rules=g.layout[7].rules;
  const send=(action,item)=>g.net.send({t:"harbor",action,item,voyage:p.revision,life:f.life});
  if(p.locked||f.down)return true;
  const chest=homeChest(g);
  const unit=g.layout[7].scale;
  const world=g.layout[7];
  if(p.phase==="islands"&&world.runes.some(([u,v])=>
    distance(f,u,v)<=world.portalReach&&Math.hypot((pos.x-u)/32,(pos.y-v+unit*20)/46)<unit)){
    send("portal");return true;
  }
  if(!p.carriedBank&&!p.stage&&chest&&Math.abs(pos.x-chest[0])<17*unit&&Math.abs(pos.y-chest[1]+5*unit)<15*unit){
    if(distance(f,...chest)>rules.bank)g.harborHint={text:"Move closer to your chest",end:g.time+1.3};
    return true;
  }
  let best=39,selected;
  for(const item of p.drops){
    const d=distance(pos,item[1],item[2]-10);
    if(d<best){best=d;selected=item}
  }
  if(!selected)return false;
  const [id,u,v]=selected;
  if(distance(f,u,v)>rules.reach)g.harborHint={text:"Move closer to collect",end:g.time+1.3};
  else {send("pickup",id);sfx.pulse(814,.12,.06)}
  return true;
}

export function harborView(g,scale){
  const p=g.port,f=g.player;
  const view=(camX,camY)=>({camX,camY,scale});
  if(p.stage){
    if(p.phase==="recall")return view(f.x,f.y-40);
    if(["muster","hush","ritual","scatter"].includes(p.phase)){
      const [x,y]=arenaCenter,u=p.phase==="scatter"?ease(progress(p)):0;
      return view(mix(x,f.x,u),mix(y-44,f.y,u));
    }
    // Let Game.view use the local player's normal campaign tracking,
    // including aim lead, leaps, and the snap on each new life.
    if(p.champion||(!mine(p,f)?.alive&&["last","sudden"].includes(p.phase))){
      const target=g.fighters.find(q=>q.id===p.champion)||g.fighters.find(q=>mine(p,q)?.alive);
      if(target)return view(target.x,target.y);
    }
    return null;
  }
  if(p.locked){
    const ground=f.y-(g.model?.height(f.x,f.y)??0)-40;
    const motion=g.calm?0:(g.combatCamera?.shake??100)*.01;
    if(p.phase==="seal"&&motion){
      const k=progress(p),rise=Math.sin(k*Math.PI);
      return {camX:f.x,camY:ground-27*motion*rise,scale:scale*(1+.07*motion*ease(k))};
    }
    if(p.phase==="slam"&&motion){
      const t=progress(p)*p.duration,power=motion*Math.max(0,1-t/.44)**2;
      const recoil=.07*(1-ease(t/.11))-.04*ease(t/.11)*(1-ease((t-.11)/.45));
      return {camX:f.x+11*power*Math.sin(t*79),camY:ground+23*power*Math.cos(t*62),scale:scale*(1+motion*recoil)};
    }
    return view(f.x,ground);
  }
  return null;
}

function ward(c,x,y,t,r,col,opacity=1,points=null){
  c.save();c.translate(x,y);c.scale(r/100,r/153);c.globalAlpha*=opacity;
  oval(c,0,0,93,93,"#040321cc");
  c.globalCompositeOperation="lighter";
  flare(c,0,0,147,col);
  c.lineWidth=1.6;c.shadowBlur=9;c.shadowColor=col;
  c.rotate(t*.42);
  for(const a of [74,79,99]){
    c.beginPath();c.arc(0,0,a,0,tau);c.strokeStyle=col;c.stroke();
  }
  c.beginPath();
  for(let n=0;n<25;n++){
    c.rotate(tau/25);
    c.moveTo(-2,-95);c.lineTo(-2,-82);c.lineTo(3,-90);c.lineTo(-5,n%2?-93:-86);
  }
  c.stroke();
  c.rotate(-t*.73);c.lineWidth=2.2;c.strokeStyle="#acdfff";
  c.beginPath();
  for(let i=0;i<5;i++)c.lineTo(74*Math.sin(i*tau*.4),-74*Math.cos(i*tau*.4));
  c.closePath();c.stroke();
  if(points!=null){
    // Five spears grow out of the actual star tips, in the same rotating plane.
    c.shadowBlur=0;c.lineWidth=1.5;
    for(let i=0;i<5;i++){
      const lit=ease(points*5-i);
      c.rotate(tau/5);
      c.strokeStyle=lit>.1?"#ff8953":"#7f2846";
      c.beginPath();c.moveTo(-14,-91);c.lineTo(0,-119);c.lineTo(14,-91);
      c.lineTo(0,-74);c.closePath();c.stroke();
      c.beginPath();c.moveTo(0,-85);c.lineTo(5,-96);c.lineTo(0,-109);c.lineTo(-5,-96);
      c.closePath();c.fillStyle=lit>.1?"#ffae79":"#77234b";c.fill();
      if(lit>0)flare(c,0,-94,13+lit*14,"#ee3820");
    }
  }
  c.restore();
  c.save();c.translate(x,y);
  const alpha=c.globalAlpha*opacity;
  for(let i=0;i<32;i++){
    const a=2.4*i+t*1.4,u=(t*.54+i*.431)%1;
    const px=Math.cos(a)*r*(.5+.32*Math.sin(i)),py=Math.sin(a)*r*.36-r*1.5*u;
    c.globalAlpha=alpha*Math.sin(u*Math.PI);
    if(i%4===0)flare(c,px,py,r*.42,col);
    oval(c,px,py,1.4,2+u*4,i%3?col:"#cdefff");
  }
  c.restore();
}

// Each pair of heartbeats in the ascent sound lights one more point.
function suspension(c,g,f,k,t,x,y){
  const phase=g.port.phase,rising=phase==="lift",falling=phase==="seal";
  const age=k*g.port.duration;
  const pulseTime=age%1;
  const pulse=g.calm||rising||falling||age>=5?0:
    Math.exp(-pulseTime*10)+.55*Math.exp(-Math.abs(pulseTime-.177)*16);
  const height=rising?ease(k):falling?1-k*k*(g.calm?1:k):1;
  const charge=rising?0:falling?1:Math.min(1,(Math.floor(age)+ease(pulseTime*6))/5);
  const radius=rising?79+41*ease(age/.64):falling?120-24*k*k:120+4*pulse;
  f.trialLift=148*height+(!rising&&!falling&&!g.calm?4*Math.sin(k*tau*2):0);
  ward(c,x,y,t,radius,"#c20935",.67+.12*height+.2*pulse,charge);
  oval(c,x,y,49-16*height,19-6*height,"#06011170");
  f.riftLight={x:.22,y:1,red:152+100*pulse,green:15+22*pulse,blue:58};
  c.save();c.translate(x,y);
  c.globalAlpha*=height;
  c.globalCompositeOperation="lighter";
  const top=-f.trialLift-65;
  if(falling&&!g.calm){
    // Narrow trails follow the accelerating fall and converge at the seal.
    const fall=k*k;
    c.save();c.globalAlpha*=fall;
    const glow=c.createLinearGradient(0,top,0,top-195);
    glow.addColorStop(0,"#ffdd9c");glow.addColorStop(.42,"#ff3e32aa");glow.addColorStop(1,"#e9082400");
    c.fillStyle=glow;
    for(let i=-6;i<=6;i++){
      const dx=i*10,dy=top+20*Math.sin(i*17);
      c.beginPath();c.moveTo(dx-3,dy);c.lineTo(dx*1.35,dy-183*fall);c.lineTo(dx+3,dy);c.fill();
    }
    c.restore();
  }
  const shaft=c.createLinearGradient(0,0,0,top-110);
  shaft.addColorStop(0,"#ff202655");shaft.addColorStop(.4,"#9f092530");shaft.addColorStop(1,"#39073400");
  c.fillStyle=shaft;
  // The floor seal rotates at -.31 rad/s. Lift smoke and threads from its tips.
  for(let i=0;i<5;i++){
    const a=tau*i/5-t*.31,u=radius*.74*Math.sin(a),v=-radius*.48*Math.cos(a);
    const bend=29*Math.sin(t*1.6+i*2.7),high=top-83+22*Math.sin(a);
    c.beginPath();c.moveTo(u-5,v);
    c.bezierCurveTo(u+bend,v-68,u*.41-bend,top+42,u*.73-22,high);
    c.lineTo(u*.73+22,high);
    c.bezierCurveTo(u*.41-bend+10,top+42,u+bend+10,v-65,u+5,v);
    c.fill();
    c.beginPath();c.moveTo(u,v);
    c.bezierCurveTo(u+bend,-65,u*.48-bend,top+20,u*.52,top);
    c.lineWidth=1.1+pulse;c.strokeStyle=i%2?"#ff5e546b":"#e22b577c";c.stroke();
    flare(c,u,v,19+19*pulse,"#ee3833");
  }
  if(!g.calm)for(let i=0;i<(g.detail?36:14);i++){
    const u=(t*.62+i*.618)%1,a=i*2.4+t*1.4+u*1.5;
    const px=Math.cos(a)*(92-42*u),py=u*(top-76)+Math.sin(a)*27;
    oval(c,px,py,1.3,1+3*Math.sin(u*Math.PI),i%4?"#e42645":"#ffba80");
  }
  // A sealed halo hangs above the head until the downward pull.
  c.translate(0,top-89);c.scale(1,.34);
  c.strokeStyle="#ee355e";c.lineWidth=2.2;
  c.beginPath();c.arc(0,0,44,0,tau);c.stroke();
  c.rotate(-t*.68);
  for(let i=0;i<5;i++){
    c.rotate(tau/5);c.beginPath();c.moveTo(-6,-44);c.lineTo(0,-62);c.lineTo(6,-44);c.stroke();
    flare(c,0,-44,16+pulse*10,"#ed332d");
  }
  c.restore();
  c.translate(0,-f.trialLift);
}
// Power-up rings rise from the deck. Draw the near half of the helix over the
// pirate, so the gold folds into their body instead of passing behind them.
export function championAura(c,g,f,front=false){
  const k=progress(g.port),t=k*g.port.duration;
  const pulse=g.calm?.35:(1-(t*2)%1)**2,opacity=ease(k*12);
  c.save();c.translate(f.x,f.y+28);c.globalAlpha=opacity;
  if(!front){
    c.globalCompositeOperation="lighter";
    flare(c,0,-55,175+35*pulse,"#cc6b11");
    const shaft=c.createLinearGradient(0,0,0,-295);
    shaft.addColorStop(0,"#ffb02488");shaft.addColorStop(1,"#e68c0300");
    c.fillStyle=shaft;
    for(let i=0;i<11;i++){
      const x=Math.sin(5.3*i+(g.calm?0:t))*83;
      c.beginPath();c.moveTo(.4*x,0);c.lineTo(x-15,-295);c.lineTo(x+15,-295);c.closePath();c.fill();
    }
    for(let j=0;j<3;j++){
      const u=g.calm?j/3:(t+j/3)%1;
      c.globalAlpha=opacity*(1-u);c.lineWidth=3.5-2*u;c.strokeStyle="#ffcb4b";
      c.beginPath();c.ellipse(0,-6-u*152,62+u*50,24+u*15,0,0,tau);c.stroke();
    }
  }
  c.globalCompositeOperation="source-over";
  const count=g.calm?12:36;
  for(let i=0;i<count;i++){
    const u=(t*(g.calm?.45:1.04)+i/count)%1;
    const a=i*tau/3+u*(g.calm?0:4.7);
    if((Math.sin(a)>0)!==front)continue;
    const r=150-133*u,px=Math.cos(a)*r,py=Math.sin(a)*r*.47-96*u-64*Math.sin(u*Math.PI);
    const w=2+5*Math.abs(Math.sin(a+7*u));
    c.globalAlpha=opacity*ease(u*5)*ease((1-u)*4);
    flare(c,px,py,21,"#ef8a09");
    oval(c,px,py+1,w+1,8,"#9c4804");oval(c,px,py,w,7,"#ffec70");
    oval(c,px,py,w*.68,5,"#f89d12");oval(c,px,py-2,w*.4,2,"#fff9b4");
  }
  if(front){
    c.globalCompositeOperation="lighter";c.globalAlpha=opacity;
    for(const side of [-1,1]){
      const x=side*81,y=-104-9*pulse;
      for(let j=0;j<3;j++){
        c.strokeStyle=j===0?"#fff7b0":"#fa9e24";c.lineWidth=4-j;
        c.beginPath();c.moveTo(x-13,y+15*j);c.lineTo(x,y-10+15*j);c.lineTo(x+13,y+15*j);c.stroke();
      }
    }
    flare(c,0,-72,35+42*pulse,"#e69318");
  }
  c.restore();
}

// Flatten the rings into the foot plane. The impact spokes and the smoke
// converge on that same point during the dive.
function rupture(c,x,y,k,col,calm){
  c.save();c.translate(x,y);c.scale(1,.65);c.globalCompositeOperation="lighter";
  c.globalAlpha=(1-k)*(calm?.35:1);flare(c,0,0,203,col);
  c.strokeStyle="#ffb479";c.lineWidth=5-4*k;
  c.beginPath();c.arc(0,0,40+218*(1-(1-k)**3),0,tau);c.stroke();
  c.beginPath();
  for(let j=0;j<20;j++){
    c.rotate(tau/20);
    const r=(.69+.25*Math.sin(j*21))*(70+235*Math.sqrt(k));
    c.moveTo(r*.29,0);c.lineTo(r*.67,10);c.lineTo(r*.73,1);c.lineTo(r,-7);
  }
  c.lineWidth=2;c.strokeStyle=col;c.stroke();
  if(!calm){
    const radius=46+338*(1-(1-k)**3);
    c.globalAlpha=(1-k)**2;
    c.strokeStyle="#fa4219";c.lineWidth=18*(1-k);
    c.beginPath();c.arc(0,0,radius,0,tau);c.stroke();
    c.strokeStyle="#ffe89c";c.lineWidth=3*(1-k);
    c.stroke();
    // Embers arc out from the feet and fall back onto the ground plane.
    for(let i=0;i<40;i++){
      const u=Math.min(1,k*(1.05+.28*Math.sin(i*4))),a=i*2.4;
      const d=42+(131+93*Math.sin(i*13))*u;
      const px=d*Math.cos(a),py=d*Math.sin(a)-(310+240*Math.cos(i*7))*u*(1-u);
      oval(c,px,py,1.9,3.8,i%3?"#ff6331":"#ffe6ad");
    }
  }
  c.restore();
}

function vortex(c,x,y,t,depth,col){
  c.save();c.translate(x,y);c.scale(1,.65);
  oval(c,0,0,68*depth,68*depth,"#06020e");
  c.globalCompositeOperation="lighter";
  for(let i=0;i<30;i++){
    const u=((t*1.6+i*.618)%1+1)%1,a=i*tau/5+u*2.7;
    c.save();c.rotate(a);c.globalAlpha*=Math.sin(Math.PI*u);
    c.strokeStyle=i%3?col:"#ffe6bb";c.lineWidth=i%3?1.8:2.5;
    const r=164-145*u;
    c.beginPath();c.moveTo(r,0);c.quadraticCurveTo(r+12,-r*.09,r+14,-r*.31);c.stroke();
    c.restore();
  }
  c.restore();
}

export function liftPirate(c,g,f){
  const p=g.port,k=progress(p),t=g.calm?0:g.time,x=f.x,y=f.y+32;
  const ember="#db1949",sea="#14cbb7";
  f.riftLight=null;
  switch(p.phase){
    case "lift":case "stun":case "seal":
      suspension(c,g,f,k,t,x,y);break;
    case "slam":{
      const age=k*p.duration,open=ease(age/.32);
      const pulse=g.calm?0:Math.sin(k*tau*2)**2;
      ward(c,x,y,t,96+29*open+6*pulse,ember,.9+.1*pulse,1);
      f.riftLight={x:0,y:1,red:185+98*(1-open),green:31,blue:56};
      const duration=g.calm?.5:.84;
      if(age<duration)rupture(c,x,y,age/duration,"#ff4632",g.calm);
      break;
    }
    case "extract":case "recall":{
      const home=p.phase==="recall",col=home?(f.id===p.champion?"#f59e23":sea):ember;
      const open=home?ease(k/.28):1;
      f.trialDepth=home?ease((k-.28)/.72):mix(k,ease(k),.5);
      ward(c,x,y,t,125-22*f.trialDepth,col,open,home?null:1-f.trialDepth);
      if(open===1)vortex(c,x,y,t,f.trialDepth,col);
      break;
    }
    case "muster":case "return":{
      const home=p.phase==="return",col=home?sea:ember;
      f.trialDepth=home||p.standalone?ease(1-k):mix(1-k,ease(1-k),.5);
      ward(c,x,y,t,103-21*ease(k),col,home?1-ease((k-.55)/.45):1);
      if(k<.63){
        c.save();c.globalAlpha*=1-ease((k-.4)/.23);
        vortex(c,x,y,-t,f.trialDepth,col);
        c.restore();
      }
      break;
    }
    case "hush":case "ritual":
      ward(c,x,y,t,82+(p.phase==="hush"?0:8*Math.sin(k*5*Math.PI)**2),ember);
      break;
    case "scatter":{
      const [sx,sy]=g.layout[7].rules.muster[mine(p,f).port];
      f.trialLift=Math.sin(Math.PI*k)*142;
      const dx=(sx-x)*(1-ease(k)),dy=(sy-f.y)*(1-ease(k));
      oval(c,x+dx,y+dy,39,14,"#00000070");
      c.translate(dx,dy-f.trialLift);
      flare(c,x,y-56,96,"#296fde");break;
    }
    case "prize":if(f.id===p.champion)championAura(c,g,f);break;
  }
  if(f.trialDepth>.995)return true;
  if(f.trialDepth>0){
    c.beginPath();c.rect(x-260,f.y-390,520,426);c.clip();
  }
  return false;
}

// The same painted judge appears first as a face in the storm, then as
// a silhouette in the court. Bake the two masks once per loading screen.
const apparitions=new WeakMap();
function apparitionArt(art){
  if(apparitions.has(art))return apparitions.get(art);
  const mask=document.createElement("canvas"),face=document.createElement("canvas");
  mask.width=mask.height=face.width=512;face.height=196;
  const ink=mask.getContext("2d"),mist=face.getContext("2d");
  ink.drawImage(art,0,0,512,512);
  ink.globalCompositeOperation="source-in";ink.fillStyle="#090612";ink.fillRect(0,0,512,512);
  mist.drawImage(art,0,0,512,512);
  mist.globalCompositeOperation="source-atop";mist.fillStyle="#3f123883";mist.fillRect(0,0,512,196);
  mist.globalCompositeOperation="destination-in";
  const fade=mist.createLinearGradient(0,75,0,196);
  fade.addColorStop(0,"#000");fade.addColorStop(.52,"#0004");fade.addColorStop(1,"transparent");
  mist.fillStyle=fade;mist.fillRect(0,0,512,196);
  apparitions.set(art,{face,mask});
  return apparitions.get(art);
}

function omen(c,g,view,halfW,halfH,k){
  if(!g.riftLord?.naturalWidth)return;
  const speech=3.07,age=speech+omenLead-(1-k)*g.port.duration;
  if(age<0)return;
  const voice=ease(age/.18)*ease((.83-age)/.43)+ease((age-.96)/.28)*ease((2.43-age)/.58);
  const opacity=ease(age/.39)*ease((2.93-age)/.83);
  const size=Math.min(halfW*1.14,halfH*1.95)*(g.calm?1:.91+.14*age/speech);
  c.save();c.translate(view.camX,view.camY-halfH*.84);
  c.scale(size/512,size/512);
  c.globalAlpha=opacity*(g.calm?.21:.27+.13*voice);
  c.drawImage(apparitionArt(g.riftLord).face,-256,0);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=opacity*(g.calm?.36:.28+.62*voice);
  for(const s of [-1,1]){
    flare(c,s*9-1,79,16,"#2096e4");
    oval(c,s*9-1,79,3.8,1.9,"#d4f7ff");
  }
  c.restore();
}

// A hand-painted apparition over a world-space summoning circle.
function tribunal(c,g,k){
  const [x,y]=arenaCenter,t=g.calm?0:g.time,p=g.port.phase,blast=p==="scatter";
  const summoning=!g.port.standalone&&(p==="muster"||p==="hush");
  const reveal=p==="hush"?ease((k-.22)/.69):summoning?0:1;
  const apparition=summoning&&p==="muster"?ease((k-.36)/.64):1;
  c.save();c.translate(x,y);
  if(blast){
    c.globalAlpha=1-ease(k);
    for(const r of [1120,920,840]){
      c.beginPath();c.ellipse(0,0,12+k*r,10+k*r*.88,0,0,tau);
      c.lineWidth=12;c.strokeStyle="#729aff";c.shadowColor="#112aff";c.shadowBlur=18;c.stroke();
    }
    c.globalAlpha=1-ease(k*2);
  }else if(p==="muster")c.globalAlpha=ease(k*2);
  const chant=p==="ritual"?k:blast?1:0,charge=ease((chant-.68)/.32);
  const beat=chant*5%1;
  ward(c,0,0,t,119+30*charge,"#bd1645");
  if(p==="ritual"){
    c.save();c.scale(1,.65);c.globalCompositeOperation="lighter";
    const r=172+22*charge;
    c.rotate(t*.19);
    for(let i=0;i<5;i++){
      c.rotate(tau/5);
      const lit=chant*5>=i;
      c.strokeStyle=lit?"#ff8b57":"#9d3564";c.lineWidth=2.8;
      c.beginPath();c.moveTo(0,-r-19);c.lineTo(11,-r);c.lineTo(0,-r+19);c.lineTo(-11,-r);c.closePath();c.stroke();
      if(lit)flare(c,0,-r,30+17*(1-beat),"#fa343e");
    }
    c.restore();
    // Five pulses brighten the tethers before the judge hurls the crew apart.
    c.save();c.globalCompositeOperation="lighter";c.lineWidth=2+3*charge;
    for(const a of g.port.ships){
      const [sx,sy]=g.layout[7].rules.muster[a.port],dx=sx-x,dy=sy-y+32;
      c.strokeStyle="#ff345ba0";
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(dx*.52,dy*.5-36,dx,dy);c.stroke();
      if(!g.calm)flare(c,dx*beat,dy*beat-72*beat*(1-beat),26+24*charge,"#ffc45c");
    }
    c.restore();
  }
  const pulse=.5+.5*Math.sin(t*3.4);
  c.globalAlpha*=apparition;
  const shroud=1-reveal;
  c.translate(0,-153+Math.sin(2*t)*7+shroud*(22+64*(1-apparition)));
  c.globalCompositeOperation="lighter";
  flare(c,0,45,190,"#731734");
  if(summoning){
    c.save();c.globalAlpha*=shroud;
    flare(c,0,-54,238,"#a00932");
    for(let i=0;i<20;i++){
      const u=(i*.618+t*.44)%1,side=i%2?1:-1;
      const dx=side*(65+u*95+23*Math.sin(i+u*6)),dy=121-285*u;
      c.save();c.globalAlpha*=Math.sin(u*Math.PI);
      flare(c,dx,dy,32+i%4*11,i%3?"#59082a":"#7f1a1b");
      oval(c,dx,dy,1,3,"#ff844d");c.restore();
    }
    c.restore();
  }
  c.globalCompositeOperation="source-over";
  if(g.riftLord?.naturalWidth){
    if(shroud>0)c.drawImage(apparitionArt(g.riftLord).mask,-149,-149,298,298);
    if(reveal>0){
      c.save();c.globalAlpha*=reveal;
      c.drawImage(g.riftLord,-149,-149,298,298);c.restore();
    }
  }
  c.globalCompositeOperation="lighter";
  const eyes=summoning?(p==="hush"?ease(k*7):0):1;
  if(!g.calm&&shroud>0&&eyes>0){
    c.save();c.globalAlpha*=eyes*shroud;
    c.translate(0,-103);c.scale(1,.056);flare(c,0,0,134,"#4ebcfe");c.restore();
  }
  for(const s of [-1,1]){
    if(eyes>0){
      c.save();c.globalAlpha*=eyes;
      flare(c,s*5-1,-103,9+4*pulse+8*shroud,"#15adff");
      oval(c,s*5-1,-103,2.4,1.4,"#e1ffff");c.restore();
    }
  }
  c.globalAlpha*=reveal;
  for(const s of [-1,1]){
    const hand=s*116;
    flare(c,hand,-28,24+8*pulse+48*charge,"#149eff");
    for(let i=0;i<13;i++){
      const a=i*2.4+t*2,r=14+charge*24+Math.sin(i*12)*8;
      oval(c,hand+Math.cos(a)*r,-28+Math.sin(a)*r*.4,1.3,1.8,"#a4edff");
    }
  }
  flare(c,1,-46,25+23*pulse+103*charge,"#008eff");
  c.restore();
}
function vault(c,g,x,y,age,claim){
  const t=g.time,col="#f5a222",r=campaign.rift.huntRadius;
  const u=ease(age/.55);
  c.save();c.translate(x,y);
  if(g.model){
    // The WebGL coffer owns the hinged lid, light and base. Keep the
    // normal gold release when the server confirms the capture.
    if(!claim){c.restore();return}
  }else{
    c.strokeStyle=col;c.lineWidth=3;c.shadowBlur=13;c.shadowColor=col;
    c.beginPath();c.arc(0,0,r,0,tau);c.stroke();c.shadowBlur=0;
    flare(c,0,-22,r*1.28,col);oval(c,0,15,80,23,"#10071388");
    const size=183*u;
    paint(c,"watch-vault",Math.min(13,Math.floor(claim*15)),0,62-115*(1-u),size,size);
  }
  for(let i=0;i<32;i++){
    const a=i*2.4+t,v=(t*.7+i*.41)%1;
    if(claim>0){
      const k=ease((claim-.026*i)/1.07);
      if(k===0||k===1)continue;
      const arc=Math.sin(k*Math.PI),px=Math.cos(i*1.43)*r*arc,py=-38-arc*(122+i*4)+Math.sin(i)*r*.7*k;
      oval(c,px,py,2+5*Math.abs(Math.sin(a*4)),7,"#da6817");oval(c,px,py-2,5,6,"#ffec82");
    }else{
      c.globalAlpha=Math.sin(v*Math.PI);oval(c,r*Math.cos(a)*.87,r*Math.sin(a)*.85-v*83,2,4,gold);
    }
  }
  c.restore();
}

// Use the projected socket of the skinned bag. Incoming arcs track it each
// frame. Outgoing coins keep their launch point if the pirate walks away.
function flyingCoin(c,from,to,t,seed,spread){
  const turn=seed*2.4,drift=spread*Math.cos(turn),lift=60+spread*(.7+.5*Math.sin(turn));
  const trace=u=>{
    const arc=Math.sin(Math.PI*u),k=ease(u);
    return [mix(from.x,to.x,k)+drift*arc,mix(from.y,to.y,k)-lift*arc];
  };
  const [x,y]=trace(t);
  c.save();
  c.lineCap="round";
  for(let i=3;i>0;i--){
    const [a,b]=trace(Math.max(0,t-i*.046));
    c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.lineWidth=7-i*1.5;
    c.strokeStyle=["","#fff0a9ce","#ffbe4066","#f083222e"][i];c.stroke();
  }
  c.translate(x,y);
  const spin=.24+.76*Math.abs(Math.cos(t*13+turn)),r=7+2*Math.sin(turn);
  flare(c,0,0,r*2.45,"#ffa21d");
  c.rotate(.4*Math.sin(turn+t*8));
  c.scale(spin,1);
  oval(c,0,1.3,r+1,r+1,"#863907");
  oval(c,0,0,r,r,"#fff5b4");
  oval(c,0,.8,r-1,r-1,"#f99e0e");
  oval(c,0,0,r*.65,r*.65,"#bc5b08");
  c.rotate(t*4);c.fillStyle="#fff1a0";c.fillRect(-2.8,-2.8,5.6,5.6);
  c.restore();
}

function treasureTrails(c,g,f,bag){
  const now=g.time,revision=g.port.revision;
  if(f.plunder?.length)f.plunder=f.plunder.filter(b=>{
    const age=now-b.at;
    const reach=g.port.carriedBank;
    if(age<0||age>1.45||(reach?b.stage!==g.port.stage:b.revision!==revision))return false;
    const count=reach?Math.min(24,10+Math.floor(Math.sqrt(b.gold)*.5)):Math.min(18,9+Math.floor(b.gold/125));
    if(!g.calm){
      if(reach)goldBurst(c,b,bag,age);
      for(let i=0;i<count;i++){
        const t=(age-i*.018)/(.51+.06*Math.sin(i));
        if(t>=0&&t<1)flyingCoin(c,b,bag,t,i,reach?108:76);
      }
      if(age>.42&&age<.96){
        const u=(age-.42)/.54;
        c.save();c.globalAlpha=.72*Math.sin(Math.PI*u);
        flare(c,bag.x,bag.y,52,"#ffab19");
        c.strokeStyle="#ffe192";c.lineWidth=3*(1-u);
        c.beginPath();c.arc(bag.x,bag.y,10+u*47,0,tau);c.stroke();
        c.restore();
      }
    }
    if(age>.46&&!b.arrived){
      b.arrived=true;
      if(f.pack)f.pack.bump=now;
    }
    if(age>.46){
      c.save();c.globalAlpha=Math.min(1,(1.45-age)*4);
      label(c,"+"+b.gold+" GOLD",f.x+124,f.y-48-(g.calm?0:age*12),21,"#ffdb60");
      c.restore();
    }
    return true;
  });
  const b=f.deposit;
  if(!b)return;
  if(now-b.at>1.15||b.revision!==revision){f.deposit=null;return}
  const owner=mine(g.port,f);
  if(!owner)return;
  const [x,y]=g.layout[7].bases[owner.port].chest;
  const chest={x,y:y-2*g.layout[7].scale};
  for(const coin of b.coins){
    const t=(now-coin.at)/.4;
    if(t<0||t>=1)continue;
    coin.from??=bag;
    if(!g.calm)flyingCoin(c,coin.from,chest,t,coin.seed,24);
  }
  if(now-b.start>.32){
    c.save();c.globalAlpha=Math.min(1,(1.15-(now-b.at))*2);
    if(!g.calm&&now-b.at<.5)flare(c,x,chest.y,32+6*Math.cos(now*22),"#ffce44");
    label(c,"+"+b.total,x,y-94,22);
    c.restore();
    if(f.isPlayer&&now-b.at<.5&&now-b.sound>.25){sfx.feedback("gold",.64);b.sound=now}
  }
}

export function backpack(c,g,f){
  // Model Map has no worn pack. Keep loot feedback aimed at the fighter.
  if((f.pack||g.model)&&(f.lootFlights?.length||f.deposit||f.plunder?.length)){
    const [u,v]=f.pack?.screen||[];
    const point=f.pack?.target&&u!=null?c.getTransform().inverse().transformPoint({x:u,y:v}):{x:f.x,y:f.y-57};
    c.save();
    treasureTrails(c,g,f,point);
    f.lootFlights=f.lootFlights?.filter(b=>{
      const age=g.time-b.at;
      if(age<0||age>.72||b.revision!==g.port.revision)return false;
      const treasure=(b.gold?3:0)+(b.gems?1:0),count=treasure+(b.bonus?1:0);
      for(let i=0;i<count;i++){
        const t=(age-i*.045)/.52;
        if(t<0||t>=1)continue;
        const gem=b.gems&&i===treasure-1,arc=Math.sin(Math.PI*t),u=ease(t);
        const x=mix(b.x,point.x,u)+(i-1)*18*arc;
        const y=mix(b.y-10,point.y,u)-(62+i*9)*arc;
        if(i===treasure){
          const col="#c19aff";
          flare(c,x,y,24,col);
          label(c,"»",x,y,25,col);
          continue;
        }
        flare(c,x,y,15,gem?ice:gold);
        if(gem)label(c,"♦",x,y,19,ice);
        else{
          const w=2+4*Math.abs(Math.cos(t*10));
          oval(c,x,y+1,w,6,"#a45312");
          oval(c,x,y-1,w,5,gold);
          oval(c,x,y-2,w*.55,3,"#fff4bf");
        }
      }
      return true;
    });
    c.restore();
  }
}

// The same two sockets define the server barrier, feet and ironwork.
// Only the rails follow the slope of the lane. Spears stand upright.
function gatePier(c,x,y){
  c.save();c.translate(x,y);
  const metal=c.createLinearGradient(-18,0,18,0);
  for(const [u,col] of [[0,"#321a0b"],[.16,"#ed9f3c"],[.29,"#fff3a2"],[.48,"#bb6922"],[.78,"#754113"],[1,"#e09a47"]])metal.addColorStop(u,col);
  const shape=(fill,...points)=>{
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.closePath();c.fillStyle=fill;c.fill();
  };
  const course=(v,w,h)=>{
    shape("#0c0b10",[-w,v],[-w,v+h],[0,v+h+6],[w,v+h],[w,v]);
    shape(metal,[-w,v],[-w,v+2],[0,v+8],[w,v+2],[w,v],[0,v+6]);
    shape("#26170d",[-w,v],[0,v-6],[w,v],[0,v+6]);
    shape(metal,[-w,v],[0,v-6],[w,v],[0,v+5]);
    shape("#49301c",[3-w,v],[0,v-4],[w-3,v],[0,v+3]);
  };
  shape("#0b0c11",[-14,-78],[14,-78],[14,-8],[0,-3],[-14,-8]);
  shape("#302827",[-13,-72],[-9,-69],[-9,-10],[-13,-13]);
  for(const s of [-1,1]){
    c.fillStyle=s<0?"#db9237":"#89521f";c.fillRect(11*s,-70,1.4,57);
  }
  course(-13,18,9);course(-19,15,5);
  // Inlaid brass anchor and a small emerald below the cap.
  c.strokeStyle="#f1b85a";c.lineWidth=1.65;
  c.beginPath();c.arc(0,-48,2.4,0,tau);c.moveTo(0,-46);c.lineTo(0,-29);
  c.moveTo(-5,-42);c.lineTo(5,-42);c.moveTo(-7,-36);
  c.quadraticCurveTo(0,-23,7,-36);c.stroke();
  for(const s of [-1,1])shape("#ffcd68",[s*8,-37],[s*3,-35],[s*7,-32]);
  shape(metal,[-6,-60],[0,-67],[6,-60],[0,-54]);
  shape("#09655a",[-4,-60],[0,-65],[4,-60],[0,-56]);
  shape("#9bfff1",[-3,-60],[0,-64],[0,-58]);
  course(-75,16,6);course(-81,18,5);
  shape("#633314",[-8,-81],[0,-99],[8,-81],[0,-76]);
  shape("#ffc353",[-8,-81],[0,-99],[0,-76]);
  shape("#ffefae",[-7,-81],[0,-99],[-3,-82]);
  shape("#d68b2a",[0,-99],[8,-81],[4,-82]);
  c.restore();
}
function gate(c,g,[a,b]){
  const age=g.port.phase==="gate"?0:g.port.elapsed+(performance.now()-g.port.received)/1000;
  if(age>.62)return;
  if(a[1]>b[1])[a,b]=[b,a];
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  const n=Math.max(4,Math.round(length/24));
  const drop=ease(age/.42);
  c.save();
  const bar=(h,col,width)=>{
    c.strokeStyle=col;c.lineWidth=width;c.beginPath();
    c.moveTo(a[0],a[1]-h);c.lineTo(b[0],b[1]-h);c.stroke();
  };
  if(drop<1){
    c.globalAlpha=1-drop;
    bar(-2,"#07070d55",15);bar(-4,"#08060ac7",5);
    for(const [x,y] of [a,b]){
      oval(c,x,y,27,13,"#08040b59");oval(c,x,y,19,8,"#05030bbf");
    }
    c.save();
    // Clip the lowering grille at its actual diagonal ground line.
    c.beginPath();
    for(const [x,y] of [a,b])c.lineTo(x,y+3);
    c.lineTo(b[0],b[1]-125);c.lineTo(a[0],a[1]-125);c.closePath();c.clip();
    c.translate(0,drop*106);
    for(let i=1;i<n;i++){
      const x=a[0]+dx*i/n,y=a[1]+dy*i/n;
      c.save();c.translate(x,y);
      c.fillStyle="#0a0a11";c.fillRect(-2.8,-60,5.6,61);
      c.fillStyle="#52515b";c.fillRect(-1.6,-59,1.25,56);
      c.fillStyle="#ca8435";c.fillRect(-4,-61,8,4);
      c.beginPath();c.moveTo(-5,-62);c.lineTo(0,-77);c.lineTo(5,-62);c.lineTo(0,-59);c.closePath();
      c.fillStyle="#a65c19";c.fill();c.strokeStyle="#321709";c.lineWidth=1.3;c.stroke();
      c.beginPath();c.moveTo(-5,-62);c.lineTo(0,-77);c.lineTo(0,-59);
      c.fillStyle="#ffda74";c.fill();
      c.restore();
    }
    for(const h of [6,54]){
      bar(h,"#080911",9);bar(h+2,"#7f5828",3);bar(h+3,"#d49f57",.9);
      for(let i=1;i<n;i++)oval(c,a[0]+dx*i/n,a[1]+dy*i/n-h,1.4,1.6,"#d9b677");
    }
    c.restore();
    gatePier(c,a[0],a[1]);gatePier(c,b[0],b[1]);
  }
  if(age>0&&!g.calm){
    c.globalAlpha=1-ease(age/.62);
    for(let i=0;i<=n;i++){
      const x=a[0]+dx*i/n,y=a[1]+dy*i/n;
      flare(c,x,y,22,"#c68737");
      oval(c,x+Math.sin(i*42)*age*55,y-Math.sin(Math.PI*age/.62)*44,1.4,2,gold);
    }
  }
  c.restore();
}

export function watchMark(c,g,f){
  if(f.respawn>0||f.down||f.hero?.hidden)return;
  const owner=mine(g.port,f);
  if(!owner)return;
  const color=g.layout[7].bases[owner.port].color;
  const light=actorLight(g,f);
  c.save();
  c.translate(f.x,f.y+32);
  if(light&&g.detail){
    const dx=light.x*38,dy=light.y*31;
    c.save();c.scale(1,.64);
    const shade=c.createRadialGradient(-dx,-dy,0,-dx,-dy,61);
    shade.addColorStop(0,"#00051c99");shade.addColorStop(1,"#01051800");
    c.fillStyle=shade;c.fillRect(-dx-61,-dy-61,122,122);
    c.globalCompositeOperation="lighter";
    const bounce=c.createRadialGradient(dx,dy,0,dx,dy,89);
    bounce.addColorStop(0,`rgb(${light.red},${light.green},${light.blue})`);
    bounce.addColorStop(1,"transparent");
    c.globalAlpha=.16+light.power*.16;
    c.fillStyle=bounce;c.fillRect(dx-89,dy-89,178,178);
    c.restore();
  }
  // Keep the base marks on opponents. The local gilt compass already
  // has inlays at both ends, in the captain's own colour.
  const gilt=f.isPlayer&&(f.look.key==="rift"||f.look.key==="jarl");
  if(!gilt)for(const a of [0,Math.PI]){
    c.beginPath();c.ellipse(0,0,48,18,0,a-.75,a+.75);
    c.lineWidth=5;c.strokeStyle="#070918ba";c.stroke();
    c.lineWidth=2.8;c.strokeStyle=color;c.stroke();
  }
  c.restore();
  return light;
}

export function portObjects(c,g,view,halfW,halfH){
  const p=g.port,f=g.player,world=g.layout[7];
  c.save();
  const k=progress(p);
  if(p.locked&&p.phase!=="victory"){
    const fade=p.phase==="dusk"?.55+.45*ease(k*5):p.phase==="return"||p.phase==="scatter"?1-ease(k):1;
    c.fillStyle="rgba(2,3,19,"+(.42*fade)+")";
    c.fillRect(view.camX-halfW,view.camY-halfH,2*halfW,2*halfH);
  }
  if(p.phase==="slam")omen(c,g,view,halfW,halfH,k);
  if(["muster","hush","ritual","scatter"].includes(p.phase))tribunal(c,g,k);
  if(p.phase==="gate"||p.phase==="islands"&&p.elapsed<.62){
    for(const [a,b] of world.gates){
      if(Math.min(a[0],b[0])>view.camX+halfW+30||Math.max(a[0],b[0])<view.camX-halfW-30||
         Math.min(a[1],b[1])>view.camY+halfH+105||Math.max(a[1],b[1])<view.camY-halfH-20)continue;
      gate(c,g,[a,b]);
    }
  }
  if(p.phase==="islands"){
    if(p.huntIn!=null){
      const [cx,cy]=g.layout[4],r=campaign.rift.huntRadius;
      c.save();c.translate(cx,cy);
      const left=Math.max(1,Math.ceil(p.huntIn));
      c.fillStyle="#e8aa2010";c.strokeStyle="#ffc454aa";c.lineWidth=2;
      c.beginPath();c.arc(0,0,r,0,tau);c.fill();
      c.setLineDash([12,10]);c.stroke();c.setLineDash([]);
      c.beginPath();c.arc(0,0,r-6,-tau/4,tau*(.75-p.huntIn/campaign.rift.huntWarning));
      c.lineWidth=4;c.strokeStyle=gold;c.stroke();
      label(c,"◆  "+left+"s",0,-r-24,20);
      c.restore();
    }
    if(p.hunt!=null||p.taken)vault(c,g,...g.layout[4],p.hunt??5,p.claimAge||0);
    const [x,y]=homeChest(g);
    if(!p.carriedBank&&Math.abs(x-view.camX)<halfW+300&&Math.abs(y-view.camY)<halfH+330){
      const can=distance(f,x,y)<=world.rules.bank;
      if(!can)label(c,"HOME CHEST",x,y-28*world.scale,23);
      // Keep the proximity marker on the paving, clear of the lock and lid.
      c.strokeStyle=can?ice:"#ffe8a589";c.lineWidth=3;
      c.beginPath();c.ellipse(x,y+3*world.scale,18*world.scale,9*world.scale,0,-.34,Math.PI+.34);c.stroke();
    }
  }
  if(p.locked){c.restore();return}
  for(const [id,x,y,coins,gems,age] of p.drops){
    if(Math.abs(x-view.camX)>halfW+60||Math.abs(y-view.camY)>halfH+60)continue;
    const near=distance(f,x,y)<=world.rules.reach,phase=g.calm?0:g.time*3+id;
    const col=gems?ice:gold;
    oval(c,x,y,20,7,"#100e17ab");
    if(near){
      c.strokeStyle=col;c.lineWidth=1.6;c.beginPath();c.ellipse(x,y,23,10,0,0,tau);c.stroke();
    }
    const flight=g.calm?1:Math.min(1,(age+(performance.now()-p.received)/1000)/.68);
    const v=y-13+Math.sin(phase)*2-62*Math.sin(Math.PI*flight);
    if(flight<1){
      for(let i=0;i<8;i++){
        const d=42*Math.sin(Math.PI*flight),a=i*2.4;
        oval(c,x+d*Math.sin(a),v+d*.66*Math.cos(a),5,4,i%2?gold:"#be741a");
      }
    }
    flare(c,x,v,32,col);
    if(coins){
      for(const [off,h] of [[-7,0],[6,2],[0,-5]]){
        oval(c,x+off,v+h,9,6,"#73360c");oval(c,x+off,v+h-3,9,5,"#ffd55f");
        oval(c,x+off,v+h-3,6,3,"#dc8622");oval(c,x+off-1,v+h-4,4,2,"#ffe384");
      }
    }
    if(gems)label(c,"♦",x,v-(coins?12:2),34,col);
    if(near)label(c,[coins?coins+"g":"",gems?gems+"♦":""].filter(Boolean).join(" "),x,y-46,14,col);
  }
  c.restore();
}

function tempest(c,w,h,t,age,calm,heat){
  const strength=.58+.42*ease(age*5);
  c.save();c.globalAlpha=strength;
  const shade=c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.min(w,h)*.69);
  shade.addColorStop(0,"#08021900");shade.addColorStop(.24,"#08021a29");
  shade.addColorStop(.56,"rgba("+Math.round(4+33*heat)+",3,20,.79)");shade.addColorStop(1,"#01020afc");
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  c.globalAlpha*=.095;
  for(let i=0;i<14;i++){
    const u=(i*.382+t*.076)%1;
    flare(c,(u*1.6-.3)*w,(.48+.5*Math.sin(i*2))*h,w*.31,"#47497c");
  }
  if(!calm){
    const second=age>=2.65;
    const flash=Math.max(0,second?.62-(age-2.65)*2.8:1-age*3.6);
    if(flash>0){
      c.globalAlpha=flash*.73;c.fillStyle="#a6cfff50";c.fillRect(0,0,w,h);
      const start=w*(second?.74:.22);
      c.beginPath();c.moveTo(start,0);
      for(let j=1;j<=18;j++){
        const x=start+Math.sin(j*21)*23+j*4,y=h*.032*j;
        c.lineTo(x,y);
        if(j%5===0){
          c.lineTo(x+31,y+9);c.lineTo(x+23,y+21);c.lineTo(x+58,y+41);c.moveTo(x,y);
        }
      }
      c.strokeStyle="#b4eaff";c.shadowColor="#036bff";c.lineWidth=3;c.shadowBlur=15;c.stroke();
    }
    c.shadowBlur=0;c.globalAlpha=.31*strength*(1-heat);c.strokeStyle="#95abff";c.lineWidth=1.3;
    c.beginPath();
    for(let i=0;i<130;i++){
      const x=w*((i*.618+t*.44)%1),y=h*((i*.371+t*1.16)%1);
      c.moveTo(x,y);c.lineTo(x+8,y+16);
    }
    c.stroke();
  }
  c.restore();
}

// Keep the full combat view. The matte rolls away on the launch.
function trialFrame(c,w,h,p,k,calm){
  const {phase}=p,mid=w/2;
  const amount=phase==="dusk"?ease(k*2):phase==="scatter"?1-ease(k):1;
  const bar=Math.min(62,h*.076)*amount;
  c.save();
  if(p.stage){
    const veil=phase==="muster"?1:phase==="hush"?1-ease(k):0;
    const shade=c.createRadialGradient(mid,h*.48,h*.15,mid,h*.48,Math.min(w,h)*.69);
    shade.addColorStop(0,"#04011800");shade.addColorStop(.59,"#09042180");shade.addColorStop(1,"#030211fb");
    c.globalAlpha=amount*(.63+.37*veil);
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    if(veil>0&&!calm){
      c.globalAlpha=.19*veil;c.fillStyle="#16041d";c.fillRect(0,0,w,h);
    }
  }
  c.globalAlpha=.95;c.fillStyle="#020108";
  c.fillRect(0,0,w,bar);c.fillRect(0,h-bar,w,bar);
  if(phase==="ritual"){
    const title="THE  DEMON’S  TRIAL    ◆    "+Math.max(1,Math.ceil(p.duration*(1-k)));
    c.globalAlpha=1;
    const y=Math.max(bar/2,13),size=Math.min(19,w/18,h*.035);
    const span=Math.min(size*8,w*.36);
    for(const sign of [-1,1]){
      const start=mid+sign*span,end=mid+sign*Math.min(w*.49,span+116);
      const stroke=c.createLinearGradient(start,0,end,0);
      stroke.addColorStop(0,"#e7aa68");stroke.addColorStop(1,"#00000000");
      c.fillStyle=stroke;c.fillRect(start,y,end-start,1);
    }
    label(c,title,mid,y+1,size,"#f5d0a6",span*1.88);
    c.globalAlpha=ease(k*14)*ease((1-k)*14);
    label(c,"Fight for my amusement, mortals!",mid,h-y,Math.min(20,w/19,h*.037),"#ffe1bb",w*.94);
  }
  c.restore();
}
export function phaseHud(c,h,w,height){
  const p=h.port,world=h.layout[7],rules=world.rules,f=h.player,home=mine(p,f);
  const mid=w/2,k=progress(p),seconds=Math.ceil((1-k)*p.duration),phase=p.phase;
  const find=id=>h.rows.find(r=>r.id===id);
  const hint=(line,color=gold,y=height*.22,size=18,right=false)=>{
    const span=Math.min(w-18,Math.max(260,line.length*size*.61+38));
    const x=right?w-14-span/2:mid;
    plate(c,x-span/2,y-size-3,span,size*2+6);
    label(c,line,x,y+1,size,color,span-16);
  };
  if(!home)return;
  const island=isChallenge(world.island)?challengeTitle(world.island):"PACIFIC RIFT";
  if(phase==="gate"){
    hint(island+"   ·   "+seconds,gold,48,21);
    hint(p.carriedBank?"Carry 10,000 gold to win   ·   Lose 10% on death   ·   Gates in "+seconds+"s":"Bank "+rules.goal.toLocaleString("en-US")+" gold to win   ·   Gates open in "+seconds+"s",ice,102,16);
  }else if(phase==="islands"){
    const rune=!f.down?nearPortal(world,f):-1;
    // Leave room beneath the scaled clock for the first hint.
    const offset=Math.max(0,43*(h.uiScale??1)-44);
    if(p.huntIn!=null){
      const left=Math.max(1,Math.ceil(p.huntIn-(performance.now()-p.received)/1000));
      hint("Treasure chest in "+left+(left===1?" second":" seconds"),left<=5?gold:ice,68+offset,16);
    }else if(p.hunt!=null){
      hint("TREASURE HUNT    ◆    "+campaign.rift.huntGold+" GOLD",gold,68+offset,16);
      if(home.progress>0){
        const span=Math.min(300,w*.52);
        plate(c,mid-span/2,height*.65,span,21);
        c.fillStyle="#ecae38";c.fillRect(mid-span/2+3,height*.65+3,(span-6)*home.progress,15);
        label(c,"Hold the circle   ·   "+Math.ceil((1-home.progress)*campaign.rift.huntHold)+"s",mid,height*.65+10,15,"#fff");
      }else if(p.hunt<5)hint("A treasure has appeared at the center!",ice,114+offset,16);
    }else if(p.taken)hint((find(p.taken)?.name||"Pirate")+" claimed the treasure!",gold,68+offset);
    const at=offset+(p.hunt!=null&&p.hunt<5?159:p.huntIn!=null||p.hunt!=null||p.taken?115:70);
    if(rune>=0)hint("Walk through  →  "+directions[world.links[rune]],rune%2?"#dfbaff":ice,at);
    else if(h.harborHint?.end>h.time)hint(h.harborHint.text,gold,at);
    else if(!p.carriedBank&&!f.down&&distance(f,...world.bases[home.port].chest)<=rules.bank)
      hint(!f.powerups&&!home.gems?"Your treasure is secure":
        home.bankWait>0?"Bank interrupted  ·  "+home.bankWait.toFixed(1)+"s":
        "Banking  ·  "+(f.powerups+home.gems*rules.gem)+" gold left",home.bankWait>0?"#ffa07a":ice,at);
  }else if(["dusk","lift","stun","seal","slam","extract"].includes(phase)){
    const heat=phase==="dusk"?0:phase==="lift"?ease(k):1;
    tempest(c,w,height,h.time,phase==="dusk"?k*p.duration:campaign.rift.dusk,h.calm,heat);
  }else if(phase==="ritual"&&p.standalone){
    hint("THE  DEMON’S  TRIAL    ◆    "+Math.max(1,seconds),"#ffe4b9",height*.12,21);
    label(c,"Fight for my amusement, mortals!",mid,height*.85,20,"#ffce94");
  }else if(phase==="prize"&&!p.standalone){
    const row=find(p.winner||p.champion);
    hint("DEMON’S  CHAMPION",gold,height*.12,28);
    if(row)hint(row.name+"    ·    "+row.look.name,ice,height*.12+63,20);
    hint("+"+p.prizePaid.toLocaleString("en-US")+" GOLD",gold,height*.82,25);
  }else if(phase==="recall"){
    hint("+"+p.prizePaid.toLocaleString("en-US")+" GOLD    ·    "+(find(p.champion)?.name||"Champion"),gold,height*.12,20);
  }else if(p.stage&&!p.locked){
    const last=phase!=="battle",time=seconds+(last?0:campaign.rift.last);
    const title=phase==="last"?"FINAL STAND":last?"SUDDEN DEATH":"THE DEMON’S TRIAL";
    if(last){
      const vignette=c.createRadialGradient(mid,height/2,w*.22,mid,height/2,w*.63);
      vignette.addColorStop(0,"#9f000000");vignette.addColorStop(1,"#b70c0077");
      c.fillStyle=vignette;c.fillRect(0,0,w,height);
    }
    hint(title+"   ·   "+Math.floor(time/60)+":"+String(time%60).padStart(2,"0"),last?"#ff7359":gold,37,19,true);
    if(last){
      const names=p.ships.filter(s=>s.alive).map(s=>find(s.id)?.name).join("   ·   ");
      hint((home.alive?"Alive":"Spectating")+"    /    "+names,ice,83,15,true);
    }
  }
  if(!p.standalone&&["dusk","lift","stun","seal","slam","extract","muster","hush","ritual","scatter"].includes(phase)){
    trialFrame(c,w,height,p,k,h.calm);
  }
  if(["extract","muster","recall","return"].includes(phase)){
    const enter=phase==="muster"||phase==="return";
    const crossing=!p.standalone&&(phase==="muster"||phase==="extract");
    const fade=crossing?.54:.12;
    const remaining=(enter?k:1-k)*p.duration;
    c.save();
    if(crossing&&!h.calm&&remaining<1.17){
      // Collapse into the island seal, then open out from the arena centre.
      const aperture=ease(remaining/1.17),r=aperture*Math.hypot(w,height)*.58;
      const y=height*.5+(enter?0:Math.min(height*.1,65));
      const rim=c.createRadialGradient(mid,y,r*.54,mid,y,r+height*.18);
      rim.addColorStop(0,"#01020b00");
      rim.addColorStop(.45,enter?"#231d48aa":"#3f0b22aa");
      rim.addColorStop(1,"#04020a");
      c.fillStyle=rim;c.globalAlpha=1-aperture;c.fillRect(0,0,w,height);
    }
    c.globalAlpha=ease(1-remaining/fade);
    c.fillStyle=crossing?"#04020a":phase==="return"||phase==="recall"?"#041d22":"#24071d";
    c.fillRect(0,0,w,height);c.restore();
  }
}
