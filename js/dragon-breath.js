import {twisterLifetime} from "./firestorm.js";

// A 20-frame indexed atlas of advected flame. The server supplies the visible
// distances along the arc, so the fire stops at the same cover as the hit test.
export const sheet=new Image();
sheet.decoding="async";
sheet.src=new URL("../img/dragon-breath.png",import.meta.url).href;
export const breathDuration=.7;
const tau=Math.PI*2;
function halo(c,x,y,r,tint){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,tint);light.addColorStop(1,"#e31b0000");
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}

export function dizzyStars(c,x,y,t){
  c.save();
  c.translate(x,y);
  c.rotate(-.16+.07*Math.sin(t*5));
  c.strokeStyle="#ffb632";c.lineWidth=1.1;
  c.beginPath();c.ellipse(0,0,26,6,0,0,tau);c.stroke();
  for(let i=0;i<3;i++){
    const a=t*5.7+i*tau/3,z=Math.sin(a);
    c.save();c.translate(26*Math.cos(a),6*z);
    halo(c,0,0,14,"#ff9400bd");
    c.rotate(a*.55);c.scale(1+z*.13,1+z*.13);
    c.beginPath();
    for(let n=0;n<10;n++){
      const r=n%2?3.1:7.3;
      c.lineTo(Math.sin(n*tau/10)*r,-Math.cos(n*tau/10)*r);
    }
    c.closePath();c.fillStyle="#ffdf32";c.fill();
    c.strokeStyle="#fff6af";c.lineWidth=.9;c.stroke();
    halo(c,0,0,4,"#ffffed");
    c.restore();
  }
  c.restore();
}

// Refract just the deck underneath, before pirates, projectiles and names.
// Sample one small patch, never read pixels back from the graphics card.
let heat;
function shimmer(c,x,y,age){
  const m=c.getTransform(),surface=c.canvas;
  const left=m.a*(x-145)+m.e,top=m.d*(y-145)+m.f;
  if(left>surface.width||top>surface.height||left+290*m.a<0||top+290*m.d<0)return;
  if(!heat){
    const patch=document.createElement("canvas");
    patch.width=patch.height=290;
    heat=patch.getContext("2d");
  }
  heat.clearRect(0,0,290,290);
  heat.drawImage(surface,left,top,290*m.a,290*m.d,0,0,290,290);
  c.save();c.globalAlpha*=.52*Math.sin(Math.PI*age/.31);
  for(let i=0;i<290;i+=6){
    const dx=Math.sin(i*.091-age*53)*3.1;
    c.drawImage(heat.canvas,0,i,290,6,x-145+dx,y-145+i,290,6);
  }
  c.restore();
}

// Blend adjacent atlas frames on a reusable surface so a longer burn stays smooth.
let flame;
function flameFrame(u,p){
  if(!flame){
    const patch=document.createElement("canvas");
    patch.width=352;patch.height=576;
    flame=patch.getContext("2d");
  }
  // Bring the cone out quickly, then linger on the full flames.
  const frame=19*(u+.075*Math.sin(tau*u)),index=Math.floor(frame),mix=frame-index;
  for(let i=0;i<2;i++){
    const n=Math.min(19,index+i);
    flame.globalCompositeOperation=i?"lighter":"copy";
    flame.globalAlpha=i?mix:1-mix;
    flame.drawImage(sheet,352*(n%4),576*Math.floor(n/4),352,576,0,0,352,576);
  }
  if(p){
    flame.globalCompositeOperation="source-atop";
    flame.globalAlpha=.89;flame.fillStyle=p[2];flame.fillRect(0,0,352,576);
  }
  return flame.canvas;
}

// The outside ring is fixed to the damage radius. A second ring burns
// inward until the delayed eruption, using the same atlas as Dragon's Breath.
export function cinderSeal(c,x,y,r,u,t,p){
  c.save();c.translate(x,y);
  const a=t*.45;
  c.fillStyle=(p?p[0]+"57":"#58150c57");c.strokeStyle=(p?p[2]:"#ff7c37");c.lineWidth=2.5;
  c.beginPath();c.arc(0,0,r,0,tau);c.fill();c.stroke();
  halo(c,0,0,r,(p?p[2]:"#ff6600")+(40+Math.floor(u*130)).toString(16));
  c.strokeStyle=(p?p[3]:"#ffd471");c.lineWidth=2;
  c.beginPath();c.arc(0,0,r*(1-u),0,tau);c.stroke();
  c.rotate(a);
  for(let i=0;i<12;i++){
    c.rotate(tau/12);const h=i%3?11:25;
    c.beginPath();c.moveTo(r-3,-5);c.lineTo(r-h,0);c.lineTo(r-3,5);
    c.strokeStyle=i%3?(p?p[2]:"#ff8b38"):(p?p[3]:"#ffefa6");c.stroke();
    c.fillStyle=(p?p[3]:"#ffd568");c.fillRect((.15+.6*((t+i*.38)%1))*r,4,2.5,2.5);
  }
  c.restore();
}
export function cinderHit(c,{x,y,r},age,calm,p){
  const u=Math.min(1,age/.59);
  c.save();c.translate(x,y);c.globalAlpha*=(1-u)*(calm?.65:1);
  c.globalCompositeOperation="lighter";
  halo(c,0,0,r*1.35,(p?p[2]+"de":"#ff5900de"));
  c.beginPath();c.arc(0,0,r*(1-(1-u)**5),0,tau);c.strokeStyle=(p?p[3]:"#ffaf43");c.lineWidth=10*(1-u);c.stroke();
  if(sheet.naturalWidth){
    const frame=flameFrame(.18+.82*u,p);
    c.save();c.rotate(-Math.PI*.5);
    c.drawImage(frame,-9,-r,158+72*u,2*r);
    c.scale(1,-1);c.drawImage(frame,-6,-r*.48,189+87*u,r*.96);c.restore();
  }
  for(let i=0;i<24;i++){
    const a=i*2.4,d=r*(.45+.55*Math.sin(i)**2)*Math.sqrt(u);
    c.fillStyle=i%2?(p?p[3]:"#fff0af"):(p?p[2]:"#ff640b");
    c.fillRect(d*Math.cos(a),d*Math.sin(a)-42*u,3,7*(1-u));
  }
  c.restore();
}

