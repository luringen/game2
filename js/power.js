import { glow, wash } from "./scenery.js";

export const KNIFE_CD = 1;
export const WALL_TIME=3, WALL_CD=6;
export const CHASE_HOOK_CD = .95;
export const POWER_WAIT = 7;
export const unlocks = {3:"shell", 8:"ak", 12:"arc", 15:"sniper"};
export const rewards = [
  "", "Pistol", "Faster pistol", "Shotgun", "+15 armor",
  "Faster dash", "Faster reload", "+8 HP per crystal", "Pulse Laser",
  "+8 armor per frag", "Phantom Blade", "+20 % speed", "Arc Cannon",
  "Hook every 5 seconds", "Faster Pulse", "Thunderpiercer",
];

const ink = "#211c3e";
const tau = Math.PI*2;
function facet(c, color, points) {
  c.beginPath();
  for (const [x,y] of points) c.lineTo(x,y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

export function drawCrystal(c,item,t,level,gem) {
  const drop = item.kind === "drop";
  const hot = level === 9 || level === 14;
  const rim = drop ? "#ff85dd" : hot ? "#ffce46" : "#62fff2";
  const mid = drop ? "#c244ed" : hot ? "#ff7d21" : "#00b9dd";
  c.save();
  c.translate(item.x,item.y);
  if (level >= 15) c.globalAlpha = .45;
  c.beginPath();
  c.ellipse(0,12,24,9,0,0,tau);
  c.fillStyle = "#191432ac";
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = rim;
  c.stroke();
  c.translate(0,-6+Math.sin(t*3+item.x)*4);
  glow(c,0,0,48,rim+"a0");
  c.save();
  if(gem){
    const spin=t*2.35+item.x;
    c.rotate(.11*Math.sin(spin));
    c.scale(.55+.45*Math.abs(Math.cos(spin)),1);
    c.drawImage(gem,-21,-27,42,51);
    c.globalCompositeOperation="lighter";
    glow(c,9*Math.sin(spin),-6,9,"#aaffff99");
  }else{
    c.scale(.93+.07*Math.cos(t*4),1);
    facet(c,ink,[[0,-26],[20,-6],[0,22],[-20,-6]]);
    facet(c,mid,[[0,-22],[17,-6],[0,18],[-17,-6]]);
    facet(c,rim,[[0,-22],[17,-6],[-17,-6]]);
    facet(c,"#ffffffce",[[-17,-6],[0,-22],[-8,-6],[0,18]]);
    facet(c,"#5b1d975e",[[17,-6],[8,-6],[0,18]]);
    facet(c,"#fff9cb",[[4,-16],[-6,0],[-1,-1],[-3,9],[7,-6],[2,-5]]);
  }
  c.restore();
  for (let i=0;i<3;i++) {
    const a=t*1.9+i*tau/3;
    const x=Math.cos(a)*25,y=Math.sin(a)*14-6;
    const r=1.6+.85*Math.sin(3*t+i);
    glow(c,x,y,6,rim+"a0");
    c.fillStyle="#e0ffff";
    c.fillRect(x-1,y-r,2,2*r);c.fillRect(x-r,y-1,2*r,2);
  }
  c.font="700 14px Fredoka,sans-serif";
  c.textAlign="center";
  c.lineWidth=4;
  c.strokeStyle=ink;
  c.fillStyle="#fffbe7";
  const label = item.training?"+"+(item.step||1)+" LV":item.xp?(drop?"+XP · "+Math.ceil(item.expires)+" s":"+XP"):level >= 15 ? "MAX" : drop ? "+1 LV · "+Math.ceil(item.expires)+" s" : rewards[level+1];
  c.strokeText(label,0,-31);
  c.fillText(label,0,-31);
  c.restore();
}

// Keep the radius and angular speed aligned with the server's tick_orbits.
export function drawOrbits(c,f,time,calm) {
  const count = f.level === 15 ? 3 : f.level>=6 ? 2 : 1;
  const radius = 122 - 70*Math.cos(time*2.4);
  c.save();
  c.translate(f.x,f.y);
  if (!calm) glow(c,0,0,54,count===3 ? "#ffbc3988" : "#ff632d5c");
  c.rotate(time*3.2);
  for(let i=0;i<count;i++) {
    c.rotate(tau/count);
    c.save();
    c.translate(radius,0);
    if (!calm) {
      glow(c,0,0,26,"#ff6a1cb0");
      c.fillStyle=wash(c,-29,1,"#ffbc3100","#ff412eb0","#ffc929");
      c.beginPath();
      c.moveTo(-7,1);
      c.quadraticCurveTo(-6,-13,-10,-30);
      c.quadraticCurveTo(6,-16,8,1);
      c.fill();
    }
    for (const [r,color] of [[9,"#a12a2a"],[7,"#ff7925"],[5,"#ffde47"],[3,"#fffde0"]]) {
      c.fillStyle=color;
      c.beginPath();
      c.arc(0,0,r,0,tau);
      c.fill();
    }
    c.restore();
  }
  c.restore();
}

export function levelBar(c,x,y,level) {
  c.save();
  c.translate(x,y);
  c.fillStyle="#191b38ef";
  c.beginPath();
  c.roundRect(0,0,250,39,11);
  c.fill();
  c.font="700 14px Fredoka,sans-serif";
  c.textAlign="left";
  c.textBaseline="alphabetic";
  c.fillStyle=level>=10 ? "#ffd054" : "#69ffeb";
  c.fillText("LV "+level+" / 15",11,17);
  c.fillStyle="#fff5ce";
  c.fillText(level===15 ? "MAX · Triple crown fire" : "Next · "+rewards[level+1],87,17,154);
  for(let i=1;i<=15;i++) {
    c.fillStyle=i>level ? "#464462" : i>=10 ? "#ffbe39" : "#47e4cd";
    c.fillRect(11+(i-1)*15.3,25,13,6);
  }
  c.restore();
}
