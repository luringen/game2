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

// This atlas carries only translucent wind. Lightning, sparks, the wake and
// reflections follow the projectile in world space rather than rotating with it.
const spiral=new Image();
spiral.decoding="async";
spiral.src=new URL("../img/storm-spiral.png",import.meta.url).href;
const cyan="#52cfff",cobalt="#157bff",ice="#dafbff";
const clamp=x=>Math.min(1,Math.max(0,x));

// Broken glints in the grain of the wet deck. Cache one small stamp per tint.
const reflections=new Map();
function reflect(c,x,y,size,color,alpha){
  let stamp=reflections.get(color);
  if(!stamp){
    stamp=document.createElement("canvas");
    stamp.width=192;stamp.height=136;
    const b=stamp.getContext("2d");
    b.translate(96,68);b.rotate(-.11);
    b.fillStyle=color;
    for(let i=0;i<590;i++){
      const u=Math.sin(i*12.88)*Math.sin(i*.373),v=Math.sin(i*43.32);
      const w=2+15*(.5+.5*Math.cos(i*13.21));
      b.globalAlpha=.72*(1-v*v)**2*(1-Math.abs(u));
      b.fillRect(u*73-w/2,v*54,w,.58+i%3*.34);
    }
    reflections.set(color,stamp);
  }
  c.save();c.globalAlpha*=alpha;c.globalCompositeOperation="lighter";
  c.drawImage(stamp,x-size,y-size*.7,size*2,size*1.4);c.restore();
}

// Stroke one path at three widths. The bloom follows every bend of the filament.
function plasma(c,color,width,hot=ice){
  const a=c.globalAlpha;
  c.globalAlpha=a*.12;stroke(c,color,width*8);
  c.globalAlpha=a*.37;stroke(c,color,width*3);
  c.globalAlpha=a;stroke(c,hot,width);
}

// Displace the interior of a bolt, locking its two ends to the same sockets.
// Low-frequency bends carry the smaller jagged forks continuously between frames.
export function bolt(c,x,y,X,Y,phase,spread,color,w,core){
  const dx=X-x,dy=Y-y,d=Math.hypot(dx,dy)||1;
  const n=Math.max(9,Math.ceil(d/5));
  c.beginPath();c.moveTo(x,y);
  for(let i=1;i<=n;i++){
    const u=i/n;
    const amp=spread*Math.sin(Math.PI*u)/d;
    const v=amp*(.67*Math.sin(u*9+phase)+.28*Math.cos(u*23-phase*1.23)
      +.18*Math.sin(i*16.8+phase*2)+.09*Math.sin(i*3.1-phase*4));
    const a=x+dx*u-dy*v,b=y+dy*u+dx*v;
    c.lineTo(a,b);
    if(i===Math.floor(n*.53)&&d>54){
      const k=phase*.67;
      c.lineTo(a+dx*.045+dy*.066,b+dy*.045-dx*.066);
      c.lineTo(a+dx*.09+dy*.052,b+dy*.09-dx*.052);
      c.lineTo(a+dx*.19+dy*.13*Math.cos(k),b+dy*.19-dx*.13*Math.cos(k));
      c.moveTo(a,b);
    }
  }
  plasma(c,color,w,core??(color===cobalt?"#97e6ff":ice));
}
function flare(c,x,y,r){
  spill(c,x,y,r*1.6,cyan,.72,1);
  c.beginPath();
  for(let i=0;i<16;i++){
    const a=tau*i/16,d=r*(i%2?.13:i%4?.44:1);
    c.lineTo(x+d*Math.cos(a),y+d*Math.sin(a));
  }
  c.closePath();c.fillStyle="#f6feff";c.fill();
}

