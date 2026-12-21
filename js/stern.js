import {wash,glow} from "./scenery.js";

const tau=Math.PI*2;
function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=color;c.fill();
}
function shape(c,d,paint,rim,width=2){
  const path=new Path2D(d);
  c.fillStyle=paint;
  if(rim){c.lineWidth=width;c.strokeStyle=rim;c.stroke(path)}
  c.fill(path);
}
function layer(w,h,draw){
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d");
  c.translate(w/2,h/2);draw(c);
  return canvas;
}

// Each arm has an independent root, tapered profile and curling tip.
// Sample the spine once, and light the two flanks and the sucker row separately.
const arms=[
  [[40,-40],[264,-121],[95,-280],[91,-392],[84,-532],[-9,-511],[16,-433],[26,-403],[71,-423],[43,-447]],
  [[68,42],[236,96],[128,227],[158,335],[230,564],[-13,523],[64,406],[92,366],[139,419],[101,437]],
  [[20,33],[17,187],[216,99],[128,264],[77,356],[-9,249],[62,229],[88,220],[88,253],[67,253]],
  [[9,33],[105,169],[-5,152],[29,310],[59,442],[-47,345],[4,302]]
];
function tentacle(c,points){
  const spine=[];
  for(let i=0;i<points.length-1;i+=3){
    const [a,b,d,e]=points.slice(i,i+4);
    for(let j=0;j<68;j++){
      const t=j/68,v=1-t;
      const [x,y]=[0,1].map(k=>a[k]*v**3+3*b[k]*v*v*t+3*d[k]*v*t*t+e[k]*t**3);
      const r=3+51*(1-(i/3+t)*3/(points.length-1))**1.7;
      spine.push({x,y,r});
    }
  }
  for(const [j,p] of spine.entries()){
    const a=spine[j-1]??p,b=spine[j+1]??p;
    p.angle=Math.atan2(b.y-a.y,b.x-a.x);
  }
  function strip(lo,hi,color,offset=0){
    c.beginPath();
    function side(p,k){
      c.lineTo(p.x-Math.sin(p.angle)*p.r*k,p.y+Math.cos(p.angle)*p.r*k+offset);
    }
    for(const p of spine)side(p,lo);
    for(let j=spine.length-1;j>=0;j--)side(spine[j],hi);
    c.closePath();c.fillStyle=color;c.fill();
  }
  strip(-1.1,1.1,"#010710b0",9);
  strip(-1.07,1.07,"#050d18");
  strip(-1,1,"#20142f");
  strip(-1,-.87,"#68ebc9");
  strip(-.94,.37,"#452558");
  strip(-.84,.07,"#62386d");
  strip(-.73,-.37,"#925787");
  strip(-.69,-.61,"#d1a2b9");
  strip(.19,.89,"#944565");
  let gap=0;
  for(let i=1;i<spine.length;i++){
    const {x,y,r,angle}=spine[i],last=spine[i-1];
    gap+=Math.hypot(x-last.x,y-last.y);
    if(gap<r*.72)continue;
    gap=0;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r);
    oval(c,0,.53,.35,.32,"#401a3c");
    oval(c,0,.48,.31,.29,"#ec998d");
    oval(c,0,.49,.21,.21,"#812749");
    oval(c,0,.46,.15,.13,"#381533");
    oval(c,-.12,.29,.12,.04,"#ffcfad");
    oval(c,0,-.34,.09,.07,"#7bfdd6");
    oval(c,.23,-.52,.04,.05,"#cef8dd");
    c.restore();
  }
}

