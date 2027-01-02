import {glow} from "./scenery.js";
const tau=Math.PI*2;
function stroke(c,path,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke(path);
}
function ring(c,r,color,width,start=0,end=tau){
  const path=new Path2D();path.arc(0,0,r,start,end);stroke(c,path,color,width);
}
const star=new Path2D();
for(let i=0;i<4;i++){
  const a=i*Math.PI/2,x=Math.cos(a),y=Math.sin(a);
  star.lineTo(x*15-y*3,y*15+x*3);
  star.lineTo(x*4-y*5,y*4+x*5);
}
star.closePath();
export function shuriken(c,t,scale=1){
  c.save();c.scale(scale,scale);c.rotate(t*19);
  glow(c,0,0,30,"#51ff16b0");
  c.fillStyle="#072f24";c.fill(star);
  stroke(c,star,"#50ff00",3.2);stroke(c,star,"#eeffad",1);
  ring(c,3,"#9aff37",2);c.restore();
}

const hook=new Path2D("M-21 -3 L9 -3 Q19 -4 17 -16 L12 -13 L15 -30 L29 -18 L23 -19 Q27 0 11 4 L-21 4Z");
export function soulChain(c,source,x,y,t,caught=false,p){
  if(!source)return;
  const dx=x-source.x,dy=y-source.y,len=Math.hypot(dx,dy);
  c.save();c.translate(source.x,source.y);c.rotate(Math.atan2(dy,dx));
  const beam=new Path2D();beam.moveTo(0,0);beam.lineTo(len,0);
  stroke(c,beam,(p?p[2]+"54":"#00ee8054"),12);stroke(c,beam,(p?p[0]:"#081b17"),6);
  const links=new Path2D();
  for(let j=7;j<len-8;j+=11){
    links.moveTo(j+7,0);links.ellipse(j,0,7,j%2?3.5:1.6,0,0,tau);
  }
  stroke(c,links,(p?p[1]:"#079d60"),3.3);
  stroke(c,links,(p?p[3]:"#81ffc1"),1.35);
  c.setLineDash([6,36]);c.lineDashOffset=(caught?1:-1)*t*174;
  stroke(c,beam,(p?p[3]:"#daffeb"),2);c.setLineDash([]);
  c.translate(len,0);glow(c,0,0,37,(p?p[2]+"b0":"#00ee78b0"));
  if(source.crescent){
    c.rotate(Math.PI*.5+(caught?.45:0));
    c.drawImage(source.crescent,-20,-20,40,40);
  }else{
    c.fillStyle=(p?p[1]:"#08bc6a");c.fill(hook);
    stroke(c,hook,(p?p[3]:"#ccffe8"),2);
  }
  c.restore();
  if(caught){
    c.save();c.translate(x,y);c.rotate(t*5);
    for(let i=0;i<3;i++){c.rotate(tau/3);ring(c,36,(p?p[2]:"#23ff94"),3,0,1.58)}
    c.restore();
  }
}

const flake=new Path2D();
for(let i=0;i<6;i++){
  const a=tau*i/6,x=Math.cos(a),y=Math.sin(a);
  flake.moveTo(0,0);flake.lineTo(13*x,13*y);
  for(const d of [-3,3]){
    flake.moveTo(9*x,9*y);flake.lineTo(6*x-y*d,6*y+x*d);
  }
}
function ice(c,r,t){
  const mist=c.createRadialGradient(0,0,0,0,0,r);
  mist.addColorStop(0,"#ceffff44");mist.addColorStop(.7,"#387bff69");mist.addColorStop(1,"#86fdffab");
  c.fillStyle=mist;c.fillRect(-r,-r,2*r,2*r);
  c.save();c.scale(4,4);c.rotate(-t*.38);stroke(c,flake,"#a7faffae",1);c.restore();
  for(let i=0;i<24;i++){
    c.rotate(tau/24);
    const h=14+13*Math.sin(i*31+t*3);
    c.fillStyle="#649aff";c.beginPath();c.moveTo(r-12,-6);c.lineTo(r-12-h,-2);c.lineTo(r-7,6);c.fill();
    c.fillStyle="#ddffff";c.lineTo(r-11,0);c.lineTo(r-12-h,-2);c.lineTo(r-12,-6);c.fill();
  }
  for(let i=0;i<55;i++){
    const u=((i*.618+t*1.03)%1)*2-1;
    const x=r*u,y=r*(Math.sin(i*73)*.92+.19*u);
    if(i%6===0){
      c.save();c.translate(x,y);c.rotate(i+t*2);stroke(c,flake,"#dcffff",1.6);c.restore();
    }else{
      c.strokeStyle=i%3?"#d5ffffcc":"#66edff";c.lineWidth=i%3+1;
      c.beginPath();c.moveTo(x,y);c.lineTo(x-3-i%13,y-1-i%4);c.stroke();
    }
  }
}

function vortex(c,r,t){
  const abyss=c.createRadialGradient(0,0,10,0,0,r);
  abyss.addColorStop(0,"#07021c");abyss.addColorStop(.35,"#390686dc");
  abyss.addColorStop(.73,"#5a16a976");abyss.addColorStop(1,"#b377ff24");
  c.fillStyle=abyss;c.fillRect(-r,-r,r*2,r*2);
  c.rotate(-t*3.1);
  for(let j=0;j<6;j++){
    c.rotate(tau/6);
    const stream=new Path2D();
    stream.moveTo(r,0);stream.bezierCurveTo(r*.62,r*.7,-r*.45,r*.36,-15,-14);
    stream.bezierCurveTo(-r*.36,r*.29,r*.54,r*.52,r,0);
    c.fillStyle=j%2?"#b552ff9e":"#657bffac";c.fill(stream);
    stroke(c,stream,j%2?"#ffafff9b":"#82eaff9b",1.4);
  }
  for(let j=0;j<38;j++){
    const u=1-((j*.618+t*.92)%1),a=j*2.4+u*2.8;
    c.fillStyle=j%2?"#ffbbff":"#80eeff";
    c.fillRect(Math.cos(a)*u*r,Math.sin(a)*u*r,3,3);
  }
  glow(c,0,0,69,"#dc44ffbd");ring(c,25,"#b469ff",9);ring(c,23,"#ffe5ff",2);
  c.beginPath();c.arc(0,0,21,0,tau);c.fillStyle="#0a031f";c.fill();
}

export function field(c,x,y,r,left,frozen,friendly,t){
  c.save();c.translate(x,y);
  c.globalAlpha*=Math.min(1,Math.max(0,left)*6);
  c.save();c.beginPath();c.arc(0,0,r,0,tau);c.clip();
  if(frozen)ice(c,r,t);else vortex(c,r,t);
  c.restore();
  ring(c,r,"#101039",4);
  ring(c,r,friendly?"#7affd9":"#ff8b67",2);
  ring(c,r-5,frozen?"#e6ffff":"#ecbcff",3,-Math.PI/2,-Math.PI/2+tau*left/(frozen?4:2));
  c.restore();
}