// A white core follows the server heading. Colour strands run at different
// speeds on either side, leaving the damage line readable even while turning.
export function stormBeam(c,f,time,age,calm,front){
  const length=f.hero.beamLength;
  if(!(length>0))return;
  const angle=f.hero.beamAim??f.visualAim,t=calm?0:time;
  const charge=clamp(1+age/.4),live=age>=0,start=Math.min(length,88);
  const tone=f.isPlayer?"#65efff":"#ff9569";
  const strength=live?Math.min(1,.52+age*9):.05+.48*charge;
  if(front){
    if(f.palmsAt===time)beamFocus(c,f,angle,t,start,strength,charge,calm);
    return;
  }
  c.save();
  if(live&&!calm){
    for(let d=start+15;d<length;d+=88){
      reflect(c,f.x+d*Math.cos(angle),f.y+d*Math.sin(angle)+30,59,
        d%176<88?cyan:cobalt,.61+.14*Math.cos(t*11-d*.041));
    }
  }
  c.translate(f.x,f.y);c.rotate(angle);
  c.lineCap=c.lineJoin="round";
  if(!live){
    c.globalAlpha=.54+.42*charge;c.setLineDash([14,7,3,7]);c.lineDashOffset=-t*70;
    for(const side of [-1,1]){
      const d=side*(19+17*(1-charge));
      c.beginPath();c.moveTo(start,0);c.lineTo(length,d);
      stroke(c,tone,1.6);
    }
    c.setLineDash([]);
    c.beginPath();c.moveTo(start,0);c.lineTo(length,0);stroke(c,tone+"86",1.3);
    c.restore();return;
  }
  c.globalCompositeOperation="lighter";
  c.globalAlpha=strength*(calm?.61:.9);
  const span=length-start;
  if(span>0){
    const heat=c.createLinearGradient(0,-33,0,33);
    heat.addColorStop(0,"#0b63ff00");heat.addColorStop(.4,"#366bff58");
    heat.addColorStop(.5,"#5efcffbe");heat.addColorStop(.6,"#366bff58");
    heat.addColorStop(1,"#0b63ff00");
    c.fillStyle=heat;c.fillRect(start,-33,span,66);
    // Enemy channels keep a warm warning along the edges.
    if(!f.isPlayer){
      c.beginPath();
      for(const d of [-19,19]){c.moveTo(start,d);c.lineTo(length,d)}
      stroke(c,tone+"aa",1.5);
    }
    c.beginPath();c.moveTo(start,0);c.lineTo(length,0);plasma(c,cyan,2.9,"#ffffff");
    if(!calm){
      for(let j=0;j<4;j++){
        c.beginPath();
        const n=Math.ceil(span/4);
        for(let i=0;i<=n;i++){
          const d=span*i/n;
          const envelope=Math.min(1,d/32,(span-d)/32);
          const phase=d*(.049-.006*j)-t*(14-j*1.1)+j*2.35;
          const ripple=3.1*Math.sin(d*.063+t*5+j);
          const y=Math.sin(phase+.58*Math.sin(d*.027+t*4))*(7+j*3+ripple);
          c.lineTo(start+d,y*envelope);
        }
        c.globalAlpha=strength*(j<2?.92:.56);
        plasma(c,j%2?cobalt:cyan,j?1.12:1.55,j%2?"#97e6ff":"#8affff");
      }
      const spans=Math.ceil(span/174);
      for(let i=0;i<spans;i++){
        const d=span/spans,x=start+d*i;
        const height=20+10*Math.sin(i*18-t*9);
        c.globalAlpha=.66;
        bolt(c,x,0,x+d,0,t*12+i*7,height,i%2?cyan:cobalt,1.13);
      }
      for(let i=0;i<Math.min(32,span/20);i++){
        const u=(i*.618+t*(.74+.12*(i%4)))%1;
        const x=start+span*u,y=(i%2?-1:1)*(9+21*u+5*Math.sin(i+t*13));
        c.globalAlpha=Math.sin(u*Math.PI)*.82;
        c.fillStyle=i%4?"#acfeff":"#97e6ff";
        c.fillRect(x,y,Math.min(length-x,2+i%4*2),1.25);
      }
    }
  }
  c.globalAlpha=strength;
  flare(c,length,0,18);
  if(!calm)for(let i=0;i<10;i++){
    const p=i*2.4+t*2,d=(t*3+i*.55)%1;
    const dx=Math.cos(p),dy=Math.sin(p),r=9+d*31;
    c.globalAlpha=1-d;
    c.beginPath();c.moveTo(length+dx*r,dy*r);c.lineTo(length+dx*(r+8),dy*(r+8));
    stroke(c,i%3?tone:"#97e6ff",1.6);
  }
  c.restore();
}

