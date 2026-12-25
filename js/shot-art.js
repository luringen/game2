import {glow,wash} from "./scenery.js";
import {shuriken} from "./spell-art.js";

// Hot edge, shadow, barrel lift, recovery and tracer length. Visuals only.
const motifs={
  wick:["#1ff795","#014031",.7,.6,32],
  rook:["#ff7256","#8a1232",1.3,1.3,17],
  riptide:["#70fcff","#08689e",.92,.8,20],
  hex:["#de8bff","#5512a1",.76,.9,22],
  pearl:["#b5caff","#5143ab",.64,1.4,26],
  brine:["#89eeff","#3258d1",.82,.7,24],
  dredge:["#52ffe4","#127184",1.22,1.18,19],
  jet:["#b5ff3b","#218239",.65,.58,23],
  jarl:["#69dfff","#1255db",1.06,1.1,29],
  tick:["#6dffdd","#a55a11",.67,.81,26],
  astra:["#47efdc","#13668a",.92,.8,26],
  echo:["#f583ff","#721a9a",.8,1,21]
};
const tau=2*Math.PI;
const gem=new Path2D("M-9 0 L-2 -4 9 0 -2 4 Z");
const feather=new Path2D("M7 0 Q1 -6 -11 -4 L-6 -1 -12 0 Q-3 6 7 0Z");
const claw=new Path2D("M5 -6 Q-5 -3 -5 5 Q-2 0 5 -6Z");
const moon=new Path2D("M4 -7 A7.8 7.8 0 1 0 4 7 Q-5 0 4 -7Z");

function stroke(c,color,w,...points){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.stroke();
}
function ring(c,r,color,w,from=0,to=tau){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,r,from,to);c.stroke();
}
function jewel(c,path,color){
  c.fillStyle=color;c.fill(path);c.lineWidth=.85;c.strokeStyle="#fffbe0";c.stroke(path);
}
export function shotLight(key){
  return motifs[key]?.[0];
}

// Share the weapon's actual kick/reload clock, including rapid fire.
export function barrelLift(key,arc,kick,cycle){
  const [,,lift,settle]=motifs[key];
  return -kick*.018*lift+cycle*(arc?.035:.055)*settle;
}

// A spent chamber darkens, then winds back up along the barrel.
export function arcCore(c,key,x,phase,t){
  const [light,deep]=motifs[key];
  const charge=.5-.5*Math.cos(Math.PI*phase);
  c.save();c.translate(x,0);
  glow(c,0,0,12+charge*6,light+"80");
  c.fillStyle=wash(c,-6,6,light,deep,"#130e24");
  c.beginPath();c.arc(0,0,5.7,0,tau);c.fill();
  ring(c,5.8,"#291635",1.3);
  ring(c,5.8,light,1.25,t*3,t*3+tau*(.05+.9*charge));
  c.scale(.44+.12*charge,.44+.12*charge);
  crest(c,key,light,t,false);c.restore();
}

export function muzzle(c,key,arc,age){
  const [light,deep]=motifs[key];
  const u=Math.min(1,age/.105);
  c.save();
  c.globalAlpha*=1-u;
  c.lineCap="round";
  glow(c,0,0,arc?24:15,light+"bc");
  if(arc){
    c.save();c.scale(.45,1);
    ring(c,5+u*13,light,2);
    ring(c,4+u*10,"#ffffff",1);
    c.restore();
  }
  for(let side=-1;side<=1;side++){
    c.save();c.rotate(side*(arc?.55:.23));
    const end=(arc?17:12)*(1+u*.44);
    stroke(c,deep,4,0,0,end,0);
    stroke(c,light,2.7,0,0,end,0);
    stroke(c,"#fffce9",1.2,0,0,end*.74,0);
    c.restore();
  }
  c.translate(5+11*u,0);c.scale(.66,.66);
  crest(c,key,light,u*2,arc);
  c.restore();
}

