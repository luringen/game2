import {campaign} from "./campaign-rules.js";

const {huntGold,huntRadius,huntHold,huntWarning}=campaign.rift;
const reward=huntGold.toLocaleString("en-US")+" GOLD";
const tau=2*Math.PI;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>1-(1-clamp(t))**3;
let sheet;
export function preloadTreasure(){
  if(!sheet&&typeof Image!=="undefined"){
    sheet=new Image();
    sheet.src="img/model-map/captains-hoard.webp";
  }
}

// The two paintings share the brass feet and lock. Align the lock in
// each frame so opening the chest doesn't make it slide across the floor.
function chest(c,open,x,foot,w){
  if(!sheet?.naturalWidth)return;
  const h=w*887/879;
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
  c.drawImage(sheet,open?889:6,0,879,887,x-w/2,foot-h*832/887,w,h);
  c.restore();
}

function halo(c,x,y,r,color){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}
export function sparkle(c,x,y,r,color="#fff4c6"){
  c.fillStyle=color;c.beginPath();c.moveTo(x,y-1.6*r);
  for(const [a,b] of [[.18,-.21],[1,0],[.18,.21],[0,1.6],[-.18,.21],[-1,0],[-.18,-.21]])
    c.lineTo(x+a*r,y+b*r);
  c.fill();
}
function gleam(c,x,y,r){
  halo(c,x,y,r*1.9,"#ffaf3d9b");sparkle(c,x,y,r);
}
function band(c,x,y,r,width,color){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,tau);c.stroke();
}
function ellipse(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
}
function doubloon(c,x,y,r,angle){
  c.save();c.translate(x,y);c.rotate(.32*Math.sin(angle));c.scale(.16+.84*Math.abs(Math.cos(angle)),1);
  ellipse(c,0,1.6,r,r,"#994108");ellipse(c,0,0,r,r,"#fff4a8");
  ellipse(c,0,.5,r*.84,r*.84,"#ee9219");ellipse(c,0,.6,r*.63,r*.63,"#b6530a");
  sparkle(c,0,0,r*.5);c.restore();
}

