// Keep separate trail histories for each hand of each fighter.
const trails=[new WeakMap(),new WeakMap()];

function aftercut(c,f,t,heel,edge,cut,trails){
  let frames=trails.get(f);
  if(!frames){
    if(cut<.02)return;
    trails.set(f,frames=[]);
  }
  const last=frames.at(-1);
  if(last&&(t<last.t||t-last.t>.09||last.cast!==f.riftCast))frames.length=0;
  while(frames.length&&t-frames[0].t>.118)frames.shift();
  if(cut>.02&&(!frames.length||last.t!==t))frames.push({t,heel,edge,cut,cast:f.riftCast});
  c.save();
  const alpha=c.globalAlpha;
  for(let k=1;k<frames.length;k++){
    const a=frames[k-1],b=frames[k];
    c.globalAlpha=alpha*b.cut*(1-(t-b.t)/.118)**2;
    c.beginPath();c.moveTo(...a.heel);c.lineTo(...a.edge);c.lineTo(...b.edge);c.lineTo(...b.heel);
    c.fillStyle="#a200385c";c.fill();
    c.beginPath();c.moveTo(...a.edge);c.lineTo(...b.edge);
    c.strokeStyle="#ff0c3487";c.lineWidth=3.6;c.stroke();
    c.strokeStyle="#ffd0c0";c.lineWidth=.85;c.stroke();
    c.beginPath();c.moveTo(...a.heel);c.lineTo(...b.heel);
    c.strokeStyle="#ff285580";c.lineWidth=1.4;c.stroke();
  }
  c.restore();
}

function glow(c,x,y,r,ink){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,ink+"a4");light.addColorStop(.38,ink+"43");light.addColorStop(1,ink+"00");
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}

// Build soft-edged curls once per renderer, including worker previews.
// Motion stretches the coloured light around the silhouette in two layers.
let wisps;
function wisp(ink){
  const c=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(96,192):document.createElement("canvas");
  c.width=96;c.height=192;
  const g=c.getContext("2d");
  g.globalCompositeOperation="lighter";
  for(let i=0;i<42;i++){
    const u=i/42,x=48+19*Math.sin(u*6.4-1.6)+6*Math.sin(u*12),y=170-150*u;
    const strength=Math.sin(Math.PI*u);
    g.globalAlpha=.13*strength;
    glow(g,x,y,27-13*u,ink);
    g.globalAlpha=.21*strength;
    glow(g,x+3,y,9-6*u,ink);
  }
  return c;
}

function mantle(c,t,power,front){
  wisps??=[wisp("#d30039"),wisp("#04ff97")];
  const beat=.5+.5*Math.sin(t*3.2);
  const original=c.globalAlpha,alpha=original*.72;
  if(!front){
    c.globalAlpha=alpha*(.55+.28*beat+.15*power);
    glow(c,0,-8,32+9*beat,"#ab0038");
    c.save();c.translate(0,16);c.scale(1,.38);
    glow(c,0,0,29+7*beat,"#16cf87");
    // Paired ripples fade outward, well inside the real Blood Aura tell.
    for(let i=0;i<2;i++){
      const u=(t*.51+i*.5+.32)%1,r=9+u*27;
      const pulse=c.createRadialGradient(0,0,0,0,0,r);
      pulse.addColorStop(.38,"#74012200");
      pulse.addColorStop(.71,i?"#08ee9596":"#ed003eaa");
      pulse.addColorStop(1,"#74012200");
      c.globalAlpha=alpha*.6*Math.sin(Math.PI*u);
      c.fillStyle=pulse;c.fillRect(-r,-r,r*2,r*2);
    }
    c.restore();
  }
  for(let i=0;i<18;i++){
    const green=i%3===0,sign=i%2?1:-1;
    const u=(t*(.33+.023*(i%4))+i*.38197)%1;
    const a=i*4.38+u*1.65+t*.83,depth=Math.sin(a);
    if((depth>0)!==front)continue;
    const r=13+u*6+5*beat+2*Math.sin(i+u*5);
    const x=sign*r*(.77+.3*Math.cos(a)),y=16-u*(front?24:49)+depth*6;
    c.globalAlpha=alpha*Math.sin(Math.PI*u)*(.58+.42*beat)*(front?.59:1);
    c.save();
    c.translate(x,y);
    c.rotate(.42*Math.cos(a)-sign*.2);
    c.scale(sign*(.84+.25*Math.sin(a)),1);
    c.drawImage(wisps[+green],-5,-14,10,19);
    c.restore();
    c.fillStyle=green?"#8bffcc":"#ff3662";
    c.beginPath();c.arc(x+2*Math.cos(a),y-6,.33,0,Math.PI*2);c.fill();
  }
  c.globalAlpha=original;
}

export function reaver(c,f,pose,a,t,power,cuts,front){
  const s=Math.sin(a),d=Math.cos(a);
  function project(m,v,b=0){
    const x=pose[m+12]+pose[m+8]*v+pose[m]*b;
    const y=pose[m+13]+pose[m+9]*v+pose[m+1]*b;
    const z=pose[m+14]+pose[m+10]*v+pose[m+2]*b;
    return [31.2*(s*x-d*y),31.2*(-.484*(d*x+s*y)-.875*z)-8,.484*z-.875*(d*x+s*y)];
  }
  c.save();
  c.globalCompositeOperation="lighter";
  mantle(c,t,power,front);
  for(let i=0;i<2;i++){
    const m=pose.length-32+16*i,cut=cuts[i];
    const [x,y,depth]=project(m,.58);
    if(!front)aftercut(c,f,t,project(m,.28),project(m,.99),cut,trails[i]);
    if((depth>0)===front)glow(c,x,y,5+Math.sin(t*3.2)+6*cut,"#f50022");
  }
  c.restore();
}
