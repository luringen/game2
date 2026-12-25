// The wake is split at the plane of the body. Projected hands and filaments
// on the far side pass behind the solid model while it banks into turns.
function nimbus(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function bolt(c,x,y,u,v,phase,strength,form){
  const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1;
  c.beginPath();c.moveTo(x,y);
  for(let i=1;i<=10;i++){
    const f=i/10;
    const curl=.64*Math.sin(phase+f*7)+.33*Math.sin(phase*1.6-f*17)+.25*Math.cos(phase*1.9+i*2.4);
    const w=Math.sin(f*Math.PI)*curl*strength/len;
    const px=x+dx*f+dy*w,py=y+dy*f-dx*w;
    c.lineTo(px,py);
    if(i===4){
      c.lineTo(px+dx*.12-dy*.13,py+dy*.12+dx*.13);
      c.lineTo(px+dx*.26-dy*.17,py+dy*.26+dx*.17);
      c.moveTo(px,py);
    }
  }
  c.strokeStyle=form.halo+"52";c.lineWidth=1.86;c.stroke();
  c.strokeStyle=form.arc;c.lineWidth=.51;c.stroke();
  c.strokeStyle=form.core;c.lineWidth=.24;c.stroke();
}

// Position the fire between the animated collar and the end of Wick's tail.
// Separate passes keep hot cores behind the lantern grille and casting hand.
export function soulFire(c,motion,f,front,calm){
  const [[hx,hy],[tx,ty]]=motion.aura;
  const t=calm?0:motion.clock;
  const dx=f.walkX||0,dy=f.walkY||0;
  c.save();
  if(f.previewRim)c.globalAlpha*=.48;
  c.globalCompositeOperation="lighter";
  if(!front){
    nimbus(c,hx,hy-8,32,"#dc002e94");
    nimbus(c,tx,ty-6,29,"#fa003592");
  }
  c.globalAlpha*=front?.47:.68;
  // Curl each tongue in a different phase, with the root tucked under the coat.
  const count=front?6:14;
  for(let i=0;i<count;i++){
    const side=i%2?1:-1;
    const u=front?.65+.32*i/count:i/count;
    const phase=t*5+i*2.39;
    const width=(front?2.4:5.5)*(1+.18*Math.cos(phase));
    const span=front?9:10+4*Math.sin(u*Math.PI)-3*Math.hypot(dx,dy);
    const x=hx+(tx-hx)*u+side*span*(1-.63*u*u);
    const y=hy+(ty-hy)*u+1.6*Math.cos(phase);
    const h=(front?10:17)+4*Math.sin(phase*.85)+3*motion.power;
    const bend=side*(4+2*Math.cos(phase))-(front?6:11+4*Math.sin(phase*1.27))*dx;
    const top=-h-5*dy;
    const curl=4.5*Math.sin(phase);
    c.save();c.translate(x,y);
    const ink=c.createLinearGradient(0,4,bend,top);
    ink.addColorStop(0,"#59001900");ink.addColorStop(.33,"#e2002db5");
    ink.addColorStop(.72,"#ff163dbf");ink.addColorStop(1,"#ec073012");
    for(const color of [ink,"#ff626a91"]){
      c.fillStyle=color;c.beginPath();c.moveTo(-width,0);
      c.bezierCurveTo(-width+curl,top*.46,bend-width*1.6-curl,top*.57,bend,top);
      c.bezierCurveTo(bend-width*.63-curl,top*.57,width+curl,top*.62,width,0);
      c.quadraticCurveTo(0,width*1.25,-width,0);c.fill();
      c.scale(.44,.74);
    }
    c.restore();
    if(!calm&&!front&&i%3===0){
      const age=(t*1.22+i*.27)%1;
      c.fillStyle="#ff8992";c.fillRect(x+side*5+bend*age,y-21*age,1.3*(1-age),2*(1-age));
    }
  }
  c.restore();
}

const guard={halo:"#7f21fb",arc:"#ab51ff",core:"#f6d2ff"};
const storm={halo:"#5429fc",arc:"#337bff",core:"#ddeaff"};

// Record a short ribbon in actor space so the wake can't bridge a teleport.
// Keep a small, time-bounded history even on high refresh displays.
function trail(c,f,motion,front,alpha){
  const t=motion.clock,history=f.arcTrail??=[];
  if(history.length&&history.at(-1).time>t)history.length=0;
  while(history.length&&t-history[0].time>.088)history.shift();
  if(!front&&motion.power>.05&&(!history.length||t-history.at(-1).time>=1/120)){
    history.push({time:t,hands:motion.hands,strength:motion.energy});
  }
  for(let i=0;i<2;i++){
    let from=motion.hands[i];
    for(let j=history.length-1;j>=0;j--){
      const key=history[j],to=key.hands[i];
      const width=(1-(t-key.time)/.088)*key.strength[i];
      if((from.depth>-.15)===front&&width>.04){
        c.globalAlpha=alpha*width*.55;
        c.beginPath();c.moveTo(from.x,from.y);c.lineTo(to.x,to.y);
        c.strokeStyle=guard.halo;c.lineWidth=4.2*width;c.stroke();
        c.strokeStyle=storm.arc;c.lineWidth=1.6*width;c.stroke();
      }
      from=to;
    }
  }
}

export function astral(c,motion,front,calm,form,f){
  if(f.fallen)return;
  const {hands,shoulders,power,energy}=motion,t=calm?0:motion.clock;
  c.save();
  c.globalCompositeOperation="lighter";
  c.lineCap="round";
  const alpha=c.globalAlpha*(form.preview?.60:.79);
  if(!calm&&!f.restingDummy)trail(c,f,motion,front,alpha);
  for(let i=0;i<2;i++){
    const sign=i?1:-1,guardPoint=shoulders[i];
    const shimmer=.75+.19*Math.sin(t*5.2)+.32*power;
    const pulse=.55+.19*Math.sin(t*5.2+i*.68)+.58*energy[i];
    const {x,y,depth}=hands[i];
    if(!front){
      c.globalAlpha=alpha*shimmer;
      nimbus(c,guardPoint.x,guardPoint.y,10+power*4,"#8215ff9b");
      nimbus(c,x,y,10+energy[i]*5,"#573aff88");
    }
    if((guardPoint.depth>.08)===front){
      const {x:sx,y:sy}=guardPoint;
      c.globalAlpha=alpha*shimmer;
      nimbus(c,sx,sy,7+2*power,"#921fff77");
      if(!calm){
        const lift=Math.sin(t*6)*1.1;
        bolt(c,sx-sign*3,sy-1,sx+sign*3.1,sy-2.1+lift,9*t,1.2,guard);
        for(let j=0;j<3;j++){
          const u=(t*(.65+.08*j)+.38*j)%1;
          c.globalAlpha=alpha*shimmer*Math.sin(Math.PI*u);
          c.fillStyle=j?"#bd74ff":"#e7d6ff";
          c.fillRect(sx+sign*(2+2*Math.cos(j+t*4)+u),sy-2-7*u,.42,.66);
        }
      }
    }
    if((depth>-.15)!==front)continue;
    c.globalAlpha=alpha*pulse;
    nimbus(c,x,y,9+4*energy[i],"#663fff96");
    nimbus(c,x,y,5+2*energy[i],"#198fffd9");
    // Forms retain their own colour at the centre of the discharge.
    nimbus(c,x,y,2+1.6*energy[i],form.arc+"84");
    if(calm)continue;
    for(let j=0;j<3;j++){
      const a=t*(5.2+i)+j*2.094,r=3.65+.74*Math.sin(t*7.2+j)+energy[i]*2.1;
      const dx=Math.cos(a)*r,dy=Math.sin(a)*r*.9;
      c.globalAlpha=alpha*pulse*(.68+.26*Math.cos(3*a+t*8+j));
      bolt(c,x+dx,y+dy,x-.54*dy,y+.54*dx,a*3.4,1.25+.8*energy[i],j===1?guard:storm);
      const u=(t*1.89+.37*j)%1;
      c.fillStyle=j?"#b985ff":"#80dcff";
      c.fillRect(x+dx*(1+u),y+dy-5*u,.68*(1-u),.88*(1-u));
    }
  }
  if(front&&power>.32&&!calm&&hands.every(h=>h.depth>-.15)){
    const [a,b]=hands;
    const gap=Math.hypot(a.x-b.x,a.y-b.y);
    if(gap<17&&gap>2){
      c.globalAlpha=alpha*power*.77;
      bolt(c,a.x,a.y,b.x,b.y,t*19,1.6,storm);
    }
  }
  c.restore();
}
