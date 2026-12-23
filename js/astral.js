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
  for(let i=1;i<=8;i++){
    const f=i/8;
    const w=Math.sin(f*Math.PI)*(Math.sin(phase+i*2.35)+.55*Math.cos(phase*1.7-i*4))*strength/len;
    const px=x+dx*f+dy*w,py=y+dy*f-dx*w;
    c.lineTo(px,py);
    if(i===4){
      c.lineTo(px+dx*.16-dy*.31,py+dy*.16+dx*.31);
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
    nimbus(c,hx,hy-8,32,"#4599ff78");
    nimbus(c,tx,ty-6,29,"#239eff97");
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
    ink.addColorStop(0,"#0946b300");ink.addColorStop(.33,"#208effb5");
    ink.addColorStop(.72,"#38dfffba");ink.addColorStop(1,"#288fff12");
    for(const color of [ink,"#88faff91"]){
      c.fillStyle=color;c.beginPath();c.moveTo(-width,0);
      c.bezierCurveTo(-width+curl,top*.46,bend-width*1.6-curl,top*.57,bend,top);
      c.bezierCurveTo(bend-width*.63-curl,top*.57,width+curl,top*.62,width,0);
      c.quadraticCurveTo(0,width*1.25,-width,0);c.fill();
      c.scale(.44,.74);
    }
    c.restore();
    if(!calm&&!front&&i%3===0){
      const age=(t*1.22+i*.27)%1;
      c.fillStyle="#a5eeee";c.fillRect(x+side*5+bend*age,y-21*age,1.3*(1-age),2*(1-age));
    }
  }
  c.restore();
}

