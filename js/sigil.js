import {spells} from "./spells.js";
import {glow} from "./scenery.js";

const tau=Math.PI*2;
const glyphs={
  hex:"M0 -29L26 15H-26ZM0 29L-26 -15H26Z",
  pearl:"M16 -25A30 30 0 1 0 16 25Q-23 0 16 -25Z",
  dredge:"M-13 -21H13M0 -21V22M-23 4Q0 41 23 4L13 7M-23 4L-13 7",
  riptide:"M-29 10Q-9 12 -5 -8T25 -12Q-8 -17 14 9T-29 10Z"
};
const marks=Object.fromEntries(Object.entries(glyphs).map(([k,v])=>[k,new Path2D(v)]));
export function sigil(c,key,x,y,a,color,u,hit=false){
  const [,,,,,shape,len,r]=spells[key];
  c.save();c.translate(x,y);
  c.lineCap="round";c.lineJoin="round";
  c.globalAlpha=hit?(1-u)*.93:.58+.36*u;
  c.strokeStyle=color;c.fillStyle=color+(hit?"42":"19");c.lineWidth=hit?4:1.8;
  if(shape==="pool"){
    const radius=hit?r*(.85+.22*u):r;
    c.beginPath();c.arc(0,0,radius,0,tau);c.fill();c.stroke();
    if(marks[key])c.stroke(marks[key]);
    else{
      for(let i=0;i<12;i++){
        c.rotate(tau/12);c.fillStyle=color;c.fillRect(-2,-r+10,4,i%3?7:15);
      }
      c.beginPath();c.moveTo(0,-29);c.lineTo(0,0);c.lineTo(52*Math.sin(tau*u),-52*Math.cos(tau*u));c.stroke();
    }
    c.rotate((key==="riptide"?-1:1)*u*2);
    for(let i=0;i<4;i++){
      c.rotate(tau/4);c.beginPath();
      c.arc(0,0,r*.91,0,u*1.55);c.stroke();
      glow(c,r*.91,0,18,color+"ac");
      if(key==="riptide"){
        c.beginPath();c.moveTo(0,-r);c.bezierCurveTo(r,-r,r*.6,r*.36,35,0);c.stroke();
      }
    }
  }else{
    c.rotate(a);
    if(shape==="fan"){
      c.beginPath();c.moveTo(0,0);c.arc(0,0,len,-.79,.79);c.closePath();c.fill();c.stroke();
      for(const d of [-.47,0,.47]){
        c.save();c.rotate(d);c.beginPath();c.moveTo(30,0);
        c.quadraticCurveTo(len*.55,key==="echo"?-40:0,len*(hit?1:u),0);c.stroke();c.restore();
      }
    }else for(const angle of shape==="fork"?[-.24,.24]:shape==="trident"?[-.29,0,.29]:[0]){
      c.save();c.rotate(angle);
      c.fillRect(0,-r,len,r*2);c.strokeRect(0,-r,len,r*2);
      c.beginPath();c.moveTo(0,0);
      for(let i=1;i<=16;i++){
        const dx=i*len/16*(hit?1:u);
        c.lineTo(dx,key==="jarl"?r*.62*Math.sin(i*37+Math.floor(u*6)):key==="wick"?10*Math.sin(i+u*5):0);
      }
      c.stroke();
      for(let i=1;i<=5;i++){
        const dx=i*len/6;
        c.beginPath();c.moveTo(dx-13,-r*.55);c.lineTo(dx,0);c.lineTo(dx-13,r*.55);c.stroke();
      }
      glow(c,len*(hit?1:u),0,46,color+"c8");c.restore();
    }
  }
  if(hit){
    c.globalCompositeOperation="lighter";
    glow(c,0,0,95*(1-u),color+"85");
    for(let i=0;i<12;i++){
      c.rotate(tau/12);c.fillStyle=i%2?color:"#ffffff";
      c.fillRect(18+u*(52+i%4*16),0,11*(1-u),2.5);
    }
  }
  c.restore();
}