function beamFocus(c,f,angle,t,start,strength,charge,calm){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  c.save();c.translate(f.x,f.y);c.rotate(angle);
  c.globalCompositeOperation="lighter";
  for(const {x,y} of f.palms){
    const u=(x-f.x)*cos+(y-f.y)*sin,v=(y-f.y)*cos-(x-f.x)*sin;
    c.globalAlpha=.14+.34*strength;
    if(!calm)bolt(c,u,v,start,0,t*14+v*.1,9,cobalt,1.24);
    c.beginPath();c.moveTo(u,v);c.bezierCurveTo(u+14,v,start-27,0,start,0);
    plasma(c,cyan,1.95);
    spill(c,u,v,24,cobalt,.46,1);
    if(!calm){
      for(let i=0;i<3;i++){
        const p=t*6+i*2.094,r=9+charge*6+i*2;
        c.beginPath();c.ellipse(u,v,r*.67,r,p*.31,p,p+1.84);
        plasma(c,cobalt,.96,"#97e6ff");
      }
    }
  }
  c.globalAlpha=strength;
  spill(c,start,0,27,cyan,.48,1);
  c.restore();
}

export function gale(c,x,y,r,t,a,calm){
  c.save();c.translate(x,y);
  c.globalCompositeOperation="lighter";
  const size=r/54;
  c.scale(size,size);
  // Foot stays on the projectile, even when the lip leans into the wind.
  // Silt is pulled into the foot before the brighter corkscrew passes it.
  c.save();
  c.globalCompositeOperation="source-over";
  c.scale(1,.44);
  spill(c,0,11,82,cobalt,.18);
  if(!calm)for(let i=0;i<16;i++){
    const u=(i*.618+t*(1.4+.12*(i%4)))%1,p=t*7.1+i*2.4+u*u*3;
    const radius=68-57*u;
    c.save();c.rotate(p);c.translate(radius,0);
    c.globalAlpha=.79*Math.sin(Math.PI*u);
    c.beginPath();c.moveTo(0,0);c.lineTo(3,-2);c.lineTo(1,-6-i%5);c.closePath();
    c.fillStyle=i%3?"#273b50":"#90d9d4";c.fill();c.restore();
  }
  c.restore();
  reflect(c,0,32,55,cobalt,.41);
  if(!calm){
    for(let i=0;i<8;i++){
      const u=(t*2+i*.618)%1,dist=u*127,side=16*Math.sin(i*9+t*5);
      const dx=-dist*Math.cos(a)-side*Math.sin(a),dy=-dist*Math.sin(a)+side*Math.cos(a);
      c.globalAlpha=(1-u)*.58;
      c.beginPath();c.moveTo(dx,dy+12);
      c.quadraticCurveTo(dx*.4,dy*.4-11,0,7);stroke(c,"#0b63ff57",5+i%3);
      stroke(c,"#9bc7ffad",1);
    }
  }
  for(let i=0;i<5;i++){
    const p=t*8+i*2.4;
    c.globalAlpha=.56-i*.09;
    c.beginPath();c.ellipse(0,7,18+9*i,6+i*3,-.13,p,p+3.16);
    plasma(c,i%2?cobalt:cyan,1.3);
  }
  c.save();c.translate(0,7);
  c.transform(1,0,-.116*Math.cos(a),1.08,0,0);
  c.globalAlpha=1;
  spill(c,0,-58,51,"#0056d9",.36,1.53);
  if(spiral.naturalWidth){
    // Interpolate in additive space, including across the loop seam.
    const frame=(t*43)%30,index=Math.floor(frame),mix=frame-index;
    for(let i=0;i<2;i++){
      const n=(index+i)%30;
      c.globalAlpha=.8*(i?mix:1-mix);
      c.drawImage(spiral,n%6*320,Math.floor(n/6)*352,320,352,-86.4,-153.36,172.8,190.08);
    }
  }else{
    for(let i=1;i<=13;i++){
      c.beginPath();c.ellipse(0,-8*i,4.4*i,1.47*i,-.13,i+t*9,i+t*9+4);
      plasma(c,cyan,1.5);
    }
  }
  if(!calm){
    for(let i=0;i<4;i++){
      // Lightning wraps down the flanks, coiling into the bright contact point.
      const p=i*2.4+t*8,h=49+15*Math.sin(p),z=Math.cos(p)*h*.52;
      c.globalAlpha=.53+.21*Math.sin(16*t+i);
      bolt(c,0,0,z,-h,t*11+i*3,8,i%2?cyan:cobalt,1.05);
      bolt(c,z,-h,59*Math.cos(p-.67),-105+16*Math.sin(p-.67),t*11+i,8,i%2?cobalt:cyan,.94);
    }
    for(let i=0;i<23;i++){
      const k=(i*.382+t*(1.16+.19*(i%5)))%1,p=i*7-t*9+2*k,r=15+58*k;
      c.globalAlpha=Math.sin(k*Math.PI)*.76;
      c.beginPath();c.ellipse(0,-111*k,r,r*.32,-.12,p,p+.028+.085*(i%3===0));
      stroke(c,i%3?"#8bcbff":"#97e6ff",1.3);
    }
  }
  c.globalAlpha=1;flare(c,0,0,17);
  c.restore();c.restore();
}

