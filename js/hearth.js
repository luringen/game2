import {wash,glow} from "./scenery.js";
import {stud,metal} from "./shipyard.js";
import {kraken} from "./flagship.js";
import {rug} from "./lounge.js";
import {embroidery,tableProps,relicStorm,seaLife,nightLight} from "./nocturne.js";
import {cabin} from "./cabin.js";

function box(c,x,y,w,h,r,color,rim){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
  if(rim){c.lineWidth=1.6;c.strokeStyle=rim;c.stroke()}
}
function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill();
}
function timber(c,x,y,w,h){
  box(c,x,y,w,h,4,wash(c,y,y+h,"#dfa866","#8b4930","#49251f","#22101a"),"#23151a");
  for(const u of [x+12,x+w-12])stud(c,u,y+h*.48);
}
function swag(c,x,y,width,sag){
  c.save();
  for(let i=0;i<width;i+=5){
    const t=i/width,v=y+sag*4*t*(1-t);
    c.save();c.translate(x+i,v);c.rotate(Math.sin(i)*.45);
    for(let k=-1;k<=1;k++){
      c.rotate(.45);
      c.fillStyle=["#0b2924","#16503b","#35735a"][k+1];
      c.fill(new Path2D("M-13 3Q-7 -9 12 -7L2 -2L8 0Z"));
    }
    c.restore();
    if(i%35===0){
      dot(c,x+i,v+6,5,"#79162a");dot(c,x+i-1,v+4,2,"#f89d84");
    }else if(i%15===0){
      glow(c,x+i,v,19,"#ffa72c9e");dot(c,x+i,v,2.4,"#fff4be");
    }
  }
  c.restore();
}

const bays=[[2433,72,114,145]];
export function winterView(c,x,y,w,h){
  c.save();c.translate(x,y);
  c.shadowColor="#040b14";c.shadowBlur=15;
  box(c,-5,-5,w+10,h+10,18,"#231727","#b48649");
  c.shadowColor="transparent";
  c.save();
  box(c,5,5,w-10,h-10,15,wash(c,0,h,"#0a1a48","#3966a0","#89dcee","#245380","#071a38"));
  c.clip();
  const line=h*.62;
  for(let i=0;i<63;i++)dot(c,7+i*127%w,10+i*41%(line-9),.4+i%3*.38,"#c0f6ffbe");
  glow(c,w*.35,h*.29,76,"#95faffb8");dot(c,w*.35,h*.29,15,"#ffefd0");
  for(let d=0;d<2;d++)for(let i=-1;i<w/73+1;i++){
    const u=i*73+d*36,v=line-15-(1+Math.sin(i*84+d*11))*15;
    c.fillStyle=d?"#123252":"#466193";
    c.beginPath();c.moveTo(u-60,line);c.lineTo(u,v);c.lineTo(u+60,line);c.fill();
    c.fillStyle=d?"#82c0dc":"#cbebff";
    c.beginPath();c.moveTo(u-22,v+(line-v)*.37);c.lineTo(u,v);
    c.lineTo(u+16,v+(line-v)*.27);c.lineTo(u+2,v+5);c.lineTo(u-4,v+10);c.fill();
  }
  c.fillStyle=wash(c,line,h,"#4095bb","#153d6b","#0a2545");c.fillRect(0,line,w,h);
  for(let i=0;i<w;i++){
    c.fillStyle=i%4?"#9adfff53":"#d4fdff94";c.fillRect((i*57)%w,line+(i*29)%(h-line),3+i%21,1);
  }
  for(let i=0;i<w/46;i++){
    c.save();c.translate((i*137+23)%w,line+7+i*23%(h-line-7));c.scale(.54+i%3*.28,.68);
    c.fillStyle="#3d90ba";c.fill(new Path2D("M-24 0H25L18 8H-16Z"));
    c.fillStyle="#cef8ff";c.fill(new Path2D("M-24 0L-12 -6L13 -5L25 0L5 3Z"));c.restore();
  }
  for(let i=0;i<w;i+=4){
    c.fillStyle="#d6ffff83";c.fillRect(i,0,4,9+6*Math.sin(i)+12*Math.cos(i*.09)**8);
    c.fillRect(i,h-11-3*Math.cos(.18*i),5,16);
  }
  c.restore();
  const n=Math.max(1,Math.round(w/108));
  for(let i=1;i<n;i++){
    const u=w*i/n;
    box(c,u-5,1,10,h-2,2,metal(c,u-5,10,true),"#331c1c");
    stud(c,u,12);stud(c,u,h-12);
  }
  timber(c,-10,h-5,w+20,14);
  if(w>200&&h>110){
    for(const side of [0,w]){
      c.save();c.translate(side,0);if(side)c.scale(-1,1);
      for(let j=0;j<4;j++){
        c.save();c.translate(j*9,0);
        c.fillStyle=wash(c,0,h,"#c86275","#661d42","#330f2b","#872f48");
        c.strokeStyle="#481029";c.lineWidth=2;
        const fold=new Path2D("M-8 0H45Q40 52 0 95L12 144H-9Z");
        c.fill(fold);c.stroke(fold);c.restore();
      }
      timber(c,-9,91,46,8);c.restore();
    }
    swag(c,0,0,w/2,18);swag(c,w/2,0,w/2,18);
  }
  c.restore();
}

