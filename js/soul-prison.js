// The footprint is the server's hexagon. Project only the top rim upwards.
// All six panes are painted below actors, so names and silhouettes stay clear.
const tau=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
let chain;

function chainStrip(){
  if(chain)return chain;
  // Alternate broad links with links seen edge-on. Bake the bevels once.
  chain=document.createElement("canvas");
  chain.width=1080;chain.height=64;
  const c=chain.getContext("2d");
  c.scale(2,2);
  const metal=c.createLinearGradient(0,7,0,25);
  for(const [at,tint] of [[0,"#de123e"],[.28,"#ffb5bb"],[.52,"#a00a2f"],[.8,"#ff325b"],[1,"#680b29"]])
    metal.addColorStop(at,tint);
  c.lineCap="round";
  for(let i=0;i<14;i++){
    const x=10+i*40;
    c.beginPath();c.roundRect(x-14,10,28,12,6);
    c.strokeStyle="#300719";c.lineWidth=5;c.stroke();
    c.strokeStyle=metal;c.lineWidth=3.3;c.stroke();
    c.beginPath();c.moveTo(x-8,9.5);c.lineTo(x-3,9.5);
    c.strokeStyle="#ffdade";c.lineWidth=1;c.stroke();
    if(i===13)break;
    c.beginPath();c.moveTo(x+7,16);c.lineTo(x+33,16);
    c.strokeStyle="#49091b";c.lineWidth=5;c.stroke();
    c.strokeStyle="#cb1538";c.lineWidth=3;c.stroke();
    c.strokeStyle="#ff8e9d";c.lineWidth=.85;c.stroke();
  }
  return chain;
}

function flare(c,x,y,size,opacity){
  c.save();c.translate(x,y);c.scale(size,size);
  c.globalAlpha*=opacity;
  const g=c.createRadialGradient(0,0,0,0,0,36);
  g.addColorStop(0,"#ffdbdf");g.addColorStop(.15,"#ff1745ac");
  g.addColorStop(.43,"#f2003948");g.addColorStop(1,"#b2032b00");
  c.fillStyle=g;c.fillRect(-36,-36,72,72);
  c.fillStyle="#ffdee3";
  c.beginPath();c.moveTo(0,-16);
  for(let j=0;j<4;j++){c.quadraticCurveTo(1,-1,16,0);c.rotate(tau/4)}
  c.fill();c.restore();
}

function pane(c,x,y,dx,dy,height,phase,calm){
  // Local x runs along the wall, y goes up the posts.
  c.save();c.transform(dx/360,dy/360,0,height/84,x,y);
  const glass=c.createLinearGradient(0,-84,0,0);
  glass.addColorStop(0,"#ff003d61");glass.addColorStop(.12,"#af062828");
  glass.addColorStop(.45,"#6500203c");glass.addColorStop(.8,"#c00c3429");
  glass.addColorStop(1,"#da103b55");
  c.fillStyle=glass;c.fillRect(0,-84,360,84);
  const alpha=c.globalAlpha;
  c.globalCompositeOperation="lighter";
  // Soft ribbons wind across the glass at different depths.
  for(let i=0;i<(calm?2:5);i++){
    const n=phase*(i%2?1:-1)+i*4.85;
    c.beginPath();
    for(const side of [1,-1])for(let j=0;j<=32;j++){
      const u=side===1?j/32:1-j/32,w=Math.sin(Math.PI*u);
      const v=-43+w*(23*Math.sin(7*u+n)+12*Math.cos(12*u-n*.73));
      const d=(1.1+4*Math.sin(n+u*5)**2)*w;
      c.lineTo(u*360,v+side*d);
    }
    c.fillStyle=i%2?"#ff224113":"#c6093921";c.fill();
  }
  c.globalCompositeOperation="source-over";c.globalAlpha=alpha*.69;
  c.drawImage(chainStrip(),0,-53+1.4*Math.sin(phase),360,22);
  c.globalCompositeOperation="lighter";c.globalAlpha=alpha;
  const sheen=c.createLinearGradient(0,0,360,0);
  const glint=.5+.36*Math.sin(phase);
  sheen.addColorStop(0,"#f4164200");sheen.addColorStop(glint,"#ffb1b8a8");sheen.addColorStop(1,"#f4164200");
  c.fillStyle=sheen;c.fillRect(0,-42+1.4*Math.sin(phase),360,1.3);
  c.restore();
}

