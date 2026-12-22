// Screen-space light is anchored to the same rigid blade matrix as the mesh.
// Keep only a short history per actor, never the shared WebGL pose buffer.
const trails=new WeakMap();

function aftercut(c,f,t,hilt,edge,cut){
  let frames=trails.get(f);
  if(!frames){
    if(!cut)return;
    trails.set(f,frames=[]);
  }
  const last=frames.at(-1);
  if(last&&(t<last.t||t-last.t>.09||last.cast!==f.riftCast))frames.length=0;
  while(frames.length&&t-frames[0].t>.118)frames.shift();
  if(cut>.02&&(!frames.length||last.t!==t))frames.push({t,hilt,edge,cut,cast:f.riftCast});
  if(!frames.length){trails.delete(f);return}
  c.save();
  c.globalCompositeOperation="lighter";
  const alpha=c.globalAlpha;
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i];
    c.globalAlpha=alpha*b.cut*(1-(t-b.t)/.118)**2;
    c.beginPath();c.moveTo(...a.hilt);c.lineTo(...a.edge);c.lineTo(...b.edge);c.lineTo(...b.hilt);
    c.fillStyle="#ff152553";c.fill();
    c.beginPath();c.moveTo(...a.edge);c.lineTo(...b.edge);
    c.strokeStyle="#ff264b98";c.lineWidth=4;c.stroke();
    c.strokeStyle="#ffcc95";c.lineWidth=1.3;c.stroke();
    // Filaments trace the bevel itself, never a full hit-range overlay.
    for(const k of [.48,.79]){
      c.beginPath();
      for(const row of [a,b])c.lineTo(row.hilt[0]*(1-k)+row.edge[0]*k,row.hilt[1]*(1-k)+row.edge[1]*k);
      c.strokeStyle=k>.6?"#ff633a":"#ff1737";c.stroke();
    }
    c.strokeStyle="#ffddd0";c.lineWidth=.68;c.stroke();
  }
  c.restore();
}

function ruby(c,x,y,r){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,"#ff6c48a8");
  light.addColorStop(.38,"#ff102549");
  light.addColorStop(1,"#e9001800");
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}

function eddy(c,[x,y],size,phase,angle,power,front){
  c.save();c.translate(x,y);c.rotate(angle);
  const alpha=c.globalAlpha;
  c.globalCompositeOperation="lighter";
  if(front)ruby(c,0,0,size*(.68+.13*Math.sin(phase*2)+power*.26));
  for(let i=0;i<3;i++){
    if((i===0)!==front)continue;
    const spin=phase*(1+.18*i)+i*2.1;
    const reach=size*(1+.08*power-.195*i);
    for(let n=0;n<3;n++){
      // Taper both ends of each wisp and let the narrow strands peel away.
      c.beginPath();
      for(let side=1;side>=-1;side-=2)for(let k=0;k<=22;k++){
        const j=side===1?k:22-k,a=spin-j*(.105+n*.009);
        const drift=.058*Math.sin(3*a+phase+n*.41)+.082*n*Math.sin(1.7*a-phase);
        const width=[1.54,.48,.19][n]*Math.sin(j*Math.PI/22)*Math.min(1,size/12);
        const r=reach*(1-j*.009+drift)+side*width;
        c.lineTo(.9*r*Math.cos(a),r*Math.sin(a)+.11*r*Math.cos(2*a+phase));
      }
      c.globalAlpha=alpha*(.73+.24*power);
      c.fillStyle=["#e9081731","#ff1725ad","#ff9272"][n];c.fill();
    }
    const px=reach*1.11*Math.cos(spin),py=reach*1.13*Math.sin(spin);
    ruby(c,px,py,2.4);
    if(size<10)continue;
    c.save();c.translate(px,py);c.rotate(-spin*2);c.scale(.79,.79);
    c.globalCompositeOperation="source-over";c.globalAlpha=alpha;
    c.beginPath();c.moveTo(-1.32,-.34);c.lineTo(.41,-2.36);c.lineTo(1.33,.68);c.lineTo(-.5,2.32);c.closePath();
    c.fillStyle="#451526";c.fill();c.strokeStyle="#ed6957";c.lineWidth=.18;c.stroke();
    c.beginPath();c.moveTo(-1.32,-.34);c.lineTo(.41,-2.36);c.lineTo(.17,.13);c.closePath();
    c.fillStyle="#ff4044";c.fill();
    c.beginPath();c.moveTo(.17,.13);c.lineTo(1.33,.68);c.lineTo(-.5,2.32);c.closePath();
    c.fillStyle="#981222";c.fill();c.restore();
  }
  if(front&&size>10){
    for(let i=0;i<9;i++){
      const a=i*2.4+phase*(.8+i%3*.13),u=.5+.5*Math.sin(phase*1.7+i*19);
      const r=size*(.72+.56*u);
      c.globalAlpha=alpha*.85*(1-u);
      c.fillStyle=i%2?"#ff855d":"#ff2232";
      c.fillRect(Math.cos(a)*r,Math.sin(a)*r,.78,.39);
    }
  }
  c.restore();
}

export function reaver(c,f,pose,a,t,power,cut,front){
  const m=pose.length-16,s=Math.sin(a),d=Math.cos(a);
  function project(v){
    const x=pose[m+12]+pose[m+8]*v,y=pose[m+13]+pose[m+9]*v,z=pose[m+14]+pose[m+10]*v;
    return [31.2*(s*x-d*y),31.2*(-.484*(d*x+s*y)-.875*z)-8];
  }
  const core=project(.594),end=project(-.84);
  const angle=Math.atan2(core[1]-end[1],core[0]-end[0]);
  if(!front)aftercut(c,f,t,project(.18),project(.935),cut);
  // Don't paint red through the coat when the axe turns behind its owner.
  const depth=.484*(pose[m+14]+.594*pose[m+10])-.875*
    ((pose[m+12]+.594*pose[m+8])*d+(pose[m+13]+.594*pose[m+9])*s);
  c.save();
  if(front&&depth<0)c.globalAlpha*=Math.min(1,Math.hypot(core[0],core[1]+8)/20)**3;
  eddy(c,core,21,t*3.6,angle,power,front);
  eddy(c,end,6.3,-t*4.5,angle,power,front);
  c.restore();
}
