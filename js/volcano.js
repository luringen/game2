const {sin,cos}=Math,tau=Math.PI*2;
const core="#fff4b1",gold="#ffb02d",fire="#ff4611";
function glow(c,x,y,r){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,"#ffca41ee");g.addColorStop(.31,"#ff510ac8");g.addColorStop(1,"#e7100600");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function flare(c,w){
  for(const [color,width] of [["#510916c5",2.4],["#ff2a09",1.56],[gold,.74],[core,.32]]){
    c.strokeStyle=color;c.lineWidth=w*width;c.stroke();
  }
}
function basalt(c,x,y,r,a){
  c.beginPath();
  for(let i=0;i<6;i++){
    const u=a+i*tau/6,d=r*(i%2?.84:1.04);
    c.lineTo(x+d*cos(u),y+1.23*d*sin(u));
  }
  c.closePath();c.fillStyle="#281523";c.fill();
  c.lineWidth=r*.16;c.strokeStyle=fire;c.stroke();
  c.beginPath();c.moveTo(x-r*.69,y-r*.56);c.lineTo(x,y-r*.14);c.lineTo(x-r*.18,y+.21*r);c.lineTo(x+r*.51,y+.62*r);
  c.lineWidth=r*.15;c.strokeStyle=gold;c.stroke();
}
function ash(c,r,u,n){
  for(let i=0;i<n;i++){
    const a=2.4*i,d=r*(.37+.68*sin(i*28)**2)*u;
    const x=cos(a)*d,y=sin(a)*d-1.08*r*u*(1-u);
    if(i%5===0)basalt(c,x,y,r*(.045+.03*cos(i))*Math.max(.2,1-u),a+6*u);
    else{
      c.strokeStyle=i%3?gold:core;c.lineWidth=1+2*cos(i)**2;
      c.beginPath();c.moveTo(x,y);c.lineTo(.88*x,.88*y);c.stroke();
    }
  }
}
function cyclone(c,r,t,calm){
  c.lineCap="round";
  glow(c,0,-r*1.14,r*1.4);
  for(let i=0;i<10;i++){
    const u=(i/10+t*.81)%1,w=r*(.22+.78*u),y=-u*r*2;
    const x=sin(5*u+t*4)*r*.13;
    c.beginPath();c.ellipse(x,y,w,w*.37,-.13,0,tau);
    c.fillStyle="#2e1724dd";c.fill();
    c.beginPath();c.ellipse(x,y,w,w*.37,-.13,t*8+i*2.9,t*8+i*2.9+5.23);
    flare(c,r*(.032+u*.036));
    const a=i*5+t*6;
    basalt(c,x+w*cos(a),y+w*.31*sin(a),r*(.09+.105*sin(i)**2),a);
  }
  if(!calm)for(let i=0;i<34;i++){
    const u=(t+i*.618)%1;
    c.fillStyle=i%2?gold:fire;c.fillRect(cos(i*7+t*6)*r*(u+.41),-u*r*2.65,2,5);
  }
}
export function lavaShot(c,{slot,x,y,r,a},t,calm){
  c.save();c.translate(x,y);
  if(slot==="gale")cyclone(c,r,t,calm);
  else{
    c.rotate(a);
    for(let i=-2;i<=2;i++){
      const y=i*9+4*sin(t*24+i);
      c.beginPath();c.moveTo(-108+Math.abs(i)*23,y);c.lineTo(-54,y*.47);c.lineTo(0,0);flare(c,i===0?8:2);
    }
    glow(c,0,0,47);basalt(c,0,0,16,t*9);
    if(!calm)ash(c,42,.85,19);
  }
  c.restore();
}
export function eruption(c,x,y,r,age,t,enemy,calm){
  c.save();c.translate(x,y);
  const u=Math.max(0,age/.59),p=age<0?Math.max(0,1+age):1;
  c.globalAlpha*=1-u*u;
  c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle="#60171374";c.fill();
  c.strokeStyle=enemy?"#ff3850":gold;c.lineWidth=2.5;c.stroke();
  if(age<0){
    c.beginPath();c.arc(0,0,r*(1-p),0,tau);c.strokeStyle=core;c.stroke();
  }
  for(let i=0;i<11;i++){
    c.rotate(tau/11);c.beginPath();c.moveTo(0,0);
    for(let j=1;j<=6;j++)c.lineTo(r*p*j*(.12+.043*cos(i*27)**2),.045*r*sin(j*9+i));
    flare(c,1+2*p);
  }
  glow(c,0,0,r*(.24+p*.5));
  if(age>=0){
    const power=Math.min(1,age*11)*(1-u*u);
    for(let i=-5;i<=5;i++){
      const w=i*r*.15,h=power*r*(1.72-.04*i*i+.23*sin(i*19));
      c.beginPath();c.moveTo(w*.37,0);
      c.quadraticCurveTo(w*.45,-h*.83,w,-h);
      flare(c,6+r*.05*cos(i)**2);
      glow(c,w,-h,28);basalt(c,w,-h,9+6*cos(i)**2,t*7+i);
    }
    if(!calm)ash(c,r*1.58,u,65);
  }
  c.restore();
}
export function moltenCore(c,f,t,age,calm){
  const d=f.hero.beamLength,a=f.hero.beamAim??f.visualAim??f.angle;
  if(!(d>0))return;
  c.save();c.translate(f.x,f.y);c.rotate(a);
  const hand=f.palms?.[0],dx=(hand?.x??f.x)-f.x,dy=(hand?.y??f.y-37)-f.y;
  const valid=Math.hypot(dx,dy)<160;
  const x=valid?dx*cos(a)+dy*sin(a):0,y=valid?dy*cos(a)-dx*sin(a):0;
  if(age<0){
    c.setLineDash([12,7]);c.lineDashOffset=-t*108;c.beginPath();c.moveTo(0,0);c.lineTo(d,0);
    c.lineWidth=2;c.strokeStyle=gold;c.stroke();
    glow(c,x,y,15+33*Math.max(0,1+age/.4));
  }else{
    const j=Math.min(129,d);
    for(let i=-2;i<=2;i++){
      const w=i*6;
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+31,y+w,j*.76,w,j,w);
      for(let s=j+13;s<d;s+=13)c.lineTo(s,w+sin(11*s+13*t+i)*2.5);
      c.lineTo(d,w);flare(c,i===0?11:3.7);
    }
    if(!calm)for(let i=0;i<(d-j)/16;i++){
      const s=j+(i*53+t*588)%(d-j),y=(i%2?1:-1)*(13+sin(7*i+t)*5);
      if(i%3===0)basalt(c,s,y,6,t*6+i);
      else{c.fillStyle=gold;c.fillRect(s,y,5,2)}
    }
    glow(c,x,y,38);glow(c,d,0,46);
  }
  c.restore();
}
export function lavaRush(c,x,y,a,t,calm){
  c.save();c.translate(x,y);c.rotate(a);
  for(let i=-2;i<=2;i++){
    const w=i*11,len=117-Math.abs(i)*24+13*sin(16*t+i);
    c.beginPath();c.moveTo(-len,w);c.lineTo(-32,w*.7+sin(i)*5);c.lineTo(12,0);
    flare(c,i===0?8:3);
  }
  glow(c,0,0,40);
  if(!calm)for(let i=0;i<14;i++){
    const u=(i*.618+t*2)%1;
    basalt(c,-u*128,sin(33*i)*u*44,(1-u)*7,t*4+i);
  }
  c.restore();
}
export function shatter(c,x,y,age,calm){
  const u=Math.min(1,age/.42);
  c.save();c.translate(x,y);c.globalAlpha*=1-u;
  glow(c,0,0,68);
  c.beginPath();c.arc(0,0,12+u*40,0,tau);flare(c,2);
  if(!calm)ash(c,95,.31+u*.69,28);
  c.restore();
}
