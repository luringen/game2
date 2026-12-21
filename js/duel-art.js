import {sfx} from "./audio.js";
import {duels} from "./duels.js";

const tau=Math.PI*2;
const colors={star:"#caff53",returner:"#91ff2f",spike:"#72dcff",quill:"#e591ff"};
const blade=new Path2D("M-4 -5Q-4 -14 10 -19L4 -11L6 -3L1 0Z");
const shard=new Path2D("M26 0L-8 -8L-19 0L-8 8Z");
const facet=new Path2D("M26 0L-8 -8L-19 0L-7 -2Z");
const quill=new Path2D("M24 0Q-5 -14 -22 -5L-9 -3L-24 7Q0 3 24 0");
const rune=new Path2D("M0 -16L9 1L0 15L-9 1ZM-14 -6L0 4L14 -6");
const slash=new Path2D("M-50 2Q-8 -13 50 0Q4 -6 -50 2");
const ice=new Path2D("M0 -22V22M-7 -16L0 -9L7 -16M-7 16L0 9L7 16");
const sound={hex:[176,720,2400],jet:[320,3700,620],brine:[550,2900,1300]};

export function duelEvent(g,m,f){
  const k=m.effect,cast=k.length===1;
  if(f&&cast){
    f.spell="surf-"+k;f.swingAt=g.time;f.castAge=0;f.recoil=k==="a"?5:3;
    if(k==="a"){f.firedAt=g.time;f.fireAngle=m.a}
  }
  const d=Math.hypot(m.x-g.player.x,m.y-g.player.y);
  if(d>1300)return;
  const gain=Math.max(0,1-d/1050)*(f?.isPlayer ? .9 : .34);
  if(gain){
    const [hz,from,to]=sound[m.look],big=k==="r"||k==="glacier"||k==="eclipse";
    const span=big ? .47 : k==="hit" ? .1 : k==="e" ? .34 : .19;
    sfx.brush(span,cast?from:to,cast?to:from,gain*.16);
    sfx.thump(big?125:hz,65,span,gain*.09);
    if(k==="freeze"||k==="ink"||m.look==="brine"&&cast)sfx.pulse(hz*1.6,.18,.054*gain);
    if(big&&!cast&&!g.calm&&d<330)g.shake=Math.max(g.shake,2);
  }
  if(f?.isPlayer&&(k==="ink"||k==="freeze")){
    g.floaters.push({x:m.x,y:m.y-60,vy:-42,text:k==="ink"?"INK +9":"BRITTLE +10",
      color:duels[m.look].color,outline:"#100e24",size:15,life:.66,max:.66});
  }
  const fx=g.duelFX??=[];
  if(fx.length>=48)fx.shift();
  fx.push({...m,start:g.time});
}

function crystal(c,col){
  c.fillStyle=col;c.fill(shard);c.strokeStyle="#e9ffff";c.lineWidth=1;c.stroke(shard);
  c.fillStyle="#ffffffb0";c.fill(facet);
}
function star(c,col){
  for(let i=0;i<4;i++){
    c.rotate(tau/4);c.fillStyle=col;c.fill(blade);
    c.strokeStyle="#f6ffd4";c.lineWidth=1;c.stroke(blade);
  }
  c.fillStyle="#102233";c.beginPath();c.arc(0,0,4,0,tau);c.fill();c.stroke();
}
function flake(c,size){
  c.save();c.scale(size,size);
  for(let j=0;j<3;j++){c.rotate(tau/6);c.stroke(ice)}
  c.restore();
}
export function duelShot(c,kind,x,y,a,t){
  const col=colors[kind];
  if(!col)return false;
  c.save();c.translate(x,y);c.rotate(a);
  const trail=c.createLinearGradient(-84,0,0,0);
  trail.addColorStop(0,col+"00");trail.addColorStop(1,col+"ca");
  c.fillStyle=trail;
  for(let i=-1;i<=1;i++){
    c.beginPath();c.moveTo(0,i*6-3);c.lineTo(-80+14*i*i,i*11+Math.sin(34*t+i)*6);c.lineTo(0,i*6+3);c.fill();
  }
  c.shadowColor=col;c.shadowBlur=9;
  if(kind==="spike")crystal(c,col);
  else if(kind==="quill"){
    c.fillStyle=col;c.fill(quill);c.scale(.87,.49);c.fillStyle="#fff";c.fill(quill);
  }else{
    c.rotate(t*18);if(kind==="star")c.scale(.73,.73);
    star(c,col);
  }
  c.restore();return true;
}

