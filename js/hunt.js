import {seaBeast} from "./pirate.js";
import {sfx} from "./audio.js";

const gold="#ffcf80", ice="#85fff1", red="#ff7054", tau=Math.PI*2;
const SLAM_RADIUS=290;
const drops={Heal:["+","#5effac"],Ward:["◆","#78cfff"],Overcharge:["ϟ","#fb9aff"],
  Dash:["»",ice],Fury:["↑",red],Haste:["➤",gold]};
function ring(c,x,y,r,color,width=2,fill=""){
  c.beginPath();c.arc(x,y,r,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}
  c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
function text(c,s,x,y,n,color=ice,max=500){
  c.font="700 "+n+"px Fredoka,sans-serif";c.textAlign="center";c.textBaseline="middle";
  c.lineWidth=4;c.strokeStyle="#031222";c.strokeText(s,x,y,max);
  c.fillStyle=color;c.fillText(s,x,y,max);
}
export function huntEvent(g,m){
  const fx=g.huntFx??={};
  if(m.t==="wave"){
    fx.wave={...m,at:g.time};
    g.spark(m.x,m.y,gold,32);g.shake=g.calm?0:5;
    sfx.pulse(112,.55,.42);sfx.pulse(52,.75,.32);
  }else if(m.t==="pulse_hit"){
    g.spark(m.x,m.y,ice,5);
    if(m.id===g.player.id){g.hitUntil=g.time+.13;sfx.pulse(990,.07,.07)}
    fx.hit=g.time;
  }else{
    g.spark(m.x,m.y,drops[m.name][1],17);
    if(m.id===g.player.id){
      fx.pick=m.name;fx.until=g.time+1.35;sfx.chime([523,784,1047]);
    }
  }
}

export function huntUpdate(g){
  const p=g.player,b=g.fighters.find(f=>f.monster),fx=g.huntFx,t=g.time;
  if(!b||!p)return;
  const alive=g.fighters.filter(f=>!f.eaten);
  const next=g.input.keys.has("Space")||g.input.touch?.taps.has("KeyE");
  if(p.lives===0){
    if(!alive.includes(g.watching))g.watching=alive.find(f=>!f.monster)||b;
    if(next&&!fx.lock&&!g.chatOpen&&!g.consoleOpen)g.watching=alive[(alive.indexOf(g.watching)+1)%alive.length];
    fx.lock=next;
  }
  const last=g.fighters.length>2&&g.fighters.filter(f=>!f.monster&&f.lives).length===1;
  if(last&&!fx.last)sfx.chime([392,294,196,98]);
  fx.last=last;
  if(!p.monster&&!p.eaten&&(last||p.lives===1||Math.hypot(p.x-b.x,p.y-b.y)<345)&&!(fx.beat>t)){
    fx.beat=t+(last?.67:.93);
    sfx.pulse(85,.16,.13);fx.echo=t+.16;
  }
  if(fx.echo&&t>=fx.echo){sfx.pulse(69,.13,.09);fx.echo=0}
  if(b.tired&&!(fx.breath>t)){fx.breath=t+.86;sfx.whoosh();sfx.pulse(88,.42,.18)}
  if(!b.tired&&fx.tired)sfx.chime([110,165,220]);
  if(b.boost&&!fx.rage)sfx.whoosh();
  if(b.slam&&!fx.slam)sfx.chime([98,147,196]);
  fx.rage=b.boost;fx.slam=b.slam;fx.tired=b.tired;
}

export function huntWorld(c,g){
  c.save();
  const t=g.calm?0:g.time;
  for(const [name,x,y] of g.supplies||[]){
    const [glyph,color]=drops[name],dy=y-6+4*Math.sin(t*3+x);
    ring(c,x,y+12,21,color+"55",2,"#00122680");
    c.shadowBlur=12;c.shadowColor=color;
    ring(c,x,dy,17,color,2,"#051629");c.shadowBlur=0;
    c.beginPath();c.arc(x,dy,22,t*3,t*3+2.4);c.strokeStyle=gold;c.stroke();
    text(c,glyph,x,dy,22,color);
    if(Math.hypot(g.player.x-x,g.player.y-y)<190)text(c,name,x,dy-34,16,color);
  }
  for(const f of g.fighters){
    if(f.eaten)continue;
    if(f.ward)ring(c,f.x,f.y,39,ice,3,"#50ccff40");
    if(f.haste||f.fury||f.charge)ring(c,f.x,f.y,34,f.fury?red:f.charge?"#fb9aff":gold);
    if(f.slam){
      ring(c,f.x,f.y,SLAM_RADIUS,red,4,"#ff44221f");
      ring(c,f.x,f.y,SLAM_RADIUS*Math.max(0,1-f.slam/.65),gold,5);
    }
  }
  const wave=g.huntFx?.wave;
  if(wave&&g.time-wave.at<.46){
    const u=(g.time-wave.at)/.46;
    c.globalAlpha=1-u;
    ring(c,wave.x,wave.y,SLAM_RADIUS*(1-(1-u)**5),gold,13*(1-u),"#ff653533");
    ring(c,wave.x,wave.y,SLAM_RADIUS*u,red,5);
  }
  c.restore();
}

export function drawBoss(c,g,b){
  const t=g.calm?0:g.time,final=g.phaseName==="triumph",u=final?Math.min(1,1-g.remaining/2):0;
  c.save();c.translate(b.x,b.y);
  for(let j=0;j<7;j++){
    const a=j*.898+t*.14;
    const r=96+12*Math.sin(t*3+j);
    c.save();c.rotate(a);
    c.beginPath();c.moveTo(29,0);c.bezierCurveTo(57,48,88,-35,r,4);
    c.strokeStyle="#170d28";c.lineWidth=10;c.stroke();
    c.lineWidth=3;c.strokeStyle=b.boost?"#ff3e37":"#ba426e";c.stroke();
    c.fillStyle="#ffb089";c.fillRect(r-3,1,6,6);c.restore();
  }
  if(b.root&&!b.slam&&!b.tired&&!final)c.scale(1+.045*Math.sin(t*19),1-.05*Math.sin(t*19));
  if(b.tired)c.scale(1.09,.72+.06*Math.sin(t*7));
  if(b.slam)c.scale(1,1+.28*Math.sin(Math.PI*b.slam/.65));
  if(b.boost){
    for(let i=1;i<=5;i++)ring(c,-Math.cos(b.angle)*i*20,-Math.sin(b.angle)*i*20,72-i*10,"#ff432840",4,"#ff271531");
  }
  if(final){
    for(let i=0;i<34;i++){
      const a=i*2.4,r=u*(210+i%7*34);
      c.fillStyle=i%2?gold:red;c.fillRect(r*Math.cos(a),r*Math.sin(a),6,6);
    }
    ring(c,0,0,360*u,"#ffa25099",10*(1-u));
    const k=b.hp?1+.24*Math.sin(u*Math.PI):1-u*u;
    c.scale(k,k);
  }
  seaBeast(c,{...b,x:0,y:0,bite:b.root&&!b.slam&&!final?.18+.14*Math.sin(t*15):b.bite},t,b.boost>0||final,g.calm);
  c.rotate(b.angle);
  const wounds=Math.floor(8*(1-b.hp/(b.cap||100)));
  c.strokeStyle="#ff9875";c.shadowColor="#ff4219";c.shadowBlur=6;c.lineWidth=2;
  for(let i=0;i<wounds;i++){
    c.rotate(2.4);c.beginPath();c.moveTo(32,1);c.lineTo(45,-6);c.lineTo(48,-3);c.lineTo(60,-10);c.stroke();
  }
  if(g.huntFx?.hit>g.time-.09)ring(c,0,0,57,"#b8ffff99",3);
  c.restore();
}

export function huntHud(c,g){
  const b=g.fighters.find(f=>f.monster),p=g.player,fx=g.huntFx;
  if(!b?.cap)return;
  const w=g.cssW,h=g.cssH,x=w/2,t=g.calm?0:g.time,mobile=!!g.input.touch;
  const width=Math.min(w-(mobile?106:48),620),ratio=b.hp/b.cap;
  c.save();
  if(fx.last||ratio<.25){
    const shade=c.createRadialGradient(x,h/2,h*.33,x,h/2,Math.hypot(x,h/2));
    shade.addColorStop(0,"#52071400");shade.addColorStop(1,"rgba(189,19,30,"+(.31+.09*Math.sin(t*5))+")");
    c.fillStyle=shade;c.fillRect(0,0,w,h);
  }
  if(p.monster&&p.vision){
    const {scale,camX,camY}=g.view();
    for(const f of g.fighters){
      if(f.eaten||f.monster)continue;
      const dx=(f.x-camX)*scale,dy=(f.y-camY)*scale;
      if(Math.abs(dx)<=x&&Math.abs(dy)<=h/2)continue;
      const k=Math.min((x-21)/Math.abs(dx),(h/2-24)/Math.abs(dy));
      c.save();c.translate(x+k*dx,h/2+k*dy);c.rotate(Math.atan2(dy,dx));
      c.beginPath();c.moveTo(13,0);c.lineTo(-10,-10);c.lineTo(-5,0);c.lineTo(-10,10);c.closePath();
      c.fillStyle=gold;c.fill();c.strokeStyle="#441718";c.lineWidth=2;c.stroke();c.restore();
    }
  }
  c.save();c.translate(x,8);
  const k=Math.min(1,width/425,mobile?.8:1);
  c.scale(k,k);
  const W=width/k,L=34-W/2,d=W-44;
  fx.hp=ratio+((fx.hp??ratio)-ratio)*Math.exp(-12*(g.time-(fx.stamp??g.time)));fx.stamp=g.time;
  c.shadowBlur=ratio<.25?18+6*Math.sin(t*7):7;c.shadowColor="#ff2e1d";
  c.fillStyle="#071321";c.strokeStyle=gold;c.lineWidth=2;
  c.beginPath();c.roundRect(L-12,0,d+22,48,9);c.fill();c.stroke();c.shadowBlur=0;
  const gradient=c.createLinearGradient(0,22,0,44);
  ["#ffb476","#ed3b32","#820f30"].forEach((col,i)=>gradient.addColorStop(i/2,col));
  c.fillStyle="#3c1524";c.fillRect(L,23,d,19);
  c.fillStyle=gradient;c.fillRect(L,23,d*fx.hp,19);
  for(let i=1;i<10;i++){c.fillStyle="#06091365";c.fillRect(L+d*i/10,23,2,19)}
  text(c,"KRAKEN  /  "+b.name,0,12,16,gold,d-40);
  text(c,b.hp+" / "+b.cap+"   "+Math.ceil(100*ratio)+"%",0,33,16,"white");
  ring(c,L-16,24,28,gold,3,"#150f28");
  c.save();c.translate(L-16,24);c.scale(.245,.245);seaBeast(c,{monster:true,x:0,y:0,angle:Math.PI/2},t,false,true);c.restore();
  c.fillStyle="#173044";c.fillRect(L,51,d,6);c.fillStyle=ice;c.fillRect(L,51,d*b.energy/100,6);
  const crew=g.fighters.filter(f=>!f.monster);
  crew.forEach((f,i)=>{
    const span=W/crew.length,cx=span*(i+.5)-W/2;
    text(c,f.name+"  "+"♥".repeat(f.lives||0)+"♡".repeat(3-(f.lives||0)),cx,71,15,f===p?ice:f.lives?"white":red,span-9);
  });
  const state=b.tired?"EXHAUSTED  "+b.tired.toFixed(1)+"s":b.slam?"GROUND SLAM":b.boost?"RAGE":g.monsterSpeed>1.2?"BLOOD SCENT":fx.last?"LAST SURVIVOR":"";
  if(state)text(c,state,0,94,22,red);
  c.restore();
  const boosts=["ward","haste","charge","fury"].filter(key=>p[key]).map(key=>key.toUpperCase()+" "+Math.ceil(p[key])).join("  ");
  const info=g.watching?"SPECTATING  "+g.watching.name+(mobile?"  /  NEXT":"  /  SPACE TO SWITCH"):
    p.eaten?"RESPAWNING":p.monster?"STAMINA "+Math.floor(b.energy)+(p.vision?"   VISION "+Math.ceil(p.vision):""):
    "PULSE LASER   "+p.hp+" HP   "+(fx.until>g.time?fx.pick:boosts);
  text(c,info,x,h-(mobile?22:94),mobile?13:16,ice,mobile?w*.49:w*.8);
  if(p.monster&&!mobile)text(c,"SPACE Rage    M1 Devour    M2 Slam    E Vision",x,h-114,14,gold);
  c.restore();
}