// Hollow compass points double as the hour marks of the one-second wind-up.
function sigilPoint(c,r,size,color){
  c.save();c.translate(r,0);c.scale(size,size);
  c.beginPath();c.moveTo(12,0);c.quadraticCurveTo(3,-1,0,-6);
  c.quadraticCurveTo(-3,-1,-17,0);c.quadraticCurveTo(-3,1,0,6);
  c.quadraticCurveTo(3,1,12,0);c.closePath();
  c.fillStyle="#132646";c.fill();
  plasma(c,color,1.25,color);
  c.beginPath();c.moveTo(3,0);c.lineTo(0,1.9);c.lineTo(-3,0);c.lineTo(0,-1.9);
  c.closePath();c.fillStyle=ice;c.fill();
  c.restore();
}

export function chargeGround(c,r,k,color,t,calm){
  c.save();
  c.lineJoin=c.lineCap="round";
  const pulse=calm?0:Math.sin(t*7);
  c.beginPath();c.arc(0,0,r,0,tau);
  c.fillStyle="#0e2e4946";c.fill();
  c.globalCompositeOperation="lighter";
  spill(c,0,0,r*1.2,"#225fff",.13+.095*k,1);
  spill(c,0,0,r*.78,cobalt,.12+.12*k,1);
  reflect(c,0,r+11,r*.55,color,.31+.19*k);
  c.globalAlpha=.73+.23*k;
  plasma(c,color,1.7,color);
  c.beginPath();c.arc(0,0,r-10,0,tau);stroke(c,color+"94",.95);
  // The perimeter marks the hit radius. A second line fills clockwise.
  c.beginPath();c.arc(0,0,r-10,-tau/4,tau*(k-.25));plasma(c,color,1.43);
  if(!calm){
    c.globalAlpha=.17+.23*k;
    for(let i=0;i<9;i++){
      const p=i*2.4+t*(i%2?.87:-.73),d=(.51+.33*Math.sin(i*4.4+t))*r;
      c.beginPath();c.arc(0,0,d,p,p+1.1);stroke(c,"#6dbbff55",4);
      c.quadraticCurveTo(d*Math.cos(p+1.5),d*Math.sin(p+1.5),0,0);
      stroke(c,"#68caff9d",1.1);
    }
  }
  for(let i=0;i<6;i++){
    const a=tau*i/6;
    const d=r*(.48+.38*clamp(2*k));
    c.globalAlpha=calm?.43:.68+.17*Math.sin(i*5+t*12)+.13*k;
    bolt(c,0,0,d*Math.cos(a),d*Math.sin(a),t*5+i*11,8+4*k,i%2?cyan:cobalt,1.14);
  }
  c.globalAlpha=1;
  for(let i=0;i<16;i++){
    sigilPoint(c,r-(i%2?20:9),i%4===0?1.13:i%2?.57:.8,color);
    c.rotate(tau/16);
  }
  if(!calm){
    c.globalAlpha=.38+.49*k;
    for(let i=0;i<16;i++){
      const p=i*2.4+t*.6,v=(i*.39+t*1.65)%1,d=(1-v)*r*.83;
      c.fillStyle=ice;c.fillRect(Math.cos(p)*d,Math.sin(p)*d,1.6,1.6);
    }
  }
  c.globalAlpha=.83+.17*k;
  flare(c,0,0,8+6*k+1.7*pulse+17*k**8);
  c.restore();
}

