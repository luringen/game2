import {sfx} from "./audio.js";

const tau=Math.PI*2, ice="#cdffff", gold="#ffcd75", teal="#39ecf9";
const fang=new Path2D("M23 0Q5 -4 -8 -12L-5 -5L-24 -2L-10 2L-15 9Q5 8 23 0");
const fin=new Path2D("M-32 6Q-8 -4 -15 -36Q7 -32 23 5Q-4 0 -32 6");
const tooth=new Path2D("M-6 0Q-5 12 1 20Q1 13 6 0L0 -3Z");
const facet=new Path2D("M0 -3L1 20Q1 13 6 0Z");
const eye=new Path2D("M-11 -7Q-5 10 11 4Q6 -4 -11 -7");
const foam=new Path2D("M-51 1Q-26 -13 1 -5T56 1Q27 3 1 -1T-51 1");
const sounds={
  a:[.19,3100,380,168],m:[.34,370,1450,112],q:[.23,2000,530,205],
  e:[.68,410,1780,126],r:[.85,230,1280,84],snap:[.21,600,2700,190],
  spray:[.13,2400,670,150],rupture:[.25,3900,260,125],parry:[.2,4700,870,380],
  breakwater:[.29,1700,240,111],undertow:[.4,1100,190,90],maw:[.55,2150,130,73]
};

export function surfEvent(g,m,f){
  const k=m.effect;
  if(f&&k.length===1){
    f.spell="surf-"+k;f.castAge=0;f.swingAt=g.time;f.recoil=k==="a"?5:3;
    if(k==="a"){f.firedAt=g.time;f.fireAngle=m.a}
  }
  const distance=Math.hypot(m.x-g.player.x,m.y-g.player.y);
  if(distance>1450)return;
  const gain=(f?.isPlayer ? .75 : .38)*Math.max(0,1-distance/1200);
  if(gain){
    const [duration,from,to,hz]=sounds[k];
    sfx.brush(duration,from,to,.21*gain);
    sfx.thump(hz,hz*.45,duration*.8,.19*gain);
    if(k==="rupture"||k==="parry")sfx.pulse(615,.12,.08*gain);
  }
  if(k==="maw"&&!g.calm&&distance<420)g.shake=Math.max(g.shake,3*(1-distance/420));
  if(f?.isPlayer&&k==="rupture")g.floaters.push({x:m.x,y:m.y-60,vy:-52,text:"SALTBITE +8",color:gold,outline:"#062338",size:15,life:.66,max:.66});
  const list=g.surfFX??=[];
  if(list.length>=40)list.shift();
  list.push({...m,start:g.time});
}

function crest(c,x,y,angle,size,col){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  c.fillStyle=col;c.fill(foam);c.restore();
}
function arc(c,r,start,end,col,width){
  c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
function teeth(c,r,open,col){
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    c.translate(0,-r*open*.62);
    c.beginPath();c.moveTo(-r*.76,0);c.quadraticCurveTo(0,-r*.55,r*.76,0);
    c.strokeStyle=col;c.lineWidth=4;c.stroke();
    for(let i=-4;i<=4;i++){
      c.save();c.translate(i*r*.158,r*(-.27+i*i*.012));c.rotate(i*.115);
      c.scale(1.3,1+(i%2===0?.8:.2)*(1-open*.6));c.fillStyle=col;c.fill(tooth);
      c.fillStyle="#fffbe4b0";c.fill(facet);c.restore();
    }
    c.restore();
  }
}

export function fangArt(c,x,y,a,t){
  c.save();c.translate(x,y);c.rotate(a);
  c.fillStyle="#052755";c.strokeStyle="#158ad8";c.lineWidth=4;c.stroke(fang);c.fill(fang);
  c.globalCompositeOperation="lighter";
  for(let i=0;i<6;i++){
    const u=(t*4+i/6)%1;
    crest(c,-24-u*55,Math.sin(i*3+t*14)*u*13,.05*Math.cos(i),.67-u*.45,"#32dfff85");
  }
  c.scale(.95,.74);c.fillStyle=teal;c.fill(fang);
  c.scale(.9,.52);c.fillStyle=ice;c.fill(fang);c.restore();
}

