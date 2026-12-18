import {unlocks} from "./power.js";
import {RANGE_COVER,INNER_W,WORLD_H,WALL} from "./map.js";
import {glow} from "./scenery.js";
import {drawCharacter,LOOKS} from "./draw.js";
import {sfx} from "./audio.js";
export const cooldown={hand:18,boots:14,heal:22,golden:35,blast:90,pierce:25};
const snow=true, gold="#ffd471", ink="#061827";
function dot(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=color;c.fill()}
function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function label(c,text,x,y){c.font="700 18px Fredoka,sans-serif";c.textAlign="center";c.fillStyle=gold;c.fillText(text,x,y)}
export function winter(c,hub){
 c.save();
 if(!hub){
   // The rail canvas starts at the left edge of the playable deck.
   c.beginPath();
   c.rect(0,0,INNER_W,WALL);
   c.rect(0,WORLD_H-WALL,INNER_W,WALL);
   c.clip();
   if(snow)for(let i=0;i<34;i++){
     const x=50+(i*431)%(INNER_W-100),y=i%2?WORLD_H-14:14;
     c.save();c.translate(x,y);c.rotate(Math.sin(i)*.45);c.scale(1,.54);
     for(const dy of [4,0])for(let j=0;j<16;j++){
       const u=(j-8)*(2+i%4),v=9*Math.sin(j*3+i);
       dot(c,u,v+dy,6+(j+i)%10,dy?"#95bbc9":"#f2ffff");
     }
     for(let j=0;j<9;j++)dot(c,47*Math.sin(i+j),24*Math.cos(i*j),1+j%4,"#feffff");
     c.restore();
   }
   c.restore();return;
 }
 for(const x of [180,465,1100,1530,1840,2180,2560]){
   for(const y of [42,890]){
     box(c,x-24,y,48,70,"#281b28");box(c,x-17,y,34,65,"#774129");
     for(const d of [6,45])box(c,x-24,y+d,48,8,gold);
     dot(c,x,y+29,15,ink);dot(c,x,y+29,10,gold);glow(c,x,y+29,96,"#ffaf3b99");
   }
 }
 for(const y of [270,410,725,830]){
   dot(c,1520,y,34,ink);dot(c,1520,y,30,"#a86738");
   for(let i=0;i<5;i++){c.strokeStyle=i%2?"#754227":gold;c.lineWidth=3;c.beginPath();c.arc(1520,y,26-i*4,0,7);c.stroke()}
 }
 box(c,1570,135,1050,124,ink);label(c,"POWER-UP STATION   /   LV 1 → 15",2095,162);
 box(c,1620,330,980,460,"#0318327f");
 for(const y of [318,790]){
   box(c,1610,y,1000,14,ink);box(c,1610,y+3,1000,5,gold);
   for(let x=1620;x<2620;x+=90){dot(c,x,y+7,9,ink);dot(c,x,y+7,5,gold)}
 }
 for(let x=1730;x<2600;x+=198){
   for(const r of [43,35,27,19,10])dot(c,x,553,r,r%16===11?"#f9855f66":"#ffeaba55");
 }
 for(let i=0;i<4;i++)box(c,1650,375+i*118,920,3,"#ffdc8a60");
 for(const {x,y,w,h} of RANGE_COVER){
   box(c,x,y,w,h,ink);box(c,x+3,y+3,w-6,h-6,"#995537");
   for(const v of [10,105]){box(c,x,y+v,w,11,gold);dot(c,x+13,y+v+5,4,ink)}
 }
 label(c,"FIRING RANGE   /   E · SPECIAL",2130,355);
 label(c,"DEATH TRAP   −2 LV",2480,825);
 box(c,2410,840,140,51,"#751f35");
 for(let i=0;i<7;i++){c.beginPath();c.moveTo(2410+i*20,890);c.lineTo(2420+i*20,840);c.lineTo(2430+i*20,890);c.fillStyle="#eedbbe";c.fill()}
 if(snow){
   c.translate(300,545);
   glow(c,0,0,226,"#ffcb554d");box(c,-21,80,42,94,"#62302c");
   for(let i=0;i<5;i++){
     const w=148-i*20,y=131-i*55;
     for(const d of [0,-9]){
       c.beginPath();c.moveTo(-w,y+d);c.lineTo(0,y-140+d);c.lineTo(w,y+d);c.quadraticCurveTo(0,y+40+d,-w,y+d);
       c.fillStyle=d?["#006456","#09856b"][i%2]:ink;c.fill();
     }
     for(let j=-4;j<=4;j++){
       const x=w*j/5,v=y-15-j*j*1.6,col=["#ff466e",gold,"#4ffffa","#c88aff"][(j+8+i)%4];
       glow(c,x,v,33,col+"bc");dot(c,x,v,6,col);dot(c,x-1,v-2,2,"white");
     }
   }
   glow(c,0,-227,72,"#ffdb5cbb");c.font="64px serif";c.fillStyle=gold;c.fillText("★",0,-203);
   for(let i=0;i<6;i++){
     const x=i*48-145,y=160+i%2*22;
     box(c,x,y,44,41,["#bd2944","#009996","#755ab1"][i%3]);box(c,x+17,y,9,41,gold);box(c,x-2,y+7,48,6,gold);
     for(const d of [-1,1])dot(c,x+22+6*d,y,7,gold);
   }
 }
 c.restore();
}
function resetPracticeKills(g){
 g.practiceStreak=0;
 g.practiceCombo=0;
 g.practiceComboUntil=0;
}