// The cloud-to-ground channel holds its main bends through the flash.
// Shorter forks writhe around it and fade before the shock front dissipates.
export function skyStrike(c,phase,age,dark=false){
  const u=age/.345;
  if(u>=1)return;
  const power=(1-u*u)*(.68+.32*Math.cos(age*46)**2);
  const seed=phase+age*7;
  // Interpolate irregular corners instead of oscillating across the whole sky.
  const path=[[0,0],[32,-6],[65,3],[81,-9],[124,1],[157,-31],[206,-14],
    [249,-54],[297,-41],[308,-52],[360,-37],[399,-67],[451,-56],[550,-90]];
  c.beginPath();c.moveTo(0,0);
  for(let i=1;i<path.length;i++){
    const [h,x]=path[i],[prevH,prevX]=path[i-1];
    const end=x+6*Math.cos(phase+2.4*i)+3*Math.sin(seed*2+i);
    path[i][1]=end;
    for(let j=1;j<=6;j++){
      const k=j/6;
      c.lineTo(prevX+(end-prevX)*k+1.9*Math.sin(11*j+seed)*Math.sin(Math.PI*k),-prevH+(prevH-h)*k);
    }
    spill(c,end,-h,69,dark?"#656899":i%3?cyan:cobalt,.28*power,1.52);
  }
  for(const [w,a] of [[48,.033],[33,.061],[23,.11],[16,.22],[11,.34],[7.7,.85]]){
    c.globalAlpha=a*power;stroke(c,dark?"#c2d0fc":w>24?"#0b63ff":"#56baff",w*(1-u*.48));
  }
  if(dark){
    c.globalAlpha=power;stroke(c,"#d1d9ff",15-8*u);
    c.globalAlpha=1-u**4;stroke(c,"#03040b",12-8*u);
  }else{
    c.globalAlpha=power;stroke(c,"#ffffff",5.2-3*u);
  }
  for(let i=1;i<path.length-2;i++){
    const [h,x]=path[i],[H,X]=path[i+2];
    const side=i%2?-1:1,dx=side*(21+36*Math.sin(phase+i*21)**2);
    const d=x+dx,y=-h-(H-h)*(.31+.19*Math.cos(i*13.8+seed));
    const col=dark?"#a8b7e7":i%3?cyan:cobalt;
    c.globalAlpha=power*(.66+.32*Math.cos(phase+i));
    bolt(c,x,-h,d,y,i+seed*3,11,col,1.24);
    if(i%3!==1)bolt(c,d,y,X,-H,seed*2-i,15,col,1.08);
    if(i%2||i%3===1)bolt(c,d,y,d+side*37,y-47,seed+i,11,col,.92);
  }
}

