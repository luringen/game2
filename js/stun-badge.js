import {cooldownSweep} from "./hud-paint.js";

// The snapshot carries seconds left, including on practice targets.
// Only the sweep needs the length observed on entry or a fresh application.
const clocks=new WeakMap();
export function stunLeft(f,t,seconds=f.stun,at=f.heroAt){
  if(!(seconds>0)||f.hp<=0)return 0;
  return Math.max(0,seconds-Math.max(0,t-(at??t)));
}

export const stunSize=(base=34)=>base*1.2;
let spiral;
export async function loadStunBadge(){
  const image=new Image();
  image.src="img/hud/stun-spiral.png";
  await image.decode();
  // Filter the painted sprite once ahead of the first stun.
  const tile=document.createElement("canvas");
  tile.width=tile.height=96;
  const pen=tile.getContext("2d");
  pen.imageSmoothingQuality="high";
  pen.drawImage(image,0,0,96,96);
  spiral=tile;
}

// Draw separately from the cached nameplate so the dial can move every frame.
export function stunBadge(c,f,t,left,x,y,baseSize){
  if(!left)return;
  const size=stunSize(baseSize);
  let clock=clocks.get(f);
  if(!clock||t<clock.start||t>=clock.end||left>clock.end-t+.09){
    clock={start:t,duration:left,end:t+left};
    clocks.set(f,clock);
  }
  clock.end=t+left;
  c.save();
  c.translate(x+size/2,y);c.scale(size/34,size/34);
  c.beginPath();c.roundRect(-17,-17,34,34,5.5);
  c.strokeStyle="#050711";c.lineWidth=1.8;c.stroke();
  c.clip();
  if(spiral){
    c.imageSmoothingEnabled=true;
    c.drawImage(spiral,-17,-17,34,34);
  }else{
    c.fillStyle="#043241";c.fill();
    c.strokeStyle="#86ffff";c.lineWidth=2.8;
    c.beginPath();c.arc(-2,3,8,0,Math.PI*1.8);c.stroke();
  }
  c.save();
  c.beginPath();c.roundRect(-15.6,-15.6,31.2,31.2,4.5);c.clip();
  cooldownSweep(c,23,left/clock.duration,"#03061566");
  c.restore();
  c.fillStyle="#05050cf5";c.beginPath();c.roundRect(-4,-17,21,13,4);c.fill();
  c.lineWidth=.75;c.strokeStyle="#eac276";c.stroke();
  c.fillStyle="#fff";c.textAlign="center";c.textBaseline="middle";
  c.font="bold 12px Arial,sans-serif";
  c.fillText((Math.max(1,Math.ceil(left*10-1e-6))/10).toFixed(1),6.5,-10,18.5);
  c.restore();
}
