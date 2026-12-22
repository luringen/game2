import {makeCaptain} from "./captains.js";
export const riftPortrait=new Image();
riftPortrait.src="img/ghoststep-face.png";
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
const duration={a:.25,q:.35,e:.5,r:.65};
export function riftZone(c,z,mine,elapsed){
  const [,slot,x,y,r,left,a]=z,key=slot.slice(-1),u=Math.max(0,Math.min(1,1-(left-elapsed)/duration[key]));
  const arc=key==="a"?Math.PI*.38:Math.PI;
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.arc(0,0,r,-arc,arc);if(key==="a")c.lineTo(0,0);c.closePath();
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
export function fissure(c,x,y,r,angle,key,age){
  const u=Math.min(1,age/.41),arc=key==="a"?Math.PI*.38:Math.PI;
  const front=key==="s",size=front?36:r*(1-(1-u)**3);
  c.save();c.translate(x,y);c.rotate(angle);
  if(front)c.translate(-size,0);
  c.globalAlpha*=1-u*u;
  c.globalCompositeOperation="lighter";
  for(const [color,width] of [["#ee093857",14],["#ff3837aa",6],["#ffddaa",1.7]]){
    const sweep=front?.7:arc;
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    c.arc(0,0,size,-sweep,sweep);c.stroke();
  }
  if(!front){
    for(let i=0;i<13;i++){
      const p=arc*(2*i/13-1);
      c.save();c.rotate(p);c.beginPath();c.moveTo(size*.27,0);
      for(let j=2;j<=6;j++)c.lineTo(size*j/6,Math.sin(j*17+i)*size*.052);
      c.strokeStyle="#ff6342b5";c.lineWidth=2;c.stroke();
      c.fillStyle="#ffcc84";c.fillRect(size,-2,3,4);c.restore();
    }
  }
  c.restore();
}
