import {legendary} from "./legendary.js";
import {combat} from "./combat-rules.js";

const clamp=n=>Math.min(1,Math.max(0,n));
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,"transparent");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

let stock,barrel;

export function spectralPistols(c,f,time,calm){
  const {duration,volleys,spacing}=combat.shade;
  const age=duration-f.hero.shade+Math.max(0,time-f.heroAt);
  const a=f.hero.shadeAim??f.visualAim,cos=Math.cos(a),sin=Math.sin(a);
  const reveal=clamp(Math.min(age,duration-age)/.17);
  let recoil=0;
  for(const fire of volleys)if(age>=fire)recoil=clamp(1-(age-fire)/.15);
  stock??=new Path2D("M-24 -6 L-8 -5 Q-11 -17 -16 -12 L-12 -19 Q-4 -17 -3 -7 L19 -5 L21 1 L-3 4 Q-16 5 -19 20 L-28 17 Q-28 9 -20 2Z");
  barrel??=new Path2D("M-13 -8 L21 -8 L25 -11 L28 -11 L28 1 L24 1 L21 -2 L-13 -2Z");
  for(let i=-1;i<=1;i++){
    const side=i*spacing*reveal,front=66-(i?12:0)-recoil*13;
    c.save();c.globalAlpha*=reveal;
    c.translate(f.x+front*cos-side*sin,f.y+front*sin+side*cos-54-(calm?0:Math.sin(time*7+i)*3));
    c.rotate(a-recoil*.15*Math.sign(cos));c.scale(reveal,cos<0?-1:1);
    glow(c,0,0,49,"#873cefba");
    c.lineJoin="round";c.lineWidth=3.5;c.strokeStyle="#ac92ff";c.stroke(stock);c.stroke(barrel);
    c.fillStyle="#251128";c.fill(stock);c.lineWidth=1.3;c.strokeStyle="#e1ad62";c.stroke(stock);
    const metal=c.createLinearGradient(0,-10,0,1);
    metal.addColorStop(0,"#dffefa");metal.addColorStop(.4,"#604a91");metal.addColorStop(1,"#130c24");
    c.fillStyle=metal;c.fill(barrel);c.stroke(barrel);
    c.beginPath();c.arc(-6,4,5,0,Math.PI);c.stroke();
    c.fillStyle="#ffc96b";c.fillRect(-2,-9,3,9);c.fillRect(18,-9,3,8);
    c.fillStyle="#79ffec";c.beginPath();c.arc(-15,-2,3.8,0,Math.PI*2);c.fill();
    if(recoil>0){
      c.globalCompositeOperation="lighter";
      glow(c,29,-5,32*recoil,"#c997ff");c.fillStyle="#f5e0ff";
      c.beginPath();c.moveTo(28,-9);c.lineTo(28+43*recoil,-5);c.lineTo(28,0);c.fill();
    }
    c.restore();
  }
}

// Flame follows the authoritative steering and clipped length, including
// the charge guide. Use the same additive pass on low and high detail.
export function infernoBeam(c,f,time,age,calm){
  const length=f.hero.beamLength,p=legendary(f.skin)?.palette;
  if(!length)return;
  c.save();c.translate(f.x,f.y-42);c.rotate(f.hero.beamAim);
  const t=calm?0:time;
  c.globalCompositeOperation="lighter";
  if(age<0){
    c.strokeStyle=(p?p[2]+"aa":"#ff8731aa");c.lineWidth=2;c.setLineDash([12,9]);
    c.beginPath();c.moveTo(0,0);c.lineTo(length,0);c.stroke();
    glow(c,22,0,18+50*clamp(1+age/.4),(p?p[2]+"aa":"#ff621baa"));
    c.restore();return;
  }
  const fire=c.createLinearGradient(0,-47,0,47);
  for(const [k,col] of [[0,(p?p[1]+"00":"#ef190000")],[.28,(p?p[1]+"55":"#f5360055")],[.46,(p?p[2]+"cb":"#ff8000cb")],[.5,(p?p[3]:"#ffd773")],[.54,(p?p[2]+"cb":"#ff8000cb")],[.72,(p?p[1]+"55":"#f5360055")],[1,(p?p[1]+"00":"#ef190000")]])fire.addColorStop(k,col);
  c.fillStyle=fire;c.fillRect(0,-47,length,94);
  c.lineCap="round";
  for(let j=0;j<7;j++){
    c.strokeStyle=j<2?(p?p[3]+"99":"#fff1aa99"):j<4?(p?p[2]+"88":"#ff8b1288"):(p?p[1]+"78":"#ff280078");
    c.lineWidth=3+j;c.beginPath();c.moveTo(0,0);
    for(let d=0;d<length+16;d+=16){
      const x=Math.min(length,d),u=x*.026-t*24+j*2;
      c.lineTo(x,(2+j*3)*Math.sin(u)*(1+.5*Math.cos(u*2.7+j))*Math.min(1,x/60));
    }
    c.stroke();
  }
  for(let i=0;i<42;i++){
    const u=(i*.618+t*1.75)%1,x=u*length,y=Math.sin(i*21+u*5)*(14+38*u);
    c.fillStyle=i%2?(p?p[2]:"#ff9335"):(p?p[3]:"#ffdc76");c.fillRect(x,y,3+6*u,2);
  }
  glow(c,16,0,50,(p?p[2]:"#ff641c"));glow(c,length,0,62,(p?p[2]:"#ff5522"));
  c.restore();
}
