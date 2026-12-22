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

// The forward axis points along the eased server heading. Hands are projected
// from this frame's bones, including hover, zoom compensation and torso twist.
export function stormBeam(c,f,time,age,calm,front){
  const length=f.hero.beamLength;
  if(!(length>0))return;
  const angle=f.visualAim??f.hero.beamAim,t=calm?0:time;
  const charge=Math.max(0,Math.min(1,1+age/.4));
  const live=age>=0,start=Math.min(length,56+charge*21);
  const tone=f.isPlayer?"#7af7ff":"#ff9569";
  const strength=live?Math.min(1,.4+age*10):.05+.48*charge;
  if(front){
    if(f.palmsAt===time)beamFocus(c,f,angle,t,start,tone,strength,charge,live,calm);
    return;
  }
  c.save();c.translate(f.x,f.y);c.rotate(angle);
  c.lineCap="round";c.lineJoin="round";
  if(!live){
    // Twin rails close in on the damage band during the wind-up.
    c.globalAlpha=.54+.42*charge;c.setLineDash([14,7,3,7]);c.lineDashOffset=-t*70;
    for(const side of [-1,1]){
      const d=side*(19+17*(1-charge));
      c.beginPath();c.moveTo(start,0);c.lineTo(length,d);
      stroke(c,tone,1.6);
    }
    c.setLineDash([]);
    c.beginPath();c.moveTo(start,0);c.lineTo(length,0);stroke(c,tone+"86",1.3);
  }
  c.globalAlpha=1;
  if(live&&length>start){
    // Blue penumbra, violet plasma cylinder and a white-hot braided core.
    const heat=c.createLinearGradient(0,-52,0,52);
    for(const [k,col] of [[0,"#2937ff00"],[.21,"#482fff55"],[.35,"#237fffbc"],[.46,"#48deffed"],
        [.5,"#f1ffff"],[.54,"#67faffed"],[.65,"#307bffbc"],[.79,"#6731ff55"],[1,"#2937ff00"]]){
      heat.addColorStop(k,col);
    }
    c.globalAlpha=strength*(calm?.65:.91);
    c.fillStyle=heat;c.fillRect(start,-52,length-start,104);
    const segments=Math.ceil((length-start)/50);
    const bend=k=>Math.sin(Math.PI*k)*Math.sin(t*23+k*43)*4;
    for(let i=0;i<segments;i++){
      const u=i/segments,v=(i+1)/segments;
      const x=start+(length-start)*u,y=start+(length-start)*v;
      c.beginPath();c.moveTo(x,bend(u));c.lineTo(y,bend(v));
      stroke(c,"#a8feffad",13+3*Math.sin(t*18-i));stroke(c,"#ffffff",5);
    }
    if(!calm){
      c.globalCompositeOperation="lighter";
      for(let i=0;i<2;i++){
        c.beginPath();
        for(let x=start;x<=length;x+=5){
          const u=(x-start)/(length-start);
          const ripple=6*Math.sin(x*.024+t*8);
          c.lineTo(x,Math.sin(.046*x-t*14+Math.PI*i+.75*Math.sin(t*7+u*12))*(12+ripple));
        }
        stroke(c,i?"#59d9ffbd":"#875bffcf",3);
      }
      const spans=Math.ceil((length-start)/134);
      for(let i=0;i<spans;i++){
        const d=(length-start)/spans,x=start+d*i;
        arc(c,x,0,x+d,0,t*25+i*7,21,1.5);
        arc(c,x,d*.09,x+d,-d*.07,t*16+i*3,30,.82,i%3===0);
      }
      for(let i=0;i<Math.min(28,segments*2);i++){
        const u=(i*.618+t*(.74+.12*(i%4)))%1;
        const x=start+(length-start)*u,y=(i%2?-1:1)*(13+21*u+5*Math.sin(i+t*13));
        c.globalAlpha=Math.sin(u*Math.PI)*.82;
        c.fillStyle=i%4?"#acfeff":"#ffd094";
        c.fillRect(x,y,Math.min(length-x,8+i%6*3),1.6);
      }
    }
  }
  c.globalCompositeOperation="lighter";
  c.globalAlpha=1;
  if(live){
    spill(c,length,0,63,"#5984ff",.85,1);
    for(let i=0;i<(calm?4:11);i++){
      const p=i*2.4+t*2,d=(t*3+i*.55)%1;
      const dx=Math.cos(p),dy=Math.sin(p),r=9+d*31;
      c.globalAlpha=1-d;
      c.beginPath();c.moveTo(length+dx*r,dy*r);c.lineTo(length+dx*(r+13),dy*(r+13));
      stroke(c,i%3?tone:"#ffdc89",2.2);
    }
  }
  c.restore();
}

