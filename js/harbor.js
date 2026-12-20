import {glow,wash} from "./scenery.js";

import {sfx} from "./audio.js";

const treasure=new Image(),chart=new Image(),crew=new Image(),gold="#ffd876";
treasure.src="img/harbor-treasure.png";
chart.src="img/harbor-night.png";
crew.src="img/harbor-crews.png";
const hulls=[
  "M411 79Q480 9 629 22Q865 20 821 133L776 162 656 162V146H599V163L479 152Z",
  "M92 814Q-20 624 52 447Q104 339 154 460L159 562H134V610H160L151 729Z",
  "M1152 810Q1250 664 1201 453Q1147 337 1099 468L1094 564H1119V611H1094L1100 719Z",
  "M401 1104Q472 1035 623 1042Q870 1035 813 1152Q782 1209 541 1192Q433 1183 401 1104Z"
].map(d=>new Path2D(d));
const lamps=[[418,176],[836,176],[172,383],[1080,383],[172,786],[1080,786],[420,1014],[836,1014],
[532,248],[719,248],[532,918],[720,918],[269,519],[269,649],[981,519],[981,649],
[526,367],[729,367],[391,494],[851,494],[522,798],[737,798]];
const fires=[[282,139],[1156,150],[125,1073],[1167,1074]];
const vaults=[[765,110],[101,709],[1157,714],[762,1122]];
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
  const [floor,walls,size]=g.layout;
  g.blocks=g.baseBlocks=walls.map(([x,y,w,h])=>({x,y,w,h}));
  g.bounds={w:size,h:size,minX:0,minY:0,maxX:size,maxY:size};
  g.room={width:size,height:size};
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
  const [,,size,docks,[cx,cy]]=g.layout,k=size/1254;
  const captain=h.ships.find(s=>s.id===h.winner);
  const leaving=captain&&g.depart!=null;
  c.save();c.scale(k,k);
  if(chart.naturalWidth){
    c.save();
    if(leaving){
      const cut=new Path2D(hulls[captain.port]);cut.rect(0,0,1254,1254);c.clip(cut,"evenodd");
    }
    c.drawImage(chart,0,0,1254,1254);
    c.restore();
    // Fade the chart's outer strip into the live open sea.
    for(let i=0;i<4;i++){
      c.save();c.translate(627,627);c.rotate(i*Math.PI/2);c.translate(-627,-627);
      box(c,0,0,1254,25,wash(c,0,25,"#011f26","#01212a70","#01242b00"));c.restore();
    }
    if(leaving){
      const i=captain.port,d=Math.min(400,(g.time-g.depart)*510)/k;
      c.save();c.translate([0,-1,1,0][i]*d,[-1,0,0,1][i]*d);
      c.clip(hulls[i]);c.drawImage(chart,0,0,1254,1254);c.restore();
    }
  }
  c.globalCompositeOperation="screen";
  for(const [x,y] of lamps)glow(c,x,y,18+3*Math.sin(t*6+x),"#ff9b353e");
  for(const [x,y] of fires){
    glow(c,x,y,33+4*Math.cos(t*9+x),"#ff792b6b");
    for(let i=0;i<8;i++){
      const u=(t*.63+i*.177)%1;
      box(c,x+6*Math.sin(i+t*3),y-38*u,1,1.8,"#ffcc6c");
    }
  }
  for(let i=0;i<130;i++){
    const a=i*13.72,r=343+34*Math.sin(i*37+t*.6);
    const x=627+Math.cos(a)*r,y=585+Math.sin(a)*r*.9;
    if(Math.abs(x-627)>100&&Math.abs(y-585)>83){
      c.fillStyle="#82ffde66";c.fillRect(x,y,1+3*Math.sin(t*2+i),.65);
    }
  }
  c.restore();
  c.save();
  if(h.stage)box(c,0,0,size,size,col+"18");
  if(h.stage>=2){
    for(let i=0;i<340;i++)box(c,i*353%size,(i*657+t*630)%size,1,29,"#bfdbff40");
    for(const x of [100,1160])for(const y of [431,741])tentacle(c,x*k,y*k,t);
  }
  if(h.stage===3)glow(c,934*k,12*k,450,"#ff2638dd");
  for(const s of h.ships){
    if(leaving&&captain===s)continue;
    const [x,y]=docks[s.port],[a,b]=vaults[s.port],tier=Math.min(4,Math.floor(s.gold/250));
    if(tier){
      const lanterns=[[505,751],[456,681],[478,672],[503,752]][s.port];
      for(const u of lanterns){
        const vertical=s.port===1||s.port===2;
        const axis=[85,92,1163,1090][s.port];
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
  const event=p.winner?"THE GREAT ESCAPE":p.note||(fleeing?fleeing.name+" · ESCAPE "+Math.ceil(fleeing.escape)+"s":p.open?"CURSED CHEST  ·  FORT": "CURSED CHEST IN "+p.next+"s");
  label(c,stages[p.stage]+"   •   "+me.gold+" / 1000 BANKED",w/2,68,colors[p.stage],13);
  label(c,event,w/2,89,gold,w<600?11:15);
  if(h.player.hero?.wallet>0&&!h.touch)label(c,h.player.hero.wallet+" AT RISK  ·  RETURN TO THE GOLD SHIP",w/2,height-102,gold,12);
  const [,,world,docks,[cx,cy]]=h.layout;
  const size=h.chart?Math.min(w-32,height-100):Math.min(146,w*.19,height*.23);
  const x=h.chart?(w-size)/2:w-size-14,y=h.chart?94:h.touch?98:110;
  if(!h.touch&&!h.chart)label(c,"M  ·  CHART",x+size/2,y+size+14,gold,11);
  c.translate(x,y);c.scale(size/world,size/world);box(c,0,0,world,world,"#04131ee6",gold);
  if(chart.naturalWidth)c.drawImage(chart,0,0,world,world);
  if(!h.chart)box(c,0,0,world,world,"#03152260");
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
