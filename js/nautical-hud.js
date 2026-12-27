import {bagDisplay,trailHp} from "./campaign-feedback.js";
import {campaign} from "./campaign-rules.js";

const gold="#f4d28a",mint="#5effed",ivory="#fff5db";
const brass=["#fff0bf","#957549","#372c20","#cc9f57","#564022","#e0b870"];
const enamel=["#183335","#07171b","#041015","#10272c"];
function gradient(c,y,h,colors){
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
    c.fillStyle=gradient(c,v-3,6,["#fff6ac","#ffcb32","#99520c"]);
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
  c.fillStyle=gradient(c,y,h,["#1b2625","#030b0de8","#061114f5"]);c.fill();
  c.lineWidth=5;c.strokeStyle="#020505e6";c.stroke();
  c.lineWidth=1.6;c.strokeStyle=gradient(c,y,h,brass);c.stroke();
  cutCorners(c,x+2,y+2,w-4,h-4,r-1);
  c.strokeStyle="#76928b52";c.lineWidth=.85;c.stroke();
}
export function experienceBar(c,value,fraction){
  plaque(c,-274,-12,548,24,11);
  for(const d of [-1,1])gem(c,d*273,0,3,false);
  text(c,"XP",-238,1,17,gold);
  text(c,value,-174,1,17,ivory,84);
  const x=-120,w=358;
  box(c,x-1,-6,w+2,13,7,"#685479");
  box(c,x,-5,w,11,6,"#080610");
  if(fraction>0)box(c,x+2,-4,(w-4)*Math.min(1,fraction),9,5,
    gradient(c,-4,9,["#7b29d7","#e8bcff","#be63ff","#8f2af8","#6423ba"]));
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
export function captainHud(c,h,w,height,art){
  const f=h.player,s=f.hero,mine=h.port?.ships.find(row=>row.id===f.id);
  const scale=Math.min(1.12,w/(w<650?755:980),height/850);
  const cap=s.cap||100,goal=h.port&&h.layout[7].rules.goal;
  c.save();c.translate(h.touch&&h.lounge?46:10,6);c.scale(scale,scale);
  ribbon(c,59,7,356,49);
  if(mine){
    ribbon(c,82,70,332,78);
    const bag=bagDisplay(f,h.time),heavy=(s.wallet??f.powerups)>=campaign.satchel.fullGold;
    coins(c,138,97);purse(c,138,130);
    c.textAlign="left";
    text(c,"BANK",161,98,16);text(c,"BAG",161,131,16);
    c.textAlign="center";
    text(c,f.objective+" / "+goal,281,98,17);
    text(c,bag.value+" GOLD",281,131,16+bag.pulse*2,heavy?"#ffb273":ivory,100);
    c.fillStyle="#b3977459";c.fillRect(123,113,204,1);
    // Keep temporary bonuses and carried gems out of the way when empty.
    if(mine.gems)text(c,"♦ "+mine.gems,352,130,16,mint);
    if(mine.speed>0||heavy){
      const bonus=mine.speed>0?"↑ "+mine.speed.toFixed(1)+"s":"−"+Math.round((1-campaign.satchel.moveFactor)*100)+"%";
      text(c,bonus,355,98,15,mine.speed>0?mint:gold);
    }
  }else if(!h.lounge){
    ribbon(c,83,74,242,30);
    text(c,score(f,h.mode),201,90,14,ivory,177);
  }
  health(c,f.hp/cap,h.port?trailHp(f,f.hp,h.time)/cap:f.hp/cap);
  c.textAlign="left";
  text(c,"LV "+(f.level||1),134,28,18,gold,57);
  text(c,f.name.toUpperCase(),200,28,19,ivory,156);
  c.textAlign="center";
  c.shadowBlur=3;c.shadowColor="#000";
  text(c,f.hp+" / "+cap+(f.shield?"  +"+f.shield:""),268,63,18,"white",231);
  c.shadowBlur=0;
  bust(c,f,64,57,art);
  let y=mine?187:h.lounge?Math.max(159,55/scale+94):143;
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
      text(c,"LV "+r.level,224,y,14,ivory,39);
      coins(c,259,y);
      text(c,r.objective+" / "+goal,305,y,15,ivory,64);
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
export function muster(c,h,w,height,portrait){
  const job=h.loading;
  c.fillStyle="#020c10ed";c.fillRect(0,0,w,height);
  c.save();c.translate(w/2,height/2);
  const width=188*h.rows.length;
  const scale=Math.min(1.3,(w-30)/Math.max(512,width+50),height/410);
  c.scale(scale,scale);
  wings(c,0,-158,288);text(c,"C A M P A I G N",0,-158,26,gold);
  text(c,"D R E A D W A K E",0,-194,12,mint);
  h.rows.forEach((r,i)=>{
    const x=(i+.5)*188-width/2,ready=job.loaded.includes(r.id)||r.isPlayer&&job.sent;
    frame(c,x-84,-64,168,133,18);
    medal(c,r,x,-60,100,portrait);
    text(c,r.name,x,10,17,r.isPlayer?mint:ivory,148);
    text(c,r.look.name||r.look.key,x,31,14,gold,142);
    text(c,ready?"READY":"LOADING",x,52,11,ready?mint:"#b3c9c6");
  });
  const span=Math.max(420,width-20);
  gauge(c,-span/2,110,span,17,job.progress);
  text(c,job.stage,0,152,16,ivory);
  text(c,Math.min(100,Math.round(job.progress*100))+"%",0,95,14,mint);
  c.restore();
}
