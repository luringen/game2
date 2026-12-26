import {paint} from "./harbor-sprites.js";

const {sin,cos,PI}=Math,tau=2*PI;
const color=["#13efec","#c353ff"];
const hot=["#a3fffa","#f3cfff"];

export function altar(c,x,y,variant,pool,paintArch=true){
  pool(c,x,y+5,73,41,"#050919ed");
  if(paintArch){
    paint(c,"cursed-isle",6,x,y-8,78,79);
    c.save();
    if(variant)c.filter="hue-rotate(95deg) saturate(.72)";
    paint(c,"grove",8,x,y+34,108,77);
    c.restore();
  }
  c.save();c.translate(x,y-5.5);c.scale(.79,.49);
  const stone=c.createRadialGradient(0,0,1,0,0,36);
  stone.addColorStop(0,variant?"#42236c":"#085356");
  stone.addColorStop(.85,variant?"#180f39":"#052e34");
  stone.addColorStop(1,"#141922");
  c.fillStyle=stone;c.strokeStyle="#151929";c.lineWidth=2;
  c.beginPath();c.arc(0,0,35,0,tau);c.fill();c.stroke();
  c.strokeStyle="#ae9261";c.lineWidth=.63;
  for(const r of [33.7,36.4]){
    c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
  }
  for(let n=0;n<24;n++){
    c.rotate(tau/24);
    c.fillStyle=n%3?"#c7c1af":"#ffdeb0";
    c.beginPath();c.moveTo(0,34);c.lineTo(1,35);c.lineTo(0,n%3?36:37.5);c.lineTo(-1,35);c.fill();
  }
  c.restore();
}

// Stroke each filament from a dim tail to a bright moving tip. Preserve
// the two portal signs, a stationary triangle and a double spiral.
export function current(c,x,y,variant,t,pool,detail){
  const tone=color[variant],tip=hot[variant],pulse=sin(2.2*t+x);
  c.save();
  c.globalCompositeOperation="lighter";
  pool(c,x,y-4,86+pulse*5,50,tone+"36");
  pool(c,x,y+18,51,26,tone+"27");
  c.save();
  c.translate(x,y-35);c.scale(1,1.15);
  pool(c,0,0,31+pulse,35,tone+"77");
  c.lineCap="round";
  for(let i=0;i<2;i++){
    const p=new Path2D();
    for(let j=0;j<=46;j++){
      const f=j/46,a=i*PI+f*5.7-t*1.6;
      const r=1+(17+pulse)*f;
      p.lineTo(r*cos(a),r*sin(a));
    }
    c.lineWidth=4;c.strokeStyle=tone+"42";c.stroke(p);
    c.lineWidth=1.1;c.strokeStyle=tip+"b0";c.stroke(p);
  }
  c.restore();
  c.translate(x,y-5.5);c.scale(.79,.49);
  pool(c,0,0,36,36,tone+"64");
  if(!variant){
    c.lineJoin="round";
    c.beginPath();c.moveTo(0,-24);c.lineTo(23,14);c.lineTo(-23,14);c.closePath();
    for(const [w,col] of [[9,tone+"24"],[4,tone+"70"],[1.65,tip]]){
      c.strokeStyle=col;c.lineWidth=w;c.stroke();
    }
    pool(c,0,3,13,13,tone+"72");
  }
  c.lineCap="round";
  const arms=variant?2:3;
  for(let i=0;i<arms;i++){
    const a=t*.98+i*tau/arms;
    for(let k=0;k<2;k++){
      const path=new Path2D();
      for(let j=0;j<=54;j++){
        const f=j/54,theta=a+(variant?5.8:1.55)*f;
        const r=(variant?3+24*f:29+1.6*sin(f*PI))+k*2.7*sin(PI*f+t);
        path.lineTo(r*cos(theta),r*sin(theta));
      }
      const thickness=k ? .51 : variant ? 2.45 : 1.1;
      c.strokeStyle=tone+"46";c.lineWidth=thickness*3.4;c.stroke(path);
      c.strokeStyle=k?tone+"a7":tip;c.lineWidth=thickness;c.stroke(path);
    }
  }
  for(let n=0;n<(detail>1?21:8);n++){
    const f=(t*.32+n*.618)%1,a=n*13.9-t*.79;
    const u=(27+f*6)*cos(a),v=(27+f*6)*sin(a)-f*53;
    c.globalAlpha=sin(f*PI);
    if(!(n%3))pool(c,u,v,3,5,tone+"a6");
    c.fillStyle=tip;c.beginPath();c.ellipse(u,v,.58,1.12,0,0,tau);c.fill();
  }
  c.restore();
}
