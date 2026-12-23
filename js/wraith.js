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
function slash(c,f,t,tip,guard,power,front,storm,opacity,calm){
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
      const weight=edge===1?1.6:8;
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
  for(let i=0;i<5;i++){
    const u=(clock*1.35+i*.21)%1;
    const x=guard.x+dx*u+Math.sin(13*u+i)*3.2;
    const y=guard.y+dy*u-5*u*u+Math.cos(14*u+i)*1.8;
    const b=Math.sin(Math.PI*u);
    glow(c,x,y,3.8,opacity*b*.58);
    c.globalAlpha=opacity*b;c.fillStyle="#baff89";
    c.fillRect(x-.4,y-.6,.8,1.2);
  }
  glow(c,tip.x,tip.y,8+power*7,opacity*(.39+power*.4));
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

export function bladeFX(c,f,motion,t,front,calm,scale){
  if(f.unarmed)return;
  const opacity=c.globalAlpha;
  const age=t-f.spinAt,storm=age>=0&&age<3;
  const clock=calm?0:t;
  c.save();
  c.globalCompositeOperation="lighter";
  if(storm){
    // Bladestorm still deals damage over the original area on the floor.
    c.save();
    c.scale(1/scale,1/scale);
    const rise=saturate(age/.13)*saturate((3-age)/.18);
    if(!front)glow(c,0,9,80,opacity*.23*rise);
    wind(c,clock,front,.65+.35*rise,opacity*rise*(calm?.43:1));
    c.restore();
  }
  if(f.hero?.siphon){
    if(!front)glow(c,0,14,31,opacity*.32);
    for(let i=0;i<12;i++){
      const v=(i/12+clock*.82)%1,a=phaseFor(i)+clock*3.6;
      if((Math.sin(a)>0)!==front)continue;
      const x=Math.cos(a)*(23-v*14),y=18-43*v+Math.sin(a)*7;
      c.globalAlpha=opacity*Math.sin(v*Math.PI);c.fillStyle="#a5ff66";
      c.fillRect(x-.65,y-2,1.3,4);c.fillRect(x-2,y-.65,4,1.3);
    }
  }
  const tip={x:motion.tip.x/1.2,y:motion.tip.y/1.2};
  slash(c,f,t,tip,motion.guard,motion.power,front,storm,opacity,calm);
  c.restore();
}

export function deathless(c,f,t){
  const remaining=Math.max(0,f.hero.revive-(t-f.heroAt));
  if(!remaining)return;
  const v=1-remaining/2;
  c.save();c.translate(f.x,f.y);
  c.globalCompositeOperation="lighter";
  glow(c,0,-12,71,.24+v*.45);
  c.lineWidth=3;c.strokeStyle="#96ff83";
  c.beginPath();c.ellipse(0,0,53,35,0,-Math.PI/2,tau*v-Math.PI/2);c.stroke();
  for(let i=0;i<15;i++){
    const k=(v*2+i/15)%1,a=phaseFor(i)+v*tau;
    const r=48*(1-k);
    glow(c,Math.cos(a)*r,Math.sin(a)*r*.65-k*68,6,Math.sin(k*Math.PI));
  }
  c.restore();
}