export function soulPrison(c,z,enemy,elapsed,t,calm){
  const [,,x,y,r,left,h,duration]=z;
  const remaining=Math.max(0,left-elapsed),age=duration-remaining;
  const rise=ease(age/.24),fade=ease(remaining/.27);
  const height=84*(.06+.94*rise)*(.25+.75*fade);
  const corners=[[-r,0],[-r/2,-h],[r/2,-h],[r,0],[r/2,h],[-r/2,h]];
  c.save();c.translate(x,y);
  c.globalAlpha*=.25+.75*fade;
  c.lineJoin="round";
  const alpha=c.globalAlpha;
  c.beginPath();
  for(const [u,v] of corners)c.lineTo(u,v);
  c.closePath();
  c.fillStyle=enemy?"#ca0f380e":"#91012a10";c.fill();
  c.strokeStyle=enemy?"#ff986e":"#fc2045";c.lineWidth=enemy?2.7:1.55;c.stroke();
  c.globalCompositeOperation="lighter";
  c.strokeStyle="#ff003c26";c.lineWidth=10;c.stroke();
  for(let i=0;i<6;i++){
    const [u,v]=corners[i],[endX,endY]=corners[(i+1)%6],dx=endX-u,dy=endY-v;
    pane(c,u,v,dx,dy,height,t*1.72+i*3,calm);
    c.beginPath();c.moveTo(u,v);c.lineTo(u,v-height);c.lineTo(endX,endY-height);
    for(const [col,width] of [["#eb023e14",17],["#ff06382a",6],["#ff5070ac",1.65]]){
      c.strokeStyle=col;c.lineWidth=width;c.stroke();
    }
    flare(c,u,v-height,1+.11*Math.cos(4*t+i),.97);
    flare(c,u,v,.53,.66);
    if(calm)continue;
    for(let j=0;j<9;j++){
      const phase=t*.54+i*.38+j*.618;
      const a=phase%1,b=Math.sin(phase*7+i)*8;
      const w=j<3?.01:((j*.38+i*.79+t*.045)%1);
      const px=u+dx*w+b,py=v+dy*w-a*(height+28);
      c.globalAlpha=alpha*Math.sin(Math.PI*a)*.78;
      c.fillStyle="#ff5879";c.fillRect(px,py,1.5,2.4);
      if(j===0)flare(c,px,py,.37,.56);
    }
    c.globalAlpha=alpha;
  }
  // One thin travelling line traces the remaining duration at floor level.
  c.lineWidth=1.6;c.strokeStyle=enemy?"#ffab60":"#ff8a9e";
  c.beginPath();
  for(let j=0;j<6;j++){
    const n=clamp(remaining/duration*6-j);
    if(!n)break;
    const [u,v]=corners[j],[a,b]=corners[(j+1)%6];
    c.moveTo(u*.976,v*.976);c.lineTo((u+n*(a-u))*.976,(v+n*(b-v))*.976);
  }
  c.stroke();c.restore();
}

export function brokenChain(c,x,y,age){
  const u=clamp(age/.41);
  if(u>=1)return;
  c.save();c.translate(x,y);c.globalCompositeOperation="lighter";c.globalAlpha*=1-u;
  flare(c,0,-20,2-u,1-u);
  for(let i=0;i<8;i++){
    const a=2.4*i,r=(36+i*4)*Math.sqrt(u);
    c.save();c.translate(r*Math.cos(a),r*Math.sin(a)-20-29*Math.sin(Math.PI*u));
    c.rotate(a+u*(i%2?6:-6));
    c.drawImage(chainStrip(),0,0,59,64,-9,-10,18,20);
    c.restore();
  }
  c.restore();
}
