// Hard cover and the compass court are baked into the same high-resolution
// terrain tiles as the shore. Every parapet uses its simulation footprint.
import {paint} from "./harbor-sprites.js";
import {courtAspect,layCourt} from "./paving.js";
import {steps,foot,lip} from "./forest-court.js";

const tau=Math.PI*2;
function field(c,y,height,...colors){
  const g=c.createLinearGradient(0,y,0,y+height);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function patch(c,fill,...coords){
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();
}
function arc(c,r,w,color,start=0,end=tau){
  c.beginPath();c.arc(0,0,r,start,end);
  c.lineWidth=w;c.strokeStyle=color;c.stroke();
}

function stair(c,sign,pool){
  c.save();
  // Translate the same northbound flight for the chart and fallback.
  c.translate(0,sign<0?-foot:lip);
  c.scale(1,-(lip-foot)/(steps*5.9));
  pool(c,0,29,90,54,"#08152adf");
  for(let i=0;i<steps;i++){
    const y=i*5.9,w=53-i*.71;
    const stone=field(c,y,6,"#1c344f","#617e9d","#a4bdd2");
    patch(c,"#142c44",-w,y-1,w,y-1,w-1,y+6,-w+1,y+6);
    patch(c,stone,-w+1,y+1,w-1,y+1,w-2,y+5.9,-w+2,y+5.9);
    c.fillStyle="#182b486a";
    for(let n=0;n<3;n++)c.fillRect((n-1)*32+(i%2?7:-7),y+1,.49,5);
    for(const d of [-1,1]){
      const x=d*w;
      c.fillStyle="#13273e";c.fillRect(x-4,y-1,8,7.3);
      c.fillStyle="#6a839c";c.fillRect(x-3,y,6,6);
      c.fillStyle="#d2a360";c.fillRect(x-.65,y,1.3,6.2);
    }
  }
  c.restore();
}

// Chart and software fallback share the same joints and engraving scale
// as the PBR floor. The vapour moves independently of the tile cache.
export function compassCourt(c,x,y,stone,pool){
  c.save();c.translate(x,y);
  c.save();c.scale(1,courtAspect);
  c.beginPath();c.arc(0,0,187,0,tau);c.clip();
  layCourt(c);
  c.globalCompositeOperation="multiply";
  c.fillStyle="#274238";c.fillRect(-190,-190,380,380);
  c.globalCompositeOperation="soft-light";c.globalAlpha=.27;
  c.fillStyle=stone;c.fillRect(-190,-190,380,380);
  c.globalCompositeOperation="source-over";c.globalAlpha=1;
  arc(c,40,1.42,"#0e201c");arc(c,40,1,"#335446");
  for(let i=0;i<4;i++){
    patch(c,"#365646",0,-55,1.6,-42,6,-40,1.6,-38,0,-25,-1.6,-38,-6,-40,-1.6,-42);
    patch(c,"#142521",0,-42,1.5,-40,0,-38,-1.5,-40);
    c.rotate(tau/4);
  }
  c.restore();
  for(const sign of [-1,1])stair(c,sign,pool);
  c.restore();
}

export function courtMotes(c,x,y,t,detail,relief){
  c.save();c.translate(x,y);c.scale(1,courtAspect);
  c.globalCompositeOperation="lighter";
  // Match the broad smoke drift, keeping the middle clear for abilities.
  if(!relief){
    c.save();c.rotate(t*.114);
    for(let i=0;i<11;i++){
      c.rotate(tau/11);
      const r=119+8*sinSeed(i);
      const fog=c.createRadialGradient(r,0,1,r,0,35);
      fog.addColorStop(0,"#16855a54");fog.addColorStop(1,"#16855a00");
      c.fillStyle=fog;c.fillRect(r-35,-35,70,70);
    }
    c.restore();
  }
  const count=detail>=2?6:3;
  c.fillStyle="#8ff3b9";
  for(let i=0;i<4;i++)for(let j=0;j<count;j++){
    const age=(t*.19+i*.417+j*.618)%1;
    const a=i*tau/4+t*.114+.11*age+.17*sinSeed(j);
    const r=119+9*Math.sin(3*a+t*.16)+2.5*Math.sin(2.6*Math.sin(4*a-.24*t)-t*.53)+1.2*sinSeed(i+3*j);
    const pulse=Math.sin(age*Math.PI);
    c.globalAlpha=.51*pulse;
    c.beginPath();c.arc(r*Math.cos(a),r*Math.sin(a)-age*3.1,.13+.18*pulse,0,tau);c.fill();
  }
  c.restore();
}
function sinSeed(i){return Math.sin(i*17.53+3.45)}

// Each ruin follows its actual collision footprint. Break the ends up
// into separate courses so long stretches don't read as mirrored tiles.
export function parapet(c,x,y,w,h,flip,pool){
  c.save();c.translate(x,y);
  pool(c,0,6,w*.95+10,h*.85+15,"#050d23f3");
  if(w>=h){
    const count=Math.ceil(w/85),step=w/count;
    c.filter="brightness(.84) saturate(.8)";
    for(let i=0;i<count;i++){
      const u=step*(i+.5)-w*.5;
      paint(c,"forest",8,u,h*.5+4,step+8,Math.min(50,step*.6+6),flip);
    }
    c.filter="none";
  }else{
    const n=Math.ceil(h/18);
    for(let i=0;i<n;i++){
      const u=2.1*Math.sin(x+y+i*17),v=(i+1)*h/n-h*.5;
      paint(c,"cursed-isle",4+i%2,u,v+3,w+14,32,!!(i%2));
      if(i%3===0||i===n-1)paint(c,"grove",6,-u,v,21,35,flip);
      paint(c,"greenwake",3+i%4,(i%2?1:-1)*w*.45,v+5,18,12);
    }
  }
  c.restore();
}
