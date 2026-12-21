import {glow} from "./scenery.js";

// Leather, raised seam, metal, energy and attack timing.
export const rigs={
  jet:["#28282a","#886843","#d6ae61","#baff48",1],
  wick:["#3b2119","#9b5130","#ffc972","#51ffac",.91],
  pearl:["#241836","#644376","#f3c7ff","#77edff",1.14],
  hex:["#17102c","#50326b","#e4ae64","#da83ff",.82]
};
// Other crew members share the blade rig without replacing their gun rigs.
const swordKits={
  rook:["#352019","#965236","#eeb35e","#ff7048",.78],
  brine:["#172753","#425ca1","#bde9ff","#58deff",1.04],
  dredge:["#341a23","#a94221","#ffc965","#ff8229",.93],
  jarl:["#152437","#376689","#fabf58","#59faff",.81],
  astra:["#432135","#b44433","#ffe2a2","#fff394",1.12],
  echo:["#271037","#713684","#dc96fc","#ff5aeb",1.08]
};
export function crewSword(c,key,u,down){
  if(!swordKits[key])return false;
  c.lineCap=c.lineJoin="round";
  edge(c,key,u,true,down);
  return true;
}
const sole=new Path2D("M-5 -5 Q-1 -7 3 -5 L4 -2 Q9 0 7 3 Q3 5 -5 3Z");
const vamp=new Path2D("M-5 -5 Q-1 -6 3 -5 L3 -2 Q8 -1 7 1 Q4 3 -5 1Z");
const palm=new Path2D("M-5 -2 Q-2 -4 1 -3 Q4 -2 3 2 Q1 4 -4 2Z");
const bracer=new Path2D("M-11 -3 Q-8 -5 -3 -2 L-3 2 Q-8 5 -11 3Z");
const point=new Path2D("M0 -4 L10 -6 Q24 -3 35 -6 Q25 4 0 4Z");
const thorn=new Path2D("M0 -3 Q17 -9 32 -1 L18 0 L23 4 L0 3Z");
const prism=new Path2D("M0 -3 L17 -5 L36 -1 L19 4 L0 3Z");
const housing=new Path2D("M-5 -4 L9 -6 L17 -3 L17 3 L7 5 L-5 3Z");
function fill(c,path,color){
  c.strokeStyle="#100f1b";c.lineWidth=1.5;c.stroke(path);c.fillStyle=color;c.fill(path);
}
function line(c,color,w,...p){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function arc(c,x,r,a,b,color,w){
  c.beginPath();c.arc(x,0,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
export function boot(c,key,toe,lift){
  const [leather,seam,metal,light]=rigs[key];
  c.rotate(toe*.18-lift*.14);
  c.transform(.86,0,toe*.28,key==="pearl"?.88:1,toe*1.5,0);
  fill(c,sole,"#161220");fill(c,vamp,leather);
  line(c,seam,2,-4,-3,2,-3,4,-1);
  line(c,metal,.8,-4,-4,2,-4,3,-2);
  line(c,light,1,-1,-3,1,-3);
  line(c,seam,1,4,0,6,.2);
}

// Solve a bent elbow from a fixed shoulder and the weapon's moving grip.
export function arm(c,key,x,y,side,open,down){
  const [leather,seam,metal,light]=rigs[key]??swordKits[key];
  const sy=5*down+side*5,dx=x-5,dy=y-sy,d=Math.max(1,Math.hypot(dx,dy));
  const bend=side*Math.sqrt(Math.max(0,121-d*d*.25))*.62;
  const ex=5+dx*.5-dy*bend/d,ey=sy+dy*.5+dx*bend/d;
  c.save();c.lineCap=c.lineJoin="round";
  line(c,"#100e19",7,5,sy,ex,ey,x,y);
  line(c,leather,5,5,sy,ex,ey,x,y);
  line(c,seam,1.3,5,sy-1,ex,ey-1);
  c.translate(x,y);c.rotate(Math.atan2(y-ey,x-ex));
  c.save();c.scale(Math.min(1,d/18),.86);
  fill(c,bracer,leather);
  line(c,metal,1,-9,-3,-9,3);
  line(c,light,1,-7,-1.6,-5,0,-7,1.6);
  c.restore();
  fill(c,palm,seam);
  for(let j=0;j<4;j++){
    const v=(j-1.5)*1.32,end=2.2+open*(j===1?3:2)-.18*j;
    line(c,"#130f1a",1.55,0,v,end,v*(.8+open*.4));
    line(c,metal,.84,.3,v,end-.35,v*(.8+open*.4));
  }
  line(c,leather,2.4,-2,-side*2,1,-side*1.3);
  line(c,metal,.85,-2,-side*2.5,1,-side*1.8);
  c.restore();
}

function edge(c,key,u,saber,down){
  const [,seam,metal,light,rate]=rigs[key]??swordKits[key];
  const sign=key==="pearl"||key==="echo"||key==="brine"?-1:1;
  const phase=Math.min(1,u*1.58*rate),s=phase*phase*(3-2*phase);
  const a=sign*(s-.5)*2.46,x=19+7*Math.sin(Math.PI*s),y=5*down+6*Math.sin(a);
  c.globalAlpha*=Math.min(1,(1-u)*7);
  arm(c,key,x,y,1,0,down);
  c.translate(x,y);c.rotate(a);
  const length=saber?61:34;
  c.save();c.scale(1,sign);
  const tail=Math.min(1.2,s*2.4)*(1-u);
  arc(c,0,length,-tail,0,light+"55",5);
  arc(c,0,length+2,-tail,0,light,1.3);c.restore();
  line(c,seam,4,-8,0,6,0);
  c.translate(5,0);
  if(saber)glow(c,28,0,40,light+"66");
  c.save();c.scale(saber?1.64:.92,saber?.83:.71);
  const shape=key==="wick"||key==="rook"||key==="astra"?point:
    key==="hex"||key==="dredge"||key==="echo"?thorn:prism;
  fill(c,shape,saber?light:"#bdcdd5");
  line(c,saber?"white":seam,1.4,1,0,16,-1,29,-2);
  c.restore();
  if(swordKits[key]){
    const teeth=key==="rook"||key==="jarl"?3:key==="echo"||key==="astra"?2:1;
    for(let i=0;i<teeth;i++)line(c,metal,2,5+i*4,-4,8+i*4,4);
  }
  arc(c,0,6,key==="hex"?0:-1.6,key==="hex"?6.29:1.6,metal,1.8);
  line(c,light,2,0,-2,0,2);
}

export function arsenal(c,f,t,record){
  const key=f.look.key,[leather,seam,metal,light,rate]=rigs[key];
  const down=Math.cos(f.visualAim??f.angle),age=t-f.swingAt;
  const duration=f.saber?.56:.26;
  c.lineCap=c.lineJoin="round";
  if(f.spell==="q"&&age>=0&&age<duration&&!(f.firedAt>f.swingAt)){
    edge(c,key,age/duration,f.saber,down);return;
  }
  const sniper=f.gunSlot==="r"&&t-f.voidAt<1.55&&!(f.swapAt>f.voidAt);
  const mode=sniper?4:f.hero.weapon,fan=mode===2,arcGun=mode===3;
  const fast=mode===1&&f.level>=3;
  const ageShot=Math.max(0,t-(f.firedAt??-5));
  const cycle=Math.sin(Math.PI*Math.min(1,ageShot/(fast?.1:fan?.49:sniper?.76:.32)));
  const kick=Math.max(0,1-ageShot/(fast?.085:.19))**2;
  const swap=Math.sin(Math.PI*Math.min(1,Math.max(0,t-(f.swapAt??-2))/.21));
  const reach=17-5*swap+(key==="wick"?-5:key==="hex"?3:6)*kick;
  const y=down*(5+swap*4)+Math.sin(t*3)*.65;
  const angle=down*(swap*.5+cycle*(key==="pearl"?.28:key==="hex"?-.17:.07)-kick*.1)*rate;
  const tip=sniper?51:arcGun?37:fan?30:fast?33:24;
  const support=13-cycle*(fan?6:2);
  if(key!=="pearl"&&(mode>1||fast))
    arm(c,key,reach+support*Math.cos(angle),y+support*Math.sin(angle)-2,-1,0,down);
  c.save();c.translate(reach,y);c.rotate(angle);
  line(c,leather,6,-6,0,tip,0);
  line(c,metal,2,-5,-1,tip,-1);
  if(key==="wick"){
    fill(c,housing,seam);
    for(let i=0;i<(fan?3:1);i++){
      const dy=fan?(i-1)*4:0;
      line(c,leather,5,9,dy,tip,dy);
      line(c,light,1.4,10,dy-1,tip,dy-1);
    }
    for(let x=6;x<tip-4;x+=8)line(c,metal,1.6,x,-4,x,4);
  }else if(key==="hex"){
    const orb=tip-6;
    for(let x=4;x<orb;x+=6)line(c,seam,2,x,-3,x+3,3);
    for(const d of [-1,1]){
      c.save();c.scale(1,d);arc(c,orb,9,3.2,5.6,metal,2.2);
      if(fan)line(c,light,2,orb,-6,tip,-10);
      c.restore();
    }
    glow(c,orb,0,17,light+"99");arc(c,orb,3+cycle,0,6.29,light,4);
    line(c,"white",2,orb-2,-2,orb,-2);
  }else{
    for(let j=fan?-1:0;j<=(fan?1:0);j++){
      c.save();c.rotate(j*.27);c.scale(tip/36,fan?.48:.73);
      fill(c,prism,seam);line(c,light,1.8,1,1,15,-2,23,1,35,-1);c.restore();
    }
    arc(c,0,7,-1.5,1.5,metal,2);
  }
  if(arcGun||sniper||fast){
    const r=arcGun?10:sniper?6:4;
    arc(c,tip-8,r,0,6.29,metal,1.5);
    arc(c,tip-8,r+2,t*6,t*6+3.4,light,1.6);
  }
  c.translate(tip,0);
  if(f.shotView&&f.muzzle?.at!==f.firedAt)record(c,f);
  if(kick)glow(c,0,0,12+kick*14,light+"bc");
  c.restore();
  arm(c,key,reach,y,1,0,down);
}
