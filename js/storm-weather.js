// Weather is drawn in world units. Collision and cast resolution stay on the server.
const tau=2*Math.PI;
const halos=new Map();
function spill(c,x,y,r,tint,strength,aspect=.67){
  let map=halos.get(tint);
  if(!map){
    map=document.createElement("canvas");map.width=map.height=192;
    const b=map.getContext("2d"),g=b.createRadialGradient(96,96,0,96,96,96);
    g.addColorStop(0,tint);g.addColorStop(.33,tint+"80");g.addColorStop(1,tint+"00");
    b.fillStyle=g;b.fillRect(0,0,192,192);halos.set(tint,map);
  }
  c.save();c.globalAlpha*=strength;c.globalCompositeOperation="lighter";
  c.drawImage(map,x-r,y-r*aspect,2*r,2*r*aspect);c.restore();
}
function stroke(c,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
// Branches keep their endpoints while the intermediate discharge writhes.
function arc(c,x,y,X,Y,seed,amp,width,gold=false){
  const u=X-x,v=Y-y,d=Math.hypot(u,v)||1;
  c.beginPath();c.moveTo(x,y);
  for(let i=1;i<=12;i++){
    const q=i/12,k=amp*Math.sin(q*Math.PI)*(.65*Math.sin(i*15+seed)+.45*Math.sin(i*4-seed*1.7))/d;
    c.lineTo(x+u*q-v*k,y+v*q+u*k);
  }
  stroke(c,gold?"#ff962d48":"#368fff52",width*4);
  stroke(c,gold?"#fff1ae":"#b9fcff",width);
}

export function gale(c,x,y,r,t,a){
  c.save();c.translate(x,y);
  spill(c,0,0,r*2.2,"#279eff",.36);
  c.globalCompositeOperation="lighter";
  // A tilted corkscrew widens towards the crown. Each turn sheds spray.
  for(let i=0;i<14;i++){
    const h=(i/14+t*1.45)%1,p=i*2.4+t*12,w=r*(.28+.86*h);
    const dx=-h*9*Math.cos(a)+4*Math.sin(t*7+h*4),dy=5-h*61;
    c.globalAlpha=Math.sin(h*Math.PI)*.74;
    c.beginPath();c.ellipse(dx,dy,w,w*.32,.09*Math.sin(t*6),p,p+.92);
    stroke(c,i%3?"#69dbff":"#ac84ff",1.3);
    c.fillStyle="#cefcff";c.fillRect(dx+w*Math.cos(p),dy+w*.32*Math.sin(p),2,2);
  }
  c.globalAlpha=.68;
  arc(c,0,0,14*Math.sin(t*11),-57,t*29,10,1);
  c.restore();
}

export function chargeGround(c,r,k,color,bolt,t){
  c.save();
  spill(c,0,0,r,"#227be8",.07+.19*k,1);
  c.globalAlpha=.25+.68*k;
  for(let i=0;i<6;i++){
    c.rotate(tau/6);
    const d=r*(.92-.77*k*k);
    c.beginPath();c.moveTo(d+6,-4);c.lineTo(d,0);c.lineTo(d+6,4);stroke(c,color,2);
    if(k>.3)arc(c,r*.92,0,d,0,i*17+t*4,7*k,1,bolt);
  }
  c.restore();
}

export function thunderHit(c,m,age){
  const gold=m.kind==="bolt",u=Math.min(1,age/.48),r=m.r;
  if(u>=1)return;
  c.save();c.translate(m.x,m.y);
  spill(c,0,0,r*1.85,gold?"#ffae46":"#44caff",.72*(1-u)**3,1);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=(1-u)**2;
  for(let i=0;i<16;i++){
    const a=2.4*i,d=r*(.3+.66*(i%5)/4)*Math.sqrt(u);
    const x=d*Math.cos(a),y=d*Math.sin(a)-Math.sin(u*Math.PI)*(i%4)*9;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-7*Math.cos(a),y-7*Math.sin(a));
    stroke(c,gold?"#ffde81":"#a8f8ff",2);
  }
  if(age<.21){
    const seed=age*38+m.x;
    c.globalAlpha=(1-age/.21)**1.4;
    arc(c,0,0,12,-121,seed,16,2.7,gold);
    arc(c,12,-121,26,-246,seed,22,2.7,gold);
    for(const side of [-1,1]){
      arc(c,0,0,side*r*.83,side*r*.23,seed+side,16,1.6,gold);
      arc(c,12,-121,side*76,-176,seed-side,12,1.4,gold);
    }
  }
  c.restore();
}

export function shotWake(c,t,rifle,length){
  c.save();c.globalCompositeOperation="lighter";
  spill(c,0,4,rifle?85:46,"#247aff",rifle ? .41 : .25);
  c.globalAlpha=rifle ? .83 : .58;
  arc(c,0,0,-length,0,t*35,rifle?6:3,rifle?1.8:1);
  if(rifle){
    for(let i=0;i<2;i++){
      c.beginPath();
      for(let j=0;j<=22;j++){
        const k=j/22;
        c.lineTo(-length*k,Math.sin(k*10+t*24+i*Math.PI)*6*Math.sin(k*Math.PI));
      }
      stroke(c,"#77bbff99",1.5);
    }
  }
  c.restore();
}

export function tempest(c,f,t,lift){
  c.save();c.translate(f.x,f.y);
  spill(c,0,0,106,"#347af4",.39*lift);
  c.globalAlpha*=lift;
  for(let i=0;i<9;i++){
    const p=t*1.9+i*tau/9,x=Math.cos(p)*38,y=Math.sin(p)*10-59;
    const size=14+4*Math.sin(i*7+t*3);
    const cloud=c.createRadialGradient(x,y+5,1,x,y,size);
    cloud.addColorStop(0,"#171739ee");cloud.addColorStop(.67,"#273673db");
    cloud.addColorStop(.84,"#659dff99");cloud.addColorStop(1,"#485cf000");
    c.fillStyle=cloud;c.fillRect(x-size,y-size,size*2,size*2);
    if(i%3===0)arc(c,x,y,x*.6,y+14+8*Math.sin(t*11+i),i+t*20,5,1.2,true);
  }
  c.restore();
}

export function windTrail(c,f,t,a){
  c.save();c.translate(f.x,f.y);c.rotate(a);
  c.globalCompositeOperation="lighter";
  for(let i=0;i<7;i++){
    const u=(t*3+i*.37)%1,y=12*Math.sin(i*8+t*4);
    c.globalAlpha=.55*Math.sin(u*Math.PI);
    c.beginPath();c.moveTo(-u*70,y);c.quadraticCurveTo(-u*70-14,y*1.4,-u*70-35,y*.7);
    stroke(c,i%2?"#7afcff":"#7b91ff",1.6);
  }
  c.restore();
}