function arc(c,r,start,end,col,w){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,start,end);c.stroke();
}
export function duelField(c,[owner,k,x,y,r,left,a,len,phase,delay],g,t){
  const frost=k==="fault"||k==="glacier"||k==="nova",wind=k==="tempest"||k==="fan";
  const col=frost?"#79daff":wind?"#bcff41":"#d479ff",edge=owner===g.netId?col:"#ff754d";
  const u=Math.max(0,Math.min(1,1-(left-Math.min(.05,g.time-g.battleAt))/delay));
  c.save();c.translate(x,y);c.rotate(a);
  c.lineWidth=2;c.strokeStyle=edge;c.fillStyle=col+"23";
  if(k==="tempest"||k==="fault"){
    c.fillRect(0,-r,len,2*r);c.strokeRect(0,-r,len,2*r);
    c.fillStyle=edge+"77";
    for(const sign of [-1,1])c.fillRect(0,sign*r-2,len*u,4);
    for(let i=28;i<len;i+=62){
      c.save();c.translate(i,0);c.strokeStyle=col;
      if(frost)flake(c,.55+u*.36);
      else{
        c.beginPath();c.moveTo(-14,-18);c.lineTo(9,0);c.lineTo(-14,18);c.stroke();
      }
      c.restore();
    }
  }else if(k==="fan"){
    c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-1.05,1.05);c.closePath();c.fill();c.stroke();
  }else{
    const inner=k==="eclipse"&&!phase?105:0;
    if(k==="eclipse"&&phase)r=105;
    c.beginPath();c.arc(0,0,r,0,tau);
    if(inner)c.arc(0,0,inner,0,tau,true);
    c.fill("evenodd");
    arc(c,r,0,tau,edge,2);arc(c,r-5,-tau/4,tau*(u-.25),"#fff5ce",3);
    if(inner||k==="glacier")arc(c,inner||93,0,tau,col,2);
    c.rotate(-a+t*.5);
    c.strokeStyle=col;c.lineWidth=2;
    if(frost)flake(c,1+u*1.2);
    else if(!inner){
      c.save();c.scale(1+u,1+u);c.stroke(rune);c.restore();
    }
    for(let i=0;i<(frost?6:8);i++){
      c.rotate(tau/(frost?6:8));c.save();c.translate(0,-r*.8);
      if(frost){
        c.rotate(Math.PI/2);c.scale(.44+.42*u,.49);crystal(c,col);
      }else{
        c.stroke(rune);c.fillStyle=col;c.fillRect(-2,-2,4,4);
      }
      c.restore();
    }
  }
  c.restore();
}

export function duelDetails(c,g,t){
  for(const f of g.fighters){
    if(f.respawn>0||(!f.hero?.wind&&!f.hero?.ice))continue;
    c.save();c.translate(f.x,f.y);
    for(let i=0;i<6;i++){
      c.rotate(tau/6);c.save();c.rotate(t*2);c.translate(0,-42);
      if(f.hero.ice){c.scale(.54,.65);crystal(c,"#43bfff")}
      else{c.fillStyle="#dbff67";c.scale(.32,.44);c.fill(slash)}
      c.restore();
    }
    c.restore();
  }
  if(!g.duelFX)return;
  g.duelFX=g.duelFX.filter(m=>g.time-m.start<.43);
  for(const m of g.duelFX){
    const u=(g.time-m.start)/.43,col=duels[m.look].color;
    c.save();c.translate(m.x,m.y);c.rotate(m.a);c.globalAlpha=1-u;c.globalCompositeOperation="lighter";
    if(m.lane){
      for(let x=28;x<m.lane;x+=53){
        c.save();c.translate(x,0);
        if(m.look==="jet"){
          c.rotate((m.phase===1?-1:1)*.86);c.scale(1.7,2.4);c.fillStyle=col;c.fill(slash);
        }else{
          c.scale(1,1+u);c.rotate(-1.3);crystal(c,col);
        }
        c.restore();
      }
    }else{
      const r=m.effect==="eclipse"&&m.phase?105:m.r||52;
      if(m.effect==="fan")arc(c,r*Math.sqrt(u),-1.05,1.05,col,10*(1-u));
      else{
        for(let i=0;i<10;i++){
          c.rotate(tau/10);c.save();c.translate(0,-r*Math.sqrt(u));
          c.scale(.3*(1-u),.5);c.fillStyle=i%2?col:"#ffffff";c.fill(slash);c.restore();
        }
      }
      if(m.effect==="freeze"){c.strokeStyle=col;c.lineWidth=3;flake(c,1.6)}
    }
    c.restore();
  }
}
