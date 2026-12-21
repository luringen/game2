import {shuriken} from "./spell-art.js";
import {glow} from "./scenery.js";
import {sfx} from "./audio.js";

const lime="#baff48", ink="#091819", brass="#dfab58", mint="#5affd9";
const knife=new Path2D("M1 -3 L14 -6 L33 -1 L13 5 L1 3Z");
const katana=new Path2D("M2 -3 Q39 -3 61 -12 Q56 -1 36 1 L2 3Z");
const needle=new Path2D("M-12 0 L-5 -5 L21 0 L-5 5Z");
const cuff=new Path2D("M0 -4 L10 -3 L12 0 L10 3 L0 4 L-2 0Z");
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>x*x*(3-2*x);
function stroke(c,color,w,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function plate(c,path,fill,edge,width=1){
  c.fillStyle=fill;c.fill(path);c.lineWidth=width;c.strokeStyle=edge;c.stroke(path);
}
function ring(c,r,color,w,start=0,end=2*Math.PI){
  c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}

// Shoulder, elbow and wrist follow the same release pose as the projectile.
function arm(c,x,y,side,open){
  c.save();
  const ex=x*.47-1,ey=y*.51+side*11;
  stroke(c,ink,8,4,side*8,ex,ey,x,y);
  stroke(c,"#434238",5,4,side*8,ex,ey,x,y);
  c.translate(x,y);c.rotate(Math.atan2(y-ey,x-ex));
  c.save();c.translate(-12,0);
  plate(c,cuff,"#263336",ink,1.4);
  stroke(c,brass,1.4,1,-3,1,3);
  stroke(c,lime,1.1,3,-2,8,0,3,2);
  c.restore();
  stroke(c,ink,7,-2,0,1,0);
  for(let j=-1;j<=1;j++){
    const end=2+open*(j===0?4:3);
    stroke(c,"#8d693b",1.65,0,j*1.8,end,j*(1.55+open));
    stroke(c,"#ffe2a1",.75,1,j*1.8,end,j*(1.55+open));
  }
  stroke(c,brass,2,-1,-3*side,2,-2*side);
  c.restore();
}
function disc(c,t,size){
  c.save();c.rotate(t*10);c.scale(size,size);
  glow(c,0,0,28,"#11ffba72");
  ring(c,10,ink,6);ring(c,11,mint,2);ring(c,7,brass,1);
  for(let i=0;i<3;i++){
    c.rotate(Math.PI*2/3);
    ring(c,14,"#d4fff8",1.7,0,1.4);
    stroke(c,mint,2,7,-4,15,0,10,3);
  }
  c.restore();
}
function cut(c,u,saber){
  const swing=ease(clamp(u*1.58)),fade=clamp((1-u)*5);
  const a=-1.24+2.48*swing;
  const x=22+6*Math.sin(swing*Math.PI),y=8*Math.sin(a);
  c.save();c.globalAlpha*=fade;
  // Sweep from the wrist to the curved tip, including the offset of the guard.
  c.save();c.translate(x,y);c.rotate(a-(saber?.18:.03));
  for(let i=0;i<4;i++){
    const span=Math.min(swing*2.48,.46+i*.21)*(1-u*u);
    ring(c,(saber?65:36)-i*2,i===0?"#dcffbf":"#63ff8066",i===0?1.8:2,-span,0);
  }
  c.restore();
  arm(c,11,-14,-1,.45);
  arm(c,x,y,1,0);
  c.translate(x,y);c.rotate(a);
  stroke(c,ink,5,-11,0,5,0);
  for(let i=-9;i<0;i+=3)stroke(c,brass,1,i,-2,i+1,2);
  c.translate(4,0);
  stroke(c,ink,4,-2,-7,1,0,-2,7);stroke(c,brass,2,-2,-7,1,0,-2,7);
  if(saber){
    glow(c,31,-2,39,"#52ff4266");
    plate(c,katana,"#cdffaa","#35ff69",2);
    stroke(c,"white",1.3,1,0,33,-1,50,-6);
  }else{
    plate(c,knife,"#92a7a5",ink,1.8);
    stroke(c,"#edffee",1.3,2,3,13,4,30,-1);
    stroke(c,"#163d32",3,2,0,15,-1,22,-1);
    stroke(c,lime,1,3,0,17,-1);
  }
  c.restore();
}

export function jetGrip(c,f,t,record){
  c.lineCap=c.lineJoin="round";
  const age=t-f.swingAt,duration=f.saber?.56:.26;
  if(f.spell==="q"&&age>=0&&age<duration&&!(f.firedAt>f.swingAt)){
    cut(c,age/duration,f.saber);return;
  }
  const elapsed=t-(f.firedAt??-5);
  const sniper=f.gunSlot==="r"&&t-f.voidAt<1.55&&!(f.swapAt>f.voidAt);
  const arc=!sniper&&f.hero.weapon===3,shell=!sniper&&f.hero.weapon===2;
  const rapid=!sniper&&!arc&&!shell&&f.level>=3;
  const period=sniper?1.55:arc?.59:shell?(f.level>=8?.49:.7):rapid?(f.level>=14?.09:.11):f.level===2?.23:.34;
  const u=clamp(elapsed/period),recover=Math.sin(Math.PI*u);
  const snap=ease(clamp(elapsed/.027))*(1-ease(clamp((elapsed-.027)/(rapid?.063:.145))));
  const lift=Math.max(0,-Math.sin(f.visualAim??f.angle))**3;
  const swap=Math.sin(Math.PI*clamp((t-(f.swapAt??-1))/.21));
  const wind=f.hero.storm>0?Math.min(1,f.hero.storm*6,(1-f.hero.storm)*6):0;
  const x=20+lift*6+(sniper?-5:arc?4:shell?12:rapid?6:10)*snap-4*recover-5*swap-5*wind;
  const y=8+lift*10+(shell?6:3)*recover-7*snap+3*wind+Math.sin(t*4)*.68;
  const brace=arc||sniper;
  const axis=brace?lift*16:y;
  arm(c,brace?x+4:11+4*recover,brace?axis-5:-13-2*snap,-1,brace?0:.45);
  arm(c,x,y,1,brace?0:snap);
  c.translate(x+7,axis);
  if(f.shotView&&f.muzzle?.at!==f.firedAt)record(c,f);
  if(sniper){
    stroke(c,ink,8,-11,0,10,0);stroke(c,brass,4,-11,0,10,0);
    c.translate(10,0);plate(c,needle,"#233930",lime,1.5);
    stroke(c,"white",1.4,-5,0,20,0);
    ring(c,7,brass,1.5);ring(c,4,lime,1);
    if(snap)glow(c,18,0,30*snap,"#caff85d0");
  }else if(arc){
    disc(c,t,.82-.38*snap);
  }else{
    const size=Math.max(1-ease(clamp(elapsed/.027)),ease(clamp((u-.22)*2.5)));
    if(size<.01)return;
    if(rapid){
      ring(c,11,lime,1.3,t*12,t*12+1.6);
      ring(c,11,brass,1.3,t*12+Math.PI,t*12+Math.PI+1.6);
    }
    for(let i=shell?-1:0;i<=(shell?1:0);i++){
      c.save();c.translate(-Math.abs(i)*4,i*9*size);
      shuriken(c,t*.024+recover*.07+i*.04,size*(shell?.46:rapid?.58:.76));
      c.restore();
    }
  }
}

export function jetShot(c,slot,id,t,pellet){
  const beam=slot==="r",arc=slot==="arc",shell=slot==="shell";
  const thin=shell&&pellet%2===1;
  const len=beam?230:arc?68:shell?28:46;
  const trail=c.createLinearGradient(-len,0,0,0);
  trail.addColorStop(0,"#37ff7300");trail.addColorStop(1,arc?mint:lime);
  stroke(c,trail,thin?1.6:beam?8:arc?9:4,-len,0,0,0);
  if(thin)return;
  if(beam){
    stroke(c,"#efffd9",2.4,-len,0,12,0);
    plate(c,needle,"white",lime,1.6);
  }else if(arc)disc(c,t,1);
  else if(slot==="blade"){
    stroke(c,lime,4,-5,-9,3,0,-5,9);stroke(c,"white",1.6,-5,-9,3,0,-5,9);
  }else shuriken(c,t+id,shell?.54:.8);
}

// Short pitched attacks with a shared metallic overtone. No audio files per shot.
export function jetSound(m,f){
  const c=sfx.ctx;if(!c)return;
  const volume=f.isPlayer?1:.32;
  function tone(start,end,length,amp,type="triangle",delay=0){
    const t=c.currentTime+delay,o=c.createOscillator(),gain=c.createGain();
    o.type=type;o.frequency.setValueAtTime(start,t);
    o.frequency.exponentialRampToValueAtTime(end,t+length);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(amp*volume,t+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    o.connect(gain);gain.connect(sfx.master);o.start(t);o.stop(t+length);
  }
  if(m.slot==="r"){tone(2600,125,.53,.2);tone(168,42,.49,.25,"sine")}
  else if(m.saber){tone(110,680,.24,.14);tone(560,70,.46,.16,"triangle",.085)}
  else if(m.slot==="q"){tone(1950,430,.16,.13);tone(3300,2700,.12,.046,"sine")}
  else if(m.n===3){tone(212,910,.31,.15);tone(418,138,.44,.12,"sine")}
  else{
    const fan=m.n===2,fast=f.level>=3&&!fan;
    tone(fan?780:fast?1060+((m.firstShot??0)%2)*110:1310,205,fast?.085:.165,.12);
    tone(2590,1750,fast?.065:.14,.052,"sine");
    if(fan){tone(135,45,.29,.26,"sine");tone(910,170,.19,.14,"triangle",.018)}
  }
}
