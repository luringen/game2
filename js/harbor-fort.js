// Hard cover and the compass court are baked into the same high-resolution
// terrain tiles as the shore. Every parapet uses its simulation footprint.
import {paint} from "./harbor-sprites.js";
import {courtAspect,layCourt} from "./paving.js";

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
  c.scale(1,sign);
  pool(c,0,155,90,54,"#08152adf");
  // Flared stair at the lip of the bowl. Risers face the camera at the
  // far gate, while the near gate exposes the pale tread noses.
  for(let i=0;i<9;i++){
    const y=128+i*5.9,w=55-i*.94;
    const stone=field(c,y,6,...(sign<0?["#1c344f","#617e9d","#a4bdd2"]:["#829dbb","#526d91","#364461"]));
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
// as the PBR floor. The animated core is drawn separately from tile caches.
export function compassCourt(c,x,y,stone,pool){
  c.save();c.translate(x,y);
  c.save();c.scale(1,courtAspect);
  c.beginPath();c.arc(0,0,187,0,tau);c.clip();
  layCourt(c);
  c.globalCompositeOperation="multiply";
  c.fillStyle="#2a4449";c.fillRect(-190,-190,380,380);
  c.globalCompositeOperation="soft-light";c.globalAlpha=.27;
  c.fillStyle=stone;c.fillRect(-190,-190,380,380);
  c.globalCompositeOperation="source-over";c.globalAlpha=1;
  for(const r of [76,86.5,155,170]){
    arc(c,r,1.08,"#090d0d");arc(c,r,.51,"#78644a");arc(c,r-.17,.13,"#b19b7c");
  }
  for(let i=0;i<8;i++){
    const length=i%2?20:26;
    patch(c,"#0a1114",-2.56,-5,0,-length-1,2.56,-5);
    patch(c,"#aa905b",-2,-5,0,-length,0,-5);
    patch(c,"#6b4c29",0,-5,0,-length,2,-5);
    if(!(i%2)){
      c.save();c.translate(0,i%4?0:5);
      pool(c,0,-84,8,7,"#984ee07e");
      patch(c,"#b79861",0,-92,2.8,-84,0,-76,-2.8,-84);
      patch(c,"#ce8aff",0,-88,2.1,-84,0,-80,-2.1,-84);
      c.restore();
    }else arc(c,76,.32,"#4dd8b3",-Math.PI/2-.078,-Math.PI/2+.078);
    c.rotate(tau/8);
  }
  c.beginPath();c.arc(0,0,5.9,0,tau);c.fillStyle="#075556";c.fill();
  arc(c,5.9,.53,"#cca665");arc(c,4.7,.26,"#57efda");
  c.restore();
  for(const sign of [-1,1])stair(c,sign,pool);
  c.restore();
}

export function courtMotes(c,x,y,t,detail,relief){
  c.save();c.translate(x,y);c.scale(1,courtAspect);
  c.globalCompositeOperation="lighter";
  if(!relief){
    c.save();c.rotate(t*.3);
    for(let i=0;i<3;i++){
      c.rotate(tau/3);arc(c,86.5,.3,"#17c3ab",.4,.74);
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(3,-1,2,4,-1,4.2);
      c.strokeStyle="#65fff2";c.lineWidth=.54;c.stroke();
    }
    c.restore();
  }
  // Fixed cohorts trail the four currents. All particles are evaluated
  // from age rather than integrated each frame, including after culling.
  const count=detail>=2?6:3;
  c.fillStyle="#ffdb80";
  for(let i=0;i<4;i++)for(let j=0;j<count;j++){
    const age=(t*.19+i*.417+j*.618)%1;
    const a=i*tau/4+t*.06+.11*age+.17*sinSeed(j);
    const r=59+6*Math.sin(3*a+t*.16)+2.5*Math.sin(2.6*Math.sin(4*a-.24*t)-t*.53)+1.2*sinSeed(i+3*j);
    const pulse=Math.sin(age*Math.PI);
    c.globalAlpha=.88*pulse;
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
