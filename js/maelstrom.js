// The storm is driven by the island clock, which pauses in the Trial.
// Locations are luminous spires in chart space. No gameplay hit or collision.
import {tidePower} from "./harbor-shrines.js";

const TAU=Math.PI*2;
// Offsets from the court, or from the indexed portal for the side strikes.
const spires=[[-59,-193],[0,-14,1],[59,109],[0,-15,3],[59,-193],[-59,109]];
const proximity=(g,x,y)=>g.player?Math.max(0,1-Math.hypot(g.player.x-x,g.player.y-y)/1640):0;

export function reachSync(g,prev,p,sfx){
  if(p?.phase!=="islands"||!p.carriedBank){
    g.reachStorm=null;
    return;
  }
  const cycle=Math.floor((p.elapsed+7)/13);
  // Model Map shares the bank rules, but has no Maelstrom lightning.
  if(!g.layout[7].model&&prev?.phase==="islands"&&cycle>Math.floor((prev.elapsed+7)/13)){
    const [dx,dy,gate]=spires[(cycle-1)%spires.length];
    const {scale:S,objective,runes}=g.layout[7];
    const [cx,cy]=gate==null?objective:runes[gate],x=cx/S+dx,y=cy/S+dy;
    const k=proximity(g,x*S,y*S);
    g.reachStorm={x,y,at:g.time,cycle,paths:[]};
    // Attenuate the crack over distance. Leave only rolling surf far away.
    const gain=.07+.39*k;
    sfx.brush(.14,5400,620,.32*k);
    sfx.brush(.53,1300,85,gain,.035);
    sfx.brush(1.7,210,48,gain,.14+.26*(1-k));
    sfx.thump(109,32,.76,gain*.54);
  }
  if(prev?.phase!=="islands")return;
  // The server sends only the positions of cleared camps.
  for(const [x,y] of p.camps){
    const k=proximity(g,x,y);
    if(k&&!prev.camps.some(c=>c[0]===x&&c[1]===y)){
      sfx.brush(.56,310,2700,.19*k);
      sfx.thump(1450,2180,.32,.052*k);
    }
  }
  for(const [x,y] of prev.camps){
    const k=proximity(g,x,y);
    if(k&&!p.camps.some(c=>c[0]===x&&c[1]===y)){
      sfx.brush(.48,1750,215,.18*k);
      sfx.thump(198,53,.28,.19*k);
    }
  }
}

export function stormFrame(g){
  const strike=g.reachStorm;
  if(!strike||g.calm)return null;
  const age=g.time-strike.at;
  if(age<0||age>.87)return null;
  const power=Math.exp(-age*8)+.68*Math.exp(-Math.abs(age-.19)*22);
  return {...strike,age,power};
}

function halo(c,x,y,r,tint){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,tint);light.addColorStop(1,tint.slice(0,7)+"00");
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}
function spark(c,x,y,r){
  c.beginPath();c.moveTo(x,y-r*2);c.lineTo(x+.24*r,y-.26*r);c.lineTo(x+r,y);
  c.lineTo(x+.24*r,y+.26*r);c.lineTo(x,y+r*2);c.lineTo(x-.24*r,y+.26*r);
  c.lineTo(x-r,y);c.lineTo(x-.24*r,y-.26*r);c.fill();
}
function sigil(c,x,y,t,hue){
  c.save();c.translate(x,y);c.scale(1,.79);
  const a=.5+.5*Math.sin(t*1.78);
  halo(c,0,0,41,hue+"4a");
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);
    c.strokeStyle="#291807b0";c.lineWidth=1.5;
    c.beginPath();c.arc(0,0,21,.14,1.43);c.stroke();
    c.strokeStyle="#d99743c0";c.lineWidth=.48;c.stroke();
    c.fillStyle="#ffdd94";spark(c,0,21,2.1);
  }
  c.rotate(Math.PI/4);
  for(const [r,tint] of [[13.4,"#211408c7"],[12.6,"#efb870"],[11.8,"#041723"],[10.6,hue],[9,"#06151b"]]){
    c.fillStyle=tint;c.fillRect(-r,-r,r*2,r*2);
  }
  halo(c,0,0,16,hue+"84");
  c.fillStyle=hue;c.fillRect(-5,-5,10,10);
  c.fillStyle="#fffbe3";c.fillRect(-3,-3,6,6);
  c.rotate(-Math.PI/4);c.fillStyle="#fffbdf";spark(c,0,-15,1.2+1.35*a);
  c.restore();
}
function strike(c,s){
  const {x,y,power,cycle,age}=s;
  c.save();c.translate(x,y);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=Math.min(1,power);
  halo(c,0,0,70,"#48cfff8e");halo(c,0,0,18,"#d1ffff");
  if(age<.39){
    // Subdivide the bolt once per stroke, keeping branches fixed as it fades.
    const stroke=age>.17?2:1;
    const cache=s.paths;
    if(!cache[stroke]){
      let seed=cycle*151+stroke*43;
      const rand=()=>((seed=seed*16807%2147483647)/2147483647-.5);
      const core=new Path2D(),fingers=new Path2D();
      function arc(path,x,y,a,b,n){
        if(!n){path.lineTo(a,b);return}
        const d=Math.hypot(a-x,b-y),u=(x+a)*.5+rand()*d*.38,v=(y+b)*.5+rand()*d*.13;
        arc(path,x,y,u,v,n-1);
        if(n===4&&path===core){
          fingers.moveTo(u,v);
          arc(fingers,u,v,u+rand()*88,v-14-rand()*25,4);
        }
        arc(path,u,v,a,b,n-1);
      }
      core.moveTo(0,0);
      arc(core,0,0,rand()*80,-245,7);
      cache[stroke]=[core,fingers];
    }
    const [core,fingers]=cache[stroke];
    c.lineJoin="round";
    for(const [width,col] of [[7,"#4280ff14"],[2.4,"#289bf360"],[1,"#69dbffd0"],[.46,"#ffffff"]]){
      c.strokeStyle=col;c.lineWidth=width;c.stroke(core);
      c.lineWidth=width*.34;c.stroke(fingers);
    }
  }
  c.globalAlpha=Math.max(0,1-age*1.22);
  c.fillStyle="#acfff6";
  for(let i=0;i<17;i++)spark(c,Math.sin(i*4.8)*age*54,42*age*age-age*(14+i*3),.86);
  c.restore();
}