export function training(g,dt){
 const f=g.player,t=g.time;
 if(!g.range){
   g.range=Array.from({length:3},(_,i)=>({id:"target"+i,name:"BOT "+(i+1),look:Object.values(LOOKS)[i+3],angle:Math.PI,hp:100,maxHp:100,unarmed:true,moving:true,r:20,hitFlash:0,recoil:0,invuln:0}));
   g.station=Array(14).fill(0);
   resetPracticeKills(g);
 }
 g.range.forEach((b,i)=>{
   if(t<b.until)return;
   if(!b.hp)b.hp=100;
   if(b.pull){
     if(!pullPosition(b,b.pull,t))b.pull.owner=null;
     return;
   }
   const clock=t+(g.practiceOffset||0);
   b.x=2080+(i===1?184:340)*Math.cos(clock*(.8+i*.2)+i*2);b.y=428+i*134+26*Math.sin(clock*2+i);
 });
 if(f.x<1550)return;
 const i=Math.round((f.x-1640)/70);
 if(i>=0&&i<14&&Math.hypot(f.x-1640-i*70,f.y-211)<32&&t>=g.station[i]&&f.level<15){
   g.station[i]=t+4;g.levelUp(++f.level);kit(g,true);
   if(f.level===4)f.shield=15;
   if(f.level>=7)f.hp=Math.min(100,f.hp+8);
 }
 if(f.y>832&&f.y<901&&Math.abs(f.x-2480)<78){
   resetPracticeKills(g);
   g.burst(f);sfx.down();f.level=Math.max(1,f.level-2);f.hp=100;f.shield=0;f.gold=false;f.active=0;kit(g,false);f.y=774;
 }
 if(t>(g.nextTargetShot||0)&&f.y>380&&f.y<765){
   g.nextTargetShot=t+2;
   if(g.range.some(b=>b.hp&&Math.hypot(f.x-b.x,f.y-b.y)<200)){f.hp=Math.max(10,f.hp-Math.max(0,10-f.shield));f.shield=Math.max(0,f.shield-10);g.vignette=.25}
 }
}
function kit(g,equip){
 const f=g.player;
 const weapons=Object.entries(unlocks).filter(([level])=>f.level>=Number(level)).map(([,kind])=>kind);
 f.slots=["pistol",...weapons].map(kind=>({kind}));
 f.slot=(!equip||unlocks[f.level])?f.slots.length-1:Math.min(f.slot,f.slots.length-1);
}
export function practiceHit(g,x,y,r,damage){
 const b=g.range?.find(b=>b.hp&&Math.hypot(b.x-x,b.y-y)<r);
 if(!b)return false;
 b.hp=Math.max(0,b.hp-damage);g.spark(x,y,gold,9);
 if(!b.hp){
   if(g.player.level>=12)g.player.shield=Math.min(50,g.player.shield+8);
   b.pull=null;b.until=g.time+1;
   g.burst(b);
   g.practiceCombo=g.time<g.practiceComboUntil?g.practiceCombo+1:1;
   g.practiceComboUntil=g.time+3;
   sfx.frag(++g.practiceStreak,g.practiceCombo);
 }
 return true;
}
export function practiceSpecial(g,ray=false){
 const f=g.player,key=ray?"ray":f.special;
 if(!ray&&(f.specialCd||f.gold))return;
 const {x,y,angle:a}=f,m={key,x,y,a,id:f.id};
 if(ray||key==="hand"||key==="blast")f.danceUntil=0;
 if(!ray)f.specialCd=1;
 if(key==="heal")f.hp=Math.min(100,f.hp+40);
 if(key==="boots"||key==="pierce")f.active=key==="boots"?2:6;
 if(key==="golden")f.gold=true;
 if(key==="blast"){
   f.hp=100;
   for(const b of g.range)if(b.hp&&Math.hypot(b.x-x,b.y-y)<270)practiceHit(g,b.x,b.y,2,500);
 }
 if(ray||key==="hand"){
   f.gold=false;
   for(let d=0;d<(ray?2000:650);d+=8){
     m.d=d;m.tx=x+d*Math.cos(a);m.ty=y+d*Math.sin(a);
     if(ray){if(practiceHit(g,m.tx,m.ty,27,500))break}
     else{
       const b=g.range.find(b=>b.hp&&Math.hypot(b.x-m.tx,b.y-m.ty)<65);
       if(b){
         b.pull={owner:f,ox:x,oy:y,x:b.x,y:b.y,tx:x+44*Math.cos(a),ty:y+44*Math.sin(a),start:g.time};
         Object.assign(m,{target:b.id,tx:b.pull.tx,ty:b.pull.ty});
         b.root=g.time+1.15;break;
       }
     }
   }
 }
 g.net?.send({t:"practice_fx",key,a,d:m.d,target:m.target});
 specialFx(g,m);
}
const castTime=.14,pullTime=.46;
export function pullPosition(f,p,time){
  const u=Math.max(0,Math.min(1,(time-p.start-castTime)/pullTime));
  const k=u*u*(3-2*u);
  if(p.owner){
    p.tx+=p.owner.x-p.ox;
    p.ty+=p.owner.y-p.oy;
    p.ox=p.owner.x;p.oy=p.owner.y;
  }
  f.x=p.x+(p.tx-p.x)*k;
  f.y=p.y+(p.ty-p.y)*k;
  return u<1;
}