export function thunderHit(c,m,age,calm){
  const u=age/.57,r=m.r;
  if(u<0||u>=1)return;
  const fade=(1-u)**1.35,phase=(m.x*.73+m.y*.11)%tau;
  c.save();c.translate(m.x,m.y);
  c.lineCap=c.lineJoin="round";
  c.globalCompositeOperation="lighter";
  if(!calm){
    for(let i=-1;i<=1;i++)reflect(c,i*r*.6,r*.81,r*.61,i?cyan:cobalt,.81*fade);
    skyStrike(c,phase,age);
  }
  c.globalAlpha=fade*(calm?.52:1);
  spill(c,0,0,r*1.6,"#308aff",.57,1);
  spill(c,0,0,r*.63,cobalt,.59,1);
  const wave=r*(1-.64*(1-u)**7);
  for(let i=0;i<3;i++){
    c.beginPath();c.arc(0,0,wave*(1-.09*i),0,tau);
    stroke(c,i?"#46c9ff9f":"#75e7ff",1.9+i*.6);
  }
  for(let i=0;i<(calm?6:15);i++){
    const a=phase+i*2.4,x=Math.cos(a),y=Math.sin(a);
    const d=r*(.94+.28*Math.cos(i*17.64))*(.79+.24*Math.sqrt(u));
    c.globalAlpha=fade*(i%3?.89:.54);
    bolt(c,8*x,8*y,d*x,d*y,i+age*19,14,i%3?cyan:cobalt,i%2?1.52:1);
    if(calm)continue;
    c.globalAlpha=.51*fade;
    const w=wave*(.88+.12*Math.cos(i*17+u*6));
    c.beginPath();c.arc(0,0,w,a,a+.23);
    plasma(c,cyan,1.7);
    // Diffuse illuminated spray just behind the travelling ring.
    spill(c,w*x,w*y-20*u,r*.37,cyan,.47,1.12);
  }
  if(!calm)for(let i=0;i<42;i++){
    const a=2.4*i,d=r*(.52+.58*(i%8)/7)*Math.sqrt(u);
    const x=d*Math.cos(a),y=d*Math.sin(a)-Math.sin(u*Math.PI)*(i%6)*12;
    c.globalAlpha=fade;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-6*Math.cos(a),y-6*Math.sin(a));
    stroke(c,i%4?"#a8f8ff":"#97e6ff",1.35);
  }
  c.globalAlpha=fade;flare(c,0,0,calm?14:38);
  c.restore();
}

