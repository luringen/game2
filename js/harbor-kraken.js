import {paint,packed} from "./harbor-sprites.js";

const tau=2*Math.PI;
const {sin,cos}=Math;
// In chart units, relative to the centre of the lake. Each contact describes
// a tentacle passing through the water, not an obstacle on the PvE map.
const wakes=[[119,78,21],[36,85,19],[149,23,14],[86,18,18]];
let body;
function mantle(){
  if(body)return body;
  const image=document.createElement("canvas");
  image.width=1536;image.height=1024;
  const c=image.getContext("2d");
  c.scale(1536/336,1024/224);c.translate(168,112);
  paint(c,"kraken",0,0,112,336,224);
  // Grade only the creature. Water takes over below the tips, while the
  // crown receives a warm key and the arms pick up reflected lagoon light.
  c.globalCompositeOperation="source-atop";
  const wet=c.createLinearGradient(0,-110,0,100);
  for(const [p,col] of [[0,"#32154122"],[.39,"#08133540"],[.65,"#03274244"],[1,"#008c949c"]]){
    wet.addColorStop(p,col);
  }
  c.fillStyle=wet;c.fillRect(-168,-112,336,224);
  c.globalCompositeOperation="destination-in";
  const depth=c.createLinearGradient(0,59,0,99);
  depth.addColorStop(0,"#000");depth.addColorStop(.35,"#000d");depth.addColorStop(.7,"#0003");depth.addColorStop(1,"#0000");
  c.fillStyle=depth;c.fillRect(-168,-112,336,224);
  c.globalCompositeOperation="destination-out";
  for(const sign of [-1,1]){
    for(const [x,y,w] of wakes){
      c.save();c.translate(x*sign,y+4);c.scale(w*1.52,w*.72);
      const falloff=c.createRadialGradient(0,0,.1,0,0,1);
      falloff.addColorStop(0,"#000d");falloff.addColorStop(1,"#0000");
      c.fillStyle=falloff;c.fillRect(-1,-1,2,2);c.restore();
    }
  }
  body=image;
  return body;
}

function breakers(c,x,y,width,t){
  c.save();c.translate(x,y);c.scale(width,width*.34);
  const white=new Path2D(),froth=new Path2D();
  for(let i=0;i<5;i++){
    const f=(t*.42+i*.2)%1,r=.56+f*1.1;
    c.beginPath();
    for(let n=0;n<=40;n++){
      const a=n*.081+sin(t+i)*.18;
      const d=r+.085*sin(t*2.7+a*8)+.052*cos(a*23-t);
      c.lineTo(cos(a)*d,sin(a)*d);
    }
    c.lineWidth=.014+.023*(1-f);
    c.strokeStyle="rgba(175,255,255,"+(.49*sin(Math.PI*f))+")";c.stroke();
  }
  for(let j=0;j<135;j++){
    const a=3.6*(j*.618%1)-.25;
    const f=(j*.357+t*(.23+.01*(j%12)))%1;
    const r=.49+f*.74+.15*sin(j*91+t*2);
    const u=cos(a)*r,v=sin(a)*r-.6*sin(f*Math.PI)*(j%7===0?2:.4);
    const d=(.017+.051*(j%5)/5)*sin(f*Math.PI);
    const p=j%3?froth:white;
    p.moveTo(u+d,v);p.ellipse(u,v,d,d*1.55,0,0,tau);
  }
  c.fillStyle="#62fff5ad";c.fill(froth);c.fillStyle="#e0ffffea";c.fill(white);
  c.restore();
}

export function lagoonKraken(c,s,t,pool){
  if(!packed())return;
  c.save();c.clip(s.banks);c.translate(...s.center);
  const bob=1.55*sin(t*1.36)+.53*sin(t*2.15);
  pool(c,0,13,181,114,"#03172efa");
  for(const sign of [-1,1]){
    for(const [x,y,w] of wakes){
      pool(c,x*sign,y+4,w*2.2,w,"#021125e6");
      pool(c,x*sign,y+6,w*1.56,w*.67,"#04e9cd95");
    }
  }
  c.drawImage(mantle(),-168,-112+bob,336,224);
  c.globalCompositeOperation="screen";
  for(const sign of [-1,1]){
    const x=sign*17.1,y=-17.5+bob;
    pool(c,x,y,12+2*sin(t*1.75),9,"#05fff654");
    pool(c,x,y,3,2,"#c3ffffb5");
    for(const [u,v,w] of wakes){
      const phase=t+sign+u*.36;
      pool(c,u*sign,v,w*1.23,w*.51,"#08dcc897");
      breakers(c,u*sign,v+.95*sin(phase),w,phase+8);
    }
  }
  c.restore();
}
