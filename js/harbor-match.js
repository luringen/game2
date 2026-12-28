// Match controls, camera and world effects. Only the server grants loot or changes phase.
import {campTime} from "./campaign-feedback.js";
import {riftSound} from "./rift-audio.js";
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
    if(p&&!p.standalone&&typeof createImageBitmap==="function")preloadSatchel();
    g.campaignText=null;
    g.harborActors?.clear();
    for(const f of g.fighters){
      f.goldLoss=f.pack=f.receipts=f.experience=f.bagGain=f.lootFlights=f.coinsWon=f.deposit=f.plunder=null;
      f.bountyGold=0;
      f.damageAt=-Infinity;
      f.trialHidden=false;f.trialDepth=0;
    }
  }
  if(!p){g.port=null;g.riftLord=null;g.portBlocks=g.portCollision=g.gateCollision=g.islandCollision=g.collisionOverlay=null;return}
  p.received=performance.now();
  if(p.phase!==prev?.phase){
    if(p.phase!=="dusk")g.input.clear();
    g.harborHint=null;
    if((!prev||p.stage)&&!g.trialScene)g.prepareTrial?.().catch(error=>console.warn("Trial art unavailable",error));
    if(g.portBlocks){
      g.blocks=g.baseBlocks=g.portBlocks[p.stage];
      g.portCollision[0]=p.phase==="gate"?g.gateCollision:g.islandCollision;
      g.room=p.stage?trial:{width:g.layout[2],height:g.layout[5]};
    }
    for(const f of g.fighters){f.trialHidden=p.locked&&p.phase!=="victory";f.trialDepth=0}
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
  if(key==="F8"){
    g.collisionOverlay=g.collisionOverlay?null:drawCollisions;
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
    // During the launch the server already holds the landing coordinates.
    // Track the same interpolated position used by liftPirate.
    if(p.phase==="scatter"){
      const [x,y]=g.layout[7].rules.muster[mine(p,f).port],u=ease(progress(p));
      return view(mix(x,f.x,u),mix(y,f.y,u));
    }
    // Let Game.view use the local player's normal campaign tracking,
    // including aim lead, leaps, and the snap on each new life.
    if(p.champion||(!mine(p,f)?.alive&&["last","sudden"].includes(p.phase))){
      const target=g.fighters.find(q=>q.id===p.champion)||g.fighters.find(q=>mine(p,q)?.alive);
      if(target)return view(target.x,target.y);
    }
    return null;
  }
  if(p.locked)return view(f.x,f.y-40);
  return null;
}

