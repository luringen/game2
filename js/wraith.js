// Wraith's blade is part of the rig. Project its endpoints with the same
// camera as the WebGL pass so the wake follows both hands, even on a turn.
const tau=2*Math.PI;
const saturate=x=>Math.max(0,Math.min(1,x));

function glow(c,x,y,r,alpha){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,"#a4ff97");
  light.addColorStop(.34,"#28f98288");
  light.addColorStop(1,"#08b36e00");
  c.globalAlpha=alpha;
  c.fillStyle=light;
  c.fillRect(x-r,y-r,2*r,2*r);
}
function slash(c,f,t,tip,guard,power,front,storm,opacity,calm,energy){
  const dt=t-(f.bladeSample??-1);
  // A fixed time window, independent of render rate. The trail is broken
  // on a skipped frame, a new draw, or when the fighter leaves the view.
  if(!front){
    if(dt>.09||dt<0||!power||calm)f.bladeWake=null;
    if(power&&!calm&&dt>0){
      const wake=f.bladeWake??=[];
      if(!wake.length||t-wake.at(-1).t>=.007)wake.push({t,x:tip.x,y:tip.y});
      while(wake.length&&t-wake[0].t>(storm?.135:.095))wake.shift();
    }
    f.bladeSample=t;
  }
  if(front!==(tip.y>-6&&!!power))return;
  const wake=f.bladeWake;
  if(wake?.length>1&&power){
    // Taper the whole wake to a point as the oldest samples fade.
    for(const edge of [1,.91,.72]){
      const weight=edge===1?1.6:!storm&&f.empowered?13:8;
      c.fillStyle=edge===1?"#c5ff87":"#14e991";
      c.globalAlpha=opacity*power*(edge===1?.79:.27);
      c.beginPath();
      for(const sign of [-1,1]){
        for(let n=0;n<wake.length;n++){
          const i=sign<0?n:wake.length-1-n,p=wake[i];
          const scale=edge+sign*weight*i/(wake.length*Math.max(24,Math.hypot(p.x,p.y)));
          c.lineTo(p.x*scale,p.y*scale);
        }
      }
      c.fill();
    }
  }
  // Fireflies run from the crossguard to the point, rising off the bevel.
  const clock=calm?0:t;
  const dx=tip.x-guard.x,dy=tip.y-guard.y;
  for(let i=0;i<4+Math.floor(energy*9);i++){
    const u=(clock*1.35+i*.21)%1;
    const x=guard.x+dx*u+Math.sin(13*u+i)*3.2;
    const y=guard.y+dy*u-5*u*u+Math.cos(14*u+i)*1.8;
    const b=Math.sin(Math.PI*u);
    glow(c,x,y,3.8,opacity*b*.58);
    c.globalAlpha=opacity*b;c.fillStyle="#baff89";
    c.fillRect(x-.4,y-.6,.8,1.2);
  }
  glow(c,tip.x,tip.y,7+energy*9+power*7,opacity*(.32+energy*.26+power*.36));
}

function wind(c,t,front,rise,alpha){
  // Separate halves of each ribbon put the far side behind the fighter.
  const start=front?0:Math.PI;
  for(let i=0;i<8;i++){
    const phase=t*(10+i*.35)+i*2.39;
    const r=(73-i*3.35)*rise;
    const y=16-i*5.7;
    const arc=c.createLinearGradient(-r,0,r,0);
    arc.addColorStop(0,"#19e87622");
    arc.addColorStop(.38,i%2?"#22f797":"#beff64");
    arc.addColorStop(.77,"#39ffe7");
    arc.addColorStop(1,"#56ff6133");
    c.fillStyle=arc;c.globalAlpha=alpha*(front?.68:.84);
    c.beginPath();
    for(let n=0;n<=48;n++){
      const u=n<=24?n:48-n,a=start+u*Math.PI/24;
      const crest=Math.pow(.5+.5*Math.cos(a-phase),2);
      const h=y+Math.sin(a)*r*.58+Math.sin(a*2-phase)*4;
      const width=(i%2?1.65:5.5)*crest+.2;
      c.lineTo(Math.cos(a)*r,h+(n<=24?0:width));
    }
    c.fill();
  }
  for(let i=0;i<23;i++){
    const a=phaseFor(i)+t*(8+i%6),s=Math.sin(a);
    if((s>0)!==front)continue;
    const v=(t*1.65+i*.618)%1,r=(62+v*22)*rise;
    const x=Math.cos(a)*r,y=s*r*.58+16-v*56;
    c.globalAlpha=alpha*Math.sin(v*Math.PI);
    c.strokeStyle=i%3?"#a5ff66":"#46ffdc";c.lineWidth=i%2?.8:1.55;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+s*7,y-Math.cos(a)*4+2);c.stroke();
  }
}
function phaseFor(i){return i*2.39996}

