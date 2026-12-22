// Deathmatch fittings are painted once into the deck texture in world space.
// Only the animated reflections, lamps and screens run at frame time.
import {DM_CENTER,DM_H,DM_EDGE,DM_SCREEN_X,DM_PLATFORMS,DM_LANDING,DM_BASTIONS,DM_HOOK_WALLS,deckOutline} from "./map.js";
import {glow,wash} from "./scenery.js";
import {metal,stud} from "./shipyard.js";
import {cinema} from "./grounded.js";
import {krakenScreen} from "./nocturne.js";

const tau=Math.PI*2,ink="#070916",gold="#d39a55",ice="#60e9ef",violet="#bc8cff";
const {width,height,lip,gap,stairs}=DM_LANDING;
const rail=width/2-lip/2,post=height/2-lip/2;
const screens=DM_SCREEN_X.flatMap(x=>[1,-1].map(side=>({x,side,y:side>0?DM_EDGE:DM_H-DM_EDGE})));

function box(c,x,y,w,h,r,fill,line,lw=1){
  c.beginPath();c.roundRect(x,y,w,h,r);
  c.fillStyle=fill;c.fill();
  if(line){c.lineWidth=lw;c.strokeStyle=line;c.stroke()}
}
function ring(c,x,y,r,line,lw=1){
  c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=line;c.lineWidth=lw;c.stroke();
}
function stroke(c,path,line,lw=1){
  c.lineWidth=lw;c.strokeStyle=line;c.stroke(path);
}
function pool(c,x,y,w,h,tint){
  c.save();c.translate(x,y);c.scale(1,h/w);glow(c,0,0,w,tint);c.restore();
}
function shade(c,blur,y){
  c.shadowBlur=blur;c.shadowOffsetY=y;c.shadowColor=blur?"#010410ed":"transparent";
}
function jewel(c,x,y,r,tint){
  c.save();c.translate(x,y);c.rotate(Math.PI/4);
  box(c,-r,-r,r*2,r*2,2,metal(c,-r,2*r),ink,2);
  box(c,-r*.76,-r*.76,r*1.52,r*1.52,1,ink);
  const a=r*.57;
  box(c,-a,-a,a*2,a*2,1,wash(c,-a,a,tint,"#19344f",tint),tint,1.3);
  c.beginPath();c.moveTo(-a,a);c.lineTo(0,0);c.lineTo(-a,-a);
  c.fillStyle="#efffffbb";c.fill();
  c.restore();glow(c,x,y,r*3.3,tint+"44");
}

// A split astrolabe under the existing compass. The fine ticks and nacre
// crescents sit well below the contrast of projectiles and pickup indicators.
export function nightInlay(c){
  c.save();
  const [x,y]=DM_CENTER;
  const edge=new Path2D();
  for(const [u,v] of deckOutline)edge.lineTo(v,DM_H-u);
  edge.closePath();
  stroke(c,edge,"#04061934",340);stroke(c,edge,"#0109194a",134);
  c.translate(x,y);
  pool(c,0,0,810,822,"#071835a5");
  ring(c,0,0,395,"#100e21a8",115);
  for(const [r,tint,lw] of [[450,"#0b0a15",8],[451,"#98643f",2],[443,"#eeb96e90",1],
    [423,"#d4a55084",2],[370,"#d69b598c",2],[352,"#1b1116",6]])ring(c,0,0,r,tint,lw);
  const curl=new Path2D("M21 -429 Q62 -402 79 -409 C103 -414 92 -437 81 -425 Q77 -418 88 -419 M24 -432 Q52 -429 65 -420");
  for(let i=0;i<16;i++){
    c.rotate(tau/16);
    for(let n=1;n<12;n++){
      c.save();c.rotate(n*tau/192);
      c.fillStyle=n%3?"#c294574f":"#f5d480a0";c.fillRect(-1,-441,2,n%3?5:10);c.restore();
    }
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      stroke(c,curl,"#f7bd695e",1.6);c.restore();
    }
    if(i%2===0)jewel(c,0,-432,9,i%4?ice:violet);
  }
  c.restore();
  // Draw seams just inside the hull, following the real angled bow.
  for(const d of [1,-1]){
    c.save();c.translate(1400,d>0?DM_EDGE:DM_H-DM_EDGE);c.scale(1,d);
    for(const h of [51,59]){
      c.beginPath();c.moveTo(-1336,h+450);c.lineTo(-1270,h+230);
      c.lineTo(-931,h);c.lineTo(965,h);c.lineTo(1150,h+58);c.lineTo(1370,h+273);
      c.strokeStyle=h===51?"#070914bb":"#bb895456";c.lineWidth=h===51?6:1.6;c.stroke();
    }
    for(let i=-9;i<=9;i++){
      c.save();c.translate(102*i,59);c.rotate(Math.PI/4);
      box(c,-5,-5,10,10,0,"#111328",gold);c.restore();
    }
    c.restore();
  }
}

