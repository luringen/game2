import {kits,upgrade} from "./heroes.js";
import {glow,wash} from "./scenery.js";
import {skull} from "./pirate.js";
const tau=Math.PI*2;
function oval(c,x,y,w,h,fill,edge){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=2;c.strokeStyle=edge;c.stroke()}
}
function line(c,color,w,...points){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.stroke();
}
function coin(c,x,y,t){
  c.save();c.translate(x,y+3*Math.sin(t*3+x));glow(c,0,0,34,"#ffbe396b");
  c.scale(.16+.84*Math.abs(Math.cos(t*2+y)),1);
  oval(c,0,0,12,13,wash(c,-12,12,"#ffffd3","#f3ac29","#984812"),"#ffdf80");
  oval(c,0,0,9,10,"#995815");skull(c,0,0,.39);
  c.fillStyle="white";c.fillRect(4,-9,3,2);c.restore();
}
function unit(c,[id,kind,x,y,hp,max,a,wind],t){
  c.save();c.translate(x,y);
  const elite=kind==="captain",gun=kind==="gunner",crab=kind==="crab";
  const color=wind?"#ff7245":elite?"#e2a5ff":gun?"#ffba61":"#58ead4";
  oval(c,3,10,20,9,"#040e1aad");
  if(elite)c.scale(1.28,1.28);
  if(wind){
    c.save();c.rotate(a);
    if(gun)line(c,"#ff765598",3,14,0,230,0);
    else {c.fillStyle="#ff562c4d";c.beginPath();c.moveTo(0,0);c.arc(0,0,64,-1,1);c.fill()}
    c.restore();
  }
  c.translate(0,2*Math.sin(t*5+x*.02));
  glow(c,0,0,30,color+"55");
  for(const d of [-1,1]){
    const v=Math.sin(t*11+y)*d*4;
    if(crab){
      for(let j=0;j<3;j++)line(c,"#55cfbc",3,0,0,d*16,j*5-6,d*21,j*5+v);
      oval(c,d*19,-10+v,6,9,"#08686c",color);
    }else{
      line(c,"#d1b993",4,d*5,0,d*7,12+v);
      line(c,"#152432",5,d*5,12+v,d*10,12+v);
    }
  }
  oval(c,0,0,14,10,"#142237",color);
  if(crab){
    for(const d of [-1,1])oval(c,5*d,-4,2,3,"#dffff5");
  }else{
    skull(c,0,-12,.82);
    if(elite||gun){
      line(c,"#102133",10,-14,-21,0,-26,14,-21);
      line(c,color,2,-14,-24,0,-31,14,-24);
    }
    c.rotate(a);
    line(c,"#0a1424",8,5,8,26,8);
    line(c,gun?"#c79655":color,4,8,7,wind?34:26,7);
    c.rotate(-a);
  }
  c.fillStyle="#081323";c.fillRect(-21,-40,42,6);
  c.fillStyle=color;c.fillRect(-20,-39,40*hp/max,4);
  if(elite||kind==="dummy"){
    c.font="bold 11px sans-serif";c.textAlign="center";c.fillText(elite?"Undead Captain":"Training dummy",0,-44);
  }
  c.restore();
}
function zone(c,[owner,slot,x,y,r,left],me,t){
  c.save();c.translate(x,y);
  const edge=owner===me?"#80ffdf":"#ff8b67",vortex=slot==="r";
  const tint=slot==="q"?"#ffa452":vortex?"#bf66ff":"#6cde9c";
  oval(c,0,0,r,r,tint+"21",edge);
  c.rotate(vortex?-t*2:t*.42);
  for(let j=0;j<12;j++){
    c.rotate(tau/12);
    line(c,edge,2,r-9,-6,r,0,r-9,6);
    c.beginPath();c.moveTo(r-14,0);c.quadraticCurveTo(r*.39,r*.32,12,0);
    c.strokeStyle=tint+"91";c.lineWidth=vortex?4:1.6;c.stroke();
  }
  if(vortex){
    oval(c,0,0,30,30,"#180928",tint);
    c.beginPath();c.arc(0,0,r*Math.min(1,Math.max(0,left/1.65)),0,tau);
    c.strokeStyle=edge;c.lineWidth=3;c.stroke();
  }else if(slot==="q"){
    line(c,"#ffe2ac",7,0,-43,0,32,-27,8,0,32,27,8);
    line(c,"#ffe2ac",5,-17,-18,17,-18);
  }
  c.restore();
}
function shot(c,[id,owner,key,slot,x,y,a,r,speed],g,t){
  const color=kits[key]?.color||"#ff6748";
  c.save();c.translate(x,y);c.rotate(a);
  c.translate(Math.min(.052,Math.max(0,g.time-(g.battleAt??g.time)))*speed,0);
  glow(c,0,0,Math.min(86,r*4),color+"76");
  if(key==="pearl"&&slot==="r"){
    for(let i=-1;i<=1;i++){
      c.beginPath();c.moveTo(-36+i*12,-r);
      c.quadraticCurveTo(35+i*12,0,-36+i*12,r);
      c.strokeStyle=["#188ebc99","#4effe6cc","#e5ffff"][i+1];c.lineWidth=14-i*9;c.stroke();
    }
    for(let j=-10;j<=10;j++)oval(c,10*Math.sin(t*12+j)-j*j*.32,j*r*.095,4,3,"#dfffff");
  }else{
    const length=key==="rook"?26:key==="pearl"?86:50;
    const tail=c.createLinearGradient(-length,0,0,0);
    tail.addColorStop(0,color+"00");tail.addColorStop(1,color);
    c.fillStyle=tail;c.beginPath();c.moveTo(-length,0);c.lineTo(0,r*.72);c.lineTo(0,-r*.72);c.fill();
    oval(c,0,0,r,r*.75,key==="hex"?"#511475":"#fff7cf",owner===g.netId?color:"#ff8657");
    if(key==="hex"){c.rotate(t*7);skull(c,0,0,r*.037)}
    if(slot==="q"&&key==="wick"){c.rotate(t*9);line(c,"#ff9944",3,-r,0,r,0,0,0,0,r)}
  }
  c.restore();
}
export function battleArt(c,g){
  const b=g.battle;if(!b)return;
  const t=g.calm?0:g.time;
  for(const [x,y] of b.coins)coin(c,x,y,t);
  for(const z of b.zones)zone(c,z,g.netId,t);
  for(const u of b.units)unit(c,u,t);
  for(const s of b.shots)shot(c,s,g,t);
  c.save();c.textAlign="center";c.font="bold 16px sans-serif";
  for(const f of g.fighters){
    const age=g.time-Math.max(f.ascend??-2,f.spawnAt??-2);
    if(age>=0&&age<1.6){
      const max=f.level===12;
      c.save();c.translate(f.x,f.y);c.globalAlpha=1-age/1.6;
      const col=max?"#ffdb68":"#70ffe6";
      for(let j=0;j<(max?18:9);j++){
        const x=38*Math.sin(j*11),y=-((age*120+j*8)%90);
        line(c,col,2,x,y,x,y-14);
      }
      oval(c,0,10,28+age*64,13+age*31,"#0000",col);
      c.fillStyle=col;
      if(f.ascend>=g.time-1.6){
        c.fillText("LEVEL "+f.level+(f.level===5?" · ULTIMATE UNLOCKED":max?" · MAX":""),0,-107);
        if(f.isPlayer)c.fillText(upgrade(f.look,f.level),0,-87);
      }
      c.restore();
    }
  }
  for(const m of g.heroFX||[]){
    const u=(g.time-m.start)/.42;if(u<0||u>=1)continue;
    const f=g.fighters.find(f=>f.id===m.id);
    c.save();c.translate(m.x,m.y);c.globalAlpha=1-u;
    if(m.kind==="coin"&&f)coin(c,(f.x-m.x)*u,(f.y-m.y)*u-28*Math.sin(u*Math.PI),t);
    else if(m.kind==="impact"){
      c.fillStyle="#fff6ad";if(m.n)c.fillText(m.n,0,-30-u*40);
    }else if(m.kind==="cast"){
      if(m.slot!=="a")glow(c,0,0,m.n===3?137:84,m.color+"a0");
      if(m.slot==="e"&&m.look!=="hex"){
        c.rotate(m.a);
        for(const d of [-1,1])line(c,m.color,4,0,d*20,48,d*30,82,d*8);
      }
    }else{
      const r=(m.r||43)*Math.sqrt(u);
      glow(c,0,0,r+1,m.color+"88");
      for(let j=0;j<10;j++){c.rotate(tau/10);line(c,m.color,3,r*.4,0,r,5,r*.86,9)}
    }
    c.restore();
  }
  c.restore();
}