export function reachArt(c,g,s,t,visible){
  const world=g.layout[7];
  c.save();
  for(let i=0;i<4;i++){
    const [x,y]=g.layout[3][i],u=x/s.S,v=y/s.S;
    if(visible(u,v,46))sigil(c,u,v,t,world.bases[i].color);
    const [a,b]=s.runes[i];
    if(!visible(a,b,70))continue;
    const k=g.calm?0:tidePower(g.layout,i,t);
    c.save();c.translate(a,b);c.globalCompositeOperation="lighter";
    c.fillStyle="#80fff4";
    for(let j=0;j<14;j++){
      const f=(t*.34+j*.61)%1,angle=j*2.4+t*1.5,r=22+f*(7+k*19);
      c.globalAlpha=Math.sin(f*Math.PI)*(.6+.4*k);
      spark(c,Math.cos(angle)*r,Math.sin(angle)*r*.61-28*f,.72+k);
    }
    if(k>0){
      c.globalAlpha=k;halo(c,0,0,56,"#57ffe7a0");
      c.strokeStyle="#abfff2";c.lineWidth=.88;
      c.beginPath();c.ellipse(0,0,60-33*k,41-21*k,0,0,TAU);c.stroke();
    }
    c.restore();
  }
  const [x,y]=s.center;
  if(visible(x,y,170)){
    // Only the four neutral crews have a gilded floor seal. It goes dark
    // with the last guard and returns with the pack, with no countdown.
    for(const camp of world.camps){
      if(!camp.goldBonus)continue;
      const [u,v]=camp.groups[0].center;
      if(g.port.camps?.some(([a,b])=>u===a&&v===b))continue;
      c.save();c.translate(u/s.S,v/s.S);c.scale(1,.82);
      const pulse=g.calm?0:Math.sin(t*2.7+u);
      halo(c,0,0,42,"#ffab213d");
      c.strokeStyle="#f1bb66";c.lineWidth=.55;c.globalAlpha=.72+pulse*.11;
      for(let j=0;j<4;j++){
        c.rotate(Math.PI/2);
        c.beginPath();c.arc(0,0,29,.15,1.42);c.stroke();
        c.fillStyle="#ffe699";spark(c,0,29,1.65);
      }
      c.restore();
    }
    c.save();c.translate(x,y);c.globalCompositeOperation="lighter";
    c.fillStyle="#91ffe8";
    for(let j=0;j<(g.detail?64:24);j++){
      const f=(t*.26+j*.618)%1,angle=j*2.4+t*.37+f*.42,r=53+82*(1-f);
      c.globalAlpha=.66*Math.sin(f*Math.PI);
      spark(c,Math.cos(angle)*r,Math.sin(angle)*r*.78-16*f,.33+.54*Math.sin(j*31)**2);
    }
    c.restore();
  }
  if(s.storm&&visible(s.storm.x,s.storm.y,250))strike(c,s.storm);
  c.restore();
}

// A short spray at the victim and a second one at the animated bag socket.
export function goldBurst(c,from,to,age){
  c.save();c.globalCompositeOperation="lighter";
  for(let j=0;j<2;j++){
    const {x,y}=j?to:from,u=(age-j*.46)/.6;
    if(u<0||u>=1)continue;
    c.globalAlpha=(1-u)**2;halo(c,x,y,76,"#ffab2ec4");
    c.fillStyle="#ffe395";
    for(let i=0;i<22;i++){
      const a=i*2.4+j,r=(16+71*(1-(1-u)**3))*(.62+.37*Math.sin(i*13.9));
      spark(c,x+r*Math.cos(a),y+r*Math.sin(a)-19*u,2.4+.9*Math.cos(a));
    }
  }
  c.restore();
}