// Copy two recent posed silhouettes at most, never another WebGL draw.
export function cycloneEcho(c,f,t,model){
  const age=t-f.spinAt;
  if(!(age>=0&&age<.4))return;
  const ghosts=f.phantoms??=[];
  c.save();
  c.globalCompositeOperation="lighter";
  for(const g of ghosts){
    const dt=t-g.at;
    if(dt>.14)continue;
    c.globalAlpha=.24*(1-dt/.14);
    c.drawImage(g.image,(g.x-f.x)/1.464-104,(g.y-f.y)/1.464-112,208,208);
  }
  c.restore();
  if(ghosts.length&&t-ghosts.at(-1).at<.058)return;
  const sample=ghosts.length===2?ghosts.shift():{image:document.createElement("canvas")};
  const image=sample.image;
  if(image.width!==192)image.width=image.height=192;
  const pen=image.getContext("2d");
  pen.globalCompositeOperation="copy";pen.drawImage(model,0,0,192,192);
  pen.globalCompositeOperation="source-in";pen.fillStyle="#18ed99";pen.fillRect(0,0,192,192);
  Object.assign(sample,{x:f.x,y:f.y,at:t});
  ghosts.push(sample);
}

export function bladeFX(c,f,motion,t,front,calm,scale){
  if(f.unarmed)return;
  const opacity=c.globalAlpha;
  const age=t-f.spinAt,storm=age>=0&&age<.4;
  const clock=calm?0:t,energy=(f.hero?.fury||0)/100+motion.glide*.75;
  c.save();
  c.globalCompositeOperation="lighter";
  if(storm){
    const rise=saturate(age/.065)*saturate((.4-age)/.07);
    if(!front)glow(c,0,9,80,opacity*.23*rise);
    wind(c,clock,front,.71+.36*rise,opacity*rise*(calm?.43:1));
  }
  const feast=(t-f.feastAt-.1)/.125;
  if(feast>=0&&feast<1)for(let i=0;i<8;i++){
    const u=saturate(feast*1.35-(i%4)*.11),a=phaseFor(i)+u*1.8;
    if((Math.sin(a)>0)!==front)continue;
    const r=52*(1-u),x=Math.cos(a)*r,y=Math.sin(a)*r*.56-9-u*6;
    const alpha=opacity*Math.sin(u*Math.PI);
    glow(c,x,y,9,alpha);
    c.strokeStyle="#baffda";c.lineWidth=1.6;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x*1.15,y-4,x*1.24,y+2);c.stroke();
  }
  const pulse=(t-f.healPulse)/.15;
  if(front&&pulse>=0&&pulse<1)glow(c,0,-8,26+26*pulse,opacity*.61*(1-pulse));
  if(motion.glide)for(let i=0;i<13;i++){
    const u=(clock*1.5+i*.618)%1,a=phaseFor(i)+clock*3;
    if((Math.sin(a)>0)!==front)continue;
    const x=Math.cos(a)*19-34*u*(f.walkX||0),y=18-24*u+Math.sin(a)*6-24*u*(f.walkY||0);
    glow(c,x,y,7,opacity*motion.glide*Math.sin(u*Math.PI)*.74);
    c.fillStyle="#36edac";c.beginPath();c.moveTo(x-2,y);
    c.quadraticCurveTo(x+2,y-2,x+4*Math.sin(a),y-13*u);
    c.quadraticCurveTo(x+3,y,x-2,y);c.fill();
  }
  const tip={x:motion.tip.x/1.2,y:motion.tip.y/1.2};
  slash(c,f,t,tip,motion.guard,motion.power,front,storm,opacity,calm,energy);
  c.restore();
}

export function spectralGround(c,f,t,calm){
  const wave=f.dreadWave,u=(t-wave?.at)/.31;
  if(u>=0&&u<1){
    c.save();c.translate(wave.x,wave.y);
    const r=wave.radius*(1-(1-u)**3);
    c.globalCompositeOperation="lighter";
    c.globalAlpha=(1-u)*(calm?.44:.82);
    c.strokeStyle="#42ffac";c.lineWidth=3;
    c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    c.lineWidth=1.4;
    for(let i=0;i<18;i++){
      const a=i*tau/18+u*.36;
      c.beginPath();c.arc(0,0,r*.94,a,a+.17);c.stroke();
    }
    c.restore();
  }
  const age=t-f.deathlessAt;
  if(age>=0&&age<3){
    c.save();c.translate(f.x,f.y+24);
    c.strokeStyle="#63ffc7";c.lineWidth=3;
    c.beginPath();c.ellipse(0,0,46,19,0,-Math.PI/2,tau*(1-age/3)-Math.PI/2);c.stroke();
    c.restore();
  }
}

export function dreadMark(c,x,y,t){
  c.save();c.translate(x,y+1.4*Math.sin(t*5));
  c.beginPath();c.moveTo(-10,-8);c.lineTo(-4,-4);c.lineTo(0,-7);c.lineTo(4,-4);
  c.lineTo(10,-8);c.lineTo(7,1);c.lineTo(0,9);c.lineTo(-7,1);c.closePath();
  c.fillStyle="#041516";c.fill();
  c.strokeStyle="#50ffa6";c.lineWidth=1.6;c.stroke();
  c.fillStyle="#a5ffbe";c.fillRect(-5,-1,3,3);c.fillRect(2,-1,3,3);
  c.restore();
}
