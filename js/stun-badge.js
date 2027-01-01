import {vertical,cooldownSweep} from "./hud-paint.js";

// The snapshot carries seconds left, including on practice targets.
// Only the sweep needs the length observed on entry or a fresh application.
const clocks=new WeakMap();
export function stunLeft(f,t,seconds=f.stun,at=f.heroAt){
  if(!(seconds>0)||f.hp<=0)return 0;
  return Math.max(0,seconds-Math.max(0,t-(at??t)));
}

const trim=vertical(["#fff1a7","#d99737","#805224","#edbc59"]);
const enamel=vertical(["#513372","#201731","#100e21"]);
function star(c,x,y,r){
  c.beginPath();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5-Math.PI/2,d=i%2?r*.46:r;
    c.lineTo(x+d*Math.cos(a),y+d*Math.sin(a));
  }
  c.closePath();c.fill();
}

// Draw separately from the cached nameplate so the dial can move every frame.
export function stunBadge(c,f,t,left,x,y,size=34){
  if(!left)return;
  let clock=clocks.get(f);
  if(!clock||t<clock.start||t>=clock.end||left>clock.end-t+.09){
    clock={start:t,duration:left,end:t+left};
    clocks.set(f,clock);
  }
  clock.end=t+left;
  c.save();
  c.translate(x+size/2,y);c.scale(size/34,size/34);
  c.beginPath();c.roundRect(-17,-17,34,34,7);
  c.fillStyle=trim(c,-17,34);c.fill();
  c.strokeStyle="#070611";c.lineWidth=1.8;c.stroke();
  c.beginPath();c.roundRect(-15,-15,30,30,5);c.clip();
  c.fillStyle=enamel(c,-15,30);c.fill();
  c.save();c.translate(-1,5);c.rotate(-.30);
  c.strokeStyle="#e59c35";c.lineWidth=2;
  c.beginPath();c.ellipse(0,0,12,4,0,.26,Math.PI*1.82);c.stroke();
  c.restore();
  c.fillStyle="#ffde55";star(c,-8,-3.3,6.6);star(c,9,3.8,5.1);
  c.fillStyle="#fff6ac";star(c,-2,9,4.7);
  cooldownSweep(c,24,left/clock.duration,"#03061566");
  c.fillStyle="#05050cf5";c.beginPath();c.roundRect(-6,-16,22,14.7,3);c.fill();
  c.fillStyle="#fff";c.textAlign="center";c.textBaseline="middle";
  c.font="bold 13px Arial,sans-serif";
  c.fillText((Math.max(1,Math.ceil(left*10-1e-6))/10).toFixed(1),4.6,-8,19.5);
  c.restore();
}