export function hearth(c){
  c.save();c.translate(1284,315);
  glow(c,0,0,284,"#ff81276e");
  box(c,-141,-196,282,219,9,"#1b1520","#ad8457");
  for(let i=0;i<7;i++)for(let j=0;j<5;j++){
    const u=-139+j*56,v=-193+i*30;
    box(c,u,v,54,28,5,wash(c,v,v+29,"#938383",i%2?"#54424a":"#59444a","#2c2430"),"#231a22");
    c.fillStyle="#b3977c40";c.fillRect(u+6,v+4,35,2);
  }
  box(c,-105,-137,210,157,[67,67,0,0],"#160f13","#bd844a");
  box(c,-96,-129,192,145,[62,62,0,0],wash(c,-129,12,"#100c12","#4a1515","#fe6324"));
  c.globalCompositeOperation="source-over";
  glow(c,0,-28,90,"#ff4a1295");
  for(let i=0;i<11;i++){
    c.save();c.translate(0,-39);c.rotate((i-5)*.274);
    box(c,-13,-111,26,22,4,wash(c,-111,-89,"#d1a878","#774b38","#402328"),"#28181e");c.restore();
  }
  timber(c,-161,-184,322,25);swag(c,-143,-160,286,13);
  for(const x of [-120,-97,98,118]){
    const h=21+Math.abs(x)%15;
    box(c,x,-185-h,13,h,3,"#ffe1ae","#a66b42");
    glow(c,x+6,-192-h,36,"#ff9b26cb");dot(c,x+6,-192-h,4,"#fff6b8");
  }
  timber(c,-167,17,334,29);
  for(let i=0;i<5;i++){
    c.save();c.translate(i*26-51,2-i%2*13);c.rotate(i%2?.33:-.36);
    timber(c,-35,-8,70,17);dot(c,-30,0,7,"#ff9c46");dot(c,-30,0,4,"#853e23");c.restore();
  }
  c.restore();
}

// Bake the window projections before the furniture casts its shadows.
export function moonlight(c,beams=[[1092,385,-.58,630],[1990,301,-.58,563],[2870,145,-.6,520],[3670,145,-.6,500]]){
  c.save();
  c.globalCompositeOperation="screen";
  c.filter="blur(4px)";
  for(const [x,y,angle,length] of beams){
    c.save();c.translate(x,y);c.rotate(angle);
    const light=wash(c,0,length,"#819dff00","#8cbfff4d","#80acff1c","#87aeff00");
    for(let i=0;i<5;i++){
      const u=i*51;
      c.fillStyle=light;
      c.beginPath();c.moveTo(u,0);c.lineTo(u+40,0);
      c.lineTo(u+52,length);c.lineTo(u-7,length);c.fill();
    }
    c.restore();
  }
  c.restore();
}

const candles=[[1720,761,23],[1736,764,14],[1914,674,23],[1898,678,15],
  [1238,1222,28],[1254,1226,19],[2355,1222,25],[2372,1226,16]];