function ward(c,x,y,t,r,col,opacity=1){
  c.save();c.translate(x,y);c.scale(r/100,r/153);c.globalAlpha*=opacity;
  oval(c,0,0,93,93,"#040321cc");
  c.globalCompositeOperation="lighter";
  flare(c,0,0,147,col);
  c.lineWidth=1.6;c.shadowBlur=9;c.shadowColor=col;
  c.rotate(t*.42);
  for(const a of [74,79,99]){
    c.beginPath();c.arc(0,0,a,0,tau);c.strokeStyle=col;c.stroke();
  }
  for(let n=0;n<25;n++){
    c.rotate(tau/25);
    c.beginPath();c.moveTo(-2,-95);c.lineTo(-2,-82);c.lineTo(3,-90);c.lineTo(-5,n%2?-93:-86);c.stroke();
  }
  c.rotate(-t*.73);c.lineWidth=2.2;c.strokeStyle="#acdfff";
  c.beginPath();
  for(let i=0;i<5;i++)c.lineTo(74*Math.sin(i*tau*.4),-74*Math.cos(i*tau*.4));
  c.closePath();c.stroke();
  c.restore();
  c.save();c.translate(x,y);c.globalAlpha*=opacity;
  for(let i=0;i<32;i++){
    const a=2.4*i+t*1.4,u=(t*.54+i*.617)%1;
    const px=Math.cos(a)*r*(.5+.32*Math.sin(i)),py=Math.sin(a)*r*.36-r*1.5*u;
    c.globalAlpha=opacity*Math.sin(u*Math.PI);
    if(i%4===0)flare(c,px,py,r*.42,col);
    oval(c,px,py,1.4,2+u*4,i%3?col:"#cdefff");
  }
  c.restore();
}
export function liftPirate(c,g,f){
  const p=g.port,k=progress(p),t=g.time;
  if(p.phase==="scatter"){
    const [x,y]=g.layout[7].rules.muster[mine(p,f).port];
    c.translate((x-f.x)*(1-ease(k)),(y-f.y)*(1-ease(k))-Math.sin(Math.PI*k)*142);
  }
  if(p.phase==="fade")return true;
  if(["lift","extract","linger"].includes(p.phase)){
    const charge=p.phase==="lift",sink=p.phase==="extract",empty=p.phase==="linger";
    const strength=charge?ease(4*k):empty?1-ease(k*1.35):1;
    const r=charge?125*(.52+.48*ease(4*k)) : sink?125-42*ease(k):83-55*ease(k);
    const spin=g.calm?0:t+(sink?k*k:0);
    if(strength>0){
      ward(c,f.x,f.y+32,spin,r,"#b61750",strength);
      // A widening rift beneath the star draws a spiral of embers into its core.
      c.save();c.translate(f.x,f.y+32);c.scale(1,.65);c.globalAlpha=strength;
      const core=charge?ease(k)*.29:sink?.29+.33*ease(k):.62*(1-ease(k*2));
      oval(c,0,0,r*core,r*core,"#06020e");
      c.globalCompositeOperation="lighter";
      const speed=g.calm?0:t*.61+(sink?k*k*.84:empty?.84:0);
      for(let i=0;i<35;i++){
        const u=(speed+i*.618)%1,theta=i*tau/5+u*2.7;
        c.save();c.rotate(theta);c.globalAlpha=strength*Math.sin(Math.PI*u);
        c.strokeStyle=i%3?"#ff4652":"#ffc080";c.lineWidth=i%3?1.6:2.4;
        const x=r*(1.46-u*1.41);
        c.beginPath();c.moveTo(x,0);c.lineTo(x+7,-x*(sink?.27:.1));c.stroke();
        c.restore();
      }
      c.restore();
    }
    f.trialDepth=empty?1:sink?ease(k):0;
    if(f.trialDepth>.995)return true;
  }else if(p.phase==="muster"||p.phase==="return"){
    f.trialDepth=ease(1-k);
    ward(c,f.x,f.y+32,t,106,"#186dff",1-ease((k-.76)*4.2));
    if(f.trialDepth>.995)return true;
  }else return false;
  // Cut the character and satchel at ground level during extraction and arrival.
  if(f.trialDepth>0){
    c.beginPath();c.rect(f.x-260,f.y-390,520,426);c.clip();
  }
}