// Each projectile retains a solid center. Trails and satellites are cosmetic.
function crest(c,key,light,t,arc){
  const spin=t*8;
  switch(key){
    case "wick":
      for(const d of [-1,1]){
        const y=d*(3+Math.sin(spin)*1.5);
        stroke(c,light,1.6,-9,y,-2,y,6,0);
      }
      stroke(c,"#d5ffeb",3,-10,0,7,0);break;
    case "jet":
      shuriken(c,t,arc?.78:.6);break;
    case "hex":
      c.rotate(spin);jewel(c,moon,light);ring(c,2.3,"#fff0fd",1.8);
      if(arc)ring(c,11,light,1.6,1,4.6);break;
    case "pearl":
      jewel(c,gem,light);stroke(c,"#f8ffff",1.4,-12,0,6,0);
      if(arc)for(const d of [-1,1])stroke(c,"#6afaff",1.4,-11,d*6,0,d*(3+Math.sin(spin)),7,0);
      break;
    case "brine":
      c.rotate(spin*.68);
      for(let j=0;j<6;j++){
        c.rotate(tau/6);stroke(c,light,2,0,0,8,0);
        if(arc)stroke(c,"white",1.1,6,-2,4,0,6,2);
      }
      ring(c,2,"#ffffff",2);break;
    case "rook":
      c.beginPath();c.arc(0,0,6,0,tau);
      c.fillStyle=wash(c,-6,5,"#ffd791","#932538","#160e21");c.fill();
      ring(c,6,light,1.5);ring(c,4,"#fff5b9",1.6,3.8,5.1);
      if(arc){c.rotate(spin);ring(c,9,"#ffdb68",2,0,4.4)}
      break;
    case "dredge":
      c.rotate(-spin);ring(c,6,"#d99446",2.4);ring(c,4,light,2);
      for(let j=0;j<4;j++){c.rotate(tau/4);c.fillStyle="#fff8d1";c.fillRect(6,-1,2,2)}
      if(arc)ring(c,10,light,1.3,.5,4.7);break;
    case "tick":
      c.rotate(-spin);ring(c,6,light,1.5);
      stroke(c,"#ffe38b",2,-4,-4,4,-4,-4,4,4,4,-4,-4);
      if(arc)ring(c,9,"#fff4c2",1,1,5);
      break;
    case "astra":
      c.rotate(.23*Math.sin(spin));jewel(c,feather,light);
      stroke(c,"#ffe777",1.4,-13,0,6,0);
      if(arc)stroke(c,"#65afff",2,-12,5,-4,4,3,1);break;
    case "jarl":
      stroke(c,light,4,-12,3,0,-4,-3,3,9,-2);
      stroke(c,"white",1.6,-12,3,0,-4,-3,3,9,-2);break;
    case "echo":
      c.rotate(.32*Math.sin(spin));
      for(let j=-1;j<2;j++){c.save();c.translate(j*4,0);jewel(c,claw,j===0?"#ffe298":light);c.restore()}
      break;
  }
}
export function roundArt(c,key,arc,t,id){
  const [light,deep,,,length]=motifs[key];
  const phase=t+id*.17,run=length*(arc?1.7:1);
  c.save();c.lineCap="round";c.lineJoin="round";
  const width=arc?5:2.4;
  c.fillStyle=light+"63";c.beginPath();c.moveTo(-run,0);c.lineTo(0,-width);c.lineTo(0,width);c.fill();
  if(key==="jarl"){
    const flicker=Math.sin(phase*65)*width;
    stroke(c,light,1.6,-run,0,-run*.72,flicker,-run*.51,-flicker,-run*.25,flicker,0,0);
  }else if(key==="rook"||key==="dredge"||key==="astra"){
    for(let i=1;i<=3;i++){
      const u=(i*.31+t*3)%1;
      c.save();c.globalAlpha*=1-u;
      c.translate(-run*u,Math.sin(phase*12+i*4)*width);
      if(key==="dredge")ring(c,1+u*2,light,1.1);
      else stroke(c,key==="rook"?"#ffd265":"#ffba68",1.5,0,0,3,-width*.4);
      c.restore();
    }
  }else if(arc){
    for(const d of [-1,1]){
      c.strokeStyle=light+"aa";c.lineWidth=1.5;c.beginPath();c.moveTo(-run,0);
      const h=d*9*Math.sin(phase*18);
      c.bezierCurveTo(-run*.6,h,-run*.38,-h,0,0);c.stroke();
    }
  }else stroke(c,light,1.4,-run*.74,0,0,0);
  if(arc){
    glow(c,0,0,29,light+"96");
    const a=phase*7;
    ring(c,13,light+"cd",1.4,a,a+3.8);
    ring(c,13,"#fff8cd",1,a+4,a+5.4);
  }else c.scale(.75,.75);
  c.fillStyle=deep;c.beginPath();c.arc(0,0,4.6,0,tau);c.fill();
  crest(c,key,light,phase,arc);
  c.restore();
}