export function shotWake(c,x,y,a,t,heavy,distance,calm){
  c.save();c.translate(x,y);
  const length=Math.min(Math.max(8,distance),heavy?235:181);
  const size=heavy?1.2:.95;
  const color=heavy?cobalt:cyan;
  if(!calm){
    reflect(c,-35*Math.cos(a),32-35*Math.sin(a),75,color,.72);
    reflect(c,-12*Math.cos(a),32-12*Math.sin(a),53,cyan,.65);
  }
  c.rotate(a);
  c.globalCompositeOperation="lighter";
  c.lineJoin=c.lineCap="round";
  spill(c,-26,0,73*size,color,.39,.55);
  const tail=c.createLinearGradient(-length,0,8,0);
  tail.addColorStop(0,"#0b63ff00");tail.addColorStop(.31,"#0b63ff55");
  tail.addColorStop(.64,"#41bfffad");tail.addColorStop(.9,"#79ffffe6");
  tail.addColorStop(1,"white");
  const width=6.5*size;
  c.beginPath();c.moveTo(9,0);
  c.quadraticCurveTo(-25,-width*1.43,-length,0);
  c.quadraticCurveTo(-25,width*1.43,9,0);
  c.fillStyle=tail;c.fill();
  // Fine helixes converge on the gem. Keep the point, not the trail, at the hitbox.
  const count=calm?2:heavy?6:4;
  for(let j=0;j<count;j++){
    const phase=t*(14+j*.81)+j*2.24,amp=size*(j%3===0?16:9);
    const grad=c.createLinearGradient(-length,0,0,0);
    const hue=j%2?"#0b63ff":"#25cfff";
    grad.addColorStop(0,hue+"00");grad.addColorStop(.32,hue+"73");
    grad.addColorStop(.62,hue);grad.addColorStop(1,hue+"00");
    c.beginPath();
    for(let i=0;i<=42;i++){
      const u=i/42,d=u*length;
      const wobble=Math.sin(d*.041-t*6+j)*.78;
      const h=amp*clamp(d/55)*Math.sin(d*(.064+.004*j)-phase+wobble);
      c.lineTo(-d,h);
    }
    c.globalAlpha=j>2?.46:.87;
    plasma(c,grad,j===0?1.85:1.04,grad);
  }
  if(!calm){
    for(let i=0;i<16;i++){
      const u=(i*.382+t*2.7)%1,d=length*u;
      const v=size*(i%2?1:-1)*u*(20+12*Math.sin(i*17+u*5));
      c.globalAlpha=.88*Math.sin(Math.PI*u);
      c.fillStyle=i%3?"#97e6ff":ice;c.fillRect(-d,v,1.3+i%3,1.15);
    }
    c.globalAlpha=.68;
    bolt(c,-Math.min(length,92),0,-13,0,t*16,8,cobalt,.81);
  }
  // A cut crystal with a thin white bevel.
  c.globalCompositeOperation="source-over";c.globalAlpha=.9;
  c.scale(size,size);
  const glint=c.createLinearGradient(-24,-9,-24,9);
  glint.addColorStop(0,heavy?"#0b63ff":"#8affff");
  glint.addColorStop(.4,heavy?"#1648a8":"#188ecd");
  glint.addColorStop(.53,"#dbffff");
  glint.addColorStop(1,"#0b63ff");
  c.beginPath();c.moveTo(9,0);c.lineTo(-27,8.5);c.lineTo(-44,0);
  c.lineTo(-27,-8.5);c.closePath();
  c.fillStyle=glint;c.fill();
  stroke(c,"#a4fcff",1);
  c.globalCompositeOperation="lighter";
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(-44,0);c.lineTo(-27,side*8.5);
    c.lineTo(-18,0);c.lineTo(9,0);stroke(c,"#8effffb0",1);
    if(heavy){
      c.beginPath();c.moveTo(-11,side*6);c.lineTo(-32,side*12);c.lineTo(-49,side*4);
      plasma(c,cobalt,1,"#97e6ff");
    }
  }
  spill(c,3,0,19,"#97e6ff",.81,.51);
  c.restore();
}

// Electric contact only on confirmed hits. Damage numbers remain in the HUD pass.
export function stormImpact(c,x,y,age,calm){
  if(age<0||age>=.2)return;
  const u=age/.2;
  c.save();c.translate(x,y);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=(1-u)**1.4;
  if(!calm){
    for(let i=0;i<6;i++){
      const d=23+32*u,a=i*2.4+age;
      bolt(c,0,0,d*Math.cos(a),d*Math.sin(a),i*12+age*18,7,i%2?cyan:cobalt,1.14);
    }
  }
  flare(c,0,0,calm?11:22);
  c.restore();
}

export function tempest(c,f,t,lift){
  c.save();c.translate(f.x,f.y+24);
  c.globalAlpha*=lift*.54;
  c.globalCompositeOperation="lighter";
  spill(c,0,0,72,"#0b63ff",.47);
  reflect(c,0,20,68,cobalt,.56);
  for(let i=0;i<5;i++){
    const p=t*(i%2?4:-5)+i*2.39;
    c.beginPath();c.ellipse(0,0,32+4*i,9+1.6*i,-.09,p,p+2.7);
    plasma(c,i%2?cyan:cobalt,1.26);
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
    stroke(c,i%2?"#7afcff":"#53bcff",1.6);
  }
  c.restore();
}
