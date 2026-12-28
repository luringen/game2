import {isChallenge} from "./challenges.js";
import { drawCharacter, LOOKS } from "./draw.js";
import {crews,banner} from "./forts.js";
import {seaBeast} from "./pirate.js";
import { glow, wash } from "./scenery.js";

const haven=new Image();
haven.src="img/temple/cavern.webp";
const tau = Math.PI*2;
const prizes = ["#ffcf49","#b7e5ff","#ff9560"];
const paper = [...prizes,"#47efcc","#ff618d","#fff7d9"];

function confetti(c,w,h,t,count) {
  c.save();
  for (let i=0;i<count;i++) {
    const x = ((i*.618034)%1)*w + Math.sin(t*2+i)*28;
    const y = (i*197+t*(73+i%8*11))%(h+40)-20;
    c.save();
    c.translate(x,y);
    c.rotate(t*2+i);
    c.fillStyle = paper[i%paper.length];
    c.fillRect(-3,-5,6*Math.cos(t*4+i),10);
    c.restore();
  }
  c.restore();
}

function box(c,x,y,w,h,r,fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x,y,w,h,r);
  c.fill();
}

function text(c,value,x,y,size,color,max,display=false) {
  c.fillStyle = color;
  c.font = display ? "bold "+size+"px Georgia, serif" : "700 "+size+"px Fredoka, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(value,x,y,max);
}

function crown(c,x,y) {
  c.save();
  c.translate(x,y);
  c.fillStyle = "#ffda53";
  c.strokeStyle = "#662e41";
  c.lineWidth = 3;
  c.beginPath();
  for (const [a,b] of [[-21,8],[-26,-13],[-12,-5],[0,-23],[12,-5],[26,-13],[21,8]]) c.lineTo(a,b);
  c.closePath();
  c.fill();
  c.stroke();
  box(c,-4,-7,8,10,4,"#f75668");
  c.restore();
}

