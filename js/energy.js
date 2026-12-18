import {glow} from "./scenery.js";

function bolt(c,x,y,tx,ty,seed){
  const n=Math.max(4,Math.ceil(Math.hypot(tx-x,ty-y)/10));
  c.beginPath();c.moveTo(x,y);
  for(let i=1;i<n;i++){
    const a=seed*80+i*47;
    c.lineTo(x+(tx-x)*i/n+5*Math.sin(a),y+(ty-y)*i/n+7*Math.cos(a*1.41));
  }
  c.lineTo(tx,ty);
  for(const [width,color] of [[8,"#3653fb99"],[4,"#19dfff"],[1.7,"#edffff"]]){
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
}

export function drawEnergy(c,b){
  c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx));
  c.lineJoin="round";
  if(b.weapon==="arc"){
    glow(c,0,0,34,"#28cbffdd");
    bolt(c,-53,0,0,0,b.life);
    c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.fillStyle="#efffff";c.fill();
    c.strokeStyle="#39eeff";c.lineWidth=3;c.stroke();
  }else{
    c.globalAlpha=Math.min(1,b.life*9);
    c.shadowBlur=14;c.shadowColor="#bc32ff";
    c.beginPath();c.moveTo(-26,-34);c.quadraticCurveTo(46,0,-26,34);
    c.quadraticCurveTo(11,0,-26,-34);
    c.fillStyle="#110320";c.fill();
    c.lineWidth=5;c.strokeStyle="#902bff";c.stroke();
    c.lineWidth=1.6;c.strokeStyle="#ffd6ff";c.stroke();
  }
  c.restore();
}

export function drawJumps(c,jumps,time){
  c.save();
  const live=jumps.filter(j=>time-j.start<.24);
  for(const j of live){
    c.globalAlpha=1-(time-j.start)/.24;
    bolt(c,j.x,j.y,j.tx,j.ty,time);
  }
  c.restore();
  return live;
}

export function drawAnchors(c,points,time){
  c.save();c.lineWidth=3;c.lineCap="round";
  for(const {x,y} of points){
    glow(c,x,y,52+5*Math.sin(time*3+x),"#26dfff88");
    c.beginPath();c.arc(x,y,15,0,Math.PI*2);
    c.fillStyle="#0a2141";c.fill();c.strokeStyle="#42ddee";c.stroke();
    c.beginPath();c.arc(x,y-6,3,0,Math.PI*2);c.moveTo(x,y-3);c.lineTo(x,y+8);
    c.moveTo(x-8,y+1);c.quadraticCurveTo(x,y+14,x+8,y+1);
    c.strokeStyle="#e1ffff";c.stroke();
  }
  c.restore();
}
