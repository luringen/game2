import {makeCaptain} from "./captains.js";
export const riftPortrait=new Image();
riftPortrait.src="img/ghoststep-face.png";
export const corsairPortrait=new Image();
corsairPortrait.src="img/corsair-face.png";
let corsair;
export function drawCorsair(c,f,t,flash){
  if(!corsair)corsair=makeCaptain("corsair",{}).then(fn=>{corsair=fn}).catch(console.warn);
  if(typeof corsair==="function")return corsair(c,f,t,null,flash);
  if(corsairPortrait.naturalWidth)c.drawImage(corsairPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
export const emberPortrait=new Image();
emberPortrait.src="img/ember-face.png";
let ember;
makeCaptain("ember",{}).then(fn=>{ember=fn}).catch(console.warn);
export function drawEmber(c,f,t,flash){
  if(ember)return ember(c,f,t,null,flash);
  if(emberPortrait.naturalWidth)c.drawImage(emberPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
export const wickPortrait=new Image();
wickPortrait.src="img/wick-face.png";
let wick;
makeCaptain("wick",{}).then(fn=>{wick=fn}).catch(console.warn);
export function drawWick(c,f,t,flash){
  if(wick)return wick(c,f,t,null,flash);
  if(wickPortrait.naturalWidth)c.drawImage(wickPortrait,-36,-48,72,72);
  return {x:0,y:0};
}
let render;
export function drawRift(c,f,t,flash){
  if(render)return render(c,f,t,null,flash);
  if(riftPortrait.naturalWidth)c.drawImage(riftPortrait,-33,-48,85,85);
  return {x:0,y:0};
}
export const riftReady=makeCaptain("ghoststep",{}).then(fn=>{render=fn}).catch(console.warn);

// Match the server's radii and warning clocks in world units.
const duration={q:.35,e:.5,r:.65};
export function riftZone(c,z,mine,elapsed){
  const [,slot,x,y,r,left,a]=z,key=slot.slice(-1),u=Math.max(0,Math.min(1,1-(left-elapsed)/duration[key]));
  const arc=Math.PI;
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.arc(0,0,r,-arc,arc);c.closePath();
  c.fillStyle=mine?"#e0345329":"#ff513126";c.fill();
  c.strokeStyle=mine?"#ffd393":"#ff7452";c.lineWidth=2;c.stroke();
  if(key==="r"){
    c.beginPath();c.arc(0,0,140,0,Math.PI*2);c.setLineDash([12,8]);c.stroke();c.setLineDash([]);
  }
  c.lineWidth=4;c.beginPath();c.arc(0,0,r-4,-arc,arc*(2*u-1));c.stroke();
  for(let i=0;i<8;i++){
    const p=(i+.5)*arc/4-arc,d=r*(1-.76*u);
    c.save();c.rotate(p);c.beginPath();c.moveTo(d+6,-4);c.lineTo(d,0);c.lineTo(d+6,4);
    c.lineWidth=1.6;c.stroke();c.restore();
  }
  c.restore();
}
// A forged, split-edged crescent. The wing tips track the server hit radius.
export function shockBlade(c,x,y,angle,r,t){
  c.save();
  c.translate(x,y);c.rotate(angle);c.scale(r/28,r/28);
  const trail=c.createLinearGradient(-68,0,17,0);
  trail.addColorStop(0,"#b8003000");trail.addColorStop(.72,"#f6253899");trail.addColorStop(1,"#ffbc63");
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    c.fillStyle=trail;c.beginPath();c.moveTo(15,0);
    c.quadraticCurveTo(8,21,-24,28);c.lineTo(-64,23);c.lineTo(-17,16);
    c.lineTo(-75,4);c.lineTo(-16,0);c.fill();
    c.beginPath();c.moveTo(20,0);c.quadraticCurveTo(11,22,-24,28);
    c.lineTo(-8,15);c.lineTo(-16,14);c.quadraticCurveTo(-3,12,2,0);
    c.fillStyle="#85233e";c.fill();
    c.lineWidth=2;c.strokeStyle="#ff4b3b";c.stroke();
    c.beginPath();c.moveTo(20,0);c.quadraticCurveTo(11,22,-24,28);
    c.quadraticCurveTo(3,18,11,0);c.fillStyle="#ffe4a9";c.fill();
    c.strokeStyle="#fff6de";c.lineWidth=1.1;c.stroke();
    c.globalCompositeOperation="lighter";
    for(let i=0;i<4;i++){
      const u=(i*.25+t*3)%1;
      c.fillStyle="#ff6a2c";c.fillRect(-14-42*u,4+i*6+Math.sin(7*u+i)*2,7*(1-u),1.6);
    }
    c.restore();
  }
  c.beginPath();c.moveTo(13,0);c.lineTo(0,-8);c.lineTo(-12,0);c.lineTo(0,8);c.closePath();
  c.fillStyle="#ff3532";c.fill();c.strokeStyle="#ffd78d";c.lineWidth=2;c.stroke();
  c.fillStyle="#fff";c.fillRect(-2,-2,5,4);c.restore();
}

export function fissure(c,x,y,r,angle,age){
  const u=Math.min(1,age/.41),arc=Math.PI;
  const size=r*(1-(1-u)**3);
  c.save();c.translate(x,y);c.rotate(angle);
  c.globalAlpha*=1-u*u;
  c.globalCompositeOperation="lighter";
  for(const [color,width] of [["#ee093857",14],["#ff3837aa",6],["#ffddaa",1.7]]){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    c.arc(0,0,size,-arc,arc);c.stroke();
  }
  for(let i=0;i<13;i++){
    const p=arc*(2*i/13-1);
    c.save();c.rotate(p);c.beginPath();c.moveTo(size*.27,0);
    for(let j=2;j<=6;j++)c.lineTo(size*j/6,Math.sin(j*17+i)*size*.052);
    c.strokeStyle="#ff6342b5";c.lineWidth=2;c.stroke();
    c.fillStyle="#ffcc84";c.fillRect(size,-2,3,4);c.restore();
  }
  c.restore();
}