export function drawVictory(c,w,h,result,id,elapsed,calm) {
  const t = calm ? 0 : elapsed;
  const portrait = h > w;
  const W = portrait ? 630 : 960, H = portrait ? 790 : 550;
  const awards=result.awards||[], total=H+(awards.length?98:0);
  const scale = Math.max(.01,Math.min(w/W, (h-72)/total));
  const mid = W/2, step = portrait ? 198 : 286;
  const floor = H-74;
  c.save();
  c.fillStyle = result.comeback ? wash(c,0,h,"#1e0921","#7b2131","#221133") : wash(c,0,h,"#071826","#084457","#0d2439");
  c.fillRect(0,0,w,h);
  if(haven.naturalWidth){
    const ratio=Math.max(w/haven.naturalWidth,h/haven.naturalHeight);
    const sw=haven.naturalWidth*ratio,sh=haven.naturalHeight*ratio;
    c.drawImage(haven,(w-sw)/2,(h-sh)/2,sw,sh);
    c.fillStyle=wash(c,0,h,"#010712a8",result.comeback?"#5c111fb0":"#03142f77","#010918ee");
    c.fillRect(0,0,w,h);
  }
  glow(c,w/2,h*.45,Math.max(w,h)*.48,"#ff995b39");
  c.save();
  c.translate(w/2,h*.52);
  c.rotate(t*.024);
  const reach = Math.hypot(w,h);
  c.fillStyle = "#ffd68708";
  for (let i=0;i<18;i++) {
    c.rotate(tau/18);
    c.beginPath();
    c.moveTo(0,0);
    c.lineTo(reach,0);
    c.lineTo(reach,reach*.16);
    c.fill();
  }
  c.restore();
  if (!calm) confetti(c,w,h,t,Math.min(75,Math.ceil(w/14)));
  c.translate((w-W*scale)/2,Math.max(0,(h-72-total*scale)/2));
  c.scale(scale,scale);
  if(awards.length){
    const span=(W-28)/awards.length;
    awards.forEach(([title,name,value,stat],i)=>{
      const x=14+span*(i+.5), color=stat==="damage"?"#ff9078":stat==="assists"?"#67ffe5":"#ffdc70";
      box(c,x-span/2+5,H+4,span-10,85,14,"#041726ec");
      box(c,x-span/2+19,H+5,span-38,3,1,color);
      text(c,title,x,H+24,18,color,span-24,true);
      text(c,name,x,H+48,22,"#fff",span-26);
      text(c,value+" "+(stat==="bestRun"?"kill streak":stat==="assists"&&value===1?"assist":stat),x,H+73,16,color,span-24);
    });
  }
  if(result.mode==="ctf"){
    text(c,result.draw?"DRAW":result.title.toUpperCase()+" WINS",mid,58,56,"#fff4d3",W-40,true);
    text(c,"CAPTURE THE FLAG",mid,111,24,"#51ffdf",W-40);
    for(const team of ["blue","red"]){
      const x=mid+(team==="blue"?-1:1)*W*.24, width=W*.45;
      const col=crews[team], rows=result.rows.filter(r=>r.team===team);
      box(c,x-width/2,150,width,H-166,24,"#05152bef");
      box(c,x-width/2,150,width,8,4,col);
      banner(c,{x:x+(team==="blue"?-1:1)*(width/2-36),y:279,team},t);
      text(c,team.toUpperCase()+" CREW",x,201,26,col,width*.46,true);
      text(c,String(result.scores[team]),x,262,64,"#fff",96,true);
      rows.forEach((row,i)=>{
        const y=320+i*(H-315)/2;
        c.save();c.translate(x-width*.34,y+16);c.scale(1.05,1.05);
        drawCharacter(c,{x:0,y:0,angle:Math.PI/2,look:LOOKS[row.look]||LOOKS.rook,
          unarmed:true,isPlayer:id===row.id},t+i);
        c.restore();
        text(c,row.name+(row.id===id?" (you)":""),x+width*.09,y,24,"#fff",width*.66);
        text(c,row.objective+" caps   /   "+row.frags+" kills   /   "+row.deaths+" deaths",x+width*.09,y+34,17,col,width*.66);
      });
    }
    c.restore();return;
  }
  if(result.mode==="hill"){
    text(c,"KING OF THE HILL",mid,43,38,"#ffdf79",W-40,true);
    const top=result.rows[0];
    text(c,result.title,mid,95,48,"#fff",W-32,true);
    text(c,result.detail,mid,142,24,"#69ffe7",W-44);
    result.rows.forEach((row,i)=>{
      const y=205+i*(H-190)/4, color=prizes[i]||"#4ee6d7";
      box(c,36,y-35,W-72,76,15,"#07152bef");
      text(c,i?String(i+1):"\u265b",75,y,32,color,45);
      c.save();c.translate(143,y);c.scale(.88,.88);
      drawCharacter(c,{x:0,y:0,angle:Math.PI/2,look:LOOKS[row.look]||LOOKS.rook,
        unarmed:true,isPlayer:id===row.id},t);
      c.restore();
      text(c,row.name+(row.id===id?" (you)":""),W*.47,y-7,24,"#fff",W*.36);
      box(c,200,y+17,(W-410)*row.objective/(top.objective||1),7,3,color);
      text(c,row.objective.toFixed(2)+" pts",W-125,y,26,color,142);
    });
    c.restore();return;
  }
  const titleY = portrait ? 114 : 86;
  const summary=row=>result.mode==="trial"?Math.round(row.damage)+" damage":
    isChallenge(result.mode)?row.objective+" gold carried":result.mode==="harbor"?row.objective+" gold banked":result.mode==="hill"?row.objective.toFixed(1)+" pts":
    result.mode==="ctf"?row.team.toUpperCase()+" · "+row.objective+(row.objective===1?" capture":" captures"):
    result.mode==="monster"?(row.id===result.hunter?row.objective+" lives taken":row.damage+" damage"):
    row.frags+(row.frags===1?" kill":" kills")+"  ·  "+row.powerups+(row.powerups===1?" coin":" coins");
  text(c,result.detail || (result.comeback?"MONSTER WINS – THE ULTIMATE COMEBACK!":"★   W I N N E R   ★"),mid,titleY-52,portrait?36:30,"#ffde72",W-36,true);
  text(c,result.title,mid,titleY+5,portrait?68:64,"#593315",W-62,true);
  text(c,result.title,mid,titleY,portrait?68:64,"#fff8df",W-62,true);
  for (const rank of [1,2,0]) {
    const row = result.rows[rank];
    if (!row) continue;
    const x = mid+[0,-step,step][rank], wide = step-10;
    const height = (portrait ? 260 : 175)-[0,44,66][rank];
    const y = floor-height;
    const color = prizes[rank];
    const me = row.id === id;
    const beat = t*5.7+rank*2;
    const hop = calm?0:Math.sin(beat*.55)*3;
    glow(c,x,y-50,step*.65,color+"60");
    box(c,x-wide/2,y+5,wide,height,10,"#02070e");
    box(c,x-wide/2,y,wide,height,10,wash(c,y,floor,color,"#4f351e","#b17b3d"));
    box(c,x-wide/2+2,y+3,wide-4,height-5,9,wash(c,y,floor,rank===0?"#164650":"#102c41","#030b17"));
    box(c,x-wide/2+7,y+6,wide-14,2,1,color);
    for(const dir of [-1,1]){
      c.save();c.translate(x+dir*(wide/2-12),y+9);c.rotate(Math.PI/4);
      box(c,-4,-4,8,8,1,color);c.restore();
    }
    const size = portrait?32:23;
    text(c,result.draw?"–":String(rank+1),x,y+height*.24,portrait?48:27,color,wide-10,true);
    text(c,row.name+(me?" (you)":""),x,y+height*.48,size,"#fff5dc",wide-16);
    text(c,summary(row),x,y+height*.69,portrait?19:20,color,wide-14);
    text(c,(result.mode==="dm"?row.deaths+(row.deaths===1?" death":" deaths")+"  ·  "+row.bounties+" bounty  ·  Best streak "+(row.bestRun||0):result.mode==="monster"?(result.winners.includes(row.id)?"Victory":"Defeat"):row.frags+" kills · "+row.deaths+" deaths"),x,y+height*.88,portrait?18:16,"#e8defc",wide-14);
    c.save();
    c.translate(x,y-(portrait?78:52)-hop);
    const zoom = portrait?2.45:1.9;
    c.scale(zoom,zoom);
    if(result.comeback && rank===0 && t<2.2 && !calm)
      seaBeast(c,{x:0,y:0,r:21,angle:Math.PI/2,bite:.18+.17*Math.sin(t*9)},t);
    else drawCharacter(c,{x:0,y:0,angle:Math.PI/2+.24*Math.sin(beat),moving:!calm,
      look:LOOKS[row.look] || LOOKS.rook,unarmed:true,isPlayer:me},t+rank);
    c.restore();
    if (result.winners?.includes(row.id)) {
      c.save();c.translate(x-wide*.31,y+height*.24);c.scale(.65,.65);
      crown(c,0,0);c.restore();
    }
  }
  const last = result.rows[3];
  if (last) {
    box(c,mid-step*1.5+5,floor+16,step*3-10,46,16,"#041522dc");
    c.save();
    c.translate(mid-step*1.5+38,floor+39);
    c.scale(.66,.66);
    drawCharacter(c,{x:0,y:0,angle:Math.PI/2,look:LOOKS[last.look] || LOOKS.rook,
      unarmed:true,isPlayer:last.id===id},t);
    c.restore();
    text(c,"4.  "+last.name+(last.id===id?" (you)":"")+"    ·    "+summary(last)+"    ·    "+last.deaths+" deaths"+(result.mode==="dm"?" · "+last.bounties+" bounty · Best streak "+(last.bestRun||0):""),
      mid+21,floor+40,22,"#fff1c9",step*3-88);
  }
  c.restore();
}

export function lobbyParty(c,time,calm) {
  c.save();
  for (let i=0;i<8;i++) {
    const a = i*tau/8+(calm?0:time*.43);
    glow(c,780+Math.cos(a)*280,460+Math.sin(a)*165,165,paper[i%6]+"53");
  }
  if (!calm) confetti(c,1560,1000,time,310);
  c.restore();
}
