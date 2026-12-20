import {oak,rose,lantern,mast,standard} from "./shipyard.js";
import {glow,wash} from "./scenery.js";
import {skull} from "./pirate.js";
import {sfx} from "./audio.js";

const docks=[[1900,230],[230,1900],[3570,1900],[1900,3570]],gold="#ffd876";
const stages=["THE ARRIVAL","RISING TIDES","THE CURSE","BLOOD MOON"];
const colors=["#53ffbd","#47defc","#c887ff","#ff655a"];
function label(c,s,x,y,color=gold,n=15){
  c.font="bold "+n+"px Georgia";c.textAlign="center";c.lineWidth=4;c.strokeStyle="#09121d";
  c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y);
}
function box(c,x,y,w,h,body,edge){
  c.fillStyle=body;c.fillRect(x,y,w,h);
  if(edge){c.lineWidth=3;c.strokeStyle=edge;c.strokeRect(x,y,w,h)}
}
export function buildPort(g){
  const [floor,walls]=g.layout;
  g.blocks=g.baseBlocks=walls.map(([x,y,w,h])=>({x,y,w,h}));
  g.bounds={w:3800,h:3800,minX:0,minY:0,maxX:3800,maxY:3800};
  const canvas=document.createElement("canvas");canvas.width=canvas.height=3800;
  const c=canvas.getContext("2d");
  box(c,0,0,3800,3800,"#0219239c");
  for(let i=1;i<=3600;i++){
    const x=i*751%3800,y=i*937%3800;
    c.fillStyle=i%3?"#26dfad19":"#6cffff29";c.fillRect(x,y,6+i%35,1+i%3);
  }
  for(let i=1;i<=320;i++){
    const x=i*527%3800,y=i*971%3800;
    c.strokeStyle="#2cb39838";c.lineWidth=2;c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(x+36,y-14,x+73,y);c.stroke();
  }
  const deck=new Path2D();
  const ships=([,,w,h])=>Math.max(w,h)===500;
  for(const rect of floor)if(!ships(rect))deck.rect(...rect);
  c.save();c.shadowColor="#12ffc4";c.shadowBlur=42;c.fillStyle="#235648";c.fill(deck);c.restore();
  const tile=document.createElement("canvas");tile.width=tile.height=800;oak(tile.getContext("2d"),800,800);
  g.planks=tile;
  for(const [x,y,w,h] of floor.filter(v=>!ships(v))){
    box(c,x-7,y-7,w+14,h+14,"#192124","#907853");
    box(c,x,y,w,h,c.createPattern(tile,"repeat"));
    for(let i=0;i<Math.max(w,h);i+=100)for(const edge of [5,-6]){
      const u=x+(w>h?i:edge<0?w+edge:edge),v=y+(w>h?edge<0?h+edge:edge:i);
      box(c,u-5,v-5,10,10,"#594031","#b5905d");
    }
  }
  for(const [x,y,w,h] of walls){
    for(let i=0;i<2;i++){
      const u=x+15+i*29;
      box(c,u-14,y-19,28,39,"#562d1d","#1e1310");
      for(const v of [-14,12])box(c,u-14,y+v,28,4,"#9d8760");
      c.fillStyle="#91653b";c.beginPath();c.ellipse(u,y-19,14,7,0,0,7);c.fill();
    }
  }
  rose(c,1900,1900,298);
  label(c,"FORT OF THE DAMNED",1900,2260,"#cfbb8c94",29);
  for(let i=0;i<4;i++){
    c.save();c.translate(1900,1900);c.rotate(i*Math.PI/2);
    for(const x of [-530,530])for(const y of [-540]){
      mast(c,x,y);
      box(c,x-35,y-30,70,60,"#192731","#99866b");lantern(c,x,y);
    }
    label(c,["NORTH WHARF","EAST WHARF","SOUTH WHARF","WEST WHARF"][i],0,-735,"#d1af7b99",26);
    c.restore();
  }
  for(const [x,y,w,h] of walls){
    box(c,x+6,y+9,w,h,"#05081099");
    box(c,x,y,w,h,wash(c,y,y+h,"#90644a","#54322b","#291817"),"#20181b");
    for(let i=5;i<w;i+=24)box(c,x+i,y,4,h,"#302329");
    for(const v of [6,h-11])box(c,x,y+v,w,6,"#99917c");
    lantern(c,x+w/2,y+12);
  }
  g.room=canvas;
}
export function dry(g,x,y){
  return g.layout[0].some(([a,b,w,h])=>{
    if(x<a||x>a+w||y<b||y>b+h)return false;
    if(Math.max(w,h)!==500)return true;
    const side=Math.min(x,y,3800-x,3800-y);
    return side>=65&&Math.abs((w===500?x:y)-1900)<Math.min(222,90+side*.65);
  });
}
function chest(c,x,y,big=false){
  c.save();c.translate(x,y);if(big)c.scale(1.7,1.7);
  glow(c,0,0,70,big?"#39ff9799":"#ffba3c66");
  box(c,-23,-17,46,34,"#59261c","#261719");
  box(c,-22,-17,44,13,"#a85026",gold);
  for(const dx of [-17,12])box(c,dx,-17,5,34,gold);
  box(c,-5,-8,10,11,"#ffef9f","#996129");c.restore();
}
export function portArt(c,g){
  const h=g.port;if(!h)return;
  const t=g.time,col=colors[h.stage];
  c.save();
  box(c,0,0,3800,3800,col+"13");
  for(let i=0;i<65;i++)glow(c,(i*731+t*14)%3800,i*231%3800,180,col+"12");
  if(h.stage>=2){
    for(let i=0;i<320;i++)box(c,i*353%3800,(i*657+t*630)%3800,1,29,"#bfdbff3a");
    for(const x of [1150,2650])for(const y of [1140,2660])tentacle(c,x,y,t);
  }
  if(h.stage===3){
    glow(c,1160,1150,265,"#ff2638cc");c.fillStyle="#ec5852";c.beginPath();c.arc(1160,1150,49,0,7);c.fill();
  }
  if(h.stage===3)glow(c,1900,1900,680,"#dc25254d");
  for(const s of h.ships){
    const [x,y]=docks[s.port],tier=Math.min(4,Math.floor(s.gold/250));
    c.save();c.translate(x,y);c.rotate([0,-1,1,2][s.port]*Math.PI/2);
    if(h.winner===s.id&&g.depart!=null)c.translate(0,-Math.min(400,(g.time-g.depart)*510));
    c.save();
    c.beginPath();c.moveTo(-225,237);
    c.bezierCurveTo(-285,-22,-194,-192,0,-203);
    c.bezierCurveTo(194,-192,285,-22,225,237);
    c.closePath();c.fillStyle=g.planks?c.createPattern(g.planks,"repeat"):"#453735";
    c.shadowColor="#30ffc6";c.shadowBlur=26;c.fill();c.restore();
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(const [w,color] of [[27,"#111823"],[20,"#5e3d2c"],[10,tier>=2?gold:"#956342"],[3,"#d4ad74"]]){
        c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(222,224);
        c.bezierCurveTo(263,50,239,-186,0,-203);c.stroke();
      }
      for(let j=0;j<5;j++){
        const u=227-j*j*3,v=190-72*j;
        box(c,u-12,v-12,24,24,"#242632","#cb995b");
        box(c,u-5,v-6,9,10,"#9f774b");
      }
      for(let j=0;j<2;j++){
        const u=156+j*33,v=164-j*13;
        box(c,u-18,v-24,36,49,wash(c,v-24,v+24,"#a76d37","#67442c","#36251d"),"#151521");
        for(const z of [-16,14])box(c,u-18,v+z,36,6,"#29303b","#807457");
      }
      c.restore();
    }
    c.save();c.translate(0,-62);c.scale(.65,.65);mast(c,0,0);standard(c,0,0,t,skull);c.restore();

    for(const dx of [-180,180]){
      if(tier)lantern(c,dx,100);
      if(tier>=3){
        c.save();c.translate(dx,40);c.rotate(Math.sign(dx)*1.3);
        glow(c,0,-34,78,col+"cc");
        box(c,-20,-12,40,42,"#613928","#281d21");
        const barrel=c.createLinearGradient(-14,0,14,0);
        ["#10141c","#6b8394","#232c39","#0f141f"].forEach((v,i)=>barrel.addColorStop(i/3,v));
        box(c,-13,-42,26,63,barrel,"#111823");
        for(const y of [-42,-30,10])box(c,-15,y,30,4,gold);
        c.beginPath();c.ellipse(0,-42,14,6,0,0,7);c.fillStyle="#151223";c.fill();
        c.strokeStyle=gold;c.lineWidth=2;c.stroke();c.restore();
      }
    }
    box(c,-9,-188,18,115,"#5b3324",gold);
    const w=tier>=2?110:74;
    box(c,8,-175,w,55,"#201629","#99774a");skull(c,8+w/2,-148,.85);
    if(tier){
      const drop=tier===4?78:18,wind=4*Math.sin(t*2);
      box(c,-126,-117,252,9,"#61412c","#301e18");
      for(let j=0;j<8;j++){
        const u=-116+j*29;
        c.fillStyle=wash(c,-112,-110+drop,"#ead1a2",j%2?"#cfa775":"#bb895e","#6c3e30");
        c.beginPath();c.moveTo(u,-112);c.lineTo(u+29,-112);
        c.lineTo(u+29+wind,-112+drop);c.quadraticCurveTo(u+14+wind,-98+drop,u+wind,-112+drop);c.closePath();c.fill();
        c.lineWidth=1;c.strokeStyle="#533529aa";c.stroke();
      }
      if(tier===4)skull(c,wind,-68,1.35);
    }
    chest(c,-105,54,tier>=3);
    for(let j=0;j<Math.min(48,s.gold/20);j++)box(c,-131+j%9*6,42-Math.floor(j/9)*5,6,5,gold);
    c.restore();
    if(h.winner===s.id)continue;
    if(s.escape){
      c.strokeStyle="#ffba59";c.lineWidth=4;c.setLineDash([12,9]);c.beginPath();c.arc(x,y,300,0,Math.PI*2);c.stroke();c.setLineDash([]);
    }
    label(c,s.name+"  ·  "+s.gold+" / 1000",x,y+151,s.id===g.netId?"#68ffca":gold,19);
  }
  for(const [x,y] of h.chests)chest(c,x,y);
  for(const [x,y,n] of h.piles){glow(c,x,y,45,"#ffd83a95");label(c,"● "+n,x,y)}
  if(h.open){
    box(c,1874,1490,52,410,wash(c,1490,1900,"#29ffbb00","#28ffbb42","#5bffbfcc"));
    chest(c,1900,1900,true);label(c,"STAND HERE  ·  3s",1900,1846,"#92ffbe");
    for(const s of h.ships)if(s.progress)box(c,1840,1944,120*s.progress,6,col);
  }
  g.trail??=[];
  for(const s of h.ships)if(s.curse){
    const f=g.fighters.find(f=>f.id===s.id);
    if(f&&t-(f.coinTime||0)>.13){g.trail.push([f.x,f.y,t]);f.coinTime=t}
  }
  g.trail=g.trail.filter(v=>t-v[2]<2);
  for(const [x,y] of g.trail){glow(c,x,y,19,"#28ff95ca");label(c,"●",x,y,"#6cffab")}
  c.restore();
}
function tentacle(c,x,y,t){
  for(let j=0;j<17;j++){
    const u=x+Math.sin(j*.29+t)*j*3,v=y-j*8;
    c.fillStyle="#542b70";c.beginPath();c.arc(u,v,23-j,0,7);c.fill();
    box(c,u-14+j*.7,v,6,5,"#f99cb8");
  }
}
export function kraken(c,x,y,t,hp){
  c.save();for(let i=-3;i<=3;i++)tentacle(c,x+i*27,y+30,t+i);
  c.fillStyle="#321f50";c.beginPath();c.ellipse(x,y-38,71,77,0,0,7);c.fill();
  for(const i of [-1,1]){glow(c,x+i*30,y-32,40,"#ff4040");box(c,x+i*30-10,y-36,20,7,gold)}
  label(c,"KRAKEN",x,y-145);box(c,x-75,y-136,150*hp,7,"#ff5461");c.restore();
}
export function portHud(c,h,w,height){
  const p=h.port,me=p.ships.find(s=>s.id===h.player.id);if(!me)return;
  c.save();
  const fleeing=p.ships.find(s=>s.escape);
  const event=p.winner?"THE GREAT ESCAPE":p.note||(fleeing?fleeing.name+" · ESCAPE "+Math.ceil(fleeing.escape)+"s":p.open?"CURSED CHEST  ·  FORT": "CURSED CHEST IN "+p.next+"s");
  label(c,stages[p.stage]+"   •   "+me.gold+" / 1000 BANKED",w/2,68,colors[p.stage],13);
  label(c,event,w/2,89,gold,w<600?11:15);
  if(h.player.hero?.wallet>0&&!h.touch)label(c,h.player.hero.wallet+" AT RISK  ·  RETURN TO THE GOLD SHIP",w/2,height-102,gold,12);
  const size=Math.min(146,w*.19,height*.23),x=w-size-14,y=h.touch?98:110;
  c.translate(x,y);c.scale(size/3800,size/3800);box(c,0,0,3800,3800,"#04131ee6",gold);
  for(const rect of h.layout[0])box(c,...rect,"#546164");
  for(const s of p.ships){
    const [a,b]=docks[s.port];box(c,a-135,b-135,270,270,s.escape?"#f65":s===me?gold:"#aba090");
    const f=h.rows.find(r=>r.id===s.id);
    if(f&&(s===me||s.curse||s.escape))box(c,f.x-95,f.y-95,190,190,s===me?"white":"#49ff85");
  }
  for(const [a,b] of p.chests)box(c,a-39,b-39,78,78,gold);
  if(p.open)box(c,1770,1770,260,260,"#54ff9e");
  c.restore();
}
export function portSound(g,p){
  if(p?.ships.some(s=>s.escape)&&g.phaseName==="play"){
    if(!sfx.musicMuted&&g.time>=(g.bellAt||0)){
      g.bellAt=g.time+.48;
      const beat=Math.floor(g.time/.48)%4;
      sfx.pulse([110,165,146,130][beat],.28,.1);
      if(!beat)sfx.chime([220,440,660]);
    }
  }
  if(p?.winner&&!g.port?.winner)g.depart=g.time;
  if(p?.note&&g.port?.note!==p.note){
    sfx.chime(p.note.includes("ESCAPE")?[220,440,660,220,440]:[440,660,880]);
    if(window.speechSynthesis&&!sfx.musicMuted){
      const voice=new SpeechSynthesisUtterance(p.note);voice.lang="en-GB";voice.pitch=.68;
      const local=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith("en"));
      if(local){voice.voice=local;speechSynthesis.speak(voice)}
    }
  }
}