function landing(c,{cx,cy},art){
  c.save();c.translate(cx,cy);
  const a=width/2,b=height/2,r=gap/2,tint=cy<DM_CENTER[1]?ice:violet;
  pool(c,0,25,312,391,"#020516db");
  shade(c,32,17);
  box(c,-a,-b,width,height,11,"#090b16",ink,5);
  for(const d of [-1,1])box(c,-r,d*(b+stairs/2)-stairs/2,gap,stairs,4,ink);
  shade(c,0,0);
  // Wide, bevelled steps with a narrow brocade runner. No solid rails run
  // past the footprint of the landing into the cross lane.
  for(const d of [-1,1]){
    c.save();c.scale(1,d);c.translate(0,b);
    if(art.stairs)c.drawImage(art.stairs,54,10,216,148,-r,0,gap,stairs);
    const step=stairs/6;
    for(let i=0;i<6;i++){
      const y=i*step;
      c.fillStyle=wash(c,y,y+step,"#0d0710cd","#3122387d","#23162285","#130e19ed");
      c.fillRect(-r,y,gap,step);
      c.fillStyle=wash(c,y,y+step,"#161028","#542437","#712e40","#2e1629");
      c.fillRect(-41,y,82,step);
      // The alternating facets continue the centre rug's diamond motif.
      for(let k=-2;k<=2;k++){
        c.save();c.translate(k*13,y+8);c.rotate(Math.PI/4);
        box(c,-3,-3,6,6,.6,k?"#b55a4740":"#e6a5586a","#ffbd693a");c.restore();
      }
      for(const s of [-1,1]){
        c.fillStyle="#deaa62";c.fillRect(s*38,y,1.5,step-2);
        c.fillStyle="#b3885c";c.fillRect(s*34,y,1,step-2);
        c.fillStyle=metal(c,r*s-5,10);c.fillRect(r*s-5,y,10,step);
        if(i%2===0)stud(c,(r-10)*s,y+step*.5);
      }
      c.fillStyle=wash(c,y,y+3,"#f3c888b8","#a9683577");c.fillRect(-r,y,gap,3);
      c.fillStyle="#050514be";c.fillRect(-r,y+step-2,gap,2);
    }
    c.restore();
  }
  box(c,-a+5,-b,width-10,height,6,wash(c,-b,b,"#392a31","#0b151f","#51312c"),"#c18341",2);
  if(art.oak)c.drawImage(art.oak,90,200,440,458,-r,-b,gap,height);
  box(c,-r,-b,gap,height,3,wash(c,-b,b,"#132534ad","#12112664","#291227b5"),"#ddb667",2);
  for(const r of [98,93])ring(c,0,0,r,"#b58a54",1.5);
  for(let i=0;i<32;i++){
    c.save();c.rotate(tau*i/32);c.fillStyle="#ecc490";
    c.fillRect(-1,-94,2,i%4?5:10);c.restore();
  }
  c.save();c.beginPath();c.arc(0,0,80,0,tau);c.clip();
  if(art.platform)c.drawImage(art.platform,59,46,160,160,-80,-80,160,160);
  c.restore();
  ring(c,0,0,81,ink,4);ring(c,0,0,80,"#daac66",1.8);
  jewel(c,0,0,11,tint);
  for(const d of [-1,1]){
    const x=rail*d;
    c.save();c.translate(x,0);
    shade(c,9,7);
    box(c,-lip/2,-b,lip,height,7,metal(c,-lip/2,lip,true),ink,3);
    shade(c,0,0);
    box(c,-14,-b+6,28,height-12,5,metal(c,-14,28),"#40241c",2);
    box(c,-10,-b+7,20,height-14,4,wash(c,-b,b,"#261822","#173241","#0d1122","#362635"),ink,2);
    for(let j=-3;j<=3;j++){
      c.save();c.translate(0,j*20);c.rotate(Math.PI/4);
      box(c,-5,-5,10,10,1,"#122134","#ab8050");c.restore();
    }
    for(const s of [-1,1]){
      box(c,-19,s*71-5,38,10,2,metal(c,-19,38),ink);
      box(c,-22,s*post-19,44,38,7,metal(c,-22,44,true),ink,3);
      box(c,-18,s*post-16,36,32,6,"#291b26","#f1b668",2);
      for(const u of [-13,13])for(const v of [-10,10])stud(c,u,s*post+v);
      glow(c,0,s*post,76,"#ff8b334d");
      if(art.lantern)c.drawImage(art.lantern,-13,s*post-32,26,52);
    }
    jewel(c,0,0,13,tint);
    c.restore();
  }
  c.restore();
}

