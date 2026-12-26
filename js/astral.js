function nimbus(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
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
    nimbus(c,hx,hy-8,25,"#00e78565");
    nimbus(c,tx,ty-6,24,"#00fa826c");
  }
  const refined=f.sceneDetail>=2&&!f.previewRim;
  c.globalAlpha*=refined?(front?.21:.36):(front?.42:.51);
  // Curl each tongue in a different phase, with the root tucked under the coat.
  const count=front?6:14;
  for(let i=0;i<count;i++){
    const side=i%2?1:-1;
    const u=front?.65+.32*i/count:i/count;
    const phase=t*5+i*2.39;
    const width=(front?2.4:refined?4.4:5.5)*(1+.18*Math.cos(phase));
    const span=front?9:10+4*Math.sin(u*Math.PI)-3*Math.hypot(dx,dy);
    const x=hx+(tx-hx)*u+side*span*(.82-.52*u*u);
    const y=hy+(ty-hy)*u+1.6*Math.cos(phase);
    const h=(front?9:13)+4*Math.sin(phase*.85)+3*motion.power;
    const bend=side*(4+2*Math.cos(phase))-(front?6:11+4*Math.sin(phase*1.27))*dx;
    const top=-h-5*dy;
    const curl=4.5*Math.sin(phase);
    c.save();c.translate(x,y);
    const ink=c.createLinearGradient(0,4,bend,top);
    ink.addColorStop(0,"#00383000");ink.addColorStop(.33,"#00cc76b5");
    ink.addColorStop(.72,"#22fe9bbf");ink.addColorStop(1,"#00ff9312");
    let core="#74ffbd91";
    if(refined){
      core=c.createLinearGradient(0,2,bend,top);
      core.addColorStop(0,"#18ff8822");
      core.addColorStop(.42,"#93ffcbba");
      core.addColorStop(1,"#63ffb300");
    }
    for(const color of [ink,core]){
      c.fillStyle=color;c.beginPath();c.moveTo(-width,0);
      c.bezierCurveTo(-width+curl,top*.46,bend-width*1.6-curl,top*.57,bend,top);
      c.bezierCurveTo(bend-width*.63-curl,top*.57,width+curl,top*.62,width,0);
      c.quadraticCurveTo(0,width*1.25,-width,0);c.fill();
      c.scale(.44,.74);
    }
    c.restore();
    if(!calm&&!front&&i%3===0){
      const age=(t*1.22+i*.27)%1;
      c.fillStyle="#b0ffdf";c.fillRect(x+side*5+bend*age,y-21*age,1.3*(1-age),2*(1-age));
    }
  }
  c.restore();
}
