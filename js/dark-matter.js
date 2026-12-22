import {bolt,skyStrike} from "./storm-weather.js";

// Crimson King's off-hand magic. Silhouettes and cold edges stay legible on
// the dark deck without additive bloom turning the black smoke into light.
const tau=2*Math.PI;
const {sin,cos}=Math;
const ink="#04050a",silver="#b7c5e1";
function halo(c,x,y,r,center,outer="#09091b00"){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,center);g.addColorStop(1,outer);
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function tongue(c,x,y,w,h,lean,phase){
  const k=w*.65*sin(phase),end=x+lean+k;
  c.beginPath();c.moveTo(x-w,y);
  c.bezierCurveTo(x-w*1.6,y-h*.28,x+k-w,y-h*.42,x+k-w*1.1,y-h*.62);
  c.lineTo(x+k-.2*w,y-h*.5);
  c.quadraticCurveTo(end-w*.7,y-h*.79,end,y-h);
  c.bezierCurveTo(end+w*.08,y-h*.68,x+k+w*1.5,y-h*.46,x+w*.52,y-h*.21);
  c.lineTo(x+w*1.15,y-h*.33);c.lineTo(x+w,y);c.closePath();
  c.fillStyle=ink;c.fill();
  c.beginPath();c.moveTo(x+k-w,y-h*.59);c.lineTo(x+k+.3*w,y-h*.39);
  c.lineTo(x+k-.3*w,y-h*.42);c.lineTo(x-w*.55,y-h*.26);
  c.fillStyle="#414859";c.fill();
}
export function kingMist(c,tip,f,t,front){
  const shade=!!f.hero?.shade,hand=tip.hand;
  c.save();
  if(!front){
    const alpha=c.globalAlpha;
    halo(c,0,1,39,shade?"#939fc07a":"#03040acc");
    for(let i=0;i<10;i++){
      const u=(t*.68+i*.382)%1,a=i*2.4+.24*sin(t*2+i);
      c.globalAlpha=alpha*(shade?.88:.57)*sin(Math.PI*u);
      tongue(c,cos(a)*(17+6*u),20+6*sin(a)-28*u,2.6+1.18*cos(i),
        13+8*sin(a)+(shade?15:0),6*sin(t*2+i),a+t*4);
    }
    c.globalAlpha=alpha;
  }
  if((hand.depth>0)===front){
    c.translate(hand.x/1.2,hand.y/1.2);
    const s=.76+tip.cast*.105+(shade?.08:0);
    c.scale(s,s);
    halo(c,0,0,14,"#02030894");
    const opacity=c.globalAlpha;
    for(let i=-2;i<=2;i++){
      const a=i*2.2+t*5;
      c.globalAlpha=opacity*(.74+.15*sin(a));
      tongue(c,i*3.1,-.5-Math.abs(i),2.31,13-1.6*Math.abs(i)+3.1*sin(a),
        i*2.85+1.6*sin(a*.8),a);
      const u=(t*1.21+.22*(i+2))%1;
      c.fillStyle=i%2?"#080914":"#8a98b8";
      c.beginPath();c.ellipse(i*4+sin(a)*2,-8-u*11,.73*(1-u),1.75*(1-u),.5*sin(a),0,tau);c.fill();
    }
  }
  c.restore();
  if(front&&!shade){
    c.save();
    const opacity=c.globalAlpha;
    for(let i=0;i<6;i++){
      const side=i%2?1:-1,u=(i*.382+t*.67)%1;
      c.globalAlpha=opacity*.64*sin(u*Math.PI);
      tongue(c,side*(15+6*u),16-22*u,1.7,11+3*sin(i),side*4,i+t*4);
    }
    c.restore();
  }
  if(front&&shade){
    c.save();c.scale(1,.38);c.lineWidth=1.6;
    for(let j=0;j<3;j++){
      const a=t*3+tau*j/3;
      c.beginPath();c.arc(0,44,24+sin(5*t+j),a,a+1.44);
      c.strokeStyle="#a5acd6ab";c.stroke();c.lineWidth=3.5;
      c.strokeStyle=ink;c.stroke();c.lineWidth=1.6;
    }
    c.restore();
  }
}

export function darkLance(c,x,y,a,time,id){
  const t=time*13+id;
  c.save();c.translate(x,y);c.rotate(a);
  halo(c,0,0,26,"#b8c5ecad");
  for(let i=0;i<7;i++){
    const u=t+i*2.4,dy=(i%2?1:-1)*(8+4*sin(u));
    c.beginPath();c.moveTo(5,0);
    c.bezierCurveTo(-31,dy*2,-54,-dy,-96-17*sin(u),dy*1.64);
    c.quadraticCurveTo(-50,-dy,-12,dy*.56);
    c.fillStyle=i%3?ink:"#727ea2a8";c.fill();
    const p=(time*2+i*.27)%1;
    c.fillStyle=i%2?silver:ink;c.fillRect(-34-78*p,dy*(1.3+p),6*(1-p),1.6);
  }
  c.beginPath();c.moveTo(19,0);c.lineTo(-8,-11);c.lineTo(-27,-5);
  c.lineTo(-53,0);c.lineTo(-27,5);c.lineTo(-8,11);c.closePath();
  c.fillStyle=ink;c.fill();c.strokeStyle="#d6e0ff";c.lineWidth=1.3;c.stroke();
  c.beginPath();c.moveTo(11,0);c.lineTo(-10,-5);c.lineTo(-16,0);
  c.lineTo(-9,-2);c.fillStyle=silver;c.fill();
  c.restore();
}

