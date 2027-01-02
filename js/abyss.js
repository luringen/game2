import {legendary} from "./legendary.js";
import {sovereign} from "./sovereign-colors.js";
import {drawEffects} from "./spell-vfx.js";

const tau=Math.PI*2;
const sat=x=>Math.max(0,Math.min(1,x));
const sea=["#011d2d","#006968","#19ebda","#dffffa"];
const night=["#10091e","#4b1385","#be48ff","#ffe2ff"];
const venom=["#001911","#006843","#24ff83","#dbffe6"];
const emerald=["#031311","#00635c","#00e5c3","#72ffe5"];
const palette=(wet,skin)=>wet?legendary(skin)?.palette??sea:skin==="emerald_sovereign"?emerald:skin==="netherwing"?venom:sovereign(skin)?.palette??night;
export const abyssHero=key=>key==="siren"||key==="shadowgem";
function stroke(c,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function halo(c,x,y,r,color){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}
function crystal(c,x,y,a,h,p){
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.moveTo(0,-h);c.lineTo(.38*h,.28*h);c.lineTo(0,.84*h);c.lineTo(-.39*h,.34*h);c.closePath();
  c.fillStyle=p[0];c.fill();stroke(c,p[2],.9);
  c.beginPath();c.moveTo(0,-h);c.lineTo(-.39*h,.34*h);c.lineTo(.09*h,.13*h);
  c.fillStyle=p[1];c.fill();stroke(c,p[3],.65);
  c.beginPath();c.moveTo(.09*h,.13*h);c.lineTo(.38*h,.28*h);c.lineTo(0,.84*h);
  c.fillStyle=p[2];c.fill();c.restore();
}

// Pressure, freeze and collapse all originate at confirmed contacts.
// The only inferred events are small non-damaging wake ends.
export function abyssImpact(c,key,m,age,calm,detail=2,skin=m.actor?.skin??m.skin){
  const wet=key==="siren",p=palette(wet,skin);
  const u=sat(age/(m.miss?.25:.41)),k=1-u;
  if(u>=1)return;
  const power=m.miss?.44:m.slot==="legend_ultimate"?1.24:m.strong?1.09:.86;
  c.save();c.translate(m.x,m.y);c.rotate(m.a||0);c.scale(power,power);
  c.globalAlpha*=k*k*(calm?.5:1);
  const reach=wet?Math.sqrt(u):u<.13?.46-3*u:.07+Math.sqrt(u-.13);
  halo(c,0,0,54,p[2]+"bd");
  if(wet&&!m.miss){
    c.beginPath();c.ellipse(0,0,10+reach*44,6+reach*33,0,0,tau);
    stroke(c,(p===sea?"#17eedb61":p[2]+"61"),7*k);stroke(c,(p===sea?"#b2fffbdd":p[3]+"dd"),1.3);
  }
  if(!calm)for(let i=0;i<6+4*detail;i++){
    const a=2.4*i,r=(28+32*(.5+.5*Math.cos(i*13)))*reach;
    const dx=Math.cos(a),dy=Math.sin(a);
    const x=(m.wall?-Math.abs(dx):dx+.34)*r,y=dy*r-(wet?8*Math.sin(u*Math.PI):0);
    if(wet){
      c.beginPath();c.moveTo(x*.34,y*.34);c.quadraticCurveTo(x*.84,y*.55-9*k,x,y);
      stroke(c,i%2?(p===sea?"#29efce9e":p[2]+"9e"):(p===sea?"#acfff775":p[3]+"75"),2.5*k);
      c.fillStyle=p[3];c.beginPath();c.ellipse(x,y,1.8*k,3.8*k,a,0,tau);c.fill();
    }else crystal(c,x,y,a+u*5,3+6*k*(.6+.4*Math.sin(i)),p);
  }
  c.restore();
}

export function abyssBolt(c,s,t,calm,detail=2){
  const wet=s.key==="siren",p=palette(wet,s.source?.skin);
  const heavy=s.strong??(s.source?.abyssShot===s.id&&s.source?.heavyVisual);
  const r=Math.max(s.r,9),length=(heavy?8.7:6.7)*r;
  const phase=calm?0:t*15;
  c.save();c.translate(s.x,s.y);c.rotate(s.a);
  const tail=c.createLinearGradient(-length,0,0,0);
  tail.addColorStop(0,p[1]+"00");tail.addColorStop(.64,p[0]+"bd");tail.addColorStop(1,p[1]);
  c.beginPath();c.moveTo(-length,0);c.quadraticCurveTo(-.22*length,-r*.45,0,-r);
  c.lineTo(.8*r,0);c.lineTo(0,r);c.quadraticCurveTo(-length*.57,r*.18,-length,0);
  c.fillStyle=tail;c.fill();
  for(let i=0;i<(heavy?4:2);i++){
    const z=phase+tau*i/(heavy?4:2);
    c.beginPath();c.moveTo(-length*(1-i*.09),0);
    for(let n=1;n<=12;n++){
      const u=n/12;
      c.lineTo((u-1)*length*(1-i*.09),r*u*(.85*Math.sin(u*8+z)+.33*Math.sin(u*13+z)));
    }
    stroke(c,p[2]+"47",4.7);stroke(c,i%2?p[3]+"dc":p[2],1.3);
  }
  halo(c,0,0,r*2.35,p[2]+"9e");
  if(wet){
    for(let i=0;i<3;i++){
      c.beginPath();c.ellipse(-r*.36,0,r*1.52,r*(.39+.22*i),.38*Math.sin(phase+i),phase+i,phase+i+4.4);
      stroke(c,i===2?p[3]:p[2],1.7);
    }
    c.beginPath();c.moveTo(-r*1.65,0);c.quadraticCurveTo(0,-r,.84*r,0);c.quadraticCurveTo(.29*r,.69*r,-r*1.65,0);
    c.fillStyle=(p===sea?"#cafff9":p[3]);c.fill();
  }else{
    crystal(c,-.29*r,0,Math.PI/2,r*1.49,p);
    if(heavy)for(let i=0;i<2;i++)crystal(c,-r*1.3,(i?1:-1)*r*.78,Math.PI/2,r*.72,p);
  }
  if(!calm&&detail)for(let i=0;i<2+detail;i++){
    const a=i*2.4+phase*.6,x=-r*(.8+i*.76),y=r*Math.sin(a)*1.12;
    if(!wet)crystal(c,x,y,a,2.4,p);
    else{c.beginPath();c.arc(x,y,1.4,0,tau);c.fillStyle=p[3];c.fill()}
  }
  c.restore();
}

export function abyssDodge(c,f,t){
  const wet=f.look.key==="siren",p=palette(wet,f.skin);
  const a=f.isPlayer?Math.atan2(f.dodgeVy,f.dodgeVx):Math.atan2(f.y-f.frameY,f.x-f.frameX);
  if(!Number.isFinite(a))return;
  c.save();c.translate(f.x,f.y-14);c.rotate(a);
  c.globalAlpha*=sat(f.dodgeT*14)*.72;
  for(let i=-1;i<=1;i+=2){
    const u=i*19;
    c.beginPath();c.moveTo(-92,u*1.41);
    if(wet)c.bezierCurveTo(-52,u*1.9,-20,u*.54,9,u);
    else{c.lineTo(-42,u*.74);c.lineTo(-39,u*1.13);c.lineTo(9,u)}
    stroke(c,p[1]+"94",9);stroke(c,p[2],1.9);
    if(!wet)crystal(c,-56,u,t*6,7,p);
  }
  c.restore();
}

function movement(c,m,age,wet,g){
  const f=m.actor,p=palette(wet,f?.skin);
  if(wet&&(!f||f.surfAt!==m.start))return;
  const end=wet?Math.min(m.delay,(f.surfStop??Infinity)-m.start):0;
  const tx=wet?f.x:m.tx,ty=wet?f.y:m.ty;
  const dx=tx-m.x,dy=ty-m.y,len=Math.hypot(dx,dy);
  const fade=(1-sat((age-end)/(wet?.24:.34)))**2;
  if(!fade||!Number.isFinite(len))return;
  c.save();c.translate(tx,ty);c.rotate(Math.atan2(dy,dx));c.globalAlpha*=fade;
  const d=wet?Math.min(195,len):len;
  const trail=c.createLinearGradient(-Math.max(1,d),0,0,0);
  trail.addColorStop(0,p[0]+"00");trail.addColorStop(.67,p[1]+"be");trail.addColorStop(1,p[2]+"96");
  for(let i=-1;i<=1;i+=2){
    c.beginPath();c.moveTo(-d,wet?i*48:0);
    c.bezierCurveTo(-d*.42,i*29,-d*.27,i*(wet?6:-45),0,0);
    stroke(c,trail,wet?21:13);stroke(c,p[2]+"ad",2);
    if(wet){
      c.beginPath();c.moveTo(-61,i*43);c.bezierCurveTo(-13,i*27,28,i*46,41,0);
      stroke(c,(p===sea?"#046c73cc":p[1]+"cc"),17);stroke(c,(p===sea?"#14f1ddcf":p[2]+"cf"),9);stroke(c,p[3],2.2);
    }
  }
  c.restore();
  if(!g.calm){
    abyssImpact(c,m.look,m,age,false,g.detail);
    if(!wet||age>=end)abyssImpact(c,m.look,{x:tx,y:ty,a:m.a,actor:f},age-end,false,g.detail);
  }
  if(wet)return;
  c.save();c.globalAlpha*=fade;
  for(let i=0;i<2;i++){
    const x=i?tx:m.x,y=i?ty:m.y;
    halo(c,x,y-31,72,p===emerald?"#00635ccd":p===venom?"#005639cd":p===night?"#45126bcd":p[1]+"cd");
    for(let j=0;j<5;j++){
      const a=j*2.4+(g.calm?0:age*6);
      crystal(c,x+Math.cos(a)*31,y-32+Math.sin(a)*21,a*.23,12+26*fade,p);
    }
  }
  c.restore();
}
function accent(c,fx,calm){
  const {age:u,r,abyss:id}=fx,wet=id%2===1,p=fx.variant?.palette??(wet?sea:fx.emerald?emerald:fx.nether?venom:night);
  if(calm||u<0&&id!==4)return;
  c.save();c.translate(fx.x,fx.y);c.rotate(fx.a);c.globalAlpha*=1-fx.fade;
  if(id===1){
    const h=r*1.15*Math.sin(Math.PI*Math.sqrt(fx.fade));
    const flow=c.createLinearGradient(0,-h,0,5);
    flow.addColorStop(0,(p===sea?"#edfffc00":p[3]+"00"));flow.addColorStop(.21,(p===sea?"#9afff7c4":p[3]+"c4"));flow.addColorStop(1,(p===sea?"#03607922":p[1]+"22"));
    for(let i=-2;i<=2;i++){
      const x=i*r*.107;
      c.beginPath();c.moveTo(x*1.5,8);c.bezierCurveTo(-x*2,-h*.43,x*1.5,-h,x*2,-h*.67);
      stroke(c,flow,18);stroke(c,(p===sea?"#adfff7ad":p[3]+"ad"),1.9);
    }
  }else if(id===4&&u<0){
    const dx=r*(1-fx.fill),x=Math.sin(fx.seed*11)*r*.38;
    crystal(c,x+dx*.33,-dx,.33,13+24*fx.fill,p);
    c.beginPath();c.moveTo(x+dx*.33,-dx);c.lineTo(x+dx*.33+41,-dx-110);
    stroke(c,fx.variant?p[2]+"83":fx.emerald?"#00b49983":fx.nether?"#00aa5783":"#62109e83",11);stroke(c,fx.variant?p[3]+"dc":fx.emerald?"#72ffe5dc":fx.nether?"#abffccdc":"#ffa1ffdc",1.6);
  }else if(id===2){
    for(let j=0;j<6;j++){
      const a=tau*j/6,d=r*.69;
      crystal(c,Math.cos(a)*d,Math.sin(a)*d,a+Math.PI*.5,12+23*(1-fx.fade),p);
    }
  }else if(id===6||id===5){
    const l=fx.span*r;
    for(let i=-1;i<=1;i++){
      c.beginPath();c.moveTo(-l,i*r*.51);
      c.bezierCurveTo(-l*.3,i*r*.74,l*.6,i*r*.27,l,i*r*.54);
      stroke(c,wet?(p===sea?"#15dacc97":p[2]+"97"):fx.variant?p[2]+"88":fx.emerald?"#00e5c388":fx.nether?"#12ff7588":"#8010ff88",9);stroke(c,wet?p[3]:p[2],1.75);
      if(!wet)crystal(c,l,i*r*.54,Math.PI*.5,19,p);
      else for(let j=0;j<4;j++){
        const x=l*(.76-.49*j),y=i*r*.6,h=15+11*Math.sin(j+u*6);
        c.beginPath();c.moveTo(x-h*.27,y+h*.63);c.quadraticCurveTo(x-h*.45,y-h*.29,x+h*.72,y-h);
        c.quadraticCurveTo(x+h*.18,y-.31*h,x+h*.22,y+.56*h);
        c.fillStyle=(p===sea?"#36d6c6bf":p[2]+"bf");c.fill();stroke(c,(p===sea?"#cefff7db":p[3]+"db"),1.3);
      }
    }
  }
  c.restore();
}

// Reuse the same tile descriptors until the next complete draw. Windups and
// releases both use the server clock, even when two R beats overlap.
const pool=[],batch=[];

// Only a disappearing bolt with no corresponding server contact gets a
// soft release. Check cover once at the last segment, never during flight.
export function abyssEnds(c,g,view,visible){
  const shots=g.battle?.shots;
  if(!shots||g.calm)return;
  const state=g.abyssTails??={seen:new Map(),ends:[]};
  if(state.frame!==g.battle){
    state.frame=g.battle;
    for(const shot of shots)if(abyssHero(shot[2]))state.seen.set(shot[0],shot);
    for(const [id,s] of state.seen){
      if(shots.includes(s))continue;
      state.seen.delete(id);
      const [,owner,key,,x,y,a,,speed]=s;
      if(g.heroFX?.some(m=>m.id===owner&&m.kind==="impact"&&g.time-m.start<.15&&Math.hypot(m.x-x,m.y-y)<185))continue;
      const dx=Math.cos(a)*speed*.075,dy=Math.sin(a)*speed*.075;
      const edge=g.port?.phase==="islands"&&g.islandCollision?.sweep(x,y,dx,dy);
      const t=edge?edge[0]:.52;
      if(state.ends.length<24)state.ends.push({key,skin:g.fighters?.find(f=>f.id===owner)?.skin,x:x+dx*t,y:y+dy*t,a,wall:!!edge,miss:true,start:g.time});
    }
  }
  for(let i=state.ends.length-1;i>=0;i--){
    const m=state.ends[i],age=g.time-m.start;
    if(age>=.25||age<0)state.ends.splice(i,1);
    else if(visible(view,m.x,m.y,74))abyssImpact(c,m.key,m,age,false,g.detail);
  }
}
export function abyssFields(c,g,view,visible){
  const list=g.legendSpells;
  if(!list?.length)return;
  batch.length=0;
  for(let n=list.length-1;n>=0;n--){
    const m=list[n],age=g.time-m.start,f=m.actor;
    if(age<0||age>=m.life||g.port?.locked||f?.down||f?.respawn){list.splice(n,1);continue}
    if(!visible(view,m.x,m.y,m.reach+260))continue;
    const wet=m.look==="siren";
    if(m.slot==="move"){movement(c,m,age,wet,g);continue}
    const line=m.shape==="line",wave=m.shape==="stars";
    const enemy=g.place!=="hub"&&!f?.isPlayer&&!(f?.team&&f.team===g.player?.team);
    const r=m.radius,span=line?m.reach/(2*r):0;
    for(let i=0;i<m.count;i++){
      const u=age-m.delay-m.gap*i,life=wet?.59:.4;
      if(u< -m.delay||u>=life)continue;
      const fx=pool[batch.length]??={frame:{},extent:0};
      fx.abyss=wet?(line?5:wave?3:1):(line?6:m.slot==="r"?4:2);
      fx.nether=!wet&&f?.skin==="netherwing";
      fx.variant=wet?legendary(f?.skin):sovereign(f?.skin);
      fx.emerald=!wet&&f?.skin==="emerald_sovereign";
      fx.span=span;fx.r=r;fx.a=wave||line?m.a:0;
      const d=line?span*r:wave?Math.max(-m.reach,(i-1)*110):0;
      fx.x=m.x+Math.cos(m.a)*d;fx.y=m.y+Math.sin(m.a)*d;
      fx.seed=1.75*i;fx.age=u;fx.fill=sat(1+u/m.delay);fx.fade=sat(u/life);
      fx.enemy=enemy;fx.extent=r*1.46;
      const frame=fx.frame;
      frame.x=fx.extent+span*r;frame.y=fx.extent;
      frame.width=2*frame.x;frame.height=2*frame.y;
      batch.push(fx);
    }
  }
  if(!drawEffects(c,batch,g))for(const fx of batch){
    c.save();c.translate(fx.x,fx.y);c.rotate(fx.a);
    const l=fx.span*fx.r,r=fx.r;
    c.beginPath();c.roundRect(-l-r,-r,2*(l+r),2*r,r);
    c.fillStyle=fx.variant?fx.variant.palette[1]+"6a":fx.abyss%2?"#009f9b46":fx.emerald?"#00635c6a":fx.nether?"#01572f6a":"#4907846a";c.fill();
    stroke(c,fx.enemy?"#ff6a41":fx.variant?fx.variant.accent:fx.abyss%2?sea[2]:fx.emerald?emerald[2]:fx.nether?venom[2]:night[2],2.4);c.restore();
  }
  for(const fx of batch)accent(c,fx,g.calm);
}
