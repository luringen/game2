import {harborTerrain} from "./harbor-terrain.js";
import {glow,wash} from "./scenery.js";

import {sfx} from "./audio.js";

const treasure=new Image(),crew=new Image(),gold="#ffd876";
treasure.src="img/harbor-treasure.png";
crew.src="img/harbor-crews.png";
const hulls=[
  "M585 75 Q610 24 768 31 Q926 24 951 75 Q930 129 768 122 Q606 129 585 75Z",
  "M96 318 Q155 351 147 487 Q155 620 96 656 Q28 625 35 487 Q28 350 96 318Z",
  "M1440 318 Q1508 350 1501 487 Q1508 625 1440 656 Q1381 620 1389 487 Q1381 351 1440 318Z",
  "M585 947 Q606 890 768 896 Q930 890 951 947 Q926 1003 768 996 Q610 1003 585 947Z"
].map(d=>new Path2D(d));
const lamps=[[731,144],[805,144],[731,870],[805,870],[164,455],[164,522],[1372,455],[1372,522],
[284,133],[1375,187],[200,259],[239,734],[143,789],[1393,788],[1223,672],[319,672],
[656,302],[1038,194],[928,374],[610,609],[912,655],[590,804]];
const vaults=[[718,85],[107,540],[1429,540],[698,937]];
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
  const [floor,walls,size,,,height]=g.layout;
  g.blocks=g.baseBlocks=walls.map(([x,y,w,h])=>({x,y,w,h}));
  g.bounds={w:size,h:height,minX:0,minY:0,maxX:size,maxY:height};
  g.room={width:size,height};
  g.shores=floor.map(poly=>{
    const xs=poly.map(v=>v[0]),ys=poly.map(v=>v[1]);
    return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys),poly];
  });
}
export function dry(g,x,y){
  for(const [l,r,t,b,poly] of g.shores){
    if(x<l||x>r||y<t||y>b)continue;
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [u,v]=poly[i],[a,b]=poly[j];
      if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))inside=!inside;
    }
    if(inside)return true;
  }
  return false;
}