function candlelight(c,t){
  for(const [x,y,h] of candles){
    const phase=t*4.9+x,f=Math.sin(phase)+.44*Math.sin(phase*2.7);
    c.save();c.translate(x,y-h);
    c.globalCompositeOperation="screen";
    glow(c,0,0,(h*5)+6*f,"#fc782848");
    glow(c,0,-6,32+2*f,"#ffad38a4");
    c.globalCompositeOperation="source-over";
    c.fillStyle=wash(c,-17,0,"#ff7839","#fff5bc","#ffc53f");
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-8,-3,2*f,-15-f);
    c.quadraticCurveTo(8,-2,0,0);c.fill();dot(c,0,-4,2.1,"#fffde8");c.restore();
  }
}

export function relicTable(c,[x,y,w,h]){
  c.save();c.translate(x+w/2,y+h/2);
  c.shadowBlur=22;c.shadowOffsetY=16;c.shadowColor="#05060bec";
  box(c,-w/2,-h/2,w,h,42,"#24121a","#9f6b36");
  c.shadowColor="transparent";
  box(c,-136,-90,272,164,42,wash(c,-90,74,"#e8ab57","#512923","#976542","#25141a"),"#efbe6a");
  box(c,-129,-84,258,150,37,wash(c,-84,66,"#341c1d","#804329","#2a1619"),"#160c0c");
  box(c,-113,-76,226,134,40,wash(c,-76,58,"#041215","#084036","#030d12"),"#c7954c");
  for(const d of [-1,1]){
    for(const v of [-55,37])stud(c,d*112,v);
    for(let i=0;i<4;i++){
      const u=d*(76+i*10);
      c.fillStyle=metal(c,u-5,10);
      c.fill(new Path2D("M"+u+" -27l5 18 -5 18 -5 -18Z"));
    }
  }
  tableProps(c);
  c.translate(0,-9);
  for(const r of [56,62]){
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle="#b38845";c.lineWidth=2;c.stroke();
  }
  for(let i=0;i<48;i++){
    c.rotate(Math.PI/24);box(c,-1,-60,2,i%6?3:8,1,"#e3bd6b");
  }
  c.rotate(-Math.PI/2);c.scale(.54,.54);kraken(c,0,0);
  c.restore();
}

export function relicLight(c,t){
  const [x,y,w,h]=cabin.tables[0],pulse=.5-.5*Math.cos(t*1.72);
  c.save();c.translate(x+w/2,y+h/2-9);
  c.globalCompositeOperation="screen";
  c.globalAlpha=.46+.48*pulse;
  glow(c,0,0,233+pulse*47,"#006d4748");
  glow(c,0,0,75+10*pulse,"#00835f75");
  for(const d of [-1,1]){
    glow(c,d*8,-10,11,"#09ff9a");dot(c,d*8,-10,2,"#baffd8");
    glow(c,d*91,0,40,"#00de7d98");
  }
  for(let i=0;i<16;i++){
    const a=i*2.4+t*.38,r=46+6*Math.sin(i+t);
    dot(c,Math.cos(a)*r,Math.sin(a)*r,1.4,"#73ffb0");
  }
  c.restore();
}

export function winterCabin(c){
  for(const [x,y,w,h] of [[1090,44,1500,209],[1090,1268,1510,43]]){
    box(c,x,y,w,h,3,"#102931");
    for(let u=x;u<x+w-30;u+=33)box(c,u,y,31,h,2,metal(c,u,32,true));
    c.fillStyle="#0a4146c9";c.fillRect(x,y,w,h);
  }
  const stain=c.createLinearGradient(1030,0,2760,0);
  stain.addColorStop(0,"#040e2ba8");stain.addColorStop(.85,"#06193795");stain.addColorStop(1,"#06193700");
  c.fillStyle=stain;c.fillRect(1030,0,1730,1340);
  rug(c,1820,720,930,734);
  embroidery(c);
  rug(c,2630,630,604,154);
  moonlight(c);
  for(const x of [2510,2580,2650]){
    c.save();c.translate(x,626);c.fillStyle="#ffda92";c.fill(new Path2D("M-12 -17L11 0L-12 17L-4 0Z"));c.restore();
  }
  for(const b of bays)winterView(c,...b);
  hearth(c);
  for(const table of cabin.tables)relicTable(c,table);
  for(const [x,y,h] of candles){
    dot(c,x+2,y+2,10,"#070513a3");dot(c,x,y,9,"#d69d4b");dot(c,x,y,7,"#502626");
    box(c,x-5,y-h,10,h,3,wash(c,y-h,y,"#fff0c4","#e1bd86","#925932"),"#5e3526");
    box(c,x-4,y-h,2,h*.45,1,"#fff6d2");dot(c,x,y-h,2,"#2e1522");
  }
  for(const x of [2250,2675,3100,3525,3950])swag(c,x,1280,380,29);
  for(const x of [2630,3050,3470,3890])swag(c,x,115,412,21);
}