function barricade(c,b,art){
  const w=b.local.w,h=b.local.h,x=-w/2,y=-h/2;
  const heavy=h>30,tint=b.cy<DM_CENTER[1]?ice:violet;
  c.save();c.translate(b.cx,b.cy);c.rotate(b.angle);
  // Keep the entire coping on the oriented rectangle used for hooks.
  shade(c,heavy?17:10,heavy?14:7);
  box(c,x,y,w,h,7,"#100e17",ink,4);
  shade(c,0,0);
  box(c,x+2,y+2,w-4,h-4,5,wash(c,y,-y,"#ffe1a0","#ad793d","#2b2530","#694327","#180d17"),"#785037");
  c.save();
  c.beginPath();c.roundRect(x+5,y+5,w-10,h-10,4);c.clip();
  if(art.oak)c.drawImage(art.oak,70,6,400,65,x,y,w,h);
  c.fillStyle=wash(c,y,-y,"#5657758f","#19293b80","#10142590","#060915ee");c.fillRect(x,y,w,h);
  c.restore();
  const edge=h/2-5;
  for(const s of [-1,1]){
    c.fillStyle=s<0?"#ffe09a":"#82583d";c.fillRect(x+4,s*edge,w-8,1.8);
    c.save();c.scale(s,1);
    if(heavy){
      const inlay=new Path2D("M16 -2 L32 -13 L76 -13 L61 -6 L42 -6 L29 0 L40 5 L58 5 L73 10 H34Z");
      c.fillStyle="#203441";c.fill(inlay);
      stroke(c,inlay,"#cf9051",1.3);
      c.fillStyle=tint+"86";c.fillRect(42,-3,23,1.8);
    }
    for(const a of [w/2-13,w/2-33]){
      const r=a===w/2-13?10:4;
      box(c,a-r,y-1,r*2,h+2,3,metal(c,a-r,r*2),ink,1.8);
      for(const d of [-1,1])stud(c,a,d*(edge-2));
    }
    c.restore();
  }
  if(heavy){
    ring(c,0,0,17,ink,8);ring(c,0,0,17,metal(c,-16,32),4);
  }
  jewel(c,0,0,heavy?12.5:7.6,tint);
  c.restore();
}

export function paintFittings(c,art){
  // Raised cord and four embroidered corners around the central Kraken rug.
  const scroll=new Path2D("M0 -68V-35Q0 0 -35 0H-68 M-10 -40Q-31 -26 -12 -12Q-28 -31 -40 -10 M-64 0C-53 0 -55 -13 -64 -10Q-69 -8 -65 -5 M0 -64C0 -53 -13 -55 -10 -64Q-8 -69 -5 -65");
  for(const sx of [-1,1])for(const sy of [-1,1]){
    c.save();c.translate(...DM_CENTER);c.scale(sx,sy);c.translate(129,129);
    stroke(c,scroll,"#200e2a",5);stroke(c,scroll,"#c28b4f",2);stroke(c,scroll,"#ffdf9a",.7);
    c.restore();
  }
  for(const p of DM_PLATFORMS)landing(c,p,art);
  for(const wall of DM_HOOK_WALLS)barricade(c,wall,art);
  for(const wall of DM_BASTIONS)barricade(c,wall,art);
  for(const tv of screens){
    pool(c,tv.x,tv.y,349,212,"#19aade36");
    c.save();c.translate(tv.x,tv.y);c.scale(1,tv.side);
    for(const s of [-1,1]){
      c.save();c.translate(s*194,0);
      pool(c,0,85,80,219,"#265ecd46");
      for(let i=0;i<30;i++){
        c.fillStyle=i%4?"#5696ef18":"#78ede527";c.fillRect(-37+17*Math.sin(i),i*5,60-i,1.3);
      }
      c.restore();
    }
    c.restore();
  }
}

let tvFrame;
function screenFrame(){
  if(tvFrame)return tvFrame;
  const canvas=document.createElement("canvas");
  canvas.width=760;canvas.height=230;
  const c=canvas.getContext("2d");c.translate(380,30);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    box(c,289,0,65,166,10,metal(c,289,65,true),ink,4);
    box(c,312,7,32,148,5,metal(c,312,32),ink,3);
    box(c,318,9,20,146,5,"#141d2e",ink,2);
    for(const y of [0,143]){
      box(c,290,y-4,72,29,6,metal(c,290,72),ink,4);
      for(const x of [300,327,353])stud(c,x,y+11);
    }
    jewel(c,328,82,17,ice);
    c.restore();
  }
  cinema(c,{x:-310,y:0,w:620,h:167},true);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    const scroll=new Path2D("M9 -1Q38 -21 64 -11C89 0 101 -20 81 -15Q76 -13 83 -10 M65 -10Q122 0 160 -4H261L305 -9V32");
    stroke(c,scroll,ink,8);stroke(c,scroll,"#c48f4e",4);stroke(c,scroll,"#ffe59c",1);
    c.restore();
  }
  jewel(c,0,0,14,ice);
  tvFrame=canvas;
  return canvas;
}

// Keep displays outside the playable hull, above the rails and behind actors.
export function deckDisplays(c,t,view){
  for(const {x,y,side} of screens){
    if(x+290<view.left||x-290>view.right||y+180<view.top||y-180>view.bottom)continue;
    c.save();c.translate(x,y);
    pool(c,0,side*27,302,186,"#198ccb25");
    c.translate(0,side>0?-122:3);c.scale(.71,.71);
    c.drawImage(screenFrame(),-380,-30);krakenScreen(c,620,t);
    c.restore();
  }
}