export function portUnit(c,[id,kind,x,y,hp,max,a,wind],t){
  const index=["skeleton","gunner","crab","captain"].indexOf(kind);
  if(index<0||!crew.naturalWidth)return false;
  const w=crew.naturalWidth/2,h=crew.naturalHeight/2;
  const size=[109,126,126,122][index],bob=Math.sin(t*5+x)*3;
  c.save();c.translate(x,y);
  c.fillStyle="#130c1a87";c.beginPath();c.ellipse(0,6,27,10,0,0,7);c.fill();
  if(wind){
    c.save();c.rotate(a);c.fillStyle="#ff443566";
    if(index===1)c.fillRect(0,-6,265,12);
    else{c.beginPath();c.moveTo(0,0);c.arc(0,0,68,-1,1);c.fill()}
    c.restore();
  }
  c.save();c.scale(Math.cos(a)<0?-1:1,1);
  c.translate(wind?-7:0,bob);c.rotate(wind?-.16:.035*Math.sin(t*4+y));
  c.drawImage(crew,index%2*w,(index>>1)*h,w,h,-size*.5,-size*(index===2?.62:.76),size,size);
  c.restore();
  if(hp<max||wind){
    box(c,-26,-93,52,7,"#100e1e");box(c,-25,-92,50*hp/max,5,wind?"#ff6749":"#68f3cf");
  }
  c.restore();return true;
}
function chest(c,x,y,big=false){
  if(treasure.naturalWidth){
    const w=big?215:85;
    glow(c,x,y,w,big?"#42ffafb0":"#ffa41e88");
    c.drawImage(treasure,x-w/2,y-w/3,w,w*2/3);
    return;
  }
  c.save();c.translate(x,y);if(big)c.scale(1.7,1.7);
  glow(c,0,0,70,big?"#39ff9799":"#ffba3c66");
  box(c,-23,-17,46,34,"#59261c","#261719");
  box(c,-22,-17,44,13,"#a85026",gold);
  for(const dx of [-17,12])box(c,dx,-17,5,34,gold);
  box(c,-5,-8,10,11,"#ffef9f","#996129");c.restore();
}
export function portArt(c,g){
  const h=g.port;if(!h)return;
  const t=g.calm?0:g.time,col=colors[h.stage];
  const [,,size,docks,[cx,cy]]=g.layout,k=size/1536;
  const captain=h.ships.find(s=>s.id===h.winner);
  const leaving=captain&&g.depart!=null;
  c.save();c.scale(k,k);
  harborTerrain(c,g.layout,hulls,lamps,t,leaving?captain.port:-1,
    leaving?Math.min(400,(g.time-g.depart)*510)/k:0);
  c.restore();
  c.save();
  if(h.stage)box(c,0,0,size,g.layout[5],col+"18");
  if(h.stage>=2){
    for(let i=0;i<340;i++)box(c,i*353%size,(i*657+t*630)%g.layout[5],1,29,"#bfdbff40");
    for(const x of [30,1506])for(const y of [315,675])tentacle(c,x*k,y*k,t);
  }
  if(h.stage===3)glow(c,768*k,12*k,450,"#ff2638dd");
  for(const s of h.ships){
    if(leaving&&captain===s)continue;
    const [x,y]=docks[s.port],[a,b]=vaults[s.port],tier=Math.min(4,Math.floor(s.gold/250));
    if(tier){
      const lanterns=[[650,886],[413,561],[413,561],[650,886]][s.port];
      for(const u of lanterns){
        const vertical=s.port===1||s.port===2;
        const axis=[75,94,1442,947][s.port];
        glow(c,(vertical?axis:u)*k,(vertical?u:axis)*k,110,tier>=3?"#67ffcaad":"#ffba3a99");
      }
      glow(c,a*k,b*k,75+tier*32,"#ffbf4399");
      c.save();c.scale(k,k);c.strokeStyle=tier>1?gold:"#ffb14d66";c.lineWidth=1.5;
      c.setLineDash([6,5]);c.stroke(hulls[s.port]);c.restore();
      for(let j=0;j<tier*6;j++)box(c,a*k-35+(j*19)%72,b*k+33-(j%4)*6,8,6,gold);
      if(tier>=3)glow(c,x,y,274,col+"44");
    }
    if(s.escape){
      c.strokeStyle="#ffba59";c.lineWidth=4;c.setLineDash([12,9]);c.beginPath();c.arc(x,y,300,0,Math.PI*2);c.stroke();c.setLineDash([]);
    }
    if(g.phaseName!=="ready")label(c,s.name+"  ·  "+s.gold+" / 1000",x,y+(s.port===3?-156:157),s.id===g.netId?"#68ffca":gold,19);
  }
  for(const [x,y] of h.chests)chest(c,x,y);
  for(const [x,y,n] of h.piles){glow(c,x,y,45,"#ffd83a95");label(c,"● "+n,x,y)}
  if(g.phaseName==="ready")chest(c,cx,cy,true);
  if(h.open){
    glow(c,cx,cy,290,"#1bff9ecd");
    box(c,cx-44,cy-430,88,430,wash(c,cy-430,cy,"#29ffbb00","#28ffbb42","#5bffbfcc"));
    chest(c,cx,cy,true);
    for(let i=0;i<32;i++){
      const v=(i*.39+t*.55)%1;
      box(c,cx+Math.sin(i*42+t)*115,cy-165*v,3,7,"#afffe5");
    }
    label(c,"STAND HERE  ·  3s",cx,cy-109,"#92ffbe");
    for(const s of h.ships)if(s.progress)box(c,cx-80,cy+96,160*s.progress,6,col);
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
  const event=p.winner?"THE GREAT ESCAPE":p.note||(fleeing?fleeing.name+" · ESCAPE "+Math.ceil(fleeing.escape)+"s":p.open?"CURSED CHEST  ·  MAIN DECK": "CURSED CHEST IN "+p.next+"s");
  label(c,stages[p.stage]+"   •   "+me.gold+" / 1000 BANKED",w/2,68,colors[p.stage],13);
  label(c,event,w/2,89,gold,w<600?11:15);
  if(h.player.hero?.wallet>0&&!h.touch)label(c,h.player.hero.wallet+" AT RISK  ·  RETURN TO THE GOLD SHIP",w/2,height-102,gold,12);
  const [,,world,docks,[cx,cy]]=h.layout;
  const size=h.chart?Math.min(w-32,(height-180)*1.5):Math.min(172,w*.21,height*.3);
  const x=h.chart?(w-size)/2:w-size-14,y=h.chart?94:h.touch?98:110;
  if(!h.touch&&!h.chart)label(c,"M  ·  CHART",x+size/2,y+size+14,gold,11);
  c.translate(x,y);c.scale(size/world,size/world);box(c,0,0,world,h.layout[5],"#04131ee6",gold);
  harborTerrain(c,h.layout,hulls,lamps,0,-1,0,true);
  if(!h.chart)box(c,0,0,world,h.layout[5],"#03152260");
  for(const s of p.ships){
    const [a,b]=docks[s.port];
    if(!h.chart)box(c,a-135,b-135,270,270,s.escape?"#f65":s===me?gold:"#aba090");
    else label(c,s.name+" · "+s.gold,a,b,s===me?gold:"white",77);
    const f=h.rows.find(r=>r.id===s.id);
    if(f&&(s===me||s.curse||s.escape))box(c,f.x-95,f.y-95,190,190,s===me?"white":"#49ff85");
  }
  for(const [a,b] of p.chests)box(c,a-39,b-39,78,78,gold);
  if(p.open){if(h.chart)chest(c,cx,cy,true);else box(c,cx-130,cy-130,260,260,"#54ff9e")}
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