function drawChain(g,c,m,age){
  const owner=g.fighters.find(f=>f.id===m.id);
  const target=m.target&&(g.fighters.find(f=>f.id===m.target)||g.range?.find(f=>f.id===m.target));
  const x=owner?.x??m.x,y=owner?.y??m.y;
  const dx=(target?.x??m.tx)-x,dy=(target?.y??m.ty)-y;
  const out=Math.min(1,age/castTime),back=Math.max(0,(age-castTime)/pullTime);
  const length=Math.max(0,Math.hypot(dx,dy)-(target?9:0))*out*(target?1:1-back);
  if(length<22)return;
  c.translate(x,y);c.rotate(Math.atan2(dy,dx));
  const slack=Math.min(10,length*.04)*(target?1-back:.8);
  c.globalAlpha=Math.min(1,(1-back)*7);
  c.lineCap="round";
  for(let i=0,d=length-22;d>15;d-=10,i++){
    const u=d/length;
    c.save();c.translate(d,slack*Math.sin(Math.PI*u));c.rotate(slack*Math.PI/length*Math.cos(Math.PI*u));
    c.beginPath();c.ellipse(0,0,6,i%2?1.4:3.6,0,0,7);
    c.strokeStyle=ink;c.lineWidth=4.8;c.stroke();
    c.strokeStyle=i%2?"#8294a8":"#dcebf6";c.lineWidth=2.3;c.stroke();
    c.restore();
  }
  c.translate(length,0);
  c.rotate((1-out)*-.9+back*.36);
  dot(c,-19,0,6,ink);dot(c,-19,0,4,gold);dot(c,-19,0,2,ink);
  c.beginPath();c.moveTo(-14,0);c.lineTo(1,0);c.bezierCurveTo(20,0,16,24,1,20);c.lineTo(-5,15);
  for(const [w,color] of [[10,ink],[6,"#96b3c9"],[2,"#f1ffff"]]){
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  c.fillStyle=gold;c.beginPath();c.moveTo(-10,6);c.lineTo(2,13);c.lineTo(-7,19);c.closePath();c.fill();
  box(c,-13,-5,7,10,gold);box(c,-11,-5,2,10,"#ad5326");
  if(target&&out===1&&back<.22)glow(c,5,4,30*(1-back),"#ffda78cc");
}

export function specialFx(g,m){
 const {key,x,y}=m;
 if(key==="ray"){
   if(m.id===g.player.id)sfx.golden();
   const owner=g.fighters.find(f=>f.id===m.id);
   if(owner){owner.gold=false;owner.recoil=12;owner.danceUntil=0}
   const d=Math.min(64,m.d);
   g.spark(x+d*Math.cos(m.a),y+d*Math.sin(m.a),"#ffe989",12);
   g.spark(x+m.d*Math.cos(m.a),y+m.d*Math.sin(m.a),"#ffb321",14);
 }
 if(key==="hand"&&m.target&&m.id!==g.netId){
   const b=g.range?.find(b=>b.id===m.target),owner=g.fighters.find(f=>f.id===m.id);
   if(b&&owner)b.pull={owner,ox:x,oy:y,x:b.x,y:b.y,tx:x+44*Math.cos(m.a),ty:y+44*Math.sin(m.a),start:g.time};
 }
 const grabbed=m.target&&g.fighters.find(f=>f.id===m.target);
 if(key==="hand"&&grabbed){
   grabbed.tow={owner:g.fighters.find(f=>f.id===m.id),ox:m.x,oy:m.y,start:g.time,x:grabbed.x,y:grabbed.y,tx:m.tx,ty:m.ty};
   grabbed.grapple=null;grabbed.dodgeT=0;
 }
 if(m.id===g.player.id||!["ray","golden","blast"].includes(key))sfx.pulse(({ray:1090,hand:270,heal:660,boots:380,blast:70,pierce:920,golden:1400})[key],.42,.23);
 if(key==="blast")g.explode({x,y,owner:m.id,r:270,cosmetic:true});
 if(key==="heal")sfx.heal();
 g.spark(x,y,key==="heal"?"#48ff9f":gold,20);
 (g.effects??=[]).push({...m,start:g.time});
}
export function effects(g,c){
 c.save();
 if(g.place==="hub"&&g.range){
   g.station.forEach((t,i)=>{
     const x=1640+i*70;
     if(g.time<t){label(c,Math.ceil(t-g.time),x,222);return}
     glow(c,x,211,45,"#32ffdeb3");c.save();c.translate(x,211+Math.sin(g.time*3+i)*4);c.rotate(.785);
     box(c,-13,-13,26,26,"#38ffdf");box(c,-9,-9,18,18,"#08799d");box(c,-9,-9,8,8,"white");c.restore();
   });
   for(const b of g.range)if(b.hp)drawCharacter(c,b,g.time);
 }
 for(const f of g.fighters){
   if(f.gold){
     c.save();c.translate(f.x,f.y);c.rotate(f.angle);
     glow(c,38,5,39,"#ffb31e52");
     box(c,14,4,14,22,ink);box(c,17,7,8,16,"#814123");
     for(let i=0;i<3;i++)box(c,17,11+i*4,8,1,gold);
     box(c,11,-7,54,21,ink);box(c,14,-4,48,14,"#d77814");
     box(c,14,-4,48,5,"#ffed91");box(c,40,2,20,3,"#643014");
     for(let i=0;i<3;i++)box(c,44+i*6,-6,3,5,gold);
     dot(c,27,4,13,ink);dot(c,27,4,10,gold);dot(c,27,4,7,"#984515");
     dot(c,27,4,4,"#fff9da");
     box(c,59,-9,9,23,ink);box(c,61,-6,5,17,gold);
     glow(c,68,0,12+3*Math.sin(g.time*7),"#ffda67cf");
     if(f.isPlayer){
       c.setLineDash([12,6]);c.strokeStyle="#ffda67ae";c.lineWidth=1.5;
       c.beginPath();c.moveTo(69,0);c.lineTo(1319,0);c.stroke();
     }
     c.restore();
   }
   if(!f.active)continue;
   if(f.special==="boots"){
     for(const d of [-1,1]){
       const x=f.x-Math.cos(f.angle)*21-d*11*Math.sin(f.angle),y=f.y-Math.sin(f.angle)*21+d*11*Math.cos(f.angle);
       glow(c,x,y,30,"#ff6917cc");dot(c,x,y,7+2*Math.sin(g.time*32),gold);
     }
   }else{c.strokeStyle="#bf7aff";c.lineWidth=3;c.beginPath();c.arc(f.x,f.y,35,g.time*5,g.time*5+5);c.stroke()}
 }
 g.effects=(g.effects||[]).filter(m=>g.time-m.start<(m.key==="hand"?castTime+pullTime:.42));
 for(const m of g.effects){
   const age=g.time-m.start;
   c.save();
   if(m.key==="hand")drawChain(g,c,m,age);
   if(m.key==="ray"){
     c.translate(m.x,m.y);c.rotate(m.a);c.globalAlpha=1-age/.42;
     const r=1-age/.42,d=m.d;
     box(c,0,-11*r,d,22*r,"#ff790056");box(c,0,-5*r,d,10*r,gold);
     box(c,0,-2*r,d,4*r,"white");
     glow(c,Math.min(d,64),0,58*r,"#fffad4");glow(c,d,0,64*r,"#ffae22");
     for(const x of [Math.min(d,64),d]){
       c.beginPath();c.ellipse(x,0,6+age*28,9+age*72,0,0,7);
       c.strokeStyle="#fff6bb";c.lineWidth=3*r;c.stroke();
     }
   }
   c.restore();
 }
 c.restore();
}
