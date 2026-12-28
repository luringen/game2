// Amora uses the storm kit's timings, volumes and live hand sockets.
const {sin,cos,PI}=Math,tau=PI*2;
const pearl="#fff9db",gold="#ffcb74",rose="#ff458d";
const clamp=x=>Math.max(0,Math.min(1,x));

function glow(c,x,y,r){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,"#fff8ceec");g.addColorStop(.22,"#ff6d9cd9");
  g.addColorStop(.54,"#fe19785c");g.addColorStop(1,"#e5156800");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function ribbon(c,w){
  for(const [color,k] of [["#98054179",2.3],["#ff207adb",1.24],["#ff92ab",.61],[pearl,.24]]){
    c.strokeStyle=color;c.lineWidth=w*k;c.stroke();
  }
}
function heart(c,x,y,r,a=0){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r);
  c.beginPath();c.moveTo(0,.95);
  for(const i of [-1,1]){
    if(i>0)c.moveTo(0,.95);
    c.bezierCurveTo(.29*i,.57,1.08*i,.17,.94*i,-.44);
    c.bezierCurveTo(.87*i,-.94,.27*i,-1.03,0,-.55);
  }
  const g=c.createLinearGradient(-.2,-1,.3,1);
  g.addColorStop(0,"#ffbfd2");g.addColorStop(.32,"#ff3276");g.addColorStop(1,"#94033a");
  c.fillStyle=g;c.fill();c.strokeStyle=gold;c.lineWidth=.11;c.stroke();
  c.beginPath();c.moveTo(-.72,-.34);c.lineTo(-.47,-.69);c.lineTo(0,-.36);
  c.lineTo(.55,-.66);c.lineTo(.76,-.28);c.lineTo(0,.78);c.lineTo(.29,-.16);c.closePath();
  c.fillStyle="#ffeda482";c.fill();
  c.beginPath();c.ellipse(-.53,-.51,.21,.103,-.58,0,tau);c.fillStyle=pearl;c.fill();
  c.restore();
}
function petal(c,x,y,r,a,i){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r*(.28+.5*Math.abs(cos(a))));
  c.beginPath();c.moveTo(-1,0);c.bezierCurveTo(.35,-.28,.71,-1.45,1,-.38);
  c.bezierCurveTo(1.05,.48,.32,1.3,-1,0);
  c.fillStyle=i%4?"#f31b66":gold;c.fill();
  c.strokeStyle=i%4?"#ff98ba":pearl;c.lineWidth=.16;c.stroke();c.restore();
}
function bloom(c,r,t){
  for(let i=12;i>=0;i--){
    const a=2.4*i+t,d=r*(.08+i*.05);
    petal(c,d*cos(a),d*sin(a),r*(.15+.032*i),a+1.18,i%3+1);
  }
}
function burst(c,size,t,count){
  for(let i=0;i<count;i++){
    const a=i*2.4+t*.43,r=size*(.35+.64*sin(i*67)**2)*t;
    petal(c,r*cos(a),r*sin(a)-sin(t*PI)*23,3+6*(1-t),a+t*7,i);
  }
}
function spiral(c,r,t,calm){
  glow(c,0,-r*.87,r*1.35);
  for(let j=0;j<3;j++){
    c.beginPath();
    for(let i=0;i<=52;i++){
      const u=i/52,a=t*8+u*tau*2.25+j*tau/3,w=r*(.09+.91*u*u);
      c.lineTo(w*cos(a),-u*r*2.15+.32*w*sin(a));
    }
    ribbon(c,j?3.5:6);
  }
  const n=calm?7:22;
  for(let i=0;i<n;i++){
    const u=(i/n+t*.84)%1,w=r*(.22+.94*u),a=t*6+19*u+i;
    petal(c,w*cos(a),-u*r*2.42+.32*w*sin(a),3+6*u,a,i);
  }
  heart(c,0,-r*1.45,r*.32,.12*sin(t*5));
}
export function roseRing(c,r,t){
  c.save();c.scale(1,.53);
  c.beginPath();c.arc(0,0,r,0,tau);ribbon(c,2.4);
  for(let i=0;i<4;i++){
    c.rotate(PI/2);c.beginPath();c.arc(0,0,r+3,-.48,.48);
    c.strokeStyle=gold;c.lineWidth=1.3;c.stroke();
  }
  c.restore();heart(c,0,.53*r,5.1+.4*sin(3*t));
}
export function charm(c,tip,t,power){
  const {x,y}=tip.offhand;
  c.save();c.globalAlpha*=.48+.38*power;
  glow(c,x,y,10+10*power);
  for(let j=0;j<3;j++){
    const a=t*3+j*tau/3,r=6+3*power;
    petal(c,x+r*cos(a),y+.69*r*sin(a),1.2+power,a,j);
  }
  c.restore();
}
export function kiss(c,{x,y,a,r,slot},t,calm){
  c.save();c.translate(x,y);
  if(slot==="gale")spiral(c,r,t,calm);
  else{
    c.rotate(a);
    for(const k of [-1,1]){
      c.beginPath();c.moveTo(-106,k*14);c.bezierCurveTo(-55,-32*k,-39,k*17,0,0);
      ribbon(c,5.8);
    }
    if(!calm)for(let i=0;i<8;i++){
      const u=(i/8+t*4)%1;
      petal(c,-102*u,13*u*sin(39*i+t*9),2+4*(1-u),t*13+i,i);
    }
    glow(c,0,0,41);heart(c,0,0,17,-a+.18*sin(12*t));
  }
  c.restore();
}
export function heartfall(c,x,y,r,age,t,enemy,calm){
  const u=clamp(age/.59),p=clamp(1+age);
  c.save();c.translate(x,y);c.globalAlpha*=1-u*u;
  c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle="#72103f72";c.fill();
  c.strokeStyle=enemy?"#ff3a37":gold;c.lineWidth=2.7;c.stroke();
  for(let i=0;i<8;i++){
    c.rotate(PI/4);
    c.beginPath();c.arc(0,0,.92*r,.07,.69);c.strokeStyle=rose;c.lineWidth=2;c.stroke();
    if(!(i%2))heart(c,.89*r,0,8,-PI/2);
  }
  if(age<0){
    c.beginPath();c.arc(0,0,r*(1-p),0,tau);ribbon(c,3);
  }
  bloom(c,r*(.16+p*.31+.57*u),-t*.52);
  const h=r*2.23*(1-p*p*p);
  if(age>=0||p>.41){
    c.save();c.globalAlpha*=age>=0?1-u:clamp((p-.41)*2.8);
    const shaft=c.createLinearGradient(0,-h-r*2.48,0,-h);
    shaft.addColorStop(0,"#ff297d00");shaft.addColorStop(.74,"#ff337591");shaft.addColorStop(1,pearl);
    c.fillStyle=shaft;c.beginPath();c.moveTo(-31,-h-r*2.48);c.lineTo(-6,-h);
    c.lineTo(6,-h);c.lineTo(31,-h-r*2.48);c.fill();
    glow(c,0,-h,r*(age<0?.39:1.04));heart(c,0,-h,r*.22);c.restore();
  }
  if(age>=0){
    const spread=1-(1-u)**3;
    c.beginPath();c.arc(0,0,r*spread,0,tau);ribbon(c,9*(1-u)+.5);
    burst(c,r*1.19,spread,calm?7:31);
  }
  c.restore();
}
export function soulmates(c,f,t,age,calm){
  const d=f.hero.beamLength,a=f.hero.beamAim??f.visualAim??f.angle;
  if(!(d>0))return;
  const hand=f.palms?.[0],dx=hand?.x-f.x,dy=hand?.y-f.y;
  const valid=Math.hypot(dx,dy)<160;
  const x=valid?dx*cos(a)+dy*sin(a):0,y=valid?dy*cos(a)-dx*sin(a):0;
  c.save();c.translate(f.x,f.y);c.rotate(a);
  const p=clamp(1+age/.4);
  if(age<0){
    c.setLineDash([12,8]);c.lineDashOffset=-t*103;c.beginPath();c.moveTo(0,0);c.lineTo(d,0);
    c.strokeStyle="#ffb5ce";c.lineWidth=2;c.stroke();c.setLineDash([]);
  }else{
    const j=Math.min(118,d);
    c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+35,y,j*.58,0,j,0);c.lineTo(d,0);
    ribbon(c,18+2.8*sin(age*10*PI));
    for(const k of [-1,1]){
      c.beginPath();c.moveTo(x,y);
      for(let s=j;s<d;s+=9)c.lineTo(s,k*16*sin(.039*s-t*11));
      c.lineTo(d,0);c.strokeStyle=k>0?gold:"#ffb7d4";c.lineWidth=2.65;c.stroke();
    }
    if(!calm&&d>j)for(let i=0;i<12;i++){
      const s=j+(t*579+123*i)%(d-j);
      petal(c,s,22*sin(i*2.74+t*8),6,i+t*9,i);
    }
    glow(c,d,0,57);c.save();c.translate(d,0);bloom(c,24,t*3);c.restore();
  }
  glow(c,x,y,48*p);heart(c,x,y,7+14*p,-a);c.restore();
}
export function heartRush(c,x,y,a,t,calm){
  c.save();c.translate(x,y);c.rotate(a);
  for(const k of [-1,1]){
    c.beginPath();c.moveTo(0,k*11);c.bezierCurveTo(-29,k*42,-81,k*4,-139,k*43);
    ribbon(c,4.6);
  }
  if(!calm)for(let i=0;i<13;i++){
    const u=(i/13+t*1.74)%1;
    petal(c,-u*151,sin(i*15+t*2)*(14+28*u),8-6*u,t*6+i,i);
  }
  c.restore();
}
export function lovestruck(c,x,y,age,calm){
  const u=clamp(age/.42);
  if(u>=1)return;
  c.save();c.translate(x,y);c.globalAlpha*=1-u;
  glow(c,0,0,61);burst(c,72,u,calm?5:15);heart(c,0,-34*u,15-7*u,.13);c.restore();
}
