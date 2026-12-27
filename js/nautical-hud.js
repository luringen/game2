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
export function captainHud(c,h,w,height,portrait){
  const f=h.player,s=f.hero,mine=h.port?.ships.find(row=>row.id===f.id);
  const scale=Math.min(h.lounge?1:1.13,w/1110,Math.max(.63,height/710));
  c.save();c.translate(h.touch&&h.lounge?46:8,6);
  c.scale(Math.max(.56,scale),Math.max(.56,scale));
  const short=w<650;
  if(short&&!h.lounge)c.translate(0,84);
  const width=short?300:380;
  frame(c,45,24,width-32,40,18);
  text(c,"Lv "+(f.level||1),123,44,16,gold,48);
  const cap=s.cap||100;
  gauge(c,156,32,width-154,24,f.hp/cap,f.hp/cap<.35,h.port?trailHp(f,f.hp,h.time)/cap:undefined);
  c.shadowBlur=3;c.shadowColor="#000";
  text(c,f.hp+" / "+cap+(f.shield?"  +"+f.shield:""),(width+158)/2,45,16,ivory,width-162);
  c.shadowBlur=0;
  let y=120;
  if(mine){
    const bag=bagDisplay(f,h.time),heavy=(s.wallet??f.powerups)>=campaign.satchel.fullGold;
    const buffs=[];
    if(heavy)buffs.push(["HEAVY BAG","−"+Math.round((1-campaign.satchel.moveFactor)*100)+"% SPEED"]);
    if(mine.speed>0)buffs.push(["SPEED","+20%    "+mine.speed.toFixed(1)+"s"]);
    const rows=[["BANK",f.objective+" / "+h.layout[7].rules.goal],["BAG",bag.value+" gold   "+mine.gems+" ♦"],...buffs];
    frame(c,79,69,219,rows.length*25+9,13);
    rows.forEach(([title,value],i)=>{
      const v=86+i*25;
      if(!i)coins(c,101,v);else text(c,i===1?"◈":"◆",101,v,17,i===1?mint:gold);
      c.textAlign="left";text(c,title,119,v,13,gold,76);
      c.textAlign="right";text(c,value,283,v,i===1?15+bag.pulse*2:14,i===1?mint:ivory,90);
      c.textAlign="center";
      if(i){c.fillStyle="#a9c5ad32";c.fillRect(96,v-13,184,1)}
    });
    // Brass pendant below the portrait.
    c.save();c.translate(49,121);c.lineWidth=2.6;c.lineCap="round";
    c.strokeStyle=gradient(c,-20,38,brass);
    c.beginPath();c.arc(0,-14,4,0,Math.PI*2);c.moveTo(0,-10);c.lineTo(0,14);
    c.moveTo(-8,-5);c.lineTo(8,-5);c.moveTo(-14,3);c.quadraticCurveTo(0,24,14,3);
    c.lineTo(8,5);c.moveTo(-14,3);c.lineTo(-8,5);c.stroke();c.restore();
    y=Math.max(150,92+rows.length*25);
  }else if(!h.lounge&&!h.chase){
    frame(c,88,68,200,27);
    text(c,score(f,h.mode),188,82,13,mint,180);
  }
  medal(c,f,47,47,90,portrait);
  if(h.lounge)y=short?192:130;
  const rows=h.rows.filter(r=>!r.isPlayer&&(!h.lounge||f.party?.includes(r.id)));
  if(!h.chase)for(const r of rows.slice(0,3)){
    frame(c,32,y,207,56,26);
    medal(c,r,36,y+28,61,portrait);
    const rival=h.mode==="dm"&&f.nemeses?.includes(r.id);
    const color=r.team==="blue"?"#87ccff":r.team==="red"||rival?"#ff8b79":gold;
    c.textAlign="left";text(c,(r.bounty&&!h.lounge?"♛ ":"")+r.name,73,y+17,15,color,94);
    c.textAlign="right";text(c,"Lv "+r.level,218,y+17,13,gold);
    c.textAlign="center";
    c.fillStyle="#86bcbc44";c.fillRect(73,y+27,147,1);
    if(h.lounge){
      const cap=r.hero?.cap||100;
      gauge(c,73,y+31,145,17,r.hp/cap);
      text(c,r.hp+" / "+cap,145,y+40,13);
    }else if(h.port){
      coins(c,83,y+40);text(c,"BANK",117,y+41,13,gold);
      text(c,r.objective+" / "+h.layout[7].rules.goal,184,y+41,14);
    }else text(c,rival?"NEMESIS   ·   "+r.frags+" KILLS":score(r,h.mode),145,y+41,13,rival?color:mint,146);
    y+=66;
  }
  c.restore();
}
function score(r,mode){
  if(mode==="hill")return Math.floor(r.objective)+" POINTS";
  if(mode==="ctf")return (r.team||"").toUpperCase()+"   ·   "+r.objective+" CAPS";
  return r.frags+" KILLS   ·   "+r.deaths+" DEATHS";
}
export function nameplate(c,h,w,portrait,mode){
  c.save();c.translate(w/2,30);
  const scale=Math.min(1.1,Math.max(w<650&&!h.lounge ? .6 : .42,w/1300));c.scale(scale,scale);
  wings(c,0,0,300,.88);frame(c,-146,-20,292,40);
  medal(c,h.player,-123,0,31,portrait);
  text(c,h.player.name,-49,1,16,mint,105);
  c.fillStyle="#beaa7f";c.fillRect(15,-10,1,20);
  const urgent=!h.port&&!h.lounge&&h.remaining<=10;
  text(c,mode,78,1,21,urgent?"#ff856a":mint,106);
  c.restore();
}
export function helm(c,practice){
  wings(c,0,-56,595,1.08);wings(c,0,-25,580,.96);
  frame(c,-299,-103,598,114,52);
  frame(c,-245,practice?-128:-154,490,35,16);
  if(!practice)frame(c,-251,-123,502,26);
  gem(c,0,3,6,false);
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