// Time between snapshots only interpolates visuals. Completion, gold and
// ownership always come from the server, including on a contested capture.
function lag(p){
  return Math.min(.25,Math.max(0,(performance.now()-p.received)/1000));
}
export function treasureWorld(c,g,x,y){
  const p=g.port,won=!!p.taken,calm=g.calm;
  const t=calm?0:g.time,age=(won?p.claimAge:p.hunt)+lag(p);
  const r=huntRadius,flash=won&&!calm?Math.exp(-((age-.15)**2)/.021):0;
  const open=won&&(calm||age>.106);
  const enter=calm||won?1:ease(age/.4);
  const opacity=won?clamp((3-age)/.55):enter;
  const power=won?1:clamp(p.ships.find(s=>s.id===g.player.id)?.progress||0);
  c.save();c.translate(x,y);c.globalAlpha=opacity;
  ellipse(c,0,0,r,r,"#31120347");
  band(c,0,0,r,4,"#371808a8");band(c,0,0,r,2.4,"#ffc970");
  band(c,0,0,r-7,1.2,"#ffed9b80");
  for(let i=0;i<16;i++){
    const a=i*tau/16;
    sparkle(c,Math.cos(a)*r,Math.sin(a)*r,i%4?3.5:7,i%4?"#ffe09a":"#fff7cd");
  }
  if(power>0&&!won){
    c.strokeStyle="#fff6bb";c.lineWidth=4;c.beginPath();
    c.arc(0,0,r-7,-tau/4,tau*(power-.25));c.stroke();
  }
  halo(c,0,0,r*1.28,"#ff980a77");
  ellipse(c,0,53,99,20,"#0b070abb");
  if(!calm){
    c.save();c.globalCompositeOperation="lighter";
    const ray=c.createLinearGradient(0,10,0,-253);
    ray.addColorStop(0,"#ff94279c");ray.addColorStop(.4,"#ffbd3b54");ray.addColorStop(1,"#ffdb6400");
    c.fillStyle=ray;
    for(let i=0;i<9;i++){
      const a=i*2.4+t*.6,base=Math.cos(a)*58,top=base*(1.9+power);
      c.globalAlpha=opacity*(.2+.22*power+.1*Math.sin(a*4));
      c.beginPath();c.moveTo(base-4,9);c.lineTo(top-14,-250);c.lineTo(top+14,-250);c.lineTo(base+4,9);c.fill();
    }
    if(won&&age<.85){
      const u=ease(age/.85);
      c.globalAlpha=1-u;band(c,0,0,56+218*u,8-6*u,"#ffe483");
    }
    c.restore();
  }
  const foot=56-53*(1-enter);
  chest(c,open,0,foot,197);
  if(!calm){
    c.save();c.globalCompositeOperation="lighter";
    const seam=foot-68;
    c.translate(0,seam);c.scale(1,.17);
    halo(c,0,0,113,open?"#ffa509bb":"#ffbd32a8");c.restore();
    for(let i=0;i<12;i++){
      const u=(i*.382+t*.52)%1,side=i%2?1:-1;
      const px=side*(90+Math.sin(i*9)*33),py=42-u*(120+i*7);
      sparkle(c,px,py,(2+5*Math.sin(i)**2)*Math.sin(u*Math.PI));
    }
    gleam(c,46,foot-122,6+3*Math.sin(t*4));
    gleam(c,-56,foot-66,5+3*Math.cos(t*3));
    if(flash>.01){
      c.save();c.globalCompositeOperation="lighter";c.globalAlpha=flash;
      halo(c,0,-36,207,"#fff6a1fc");gleam(c,0,-39,63);c.restore();
    }
    // Ballistic shower. Stagger launches so the first impact is followed
    // by a smaller wave, with a glint when each coin meets the stone.
    if(won)for(let i=0;i<42;i++){
      const u=(age-.105-(i%7)*.078)/(.88+(i%5)*.136);
      if(u<=0||u>=1)continue;
      const a=i*2.39996,reach=r*(.58+.51*Math.sin(i*12.7)**2);
      const px=Math.cos(a)*(32+reach*u),py=-43+u*(56+Math.sin(a)*reach*.77)-4*u*(1-u)*(92+i%6*28);
      c.globalAlpha=clamp((1-u)*7);
      doubloon(c,px,py,7+i%5,a+u*13);
      if(u>.84)gleam(c,px,py,10*clamp((u-.84)*10));
    }
  }
  c.restore();
}