// A hand-painted apparition over a world-space summoning circle.
function tribunal(c,g,k){
  const [x,y]=arenaCenter,t=g.time,p=g.port.phase,blast=p==="scatter";
  c.save();c.translate(x,y);
  if(blast){
    c.globalAlpha=1-ease(k);
    for(const r of [1120,920,840]){
      c.beginPath();c.ellipse(0,0,12+k*r,10+k*r*.88,0,0,tau);
      c.lineWidth=12;c.strokeStyle="#729aff";c.shadowColor="#112aff";c.shadowBlur=18;c.stroke();
    }
    c.globalAlpha=1-ease(k*2);
  }else if(p==="muster")c.globalAlpha=ease(k*2);
  ward(c,0,0,t,119,"#aa154c",c.globalAlpha);
  const charge=blast?1-ease(k*2):p==="speech"?ease((k-.72)/.28):0;
  const pulse=.5+.5*Math.sin(t*3.4);
  c.translate(0,-153+Math.sin(2*t)*7);
  c.globalCompositeOperation="lighter";
  flare(c,0,45,190,"#731734");
  c.globalCompositeOperation="source-over";
  if(g.riftLord?.naturalWidth)c.drawImage(g.riftLord,-149,-149,298,298);
  c.globalCompositeOperation="lighter";
  for(const s of [-1,1]){
    flare(c,s*5-1,-103,9+4*pulse,"#15adff");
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
function vault(c,g,x,y,age,claim,ceremony){
  const t=g.time,col=ceremony&&age<1?"#4837e9":"#f5a222",r=ceremony?126:campaign.rift.huntRadius;
  const u=ease(age/.55);
  c.save();c.translate(x,y);
  c.strokeStyle=col;c.lineWidth=3;c.shadowBlur=13;c.shadowColor=col;
  c.beginPath();c.arc(0,0,r,0,tau);c.stroke();c.shadowBlur=0;
  flare(c,0,-22,r*1.28,col);oval(c,0,15,80,23,"#10071388");
  const size=(ceremony?235:183)*u;
  paint(c,"watch-vault",Math.min(13,Math.floor(claim*15)),0,62-115*(1-u),size,size);
  for(let i=0;i<32;i++){
    const a=i*2.4+t,v=(t*.7+i*.41)%1;
    if(claim>0){
      const k=ease((claim-.026*i)/1.07);
      if(k===0||k===1)continue;
      const arc=Math.sin(k*Math.PI),px=Math.cos(i*1.43)*r*arc,py=-38-arc*(122+i*4)+(ceremony?-150*k:Math.sin(i)*r*.7*k);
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
      f.pack.bump=now;
      if(f.isPlayer){
        sfx.feedback("gold",1.24);
        if(reach){
          sfx.brush(.18,6200,1700,.12,.06);
          sfx.brush(.24,7100,3450,.09,.16);
          sfx.thump(2130,2050,.23,.041);
        }
      }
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
  if(f.pack&&(f.lootFlights?.length||f.deposit||f.plunder?.length)){
    const [u,v]=f.pack.screen||[];
    const point=f.pack.target&&u!=null?c.getTransform().inverse().transformPoint({x:u,y:v}):{x:f.x,y:f.y-57};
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

function gate(c,g,[a,b]){
  const age=g.port.phase==="gate"?0:g.port.elapsed+(performance.now()-g.port.received)/1000;
  if(age>1.2)return;
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/33);
  const fall=ease(age*2.35);
  for(const h of [99,32]){
    if(168*fall>h)continue;
    for(const [color,width] of [["#140e11",17],["#a06b2c",14],["#413837",10],["#231d24",6]]){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();
      c.moveTo(a[0],a[1]-h+168*fall);c.lineTo(b[0],b[1]-h+168*fall);c.stroke();
    }
  }
  for(let i=0;i<=n;i++){
    c.save();c.translate(mix(a[0],b[0],i/n),mix(a[1],b[1],i/n));
    c.globalAlpha=1-fall;oval(c,0,4,22,10,"#07070ec0");c.globalAlpha=1;
    if(age>0){
      c.globalAlpha=1-ease(age/1.2);
      flare(c,Math.sin(i)*age*32,-age*52,26+age*28,"#b48761");
      oval(c,Math.sin(i*42)*age*70,-Math.sin(Math.PI*age)*52,2,3,gold);
      c.globalAlpha=1;
    }
    c.beginPath();c.rect(-18,-171,36,175);c.clip();c.translate(0,fall*169);
    const steel=c.createLinearGradient(-14,0,14,0);
    for(const [a,col] of [[0,"#171528"],[.28,"#acb8bb"],[.48,"#ffdfaa"],[.51,"#544e58"],[1,"#070918"]])steel.addColorStop(a,col);
    c.fillStyle=steel;c.beginPath();c.moveTo(-9,6);c.lineTo(-9,-98);c.lineTo(-16,-109);c.lineTo(0,-158);
    c.lineTo(16,-109);c.lineTo(9,-98);c.lineTo(9,6);c.fill();
    for(const v of [-105,-38]){
      plate(c,-10,v,20,12,"#bf904e","#4d3430");
      oval(c,0,v+6,3,3,"#f7d092");
    }
    c.restore();
  }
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
    const fade=p.phase==="dusk"?.38+.62*ease(k*1.9):p.phase==="return"||p.phase==="scatter"?1-ease(k):1;
    c.fillStyle="rgba(2,3,19,"+(.42*fade)+")";
    c.fillRect(view.camX-halfW,view.camY-halfH,2*halfW,2*halfH);
  }
  if(["muster","speech","scatter"].includes(p.phase))tribunal(c,g,k);
  if(p.stage&&p.champion&&!p.standalone){
    const target=g.fighters.find(q=>q.id===p.champion);
    const age=k*p.duration+(p.phase==="homefade"?campaign.rift.prize:0);
    if(target)vault(c,g,target.x,target.y+126,age,Math.max(0,age-1),true);
  }
  if(p.phase==="gate"||p.phase==="islands"&&p.elapsed<1.2){
    for(const edge of world.gates)if(distance(f,...edge[0])<halfW+halfH+650)gate(c,g,edge);
  }
  if(p.phase==="islands"){
    for(const [x,y,left] of p.camps||[]){
      if(Math.abs(x-view.camX)>halfW+85||Math.abs(y-view.camY)>halfH+60)continue;
      c.save();c.translate(x,y);
      const color=left<=10?ice:gold;
      plate(c,-55,-18,110,36,left<=10?"#2d9189":"#966832");
      c.strokeStyle=color;c.lineWidth=2.5;
      c.beginPath();c.arc(-32,0,10,-tau/4,tau*(left/campaign.packRespawn-.25));c.stroke();
      c.beginPath();c.moveTo(-32,-7);c.lineTo(-32,0);c.lineTo(-27,3);c.stroke();
      label(c,campTime(left),13,1,22,color);
      c.restore();
    }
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
    if(p.hunt!=null||p.taken)vault(c,g,...g.layout[4],p.hunt??5,p.claimAge||0,false);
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

function tempest(c,w,h,t,age,calm){
  const strength=.48+.52*ease(age*1.5);
  c.save();c.globalAlpha=strength;
  const shade=c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.min(w,h)*.69);
  shade.addColorStop(0,"#08021900");shade.addColorStop(.24,"#08021a29");
  shade.addColorStop(.56,"#040314ca");shade.addColorStop(1,"#01020afc");
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  c.globalAlpha*=.095;
  for(let i=0;i<14;i++){
    const u=(i*.382+t*.076)%1;
    flare(c,(u*1.6-.3)*w,(.48+.5*Math.sin(i*2))*h,w*.31,"#47497c");
  }
  if(!calm){
    const bolt=age<.34?1:2,flash=Math.max(0,1-(bolt===1?age:age-.34)*4.7);
    c.globalAlpha=flash*.82;
    if(flash>0){
      c.fillStyle="#a6cfff50";c.fillRect(0,0,w,h);
      c.beginPath();const start=w*(.5+.4*Math.sin(bolt*52));
      c.moveTo(start,0);
      for(let j=1;j<=18;j++)c.lineTo(start+Math.sin(j*21+bolt)*23-j*4,h*.032*j);
      c.strokeStyle="#b4eaff";c.shadowColor="#036bff";c.lineWidth=3;c.shadowBlur=15;c.stroke();
    }
    c.shadowBlur=0;c.globalAlpha=.34*strength;c.fillStyle="#95abff";
    for(let i=0;i<84;i++)c.fillRect(((i*.618+t*.44)%1)*w,((i*.371+t*.175)%1)*h,7,1);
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
  const island=world.island==="maelstrom"?"MAELSTROM REACH":"PACIFIC RIFT";
  if(phase==="gate"){
    hint(island+"   ·   "+seconds,gold,48,21);
    hint(p.carriedBank?"Carry 10,000 gold to win   ·   Lose 10% on death   ·   Gates in "+seconds+"s":"Bank "+rules.goal.toLocaleString("en-US")+" gold to win   ·   Gates open in "+seconds+"s",ice,102,16);
  }else if(phase==="islands"){
    const rune=!f.down?nearPortal(world,f):-1;
    if(p.huntIn!=null){
      const left=Math.max(1,Math.ceil(p.huntIn-(performance.now()-p.received)/1000));
      hint("Treasure chest in "+left+(left===1?" second":" seconds"),left<=5?gold:ice,68,16);
    }else if(p.hunt!=null){
      hint("TREASURE HUNT    ◆    "+campaign.rift.huntGold+" GOLD",gold,68,16);
      if(home.progress>0){
        const span=Math.min(300,w*.52);
        plate(c,mid-span/2,height*.65,span,21);
        c.fillStyle="#ecae38";c.fillRect(mid-span/2+3,height*.65+3,(span-6)*home.progress,15);
        label(c,"Hold the circle   ·   "+Math.ceil((1-home.progress)*campaign.rift.huntHold)+"s",mid,height*.65+10,15,"#fff");
      }else if(p.hunt<5)hint("A treasure has appeared at the center!",ice,114,16);
    }else if(p.taken)hint((find(p.taken)?.name||"Pirate")+" claimed the treasure!",gold,68);
    const at=p.hunt!=null&&p.hunt<5?159:p.huntIn!=null||p.hunt!=null||p.taken?115:70;
    if(rune>=0)hint("Walk through  →  "+directions[world.links[rune]],rune%2?"#dfbaff":ice,at);
    else if(h.harborHint?.end>h.time)hint(h.harborHint.text,gold,at);
    else if(!p.carriedBank&&!f.down&&distance(f,...world.bases[home.port].chest)<=rules.bank)
      hint(!f.powerups&&!home.gems?"Your treasure is secure":
        home.bankWait>0?"Bank interrupted  ·  "+home.bankWait.toFixed(1)+"s":
        "Banking  ·  "+(f.powerups+home.gems*rules.gem)+" gold left",home.bankWait>0?"#ffa07a":ice,at);
  }else if(["dusk","lift","extract","linger","fade"].includes(phase)){
    tempest(c,w,height,h.time,phase==="dusk"?k*p.duration:campaign.rift.dusk,h.calm);
    if(phase==="dusk")hint("THE  AWAKENING","#a8ccff",height*.13,23);
  }else if(phase==="speech"){
    hint("Fight for my amusement, mortals!","#ffe4b9",height*.85,20);
    label(c,"T H E    A B Y S S A L    J U D G E",mid,height*.85-42,16,"#ff9354");
  }else if(phase==="prize"||phase==="homefade"||phase==="victory"){
    const row=find(p.winner||p.champion);
    hint(phase==="victory"?island+"    ◆    VICTORY":"DEMON’S  CHAMPION",gold,height*.12,28);
    if(row)hint(row.name+"    ·    "+row.look.name,ice,height*.12+63,20);
    if(!p.standalone&&phase!=="victory"&&(k>.19||phase==="homefade"))hint("+"+rules.prize[0].toLocaleString("en-US")+" GOLD",gold,height*.82,25);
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
  if(["fade","muster","homefade","return"].includes(phase)){
    c.save();c.globalAlpha=phase==="fade"||phase==="homefade"?ease(k):1-ease(k*p.duration/campaign.rift.fade);
    c.fillStyle="#000";c.fillRect(0,0,w,height);c.restore();
  }
}
