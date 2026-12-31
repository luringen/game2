import {vertical} from "./hud-paint.js";
import {challengeTitle} from "./challenges.js";
import {rankOf} from "./ranks.js";
import {rankCrest} from "./rank-crest.js";
import {bagDisplay,trailHp,healthFill} from "./campaign-feedback.js";
import {campaign} from "./campaign-rules.js";

const gold="#f4d28a",mint="#5effed",ivory="#fff5db";
const brass=["#fff0bf","#957549","#372c20","#cc9f57","#564022","#e0b870"];
const enamel=["#183335","#07171b","#041015","#10272c"];
const metal=vertical(brass),inlay=vertical(enamel);
const coinPaint=vertical(["#fff6ac","#ffcb32","#99520c"]);
const plaquePaint=vertical(["#1b2625","#030b0de8","#061114f5"]);
function gradient(c,y,h,colors){
  if(colors===brass)return metal(c,y,h);
  if(colors===enamel)return inlay(c,y,h);
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function box(c,x,y,w,h,r,fill){
  c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
export function frame(c,x,y,w,h,r=h/2){
  box(c,x-2,y-2,w+4,h+6,r+2,"#020707da");
  box(c,x,y,w,h,r,gradient(c,y,h,brass));
  box(c,x+2,y+2,w-4,h-4,r-2,"#312418");
  box(c,x+3,y+3,w-6,h-6,r-3,gradient(c,y,h,enamel));
  c.strokeStyle="#dcc07c44";c.lineWidth=.85;c.stroke();
}
function text(c,s,x,y,n,color=ivory,width=500){
  c.font="bold "+n+"px Georgia, serif";c.fillStyle=color;c.fillText(s,x,y,width);
}
export function gauge(c,x,y,w,h,frac,low=false,trail=frac){
  const length=v=>Math.min(w-4,Math.max(0,(w-4)*v));
  box(c,x-1,y-1,w+2,h+2,h/2,"#46605e");
  box(c,x,y,w,h,h/2,"#00090d");
  if(trail>frac)box(c,x+2,y+2,length(trail),h-4,h/2,"#b26436");
  if(frac>0)box(c,x+2,y+2,length(frac),h-4,h/2,gradient(c,y,h,
    low?["#451621","#e06441","#b01928","#741024"]:["#003038","#44ffec","#009796","#00d5c6","#004150"]));
}
export function gem(c,x,y,r,on=true){
  c.save();c.translate(x,y);c.rotate(Math.PI/4);
  box(c,-r,-r,2*r,2*r,1,gradient(c,-r,2*r,brass));
  box(c,1-r,1-r,2*r-2,2*r-2,1,on?gradient(c,-r,2*r,["#ffa978","#f33627","#500916"]):"#080f13");c.restore();
}
export function wings(c,x,y,width,s=1){
  for(const q of [-1,1]){
    c.save();c.translate(x+q*width/2,y);c.scale(q*s,s);
    c.fillStyle=gradient(c,-21,40,brass);c.strokeStyle="#160f0b";c.lineWidth=1.5;
    c.beginPath();c.moveTo(-14,-18);c.bezierCurveTo(8,-10,28,-27,62,-18);
    c.bezierCurveTo(23,-17,30,4,0,9);c.lineTo(-8,18);c.quadraticCurveTo(0,0,-14,-18);
    c.fill();c.stroke();
    c.fillStyle=gradient(c,-16,29,["#061d20","#298784","#092227","#02090c"]);
    for(let i=0;i<3;i++){
      c.beginPath();c.moveTo(-4,-10+i*7);c.quadraticCurveTo(12,-18+i*5,36-i*4,-17+i*4);
      c.quadraticCurveTo(22,-12+i*6,2,-5+i*6);c.fill();c.stroke();
    }
    c.restore();
  }
}
function medal(c,r,x,y,d,portrait){
  frame(c,x-d/2,y-d/2,d,d);
  portrait(c,r,x,y,d-6);
  gem(c,x,y-d/2+1,3,false);
}
function coins(c,x,y){
  c.save();c.translate(x,y);
  for(const [u,v] of [[4,4],[4,1],[4,-2],[4,-5],[-5,5],[-5,2]]){
    c.fillStyle=coinPaint(c,v-3,6);
    c.beginPath();c.ellipse(u,v,6,3,-.24,0,7);c.fill();c.strokeStyle="#a45b0f";c.lineWidth=.65;c.stroke();
  }
  c.restore();
}
// The last path is also the clip for the art and cooldown sweep.
export function cutCorners(c,x,y,w,h,r){
  c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.lineTo(x+w,y+r);
  c.lineTo(x+w,y+h-r);c.lineTo(x+w-r,y+h);c.lineTo(x+r,y+h);
  c.lineTo(x,y+h-r);c.lineTo(x,y+r);c.closePath();
}
export function plaque(c,x,y,w,h,r=8){
  cutCorners(c,x,y,w,h,r);
  c.fillStyle=plaquePaint(c,y,h);c.fill();
  c.lineWidth=5;c.strokeStyle="#020505e6";c.stroke();
  c.lineWidth=1.6;c.strokeStyle=gradient(c,y,h,brass);c.stroke();
  cutCorners(c,x+2,y+2,w-4,h-4,r-1);
  c.strokeStyle="#76928b52";c.lineWidth=.85;c.stroke();
}
function experienceBar(c,value,fraction){
  const x=126,y=81;
  plaque(c,x,y,282,20,8);
  gem(c,x,91,2,false);gem(c,x+282,91,2,false);
  text(c,"XP",149,92,13,gold);
  text(c,value,199,92,13,ivory,70);
  box(c,242,86,151,10,5,"#65506c");
  box(c,243,87,149,8,4,"#090711");
  if(fraction>0)box(c,244,88,147*Math.min(1,fraction),6,3,
    gradient(c,88,6,["#7635c9","#ecbbff","#be63ff","#8f2af8","#6423ba"]));
}

function ribbon(c,x,y,w,h){
  const g=c.createLinearGradient(x,0,x+w,0);
  g.addColorStop(0,"#040908fa");g.addColorStop(.84,"#040909ec");g.addColorStop(1,"#05070500");
  c.fillStyle=g;c.fillRect(x,y,w,h);
  const trim=c.createLinearGradient(x,0,x+w,0);
  trim.addColorStop(0,"#795835");trim.addColorStop(.34,"#e7c585");
  trim.addColorStop(.77,"#826744");trim.addColorStop(1,"#82674400");
  c.fillStyle=trim;c.fillRect(x,y,w,1.4);c.fillRect(x,y+h-1.4,w,1.4);
}
function bust(c,r,x,y,art,small=false){
  const w=small?80:124,h=small?49:111,size=small?63:101;
  c.save();c.translate(x,y);
  const diamond=small?[[0,24],[20,0],[60,0],[80,24],[60,49],[20,49]]:
    [[0,54],[46,5],[62,0],[78,5],[124,54],[92,93],[62,111],[32,93]];
  c.beginPath();
  for(const [u,v] of diamond)c.lineTo(u-w/2,v-h/2);
  c.closePath();
  c.fillStyle=gradient(c,-h/2,h,["#01070b","#0e2429","#092834"]);c.fill();
  c.lineJoin="round";c.strokeStyle="#020404";c.lineWidth=8;c.stroke();
  c.strokeStyle=gradient(c,-h/2,h,brass);c.lineWidth=3.5;c.stroke();
  c.save();c.clip();c.drawImage(art(r),-size/2,small?-32:-48,size,size);c.restore();
  c.strokeStyle="#080d10";c.lineWidth=1.7;c.stroke();
  for(const d of [-1,1]){
    c.fillStyle="#34e5d5";c.beginPath();c.moveTo(d*w/2,0);
    c.lineTo(d*(w/2-9),-2);c.lineTo(d*(w/2-9),2);c.fill();
  }
  c.restore();
}
function health(c,ratio,trail){
  c.save();c.translate(149,47);c.transform(1,0,-.83,1,0,0);
  // Align the slanted ends of the bar with the edge of the portrait.
  plaque(c,0,0,269,29,2);
  c.fillStyle="#173636";c.fillRect(4,4,261,21);
  c.fillStyle="#00090d";c.fillRect(5,5,259,19);
  if(trail>ratio){c.fillStyle="#bc6030";c.fillRect(5,5,259*trail,19)}
  c.fillStyle=gradient(c,5,19,ratio<.35?["#841833","#ff8466","#d32233","#8a1429"]:
    ["#007b72","#46ffcc","#00cca5","#04d3b6","#006355"]);
  if(ratio>0)c.fillRect(5,5,259*Math.min(1,ratio),19);
  c.restore();
}
function purse(c,x,y){
  c.save();c.translate(x,y);c.fillStyle=gradient(c,-13,25,["#bc773e","#623018","#cc8043","#6c351d","#381a11"]);
  c.strokeStyle="#321b0d";c.lineWidth=1.6;
  c.beginPath();c.moveTo(-4,-6);c.lineTo(-8,-12);c.lineTo(0,-10);c.lineTo(7,-13);c.lineTo(4,-6);
  c.bezierCurveTo(19,11,7,13,0,13);c.bezierCurveTo(-15,13,-13,4,-4,-6);c.fill();c.stroke();
  c.fillStyle=gold;c.fillRect(-5,-6,10,2);c.restore();
}
// Two transparent, unlabelled paintings. Only the flat centre of each
// tray stretches. Keep the glass, waves and scroll ends at native aspect.
const orbs=new Image();
orbs.src=new URL("../img/hud/tide-orbs.png",import.meta.url);
function glass(c,x,y,ratio,trail,blue){
  const radius=72;
  const level=v=>radius-2*radius*Math.min(1,Math.max(0,v));
  const top=level(ratio);
  if(top<=-radius)return;
  c.save();c.translate(x,y);
  c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.clip();
  // Keep the crest of the foreground wave above the liquid.
  c.save();if(blue)c.scale(-1,1);
  c.beginPath();c.moveTo(-74,-74);c.lineTo(74,-74);c.lineTo(74,74);
  c.lineTo(-8,74);c.bezierCurveTo(-31,61,-22,35,-27,34);
  c.quadraticCurveTo(-42,14,-73,25);c.closePath();c.clip();
  c.fillStyle=blue?"#01173083":"#170612dc";
  c.fillRect(-74,-74,148,top+74);
  if(trail>ratio){
    c.fillStyle="#fb993999";c.fillRect(-74,level(trail),148,top-level(trail));
  }
  if(top<radius){
    c.fillStyle=gradient(c,top-5,10,blue?["#60dcff00","#85f9ff","#209bff00"]:
      ["#ed070000","#ffaf91","#ff170000"]);
    c.fillRect(-74,top-5,148,10);
  }
  c.restore();c.restore();
}

function orbPanel(c,h,w,height,art,scale){
  const f=h.player,cap=f.hero.cap||100;
  const hp=h.port&&!h.port.stage?healthFill(f,h.time):f.hp;
  const trail=h.calm?hp:trailHp(f,hp,h.time);
  c.save();c.translate(0,height);c.scale(scale,scale);
  c.drawImage(orbs,382,6,516,354,0,-181,258,177);
  c.drawImage(orbs,898,6,714,354,258,-181,274,177);
  glass(c,119,-94,hp/cap,trail/cap,false);
  c.shadowBlur=5;c.shadowColor="#000";
  text(c,f.hp+" / "+cap,119,-92,25,"#fff8e9",126);
  if(f.shield)text(c,"+"+f.shield,119,-64,17,mint);
  c.shadowBlur=0;
  frame(c,211,-110,90,90,45);
  c.save();c.beginPath();c.arc(256,-65,41,0,Math.PI*2);c.clip();
  c.drawImage(art(f),215,-106,82,82);c.restore();
  text(c,"LV "+(f.level||1),340,-46,21,ivory,68);
  c.fillStyle="#AD8551";c.fillRect(381,-58,1,24);
  const bag=bagDisplay(f,h.time);
  coins(c,406,-47);
  text(c,String(f.hero.wallet??bag.value??0),451,-46,21+bag.pulse*2,ivory,65);
  c.translate(w/scale,0);
  c.drawImage(orbs,360,363,938,357,-622,-182,364,178.5);
  c.drawImage(orbs,1298,363,516,357,-258,-182,258,178.5);
  glass(c,-118,-94,h.xpRatio??1,0,true);
  const over=h.crosshair&&Math.hypot((h.crosshair.x-w)/scale+118,(h.crosshair.y-height)/scale+94)<75;
  c.shadowBlur=5;c.shadowColor="#000";
  text(c,"XP",-118,over?-104:-92,26,"#eefaff");
  if(over&&h.xpLabel)text(c,h.xpLabel,-118,-76,17,"#ddf5ff",119);
  c.restore();
}

export function captainHud(c,h,w,height,art,dock,bottom=height){
  const f=h.player,s=f.hero,mine=h.port?.ships.find(row=>row.id===f.id);
  const scale=Math.min(1.12,w/(w<650?755:980),height/850)*(h.uiScale??1);
  const cap=s.cap||100,goal=h.port&&h.layout[7].rules.goal;
  const active=dock>0&&orbs.complete&&orbs.naturalWidth>0;
  if(active)orbPanel(c,h,w,bottom,art,dock);
  c.save();c.translate(h.touch&&h.lounge?46:10,6);c.scale(scale,scale);
  if(!active)ribbon(c,59,7,356,49);
  const xpHeight=h.xpLabel?26:0;
  c.save();
  c.translate(active?-70:0,active?Math.max(0,77*dock/scale-68):xpHeight);
  if(mine&&h.layout[7].island==="model"){
    if(!active){
      ribbon(c,82,70,260,32);
      text(c,"MODEL MAP     /     Z "+Math.round(mine.z??0),211,87,14,ivory);
    }
  }else if(mine&&h.port.carriedBank){
    const bag=bagDisplay(f,h.time),loss=f.goldLoss&&h.time-f.goldLoss.at<1.6;
    ribbon(c,82,70,332,78);
    purse(c,139,96);
    c.textAlign="left";
    text(c,"BANK",161,96,16);
    c.textAlign="center";
    text(c,bag.value.toLocaleString("en-US")+" / "+goal.toLocaleString("en-US"),294,96,16+bag.pulse*2,ivory,144);
    c.fillStyle="#554530";c.fillRect(127,111,237,3);
    c.fillStyle=gold;c.fillRect(127,111,237*Math.min(1,bag.value/goal),3);
    const risk=Math.floor((f.powerups+5)/10);
    text(c,loss?"−"+f.goldLoss.value+" GOLD":"AT RISK   "+risk,181,130,14,loss?"#ff856f":gold,115);
    if(f.level>=campaign.maelstrom.speedLevel)text(c,"+5% SPEED",301,130,14,mint);
    else text(c,"10% ON DEATH",301,130,13,ivory);
    if(mine.speed>0)text(c,"↑ "+mine.speed.toFixed(1)+"s",389,130,12,mint,46);
  }else if(mine&&!h.port.stage){
    ribbon(c,82,70,332,78);
    const bag=bagDisplay(f,h.time);
    coins(c,138,97);purse(c,138,130);
    c.textAlign="left";
    text(c,"BANK",161,98,16);text(c,"BAG",161,131,16);
    c.textAlign="center";
    text(c,f.objective+" / "+goal,270,98,16,ivory,115);
    text(c,bag.value+" GOLD",281,131,16+bag.pulse*2,ivory,100);
    c.fillStyle="#b3977459";c.fillRect(123,113,204,1);
    // Keep temporary bonuses and carried gems out of the way when empty.
    if(mine.gems)text(c,"♦ "+mine.gems,352,130,16,mint);
    if(mine.speed>0)text(c,"↑ "+mine.speed.toFixed(1)+"s",389,130,13,mint,46);
  }else if(!h.lounge&&!h.port?.stage){
    ribbon(c,83,74,242,30);
    text(c,score(f,h.mode),201,90,14,ivory,177);
  }
  c.restore();
  if(!active){
    if(h.xpLabel)experienceBar(c,h.xpLabel,h.xpRatio);
    const display=h.port&&!h.port.stage?healthFill(f,h.time):f.hp;
    health(c,display/cap,h.port?trailHp(f,display,h.time)/cap:f.hp/cap);
    c.textAlign="left";
    text(c,"LV "+(f.level||1),134,28,18,gold,57);
    text(c,f.name.toUpperCase(),200,28,19,ivory,156);
    c.textAlign="center";
    c.shadowBlur=3;c.shadowColor="#000";
    text(c,f.hp+" / "+cap+(f.shield?"  +"+f.shield:""),268,63,18,"white",231);
    c.shadowBlur=0;
    bust(c,f,64,57,art);
  }
  if(h.port?.stage){c.restore();return}
  const model=h.layout?.[7]?.island==="model";
  const scoreHeight=mine&&!model?115:h.lounge||model?35:70;
  let y=active?77*dock/scale+scoreHeight:
    mine?187+xpHeight:h.lounge?Math.max(189,55/scale+120):143+xpHeight;
  for(const r of h.rows.filter(r=>!r.isPlayer&&(!h.lounge||f.party?.includes(r.id))).slice(0,3)){
    ribbon(c,58,y-21,324,41);
    bust(c,r,59,y,art,true);
    const rival=h.mode==="dm"&&f.nemeses?.includes(r.id);
    const color=r.team==="blue"?"#87ccff":r.team==="red"||rival?"#ff8b79":ivory;
    c.textAlign="left";text(c,(r.bounty&&!h.lounge?"♛ ":"")+r.name.toUpperCase(),109,y,15,color,92);
    c.textAlign="center";
    if(h.lounge){
      const cap=r.hero?.cap||100;
      gauge(c,212,y-9,110,18,r.hp/cap);
      text(c,r.hp+" / "+cap,267,y+1,13);
    }else if(h.port){
      text(c,"LV "+r.level,221,y,14,ivory,37);
      coins(c,253,y);
      text(c,r.objective+" / "+goal,314,y,15,ivory,86);
    }else text(c,rival?"NEMESIS   ·   "+r.frags+" KILLS":score(r,h.mode),270,y,14,color,132);
    y+=60;
  }
  c.restore();
}
function score(r,mode){
  if(mode==="hill")return Math.floor(r.objective)+" POINTS";
  if(mode==="ctf")return (r.team||"").toUpperCase()+"   ·   "+r.objective+" CAPS";
  return r.frags+" KILLS   ·   "+r.deaths+" DEATHS";
}
function jewel(c,x,y,r,tint,symbol){
  c.save();c.translate(x,y);
  c.shadowBlur=18;c.shadowColor=tint;
  c.rotate(Math.PI/4);
  for(const [a,fill] of [[r,gradient(c,-r,r*2,brass)],[r-2,"#001416"],[r-5,tint],[r-7,gradient(c,-r,r*2,[tint,"#001418"])]]){
    c.fillStyle=fill;c.fillRect(-a,-a,a*2,a*2);c.shadowBlur=0;
  }
  c.rotate(-Math.PI/4);
  text(c,symbol,0,1,r*1.12,ivory);
  c.restore();
}
// Cache the feathered edges so the chart and the title blend into the ocean.
function loadingArt(job,key,image,x,y,w,h){
  if(job[key]||!image.naturalWidth)return job[key];
  const art=job[key]=document.createElement("canvas");
  art.width=w;art.height=h;
  const c=art.getContext("2d");
  c.drawImage(image,x,y,w,h,0,0,w,h);
  c.globalCompositeOperation="destination-in";
  for(const dir of [0,1]){
    const fade=c.createLinearGradient(0,0,w*dir,h*(1-dir));
    for(const [k,col] of [[0,"transparent"],[.044,"black"],[.956,"black"],[1,"transparent"]])fade.addColorStop(k,col);
    c.fillStyle=fade;c.fillRect(0,0,w,h);
  }
  return art;
}
function graphicsTip(c,x,y,scale=1){
  c.save();
  c.textAlign="center";c.textBaseline="middle";
  c.translate(x,y);
  c.scale(scale,scale);
  box(c,-315,-24,630,48,8,"#041720ed");
  c.strokeStyle="#377779";c.lineWidth=1;c.stroke();
  text(c,"TIP",-270,1,18,gold);
  text(c,"For maximum detail, choose Ultra in Settings → Graphics.",30,1,19,mint,540);
  c.restore();
}
export function muster(c,h,w,height,portrait){
  const job=h.loading;
  if(job.challenge==="model"){
    c.save();c.fillStyle="#181818";c.fillRect(0,0,w,height);
    graphicsTip(c,w/2,height*.87,Math.min(1.35,w/790,height/650));
    c.translate(w/2,height/2);
    text(c,"M O D E L    M A P",0,-36,25,"#eee");
    c.fillStyle="#333";c.fillRect(-150,0,300,4);c.fillStyle="#ddd";
    c.fillRect(-150,0,300*job.progress,4);
    text(c,job.stage,0,34,15,"#ccc");c.restore();return;
  }
  c.save();c.fillStyle="#001418";c.fillRect(0,0,w,height);
  c.translate(w/2,height/2);
  const scale=Math.min(w/1600,height/900);c.scale(scale,scale);
  if(job.title.naturalWidth){
    c.save();c.globalAlpha=.72;
    c.drawImage(job.title,0,0,1902,215,-820,-450,1640,185);
    c.drawImage(job.title,0,638,1902,189,-820,287,1640,163);
    c.restore();
    c.fillStyle=gradient(c,-450,900,["#00141800","#001418","#001418","#001418","#001418","#00141800"]);
    c.fillRect(-820,-450,1640,900);
  }
  const ffa=job.challenge==="hero";
  const chartW=ffa?636:job.trial?700:675,chartH=ffa?572:job.trial?394:675,chartY=ffa?24:54;
  if(job.trial){
    if(job.arena)c.drawImage(job.arena,-350,-143,700,394);
    text(c,"LEVEL 15    ◆    4 PIRATES",0,-202,24,gold);
    text(c,"60s with respawns    ·    30s Final Stand",0,300,21,ivory);
    text(c,"Last pirate standing wins",0,338,19,gold);
  }else if(job.model){
    if(job.chart)c.drawImage(job.chart,-chartW/2,chartY-chartH/2,chartW,chartH);
  }else{
    const map=loadingArt(job,"chart",job.map,0,0,1536,1536);
    if(map)c.drawImage(map,-364,-310,728,728);
  }
  if(job.title.naturalWidth){
    c.drawImage(loadingArt(job,"logo",job.title,340,207,1222,510),-176,-448,352,147);
  }else text(c,"DREADWAKE",0,-367,54,gold);
  wings(c,0,-291,378,.94);
  frame(c,-191,-307,382,32,14);
  text(c,job.trial?"T H E    D E M O N ’ S    T R I A L":job.challenge?challengeTitle(job.challenge):"P A C I F I C   R I F T     ◆     4  P L A Y E R   R A I D",0,-290,14,ivory);
  const [, ,size,ports,,depth]=h.layout;
  for(const ship of h.port.ships){
    const i=ship.port,row=h.rows.find(r=>r.id===ship.id);
    if(!row)continue;
    const side=i===1||i===2?1:-1,top=i<2;
    const y=top?-257:65,col=job.challenge==="hero"?h.layout[7].bases[i].color:["#10f9df","#ff6250","#cf83ff","#ffb728"][i];
    const [u,v]=ports[i];
    const [ux,uy]=job.chartPoint?job.chartPoint(u,v):[u/size,v/depth];
    const px=(ux-.5)*chartW,py=chartY+(uy-.5)*chartH;
    const anchor=y+(top?94:192);
    c.save();c.shadowBlur=10;c.shadowColor=col;
    c.beginPath();c.moveTo(side*352,anchor);c.lineTo(side*303,anchor);c.lineTo(px,py);
    c.strokeStyle=col;c.lineWidth=2.5;c.stroke();c.restore();
    jewel(c,px,py,15,col,"◆");
    const cx=side*570;
    c.save();c.translate(cx,y);
    frame(c,-222,0,444,280,24);
    c.save();c.beginPath();c.roundRect(-218,4,436,272,20);c.clip();
    c.scale(-side,1);
    const wash=c.createRadialGradient(-130,94,5,-130,94,240);
    wash.addColorStop(0,col+"72");wash.addColorStop(1,"#00101300");
    c.fillStyle=wash;c.fillRect(-220,0,440,280);
    const art=portrait(row),n=Math.min(art.width,art.height);
    if(n)c.drawImage(art,(art.width-n)/2,0,n,n,-244,1,265,265);
    const edge=c.createLinearGradient(-68,0,34,0);
    edge.addColorStop(0,"#01121400");edge.addColorStop(1,"#011214");
    c.fillStyle=edge;c.fillRect(-70,4,290,273);
    c.fillStyle=gradient(c,170,90,["#00060800","#000c11"]);
    c.fillRect(-222,170,444,120);c.restore();
    for(const s of [-1,1])for(const t of [-1,1]){
      c.save();c.translate(s*219,t===-1?3:277);c.scale(-s,-t);
      c.strokeStyle=gold;c.lineWidth=1.5;
      c.beginPath();c.moveTo(0,61);c.lineTo(5,34);c.lineTo(5,23);c.lineTo(23,5);c.lineTo(34,5);c.lineTo(61,0);c.stroke();
      gem(c,9,9,4,false);c.restore();
    }
    const tx=-side*111;
    text(c,ship.bot?row.name.replace(/\s*\[BOT\]$/,""):row.name,tx,38,27,row.isPlayer?mint:ivory,194);
    text(c,row.look.name||row.look.key,tx,68,19,gold,192);
    if(Number.isFinite(row.rating)){
      const [rank,tint]=rankOf(row.rating);
      wings(c,tx,120,40,.75);rankCrest(c,tx,118,row.rating,2.4);
      text(c,rank,tx,162,20,tint);
    }
    text(c,(ship.bot?"BOT    ·    ":"")+(job.trial?"SPAWN   ":"BASE   ")+["NW","NE","SE","SW"][i],tx,201,17,col);
    const value=ship.bot||job.loaded.includes(row.id)||row.isPlayer&&job.sent?100:
      row.isPlayer?job.reported||0:job.byId?.[row.id]||0;
    frame(c,-197,234,322,21,10);
    if(value>0)box(c,-193,238,314*value/100,13,6,gradient(c,238,13,["#fff9",col,col,col+"7a"]));
    text(c,value+"%",164,246,19);
    c.restore();
  }
  wings(c,0,416,420,.82);frame(c,-213,398,426,36,17);
  text(c,job.sent?"Waiting for players…":job.stage,0,417,19,ivory,404);
  graphicsTip(c,0,355);
  c.restore();
}