// Preserve the damage tell while WebGL loads or its context is unavailable.
export function flameFunnel(c,x,y,r,age,calm,p){
  if(age<0||age>=twisterLifetime)return;
  c.save();
  c.translate(x,y);
  c.globalAlpha*=Math.min(1,age*9,(twisterLifetime-age)/1.2);
  halo(c,0,0,r,(p?p[2]+"ac":"#ff781cac"));
  c.strokeStyle=(p?p[2]:"#ff943b");c.lineWidth=2;
  c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
  if(sheet.naturalWidth){
    const t=calm?0:age;
    const sprite=flameFrame(.5+.32*Math.sin(t*7.7),p);
    c.globalCompositeOperation="lighter";
    for(let i=0;i<5;i++){
      const a=i*2.4+t*6;
      c.save();c.translate(.35*r*Math.sin(a),-r*(.39+i*.24));
      c.rotate(.23*Math.cos(a)-.29);c.globalAlpha*=.55;
      c.drawImage(sprite,-r*.65,-r*.35,r*1.3,r*.72);
      c.restore();
    }
  }
  c.restore();
}

export function dragonBreath(c,m,age,calm,p){
  const u=age/breathDuration;
  if(u<0||u>=1)return;
  const cos=Math.cos(m.a),sin=Math.sin(m.a);
  c.save();
  c.translate(m.x,m.y);
  c.beginPath();c.moveTo(0,0);
  for(let i=0;i<m.rays.length;i++){
    const a=m.a+m.half*(2*i/(m.rays.length-1)-1),r=m.rays[i];
    c.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  c.closePath();c.clip();
  if(!calm&&age>0&&age<.31)shimmer(c,cos*179,sin*179,age);
  c.rotate(m.a);
  const energy=Math.min(1,age*26,(1-u)*3);
  c.globalAlpha*=calm?.7:1;
  c.save();c.globalAlpha*=energy;
  c.globalCompositeOperation="lighter";
  halo(c,164,0,123,(p?p[2]+"64":"#ff520064"));halo(c,81,0,60,(p?p[3]+"87":"#ffad0c87"));
  c.restore();
  if(sheet.naturalWidth)c.drawImage(flameFrame(u,p),18,-297,m.r-16,594);
  c.globalCompositeOperation="lighter";
  c.globalAlpha*=energy;
  // White-hot throat feeding the wider curls, followed by tapering sparks.
  const hot=c.createLinearGradient(26,0,245,0);
  hot.addColorStop(0,(p?p[3]:"#ffffab"));hot.addColorStop(.51,(p?p[2]+"90":"#ffb00b90"));hot.addColorStop(1,(p?p[1]+"00":"#ff540000"));
  c.fillStyle=hot;
  for(let i=-1;i<=1;i++){
    const w=i*37+9*Math.sin(54*age+5*i);
    c.beginPath();c.moveTo(24,0);
    c.bezierCurveTo(95,4,125,w-21,231,w);
    c.bezierCurveTo(126,w+16,72,3,24,0);c.fill();
  }
  halo(c,41,0,30,(p?p[2]:"#ffbe29"));
  if(!calm){
    for(let i=0;i<76;i++){
      const k=(i*.618034+age*2.15)%1,a=Math.sin(i*17.64)*m.half;
      const r=31+k*318,x=r*Math.cos(a),y=r*Math.sin(a)+8*Math.sin(i+age*32);
      if(k>age*8)continue;
      c.strokeStyle=i%3?(p?p[2]:"#ff8634"):(p?p[3]:"#fff6ad");c.lineWidth=.84+i%4*.49;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+2+i%6,y+3*a);c.stroke();
    }
  }
  c.restore();
}