function beamFocus(c,f,angle,t,start,tone,strength,charge,live,calm){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  c.save();c.translate(f.x,f.y);c.rotate(angle);
  c.globalCompositeOperation="lighter";
  for(const {x,y} of f.palms){
    const u=(x-f.x)*cos+(y-f.y)*sin,v=(y-f.y)*cos-(x-f.x)*sin;
    c.globalAlpha=Math.min(1,.18+strength);
    if(!calm)arc(c,u,v,start,0,t*28+v*.1,9,1.8);
    c.beginPath();c.moveTo(u,v);c.bezierCurveTo(u+14,v,start-18,0,start,0);
    stroke(c,"#3166ff59",12);stroke(c,"#6eefffbe",4);
  }
  c.globalAlpha=1;
  spill(c,start,0,36+charge*32,"#34aaff",strength,1);
  // A segmented brass iris opens as both palms converge.
  c.save();c.translate(start,0);c.scale(.43,1);c.rotate(t*3);
  for(let i=0;i<8;i++){
    c.rotate(tau/8);
    const r=13+charge*17+(live?5:0);
    c.beginPath();c.arc(0,0,r,.12,.67);stroke(c,i%2?tone:"#ffdf95",2.4);
    c.beginPath();c.moveTo(r-3,0);c.lineTo(r+7,-2);c.lineTo(r+3,3);
    c.fillStyle="#fff6ca";c.fill();
  }
  c.restore();
  c.restore();
}

export function gale(c,x,y,r,t,a){
  c.save();c.translate(x,y);
  spill(c,0,0,r*2.2,"#279eff",.36);
  c.globalCompositeOperation="lighter";
  // The footprint stays on the hit plane beneath the taller funnel.
  for(let i=0;i<4;i++){
    const u=t*6+i*tau/4;
    c.beginPath();c.arc(0,0,r,u,u+1.04);stroke(c,"#77ebffac",2);
    c.beginPath();c.arc(0,0,r*.91,-u,-u+.68);stroke(c,"#cfa9ff8c",1.3);
    const x=r*Math.cos(u),y=r*Math.sin(u);
    arc(c,x,y,x*.53,y*.31-r,t*18+i,10,1.3);
  }
  // Tapered bands spool into the column. They stay translucent over a target.
  for(let turn=0;turn<3;turn++){
    c.beginPath();
    for(const sign of [-1,1])for(let i=0;i<=42;i++){
      const u=sign>0?i/42:1-i/42;
      const theta=u*9.8+t*10+turn*tau/3,spread=r*(.23+u*.88);
      const x=Math.cos(theta)*spread-10*u*Math.cos(a);
      const y=6-u*r*1.72+spread*.32*Math.sin(theta);
      c.lineTo(x,y+sign*Math.sin(u*Math.PI)*(4+turn*1.5));
    }
    const satin=c.createLinearGradient(0,-r*1.89,0,9);
    satin.addColorStop(0,"#77d9ff00");satin.addColorStop(.32,"#779aff9c");
    satin.addColorStop(.74,"#38dfff62");satin.addColorStop(1,"#a76aff00");
    c.fillStyle=satin;c.fill();
  }
  // A tilted corkscrew widens towards the crown. Each turn sheds spray.
  for(let i=0;i<22;i++){
    const h=(i/22+t*1.45)%1,p=i*2.4+t*12,w=r*(.28+.86*h);
    const dx=-h*9*Math.cos(a)+4*Math.sin(t*7+h*4),dy=8-h*r*1.78;
    c.globalAlpha=Math.sin(h*Math.PI)*.74;
    c.beginPath();c.ellipse(dx,dy,w,w*.32,.09*Math.sin(t*6),p,p+1.47);
    stroke(c,i%3?"#69dbff":"#ac84ff",1.3);
    c.fillStyle="#cefcff";c.fillRect(dx+w*Math.cos(p),dy+w*.32*Math.sin(p),2,2);
  }
  c.globalAlpha=.68;
  arc(c,0,0,18*Math.sin(t*11),-r*1.7,t*29,16,2);
  c.restore();
}

export function chargeGround(c,r,k,color,t){
  c.save();
  spill(c,0,0,r,"#227be8",.07+.19*k,1);
  c.globalAlpha=.25+.68*k;
  // Six forked marks collapse inward. The perimeter itself never shrinks.
  c.save();c.rotate(t*.94);
  for(let i=0;i<36;i++){
    c.rotate(tau/36);
    c.beginPath();c.moveTo(r-11,0);c.lineTo(r-(i%6?15:24),0);
    stroke(c,color,i%6?1:3);
  }
  c.restore();
  if(k>.64){
    const u=(k-.64)/.36;
    for(const side of [-1,1]){
      arc(c,side*r*(1-u),-r*(.45+u*.88),0,0,t*26+side,16,1.5*u);
    }
  }
  for(let i=0;i<6;i++){
    c.rotate(tau/6);
    const d=r*(.92-.77*k*k);
    c.beginPath();c.moveTo(d+6,-4);c.lineTo(d,0);c.lineTo(d+6,4);stroke(c,color,2);
    if(k>.3)arc(c,r*.92,0,d,0,i*17+t*4,7*k,1);
  }
  c.restore();
}

