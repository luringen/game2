// Siren. All distances are in combat space. The same paths are used for
// her five skill badges, with a fixed crest phase instead of animated time.
const tau=2*Math.PI, {sin,cos}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const foam="#e2ffff",mint="#59ffec",cyan="#12ddff",blue="#1370d6";
function glow(c,x,y,r){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,"#a3fffaca");g.addColorStop(.33,"#16efff80");g.addColorStop(1,"#008dff00");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function ring(c,x,y,r,h,color,width,start=0,len=tau){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(x,y,r,h,0,start,start+len);c.stroke();
}
function drop(c,x,y,r){
  c.fillStyle="#29cffaab";c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  ring(c,x,y,r*.86,r*.86,foam,Math.min(1.3,r*.6),3.7,2);
}
function line(c,color,w){
  c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
// The dark inner edge keeps each curling strand readable against bright sand.
function crest(c,x,y,u,v,a,b,ex,ey,width,lit=true){
  c.beginPath();c.moveTo(x,y);c.bezierCurveTo(u,v,a,b,ex,ey);
  line(c,"#052f7dae",width*1.52);line(c,"#0287dce0",width);
  line(c,lit?mint:cyan,width*.48);line(c,lit?foam:"#9ff9ff",width*.19);
}
function whirl(c,r,t,calm){
  const h=r*2.35;
  c.lineCap="round";
  glow(c,0,-h*.72,r*1.36);
  const fill=c.createLinearGradient(-r,0,r,0);
  fill.addColorStop(0,cyan);fill.addColorStop(.45,"#006baacc");fill.addColorStop(.83,"#23ffefc0");fill.addColorStop(1,foam);
  c.fillStyle=fill;c.beginPath();c.moveTo(-r*.15,0);c.quadraticCurveTo(-.12*r,-h*.73,-r,-h);
  c.lineTo(r,-h);c.quadraticCurveTo(r*.25,-h*.65,r*.14,0);c.fill();
  for(let i=0;i<8;i++){
    const u=(i/8+t*.9)%1,y=-h*u,w=r*(.18+u*u*.88),x=sin(7*u+t*4)*r*.19;
    crest(c,x-w,y-w*.15,x-w*1.2,y+w*.5,x+w*1.25,y+w*.17,x+w,y-w*.41,1.5+u*r*.106,i%3===0);
    ring(c,x,y,w,w*.25,foam,.5+u,6*t+i*1.78,2.1);
    ring(c,x,y+4,w*.9,w*.32,cyan,1.3,1+6*t+i*1.78,2.8);
  }
  c.fillStyle="#032864";c.beginPath();c.ellipse(0,-h,r,.29*r,0,0,tau);c.fill();
  for(let i=0;i<3;i++)ring(c,0,-h,r*(1-i*.25),r*(.3-i*.07),[mint,cyan,foam][i],r*.07,i+5*t,5.5);
  if(!calm)for(let i=0;i<22;i++){
    const u=(i*.373+t*1.1)%1;
    drop(c,cos(i*8+t*7)*r*(.45+u*.88),-u*h*1.22,1.1+2.3*sin(i)**2);
  }
}
function stream(c,d,r,t,calm){
  c.lineCap="round";
  const fill=c.createLinearGradient(0,-r,0,r);
  for(const [at,col] of [[0,"#1322a100"],[.14,"#117aec"],[.35,cyan],[.48,foam],[.57,mint],[.72,blue],[1,"#052d8200"]])fill.addColorStop(at,col);
  c.fillStyle=fill;c.fillRect(0,-r,d,2*r);
  for(let i=0;i<(calm?2:5);i++){
    c.beginPath();
    for(let x=0;x<d+9;x+=9){
      const a=Math.min(x,d),y=sin(a*.051-t*13+2.6*i)*r*(.5+.11*i);
      c.lineTo(a,y);
    }
    line(c,i%2?foam:mint,1.4);
  }
  if(!calm)for(let i=0;i<d/9;i++){
    const u=(i*.618+t*540/d)%1;
    drop(c,u*d,(i%2?1:-1)*r*(.52+sin(i*79+t)**2),1.2+sin(7*i)**2*2);
  }
  glow(c,d,0,r*1.9);
}
export function waterShot(c,{x,y,a,r,slot,id},t,calm){
  c.save();c.translate(x,y);
  if(slot==="gale"){
    ring(c,0,0,r,r*.75,"#16f3ff98",2);whirl(c,r,t+id%7,calm);
  }else{
    c.rotate(a);const length=slot==="r"?126:66;
    c.translate(-length,0);stream(c,length,Math.max(9,r*.83),t,calm);
    crest(c,length-32,-12,length-15,-9,length-7,-11,length+7,0,4);
    crest(c,length-32,12,length-15,9,length-7,11,length+7,0,4);
  }
  c.restore();
}
export function geyser(c,x,y,r,age,t,enemy,calm){
  c.save();c.translate(x,y);c.lineCap="round";
  if(age<0){
    const u=clamp(1+age);
    c.fillStyle="#056eae45";c.beginPath();c.arc(0,0,r,0,tau);c.fill();
    ring(c,0,0,r,r,enemy?"#ff6746":mint,3);
    ring(c,0,0,r*(1-u),r*(1-u),foam,1.8);
    for(let i=0;i<6;i++)ring(c,0,0,r*.91,r*.91,cyan,3,t*2+i*tau/6,.74);
    glow(c,0,0,r*(.25+u*.57));
  }else{
    const u=clamp(age/.59),power=Math.min(1,age*10)*(1-u*u);
    c.globalAlpha*=1-u*u;
    ring(c,0,0,r*(.23+u),r*(.15+.61*u),mint,4*(1-u)+.5);
    glow(c,0,-19,r);
    // The foaming crown breaks into a fan of fine strands as it falls.
    const height=power*r,spread=r*(.45+.53*u);
    const fill=c.createLinearGradient(0,-height*2,0,0);
    fill.addColorStop(0,"#66fff700");fill.addColorStop(.52,"#007fcdbc");fill.addColorStop(1,"#69fffbe0");
    c.fillStyle=fill;c.beginPath();c.moveTo(-spread,-1.34*height);
    c.quadraticCurveTo(0,-height,-r*.36,0);c.lineTo(r*.36,0);
    c.quadraticCurveTo(0,-height,spread,-1.34*height);c.fill();
    c.globalCompositeOperation="lighter";
    for(let i=-13;i<=13;i++){
      const a=i/13,h=height*(1.9-a*a+.21*sin(i*35)),w=a*spread;
      const wind=sin(i*13+t*3)*r*.05;
      c.beginPath();c.moveTo(w*.44,0);
      c.bezierCurveTo(w*.14,-h*.46,w*.8+wind,-h*1.18,w*1.3,-h*(1.08-u*.42));
      line(c,"#0075ae8a",r*(.031+.072*cos(i*24)**2));
      line(c,i%3?"#64fff8ad":foam,1+2*sin(i*5)**2);
      if(!calm)for(let j=0;j<4;j++){
        const d=sin(j*3.1+i*29+t*5);
        drop(c,w*1.31+d*r*.17,-h*(.6+j*.19)+cos(i+j)*r*.13,1.1+d*d*2);
      }
    }
  }
  c.restore();
}
export function torrent(c,f,t,age,calm){
  const d=f.hero.beamLength;
  if(!(d>0))return;
  const a=f.hero.beamAim??f.visualAim??f.angle;
  c.save();c.translate(f.x,f.y);c.rotate(a);
  if(age<0){
    c.globalAlpha*=.56;c.setLineDash([11,8]);c.lineDashOffset=-t*77;
    c.beginPath();c.moveTo(0,0);c.lineTo(d,0);line(c,f.isPlayer?mint:"#ff8968",2);
    glow(c,36,0,10+clamp(1+age/.4)*45);
  }else{
    // Bend only the first short reach from the posed hand. The rest of
    // the jet is centred on the server ray and ends exactly at cover.
    const hand=f.palms?.[0],joint=Math.min(d,104);
    const dx=(hand?.x??f.x)-f.x,dy=(hand?.y??f.y-35)-f.y;
    const x=dx*cos(a)+dy*sin(a),y=dy*cos(a)-dx*sin(a);
    if(Math.hypot(x,y)<160){
      glow(c,x,y,27);
      for(const s of [-1,0,1]){
        const spread=s*(11+4*sin(11*t));
        crest(c,x,y,x+22,y+spread,joint*.68,spread,joint,spread,14,!s);
      }
    }
    if(d>joint){c.translate(joint,0);stream(c,d-joint,19,t,calm)}
  }
  c.restore();
}
export function splash(c,x,y,age,calm){
  const u=clamp(age/.42);
  c.save();c.translate(x,y);c.globalAlpha*=(1-u)**1.5;
  glow(c,0,0,51);ring(c,0,0,10+u*46,7+u*32,mint,2);
  if(!calm)for(let i=0;i<13;i++){
    const a=2.4*i,r=(12+u*58)*(.81+.24*sin(i));
    drop(c,r*cos(a),r*sin(a)-22*sin(u*3.1),2.1+1.6*sin(i));
  }
  c.restore();
}
export function surf(c,x,y,a,t,calm){
  c.save();c.translate(x,y);c.rotate(a);c.lineCap="round";
  glow(c,0,0,43);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const h=7+j*8,w=sin(t*12+j)*6;
      crest(c,-99+h, s*(h+11+w),-47,s*(h+w),-14,s*(h+12),20-j*4,0,8-j*2,j===1);
    }
    if(!calm)for(let i=0;i<14;i++){
      const u=(i*.618+t*2)%1;
      drop(c,16-u*130,s*(15+u*(8+20*sin(i*31)**2)),1.6+1.1*cos(i));
    }
  }
  c.restore();
}
export function tidalFocus(c,tip,t,power,calm){
  c.save();c.translate(tip.orb.x/1.2,tip.orb.y/1.2);
  c.globalCompositeOperation="lighter";c.globalAlpha*=.44+.13*sin(t*4)+.3*power;
  glow(c,0,0,6+power*4);
  if(!calm)for(let i=0;i<5;i++){
    const a=i*tau/5+t*2;
    drop(c,cos(a)*4.3,sin(a)*3.7,.3+.2*sin(t*4+i));
  }
  c.restore();
  if(power>.01){
    c.save();c.globalAlpha*=power*.87;glow(c,tip.hand.x/1.2,tip.hand.y/1.2,9);c.restore();
  }
}