// A tapered spiral with a broad black wake and a fine moving silver rim.
function stream(c,r,a,start,bend,w,edge,fill="#020309b0"){
  c.beginPath();
  for(let j=0;j<=18;j++){
    const u=j/18,d=r*(start+(1-start)*u),b=a+bend*u;
    c.lineTo(d*cos(b),d*sin(b));
  }
  c.strokeStyle=edge;c.lineWidth=1.35;c.stroke();
  for(let j=18;j>=0;j--){
    const u=j/18,d=r*(start+(1-start)*u)-w*sin(Math.PI*u),b=a+bend*u;
    c.lineTo(d*cos(b),d*sin(b));
  }
  c.fillStyle=fill;c.fill();
}
export function blackHole(c,f,t){
  const {holeRadius:r,blackHole:left}=f.hero;
  c.save();c.translate(f.x,f.y);
  c.globalAlpha*=Math.min(1,.5+(6-left)*2,.36+left*2);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  for(const [u,color] of [[0,"#000107ed"],[.11,"#020410da"],[.16,"#3943686e"],
    [.23,"#050719aa"],[.74,"#05041477"],[.97,"#000007c9"],[1,"#070814df"]])g.addColorStop(u,color);
  c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  c.strokeStyle="#b9c9eeaa";c.lineWidth=2;c.stroke();
  // Multiple angular speeds shear the bands. The wisps spiral into a
  // dark core, while the outermost ring always tracks the actual radius.
  for(let i=0;i<18;i++){
    const a=t*(.31+.092*sin(i*1.7))+i*2.4,p=i*7.3+t*.42;
    stream(c,r*(.86+.13*cos(p)),a,.14+.26*(1+sin(p)),1.6+.53*sin(p),
      28+17*cos(i+t),"#b9c5fc24","#02030967");
    stream(c,r*(.955+.051*sin(p)),a,.81+.09*cos(i),.84+.37*sin(p),17,"#95a3c95c","#05051486");
    if(i<10)stream(c,r*(.26+.09*sin(p)),a+t*.82,.09,2.9,17,"#8292bf5e","#0101078c");
  }
  halo(c,0,0,r*.145,"#000006");
  for(let i=0;i<64;i++){
    const u=(i*.618+t*.29)%1,a=2.4*i+t*.37+u*u*3,d=(1-u*.92)*r;
    c.fillStyle=i%4?"#8994bda1":"#d5e0fe";
    c.fillRect(d*cos(a),d*sin(a),1.5,1.5);
  }
  // A diminishing edge segment also gives opponents a six-second clock.
  c.beginPath();c.arc(0,0,r-6,-tau/4,tau*(left/6-.25));
  c.strokeStyle="#dbe4ffbc";c.lineWidth=3;c.stroke();
  c.restore();
}

export function darkSeal(c,x,y,r,u,t){
  c.save();c.translate(x,y);
  c.fillStyle="#05071e66";c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  halo(c,0,0,r,"#020210ef");
  c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=silver;c.lineWidth=2;c.stroke();
  c.beginPath();c.arc(0,0,r-6,-tau/4,tau*(u-.25));c.lineWidth=3;c.stroke();
  for(let i=0;i<8;i++){
    const a=i*tau/8-t*.66;
    stream(c,r-14,a,.08,1.4+u*1.2,10,"#bbc5e280");
    c.save();c.rotate(a);c.translate(r,0);
    c.beginPath();c.moveTo(-16,0);c.lineTo(0,-5);c.lineTo(8,0);c.lineTo(0,5);c.closePath();
    c.fillStyle=ink;c.fill();c.lineWidth=1.4;c.stroke();c.restore();
  }
  c.beginPath();c.arc(0,0,9+(r-18)*(1-u),0,tau);c.strokeStyle="#b6c8fe88";c.stroke();
  c.restore();
}

export function darkfall(c,m,age,calm){
  const u=age/.59,r=m.r;
  c.save();c.translate(m.x,m.y);
  c.globalAlpha*=1-u*u;
  halo(c,0,0,r*1.35,"#a4baffae");
  c.beginPath();c.arc(0,0,r*Math.min(1,.23+u*3),0,tau);
  c.lineWidth=8*(1-u);c.strokeStyle="#030314db";c.stroke();
  for(let i=0;i<14;i++){
    const a=i*2.4;
    c.save();c.rotate(a);c.beginPath();c.moveTo(0,0);
    for(let j=1;j<=6;j++)c.lineTo(r*j*(.11+.084*sin(i*8)**2),12*sin(j*4+i));
    c.lineWidth=6*(1-u);c.strokeStyle=ink;c.stroke();
    c.lineWidth=1;c.strokeStyle=silver;c.stroke();c.restore();
  }
  c.lineJoin=c.lineCap="round";
  if(!calm){
    c.save();skyStrike(c,(m.x*.73+m.y*.11)%tau,age,true);c.restore();
    for(let i=0;i<11;i++){
      const a=i*2.4,d=r*(.4+.68*Math.sqrt(u))*(.92+.19*cos(i*24));
      bolt(c,0,0,d*cos(a),d*sin(a),i*1.32+u*5,12,"#afbdf9",1.3,"#e5e9ff");
    }
    for(let i=0;i<28;i++){
      const a=2.4*i,d=r*(.47+.61*(i%9)/8)*Math.sqrt(u);
      const x=d*cos(a),y=d*sin(a)-sin(Math.PI*u)*(i%6)*14;
      c.beginPath();c.moveTo(x,y);c.lineTo(x-6*cos(a),y-6*sin(a));
      c.strokeStyle=i%4?ink:silver;c.lineWidth=2*(1-u);c.stroke();
    }
  }
  c.beginPath();c.arc(0,0,23*(1-u),0,tau);c.fillStyle=ink;c.fill();
  c.restore();
}