export function thunderHit(c,m,age){
  const u=Math.min(1,age/.48),r=m.r;
  if(u>=1)return;
  c.save();c.translate(m.x,m.y);
  spill(c,0,0,r*1.85,"#44caff",.72*(1-u)**3,1);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=(1-u)**2;
  for(let i=0;i<3;i++){
    c.beginPath();c.arc(0,0,r*Math.sqrt(u)*(1.2-.17*i),0,tau);
    stroke(c,i?"#8bafff":"#effffd",5-1.6*i);
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8+.15;
    arc(c,0,0,Math.cos(a)*r*.9,Math.sin(a)*r*.9,m.x+i+age*18,16,1.7,i%4===0);
  }
  for(let i=0;i<16;i++){
    const a=2.4*i,d=r*(.3+.66*(i%5)/4)*Math.sqrt(u);
    const x=d*Math.cos(a),y=d*Math.sin(a)-Math.sin(u*Math.PI)*(i%4)*9;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-7*Math.cos(a),y-7*Math.sin(a));
    stroke(c,i%4?"#a8f8ff":"#ffde81",2);
  }
  if(age<.21){
    const seed=age*38+m.x;
    c.globalAlpha=(1-age/.21)**1.4;
    arc(c,0,0,12,-121,seed,16,3.6);
    arc(c,12,-121,26,-246,seed,22,3.6);
    for(const side of [-1,1]){
      arc(c,0,0,side*r*.83,side*r*.23,seed+side,16,1.6);
      arc(c,12,-121,side*76,-176,seed-side,12,1.4);
    }
  }
  c.restore();
}

export function shotWake(c,t,rifle,length){
  c.save();c.globalCompositeOperation="lighter";
  spill(c,0,4,rifle?85:46,"#247aff",rifle ? .41 : .25);
  c.globalAlpha=rifle ? .9 : .78;
  const tail=c.createLinearGradient(-length,0,9,0);
  tail.addColorStop(0,"#3823de00");
  tail.addColorStop(.58,rifle?"#704dffd6":"#296fffb9");
  tail.addColorStop(.9,rifle?"#ffc581":"#7efcff");
  tail.addColorStop(1,"white");
  const width=rifle?10:7;
  c.beginPath();c.moveTo(12,0);
  c.quadraticCurveTo(-3,-width*1.52,-length*.43,-width*.59);
  c.lineTo(-length,0);c.lineTo(-length*.43,width*.59);
  c.quadraticCurveTo(-3,width*1.52,12,0);
  c.fillStyle=tail;c.fill();
  spill(c,0,0,width*3.4,rifle?"#ff8b38":"#508dff",.52,1);

  arc(c,0,0,-length,0,t*35,rifle?6:3,rifle?1.8:1);
  // Paired fins and a faceted leading edge distinguish the heavier shot.
  const n=rifle?1.32:1;
  for(const s of [-1,1]){
    c.beginPath();c.moveTo(11*n,0);c.lineTo(-5*n,s*9*n);c.lineTo(-21*n,s*8*n);
    c.lineTo(-6*n,s*5*n);c.closePath();
    c.fillStyle=rifle?"#ffd982cf":"#65cfffaa";c.fill();
    c.beginPath();c.moveTo(-2,s*5*n);
    c.quadraticCurveTo(-length*.4,s*(14+Math.sin(t*19)*3),-length,0);
    stroke(c,rifle?"#55eaffbd":"#9186ffc9",2.5);
  }
  if(rifle){
    c.globalAlpha=.74;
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

export function windTrail(c,f,t,a,dash=false){
  c.save();c.translate(f.x,f.y);c.rotate(a);
  c.globalCompositeOperation="lighter";
  const reach=dash?144:99;
  for(const side of [-1,1]){
    c.globalAlpha=dash?.78:.41;
    const wave=side*16*Math.sin(t*14);
    c.beginPath();c.moveTo(0,side*12);
    c.bezierCurveTo(-30,wave,-reach*.56,side*38,-reach,-wave);
    stroke(c,"#243cff6b",10);stroke(c,"#93eeff",1.8);
    arc(c,-reach*.78,side*13,0,0,t*22+side,11,1.25);
  }
  for(let i=0;i<9;i++){
    const u=(t*3+i*.37)%1,y=17*Math.sin(i*8+t*4);
    c.globalAlpha=.55*Math.sin(u*Math.PI);
    c.beginPath();c.moveTo(-u*reach,y);c.quadraticCurveTo(-u*reach-14,y*1.4,-u*reach-35,y*.7);
    stroke(c,i%2?"#7afcff":"#7b91ff",1.6);
  }
  c.restore();
}