function gradient(c,y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function bevel(c,w,h,cut,fill){
  const x=w/2,y=h/2;
  c.beginPath();c.moveTo(-x+cut,-y);c.lineTo(x-cut,-y);c.lineTo(x,-y+cut);
  c.lineTo(x,y-cut);c.lineTo(x-cut,y);c.lineTo(-x+cut,y);c.lineTo(-x,y-cut);
  c.lineTo(-x,-y+cut);c.closePath();c.fillStyle=fill;c.fill();
}
function text(c,line,x,y,size,color,limit){
  c.textAlign="center";c.textBaseline="middle";c.font="bold "+size+"px Georgia, serif";
  c.strokeStyle="#020a10da";c.lineWidth=3;c.strokeText(line,x,y,limit);
  c.fillStyle=color;c.fillText(line,x,y,limit);
}

// Common enamel and brass trim for objective notices and the progress bar.
function frame(c,w,h){
  bevel(c,w+5,h+5,12,"#02070bef");
  bevel(c,w,h,10,gradient(c,-h/2,h,["#fff3ba","#b97833","#683412","#f4bf66"]));
  bevel(c,w-4,h-4,9,gradient(c,-h/2,h,["#163944","#05161d","#061018"]));
  const shine=c.createLinearGradient(-w/2,0,w/2,0);
  shine.addColorStop(0,"#fdb44a00");shine.addColorStop(.5,"#f9d782a8");shine.addColorStop(1,"#fdb44a00");
  c.fillStyle=shine;c.fillRect(-w/2,4-h/2,w,1);c.fillRect(-w/2,h/2-5,w,1);
  for(const sign of [-1,1]){
    c.save();c.translate(sign*w/2,0);c.rotate(Math.PI/4);
    bevel(c,12,12,0,"#341c0b");bevel(c,10,10,0,"#f6ce7a");
    bevel(c,7,7,0,"#085159");bevel(c,4,4,0,"#6ffff0");c.restore();
  }
}

export function notice(c,line,x,y,w,size,color){
  c.save();c.translate(x,y);frame(c,w,size*2+10);
  text(c,line,0,1,size,color,w-32);c.restore();
}

function channel(c,amount,t,calm){
  const w=334,span=w-36;
  const remaining=Math.max(.1,(1-amount)*huntHold);
  frame(c,w,62);
  text(c,"Unlocking treasure",-44,-9,17,"#fff0c1",206);
  text(c,remaining.toFixed(1)+"s",116,-9,18,"#71fff0",59);
  c.translate(0,11);
  bevel(c,span+6,15,6,"#a97639");bevel(c,span+4,13,5,"#020d16");
  const x=span*amount-span/2;
  c.save();c.beginPath();c.rect(-span/2,-5,span*amount,10);c.clip();
  bevel(c,span,10,4,gradient(c,-5,10,["#fff3ad","#ffbb35","#d67209"]));
  if(!calm){
    const sweep=(t*202)%430-span/2-42;
    const g=c.createLinearGradient(sweep-25,0,sweep+25,0);
    g.addColorStop(0,"#fff7cc00");g.addColorStop(.5,"#fffbe6bf");g.addColorStop(1,"#fff7cc00");
    c.fillStyle=g;c.fillRect(sweep-25,-5,50,10);
  }
  c.restore();
  c.fillStyle="#080b145e";
  for(let i=1;i<8;i++)c.fillRect(-span/2+i*span/8,-5,1.5,10);
  gleam(c,x,0,calm?6:8+Math.sin(t*9)*1.5);
}

export function treasureHud(c,h,home,w,height,top,name){
  const p=h.port,warn=p.huntIn!=null,won=!!p.taken,local=won&&p.taken===home.id;
  const scale=Math.min(h.uiScale??1,(w-32)/426,height/480);
  const delta=lag(p),age=won?p.claimAge+delta:warn?(p.huntWarning??huntWarning)-p.huntIn+delta:p.hunt+delta;
  const left=warn?Math.max(1,Math.ceil(p.huntIn-delta)):0;
  const calm=h.calm;
  c.save();c.translate(w/2,top+37*scale);c.scale(scale,scale);
  if(!calm){
    c.translate(0,-12*(1-ease(age/.26)));
    const pop=local?.095*Math.sin(Math.PI*clamp(age/.46)):0;
    c.scale(1+pop,1+pop);
  }
  if(local&&!calm){
    halo(c,0,0,158,"#f088225f");
    for(let i=0;i<16;i++){
      const u=(age-i%4*.11)/1.44;
      if(u>0&&u<1)gleam(c,(i%2?1:-1)*(110+u*(105+i%6*13)),-64*Math.sin(u*3.14)+u*(30+i*3),7*Math.sin(u*3.14));
    }
  }
  frame(c,410,62);
  chest(c,won,-163,21,59);
  const title=warn?"TREASURE CHEST":won?"TREASURE CLAIMED":"TREASURE HUNT";
  const subtitle=warn?"Opens in the center arena":won?(local?"You secured the loot":name+" claimed the loot"):home.progress>0?"Stay inside the circle":"Hold the center circle";
  text(c,title,-30,-9,17,"#ffe5a0",192);
  text(c,subtitle,-30,11,14,"#d4ece7",191);
  c.fillStyle="#af8656";c.fillRect(73,-17,1,34);
  if(warn){
    text(c,"0:"+String(left).padStart(2,"0"),134,1,26,left<=5?"#ffd070":"#84fff1",105);
  }else{
    text(c,(local?"+":"")+reward,134,1,17,"#ffda70",105);
  }
  if(!calm)gleam(c,-148,-14,5+2*Math.sin(h.time*4));
  c.restore();
  if(p.hunt!=null&&home.progress>0){
    c.save();c.translate(w/2,Math.min(height*.73,height-62*scale));c.scale(scale,scale);
    channel(c,Math.min(.999,home.progress+delta/huntHold),h.time,calm);
    c.restore();
  }
  return top+74*scale;
}