export function winterLife(c,t,focus,{player,detail,top,bottom}){
  if(focus<3030)nightLight(c,t,player,detail);
  for(const [x,y,w,h] of bays){
    const pane=w/Math.max(1,Math.round(w/108));
    if(y>bottom||y+h<top||Math.abs(x+w/2-focus)>1160)continue;
    c.save();c.translate(x,y);
    c.beginPath();
    for(let j=0;j<Math.round(w/pane);j++)c.rect(j*pane+6,7,pane-12,h-15);
    c.clip();seaLife(c,w,h,t);
    for(let i=0;i<w*.28;i++){
      const u=(i*89+t*(6+i%7)+7*Math.sin(t+i))%w;
      if(Math.abs(u-pane*Math.round(u/pane))<6)continue;
      dot(c,u,(i*31+t*(17+i%18))%h,.7+i%3*.43,"#eeffffcc");
    }
    c.restore();
  }
  if(focus>2930)return;
  relicLight(c,t);relicStorm(c,t,player);
  candlelight(c,t);
  firelight(c,t,detail);
}

export function firelight(c,t,detail){
  c.save();c.translate(1284,315);
  const heat=Math.sin(t*7)+.5*Math.sin(t*17);
  c.globalCompositeOperation="screen";
  glow(c,0,10,224+heat*14,"#ff762b77");
  glow(c,0,105,227+heat*9,"#ff73251f");
  c.globalCompositeOperation="source-over";
  glow(c,0,-28,90,"#ff4a1295");
  for(let i=0;i<11;i++){
    const u=(i-5)*12,a=t*5+i*4,h=(54+16*Math.sin(a)+12*Math.sin(a*1.72))*(1-Math.abs(u)/123);
    const bend=Math.sin(a*1.33)*12;
    c.save();c.translate(u,-2-i%2*9);
    c.fillStyle=wash(c,-h,0,"#ff432351","#ff6514ed","#ffb421","#fff99b");
    c.beginPath();c.moveTo(-11,0);c.bezierCurveTo(-20,-h*.54,bend+6,-h*.5,bend,-h);
    c.bezierCurveTo(bend+19,-h*.44,18,-5,9,0);c.fill();
    c.fillStyle=wash(c,-h*.6,0,"#ffdb5200","#ffffac");
    c.beginPath();c.moveTo(-7,0);c.quadraticCurveTo(-8,-h*.22,bend*.58,-h*.62);
    c.quadraticCurveTo(10,-h*.28,6,0);c.fill();
    c.restore();
  }
  glow(c,0,-13,68,"#ffba4259");
  for(const x of [-82,-41,0,41,82]){
    box(c,x-4,-23,8,42,3,wash(c,-23,19,"#a97a40","#201620","#080d15"));
    dot(c,x,-24,5,"#47312a");dot(c,x-1,-26,2,"#f8bc6e");
  }
  timber(c,-92,-9,184,9);
  for(let i=0;i<(detail?25:12);i++){
    const a=(i*.397+t*(.4+i%4*.11))%1;
    const x=(i%7-3)*14+Math.sin(i+6*a)*9,y=-26-a*112;
    c.globalAlpha=1-a;dot(c,x,y,1.6,"#ffe096");
    if(detail&&i%3===0)glow(c,x,y,8,"#ff883dcd");
  }
  c.restore();
}