export function surfField(c,[owner,kind,x,y,r,left,a,charged],g,t){
  const ally=owner===g.netId;
  const color=ally?teal:"#ff805c";
  const remaining=Math.max(0,left-Math.min(.055,g.time-g.battleAt));
  c.save();c.translate(x,y);c.rotate(a);
  if(kind==="breakwater"){
    const col=charged?gold:color;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-1.05,1.05);c.closePath();
    c.fillStyle=col+"26";c.fill();
    arc(c,r,-1.05,1.05,col,2);arc(c,r-6,-1.05,1.05-2.1*Math.min(1,remaining/.48),ice,3);
    const water=c.createLinearGradient(10,0,45,0);
    water.addColorStop(0,"#10728b00");water.addColorStop(1,col+"ad");
    c.fillStyle=water;c.fillRect(10,-72,34,144);
    for(let i=-1;i<=1;i++)crest(c,44,i*47,Math.PI/2,.56,ice);
    c.restore();return;
  }
  const maw=kind==="maw",u=1-Math.min(1,remaining/(maw?1.05:1.6));
  const depth=c.createRadialGradient(0,0,0,0,0,r);
  depth.addColorStop(0,"#010922da");depth.addColorStop(.78,"#063c68ab");depth.addColorStop(1,color+"44");
  c.fillStyle=depth;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  arc(c,r,0,tau,color,2);
  arc(c,r-4,-Math.PI/2,tau*u-Math.PI/2,ice,3);
  for(let i=0;i<12;i++){
    const rotation=i*tau/12+t*(maw ? .75 : 2.6);
    const radius=r*(.58+.29*Math.sin(i*3+t*3));
    crest(c,Math.cos(rotation)*radius,Math.sin(rotation)*radius,rotation+1.15,.42,color+"97");
  }
  if(maw){
    c.rotate(-a);
    // The pair of eyes flares just before the jaws clamp shut.
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);c.translate(-32,-22);
      c.globalAlpha=.35+u*.65;
      c.shadowColor=color;c.shadowBlur=10;c.fillStyle=color;c.fill(eye);
      c.scale(.55,.55);c.fillStyle=ice;c.fill(eye);c.restore();
    }
    teeth(c,r,1-u**6*.82,color);
    c.rotate(t*4);c.translate(r*.58,0);c.rotate(Math.PI/2);
    const enamel=c.createLinearGradient(-10,-32,7,6);
    enamel.addColorStop(0,ice);enamel.addColorStop(.24,"#168da7");enamel.addColorStop(.68,"#0a1a48");enamel.addColorStop(1,color);
    c.fillStyle=enamel;c.strokeStyle=ice;c.lineWidth=1.6;c.fill(fin);c.stroke(fin);
    crest(c,-14,6,-.13,.64,ice);
    crest(c,-24,10,-.27,.55,color);
  }else{
    for(let i=0;i<3;i++){
      c.rotate(tau/3);const angle=-t*4;
      arc(c,r*(1-u)*.75+5,angle,angle+1.53,color,3);
    }
  }
  c.restore();
}

export function surfDetails(c,g,t){
  const b=g.battle;
  for(const [owner,id,kind,left] of b.salt||[]){
    if(owner!==g.netId&&id!==g.netId)continue;
    const f=g.fighters.find(v=>v.id===id);
    if(f?.hero?.hidden&&id!==g.netId)continue;
    const unit=!f&&b.units.find(v=>v[0]===id);
    if(!f&&!unit)continue;
    c.save();c.translate(f?.x??unit[2],f?.y??unit[3]);
    const hex=g.fighters.find(v=>v.id===owner)?.look.key==="hex";
    const color=id===g.netId?"#ff8760":hex?"#de89ff":gold;
    arc(c,45,.3,.3+2.54*left/(hex?4:3),color,2.4);
    c.translate(0,43);c.scale(.65,.65);c.fillStyle=color;c.fill(tooth);c.restore();
  }
  if(!g.surfFX)return;
  g.surfFX=g.surfFX.filter(m=>g.time-m.start<.43);
  for(const m of g.surfFX){
    const u=(g.time-m.start)/.43,k=m.effect,col=k==="rupture"||m.charged||k==="parry"?gold:teal;
    c.save();c.translate(m.x,m.y);c.rotate(m.a);
    c.globalAlpha=1-u;
    if(k==="maw"){
      c.rotate(-m.a);teeth(c,m.radius*(1-u*.48),.18,ice);
    }
    if(k==="breakwater")arc(c,m.radius*(1-(1-u)**5),-1.05,1.05,col,13*(1-u));
    if(k==="a"||k==="e"||k==="q")c.translate(36,0);
    c.globalCompositeOperation="lighter";
    const count=m.radius?16:7;
    for(let i=0;i<count;i++){
      const angle=(i/count-.5)*(k==="breakwater"?2.1:tau);
      const size=m.radius||(k==="snap"?116:44);
      const r=size*(k==="undertow"||k==="snap"?1-u:Math.sqrt(u))*(.8+.2*Math.sin(i*31));
      crest(c,Math.cos(angle)*r,Math.sin(angle)*r,angle+.33,(1-u)*(m.radius ? .58 : .26),i%3?col:ice);
    }
    c.restore();
  }
}