export function astral(c,motion,front,calm,form){
  const {hands,hover,power,active}=motion;
  const t=calm?0:motion.clock;
  c.save();
  c.globalCompositeOperation="lighter";
  const alpha=c.globalAlpha*(form.preview?.57:1);
  c.globalAlpha=alpha;
  if(!front&&!form.preview){
    // The seal stays on the deck while the body and its wake levitate.
    c.save();c.translate(0,22);c.scale(1,.32);
    nimbus(c,0,0,27+4*power,form.halo+"88");
    c.beginPath();c.arc(0,0,11.8,0,2*Math.PI);
    c.strokeStyle=form.halo+"aa";c.lineWidth=2.2;c.stroke();
    c.strokeStyle=form.core;c.lineWidth=.67;c.stroke();
    for(let i=0;i<3;i++){
      const a=i*2.094+t*2;
      c.beginPath();c.arc(0,0,13+.42*Math.cos(t*4+i),a,a+1.28);
      c.strokeStyle=form.arc;c.lineWidth=.48;c.stroke();
    }
    c.restore();
    nimbus(c,0,13-27.3*hover,26+power*7,form.halo+"69");
  }
  c.translate(0,7-27.3*hover);
  // Split each half-turn at the depth plane. The orbit narrows as it falls.
  for(let i=0;i<6;i++){
    const angle=t*(i%2?-3.4:3.85)+i*2.4;
    const r=6+i*3.1+power*3.1,base=15-i*3.1;
    const y=base+.052*r*Math.cos(t*3+i);
    const start=front?0:Math.PI;
    const sweep=(angle%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
    c.beginPath();
    for(let side=1;side>=-1;side-=2)for(let k=0;k<=24;k++){
      const j=side===1?k:24-k,a=start+Math.PI*j/24;
      const d=r+1.23*Math.sin(a*2-angle);
      const width=.15+1.01*(.5+.5*Math.cos(a-angle))**2;
      c.lineTo(Math.cos(a)*d,y+Math.sin(a)*d*.28+Math.cos(a+angle)*1.69
        -3.1*(a/Math.PI-1)+side*width*Math.sin(j*Math.PI/24)**.45);
    }
    c.globalAlpha=alpha*(.32+.065*Math.cos(angle)+.14*power);
    const haze=c.createLinearGradient(-r,0,r,0);
    haze.addColorStop(0,form.halo+"00");haze.addColorStop(.21,i%2?form.halo:form.arc);
    haze.addColorStop(.72,i%2?form.arc:form.core);haze.addColorStop(1,form.halo+"00");
    c.fillStyle=haze;c.fill();
    c.strokeStyle=haze;c.lineWidth=.37;c.stroke();
    if((sweep<Math.PI)!==front)continue;
    const x=r*Math.cos(angle),py=y+r*.28*Math.sin(angle);
    c.globalAlpha=alpha*(.43+.28*power);
    nimbus(c,x,py,4.2,form.arc+"bc");
    if(i%2||power>.4)bolt(c,x,py,.48*x,py-4.1-2.8*Math.sin(t*7+i),angle*6,1.3,form);
  }
  for(let i=0;i<24;i++){
    const k=(i*.618+t*(.4+i%3*.11))%1,a=t*3.2+i*2.39;
    if((Math.sin(a)>0)!==front)continue;
    const r=9+18*k+1.8*Math.sin(a*3);
    const x=Math.cos(a)*r,y=16-29*k+Math.sin(a)*r*.28;
    const size=(.33+.73*Math.sin(k*Math.PI))*(form.preview?.5:1);
    c.globalAlpha=alpha*Math.sin(k*Math.PI);
    c.fillStyle=i%3?form.arc:form.core;
    c.beginPath();c.moveTo(x,y-size*1.52);c.lineTo(x+.58*size,y);
    c.lineTo(x,y+size*1.52);c.lineTo(x-.58*size,y);c.fill();
  }
  c.translate(0,-7+27.3*hover);
  for(let i=0;i<2;i++){
    const {x,y,depth}=hands[i];
    if((depth>-.15)!==front)continue;
    const energy=power*(i===active||motion.brace||motion.sweep||motion.gather?1:.48);
    if(energy>.06&&!calm){
      // A broken seal coils around the wrist, on its true side of the body.
      c.save();c.translate(x,y);c.rotate(t*(i?4:-4));c.scale(1,.76);
      c.globalAlpha=alpha*energy*.86;
      for(let j=0;j<5;j++){
        c.rotate(Math.PI*.4);
        const r=6+energy*6;
        c.beginPath();c.arc(0,0,r,.12,1.05);
        c.strokeStyle=motion.brace||motion.gather?form.core:form.arc;c.lineWidth=.59;c.stroke();
        c.beginPath();c.moveTo(r-1,0);c.lineTo(r+2,-1);c.lineTo(r+1,1);
        c.fillStyle=form.core;c.fill();
      }
      c.restore();
    }
    c.globalAlpha=alpha;
    nimbus(c,x,y,10+energy*6,form.halo+"83");
    nimbus(c,x,y,4+energy*4,form.arc+"98");
    for(let j=0;j<3;j++){
      const a=t*(6+i*1.2)+j*2.094;
      const r=5+1.1*Math.sin(t*7.2+j)+energy*6;
      c.globalAlpha=alpha*(.51+.25*Math.cos(3*a+t*8+j));
      bolt(c,x+Math.cos(a)*r,y+.88*Math.sin(a)*r,x,y,a*4,1.04+energy,form);
    }
    if(!calm&&energy>.45&&front){
      c.globalAlpha=alpha*energy*(motion.brace?.46:.8);
      if(motion.gather||motion.sweep||motion.brace||i===active){
        nimbus(c,x,y,18,form.halo+"78");
        for(let j=0;j<2;j++){
          const a=t*7.4+j*Math.PI;
          bolt(c,x,y,x+14*Math.cos(a),y+11*Math.sin(a),t*13+j,2.4,form);
        }
      }
      bolt(c,x,y,x*.53,y+7+4*Math.sin(t*5),t*21+i,2.1,form);
    }
  }
  c.restore();
}