function mantle(c){
  const skin=c.createRadialGradient(-34,-101,10,0,-22,184);
  ["#a36591","#643566","#3b214e","#110f26","#020e1a"].forEach((v,i)=>skin.addColorStop(i/4,v));
  shape(c,"M0 -189 C130 -189 183 -45 139 33 Q113 103 0 118 Q-113 103 -139 33 C-183 -45 -130 -189 0 -189Z",skin,"#60c3bf",3);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    for(let i=0;i<5;i++){
      c.save();c.translate(0,-12);c.rotate(i*.192);
      const ridge=wash(c,-165,25,"#b5879e","#633666","#1a1432","#080c1a");
      shape(c,"M0 24 Q-10 -64 20 -154 Q54 -116 0 24",ridge,"#311738");
      shape(c,"M3 -24 Q8 -128 22 -145 L14 -110Z","#75ecdb83");c.restore();
    }
    shape(c,"M16 32 Q71 7 151 -57 Q164 46 92 64 Q38 72 16 32","#07091b","#774775",5);
    shape(c,"M9 34 Q45 -23 154 -90 Q130 -17 32 36Z",wash(c,-90,36,"#9c6596","#4f2358","#1f142b"),"#130e21",4);
    shape(c,"M11 26 Q43 -41 148 -86 Q114 -65 11 26","#f9bed5");
    shape(c,"M25 51 Q93 97 147 1 Q140 64 68 90Z","#47274d","#111128");
    for(let j=0;j<38;j++){
      const a=j*2.39,x=55+Math.sin(a)*31+j*1.25,y=-95+Math.cos(a)*37+j*.84;
      oval(c,x,y,2+j%4,3+j%3,"#1f163b88");
      oval(c,x,y-2,1.6+j%3,1.5,j%5?"#d394be88":"#7ef6ce");
    }
    c.restore();
  }
  shape(c,"M0 31 Q43 52 0 88 Q-43 52 0 31",wash(c,15,145,"#341731","#b97a4e","#ffe3ac","#53353d"),"#140d20",5);
  // Folded oral arms cover the beak and blend into the longer limbs.
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    shape(c,"M0 25 C56 59 19 107 88 100 C146 94 118 46 95 69 C128 65 110 96 87 85 C55 68 64 50 0 25Z",
      wash(c,23,105,"#241231","#95598b","#542c67","#141329"),"#170f24",3);
    shape(c,"M9 34 C43 46 51 98 99 90 Q65 111 36 62Z","#cc8ca3");
    for(let i=0;i<6;i++)oval(c,39+i*8,59+7*i+6*Math.sin(i*.68),2.6,2,"#6afbd0");
    c.restore();
  }
  shape(c,"M0 -83 L17 -58 L0 -18 L-17 -58Z","#071927","#be874b",4);
  shape(c,"M0 -76 L10 -58 L0 -28 L-10 -58Z","#66ffd1");
}

let parts;
export function sternKraken(c,t){
  if(!parts)parts={head:layer(350,400,mantle),arms:arms.map(path=>layer(480,1120,ctx=>tentacle(ctx,path)))};
  c.save();c.translate(776,638);
  const breath=Math.sin(t*1.34);
  function pair(i){
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      const [x,y]=arms[i][0];
      c.translate(x,y+breath*4);
      c.scale(1,d===1?1:.93+i*.012);
      c.rotate(.051*Math.sin(t*(.67+i*.13)+i*2+d*.93));
      c.drawImage(parts.arms[i],-240-x,-560-y);c.restore();
    }
  }
  pair(0);pair(1);pair(2);pair(3);
  c.save();c.translate(0,breath*4);
  c.drawImage(parts.head,-175,-200);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);c.translate(83,22);c.rotate(-.43);
    const open=1-.93*Math.max(0,Math.cos(t*1.07+3))**180;
    glow(c,0,0,82+breath*8,"#00dc997e");
    c.scale(1,open);
    shape(c,"M-46 -5 Q-12 0 46 -20 Q28 46 -46 -5",wash(c,-20,22,"#069b88","#7bffdb","#eeffea","#0cbba1"),"#0fc59e");
    oval(c,5+Math.sin(t*.8)*5,3,4,14,"#00212a");
    oval(c,-3,-1,4,3,"#ffffff");c.restore();
  }
  c.restore();
  for(let j=0;j<28;j++){
    const x=183*Math.sin(j*39+t*.24),y=455-((j*119+18*t)%910);
    glow(c,x,y,6+j%6,"#46fdbe87");
  }
  c.restore();
}
