import {makeCaptain} from "./captains.js";
import {makeJadeBatch} from "./monk-jade.js";
import {combat} from "./combat-rules.js";
import {movement} from "./movement.js";
import {handTime as beat,punchAt} from "./monk-motion.js";
import {releaseWave,fangImpact} from "./rift.js";

export const monkFace=new Image();
monkFace.src="img/entry/citadel/monk-face.webp";
const {sin,cos,PI}=Math,tau=2*PI;
const rules=combat.monk;
const mint=[.07,.97,.54],jade=[.02,.64,.42],ice=[.19,.67,1],warm=[1,.56,.14],pale=[.77,1,.86],red=[1,.082,.14],blue=[.03,.86,1];
const clip=x=>Math.max(0,Math.min(x,1));
let load,render,layer,gl,batch;
const projection=new Float32Array(16),center=[0,0,0],side=[0,0,0],up=[0,0,0];
async function prepareMasks(){
  const masks=new Image();
  masks.src=new URL("../img/monk-masks.png",import.meta.url);
  await masks.decode();
  layer=document.createElement("canvas");
  // Islands composite this pass on a transparent foreground over the terrain.
  gl=layer.getContext("webgl2",{alpha:true,premultipliedAlpha:true,depth:false,antialias:false});
  if(!gl)return;
  batch=makeJadeBatch(gl,masks,640);
  layer.onwebglcontextlost=e=>{e.preventDefault();batch=null};
  layer.onwebglcontextrestored=()=>{batch=makeJadeBatch(gl,masks,640)};
}
export function monkReady(){
  return load??=Promise.all([makeCaptain("monk",{}),prepareMasks().catch(console.warn)])
    .then(([paint])=>render=paint).catch(console.warn);
}

export function syncMonk(g,f,p){
  const h=p.hero;
  if(!h||!p.hp||p.life!==undefined&&f.life!==undefined&&f.life!==p.life){
    f.monkCast=f.spirits=f.monkTrail=f.jadeWave=f.monkRoll=f.monkFlight=null;
    return;
  }
  const pack=h.monkSpirits;
  if(!pack)f.spirits=null;
  else{
    if(f.spirits?.seq!==pack.seq)f.spirits={at:g.time-pack.age,seq:pack.seq};
    const m=f.spirits;
    if(m.target!==pack.target){
      m.target=pack.target;
      m.jump=g.time-(pack.attack??0);
      for(const ghost of m.copies??[]){ghost.sx=ghost.x;ghost.sy=ghost.y}
    }
    m.x=pack.x;m.y=pack.y;
    m.end=pack.left==null?Infinity:g.time+pack.left;
  }
  // Retire completed actions here, including when the actor was off screen.
  const cast=f.monkCast;
  if(cast&&!h.monkAction&&g.time-cast.at>(cast.duration??.32)+.24)f.monkCast=f.monkTrail=null;
  if(h.monkAction&&h.monkSeq!==f.monkCast?.seq){
    const [x,y,tx,ty,travel]=h.monkTravel||[p.x,p.y];
    const duration=travel??(h.monkAction==="s"?rules.meditation:h.monkAction==="q"?rules.barrage:rules.summon);
    f.monkCast={at:g.time-h.monkAge,slot:h.monkAction,seq:h.monkSeq,a:h.monkAim,x,y,tx,ty,duration,entry:.036};
    f.monkTrail=null;
  }
  if(f.isPlayer&&h.monkTravel&&!p.stun&&!h.disoriented){
    if(f.monkFlight?.seq!==h.monkSeq){
      const [,,tx,ty,duration,landX,landY]=h.monkTravel;
      // Use the server's swept endpoint. Start at the current rendered
      // position, then stay on one clock through subsequent snapshots.
      f.monkFlight={seq:h.monkSeq,x:f.x,y:f.y,tx,ty,at:g.time,duration:Math.max(.001,duration-h.monkAge)};
      f.monkCast.at=g.time-h.monkAge;
      if(h.monkAction==="flip"){
        f.monkRoll=null;
        f.dodgeT=0;
        Object.assign(f.monkFlight,{landX,landY,duration,at:f.monkCast.at,joined:h.monkAge});
      }
      f.legendBrake=null;
    }
  }else f.monkFlight=null;
  if(h.monkAction==="q")f.monkCast.a=h.monkAim;
  if(p.stun||h.disoriented)f.monkCast=f.jadeWave=null;
  if(!h.monkAction&&["s","q"].includes(f.monkCast?.slot)&&g.time-f.monkCast.at>.13)f.monkCast=null;
}

function proximity(g,f){
  if(f.isPlayer)return 1;
  return g.player?.hp?clip(1-Math.hypot(f.x-g.player.x,f.y-g.player.y)/630)*.44:0;
}

export function barrageAudio(g,f,sfx){
  const cast=f.monkCast,age=g.time-cast.at;
  if(age<0||age>=rules.barrage||f.down||f.respawn)return;
  const i=punchAt(age);
  if(cast.sounded===i)return;
  cast.sounded=i;
  const volume=proximity(g,f);
  if(volume>.01)sfx.jadeSwing(i,volume);
}

export function monkEvent(g,f,m,sfx){
  if(!f)return;
  const at=g.time;
  if(m.kind==="monkDeflect"){
    (g.jadeReturns??=[]).push({...m,at});
    f.jadeGuardHit=at;
    const volume=proximity(g,f);
    if(volume>.01&&at-(f.guardSound??-1)>.075){
      sfx.jadeParry(volume);
      f.guardSound=at;
    }
  }else if(m.kind==="monkStop"){
    if(f.monkCast?.seq===m.seq)f.monkCast=null;
    if(f.spirits?.seq===m.seq)f.spirits=null;
  }else if(m.kind==="monkCast"){
    if(m.slot==="a"&&m.swing==null)f.jadeWave={at,a:m.a};
    if(!m.overlay){
      const last=f.monkCast;
      // A snapshot and its event describe the same action. Do not restart
      // its clock, its audio, or its trail when the other one arrives.
      const same=m.seq!=null&&last?.seq===m.seq;
      const mobile=same?last.mobile:(f.gait??0)>.06||f.stepSpeed>12;
      f.monkCast={...m,at:same?last.at:at,mobile,entry:.036,sounded:same?last.sounded:undefined};
      if(m.swing===0&&last?.swing===combat.fangCombo.hits-1&&at-last.at<last.duration+.16){
        f.monkCast.followThrough=at-last.at-last.duration;
        f.monkCast.followPunch=last.mobile;
      }
      if(!same)f.monkTrail=null;
    }
    if(m.slot==="r"&&f.spirits?.seq!==m.seq)f.spirits={at,seq:m.seq,end:Infinity};
    if(f.isPlayer){
      if(m.slot!=="q")sfx.brush(m.slot==="s"?.64:.23,230,m.slot==="e"?3400:1380,.085);
      if(m.slot==="r"||m.slot==="s")sfx.pulse(m.slot==="s"?523:330,.49,.068);
    }
  }else if(m.kind==="monkHit"){
    if(m.contacts){
      // The hit can arrive a fraction of a tick late. Align the last key
      // and the trail without restarting the action or rewinding a new jab.
      const cast=f.monkCast;
      if(cast?.swing===m.swing&&m.swing!=null&&Math.abs(at-cast.at-cast.duration)<.05){
        cast.at=at-cast.duration;
        cast.a=m.a;
      }
      if(!m.contacts.length)return;
      for(const [x,y] of m.contacts)(g.jadeHits??=[]).push({...m,x,y,at});
    }else (g.jadeHits??=[]).push({...m,at});
    if(f.isPlayer){
      if(m.slot==="q")sfx.impact(m.i===rules.punches-1?1.12:.72);
      else {sfx.brush(.12,2100,140,.074);sfx.pulse(78,.145,.096)}
    }
  }
}

function glow(c,x,y,size,color){
  const light=c.createRadialGradient(x,y,0,x,y,size);
  light.addColorStop(0,"#ecfff7");light.addColorStop(.24,color);light.addColorStop(1,color+"00");
  c.fillStyle=light;c.fillRect(x-size,y-size,size*2,size*2);
}

// Sample both limbs independently so an alternating attack never draws
// a ribbon between the two hands. Correct for motion across the floor.
function ribbon(c,f,t,p,index,color,width,strength,scale){
  const trail=(f.monkTrail??=[])[index]??=[];
  while(trail.length&&t-trail[0].at>.105)trail.shift();
  const origin=f.leap||f;
  const x=p.x+origin.x/scale,y=p.y+origin.y/scale;
  if(!trail.length||t-trail.at(-1).at>.008)trail.push({x,y,at:t});
  c.save();
  c.translate(p.x-x,p.y-y);
  c.lineCap="round";
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],u=1-(t-a.at)/.105;
    if(Math.hypot(a.x-b.x,a.y-b.y)>42)continue;
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
    c.globalAlpha=strength*u*.52;c.lineWidth=width*u;c.strokeStyle=color;c.stroke();
    c.globalAlpha=strength*u;c.lineWidth=width*u*.27;c.strokeStyle="#ddfff9";c.stroke();
  }
  c.restore();
}

// Cache the shield's radial falloff once. A live two-radius canvas
// gradient stalls the first barrage on ANGLE. Animate size and arcs as before.
function makeGuardRim(){
  const size=256,r=size/2;
  const image=document.createElement("canvas");
  image.width=image.height=size;
  const c=image.getContext("2d",{willReadFrequently:true});
  const rim=c.createRadialGradient(r,r,r*.64,r,r,r);
  rim.addColorStop(0,"#0ba88d00");rim.addColorStop(.7,"#07987d18");
  rim.addColorStop(.93,"#20eaa14b");rim.addColorStop(1,"#63fff400");
  c.fillStyle=rim;c.fillRect(0,0,size,size);
  return image;
}
let guardRim;
function jadeGuard(c,age,flash){
  const fade=clip(age*13+.18)*clip((rules.barrage-age)*13+.16);
  const r=37+flash*6+sin(age*PI/beat)*.6;
  c.save();c.translate(0,-10);
  c.globalAlpha*=fade;c.drawImage(guardRim??=makeGuardRim(),-r,-r,r*2,r*2);
  for(let i=0;i<3;i++){
    const a=age*3.1+i*tau/3;
    c.beginPath();c.arc(0,0,r-.9,a,a+1.66);c.strokeStyle="#39eeaa8a";
    c.lineWidth=.72+flash;c.stroke();
    c.beginPath();c.arc(0,0,r-.9,a+1.23,a+1.66);c.strokeStyle="#cdfff6da";c.lineWidth=1.1;c.stroke();
    const b=-age*2.7+i*tau/3;
    c.beginPath();c.arc(0,0,r+2,b,b+1.12);c.strokeStyle="#32cde489";c.lineWidth=.56;c.stroke();
  }
  c.restore();
}

export function drawMonk(c,f,t,flash,scale=1){
  if(!render){
    monkReady();
    if(monkFace.naturalWidth)c.drawImage(monkFace,-32,-46,64,64);
    // The portrait handles this frame. Monk has no fallback sprite in the crew atlas.
    return {x:0,y:0};
  }
  const tip=render(c,f,t,null,flash);
  if(!tip?.monk||f.fallen||f.trialDepth)return tip;
  const [l,r,,,chest]=tip.monk;
  const cast=f.monkCast,age=t-(cast?.at??-10),slot=cast?.slot;
  c.save();c.globalCompositeOperation="lighter";
  if(f.spirits){
    const u=t-f.spirits.at;
    for(const dir of [-1,1]){
      const arm=dir===-1?l:r;
      glow(c,arm.x,arm.y,5,"#21e4a4");
      glow(c,chest.x+dir*7,chest.y,5+2*cos(u*18),"#39e9a1");
    }
  }
  if(slot==="flip"&&age>=0&&age<cast.duration){
    const u=clip((age-movement.player.dodgeTime)/rules.flipAir);
    // Clear the inverted boots without making the nameplate follow
    // individual joints as they cross over the head.
    tip.headroom=48*sin(PI*u)**2;
    const strength=sin(PI*u);
    for(let i=2;i<=3;i++){
      const p=tip.monk[i],color=i===2?"#68ffca":"#21dca1";
      ribbon(c,f,t,p,i,color,4,strength*.85,scale);
      c.globalAlpha=strength*.78;
      glow(c,p.x,p.y,5,color);
    }
  }else if(slot==="s"&&age<rules.meditation){
    glow(c,(l.x+r.x)/2,(l.y+r.y)/2,8+2*cos(age*tau*2),"#23eba7");
    const pulse=age*2%1;
    for(let i=0;i<5;i++){
      const a=i*tau/5+age*3;
      glow(c,chest.x+cos(a)*(1-pulse)*14,chest.y+19*(1-pulse),2+pulse,"#56ffd4");
    }
    for(let i=0;i<6;i++){
      const a=i*tau/6+age*1.7;
      glow(c,chest.x+cos(a)*24,chest.y+10+sin(a)*10,3.8,i<age*2?"#66ffbf":"#ffba47");
    }
  }else if(age<(cast?.duration??.32)+(slot==="e"||slot==="move"||cast?.swing!=null?.10:0)&&["q","a","move","e"].includes(slot)){
    const finisher=!tip.mobilePunch&&cast.swing===combat.fangCombo.hits-1;
    const slam=slot==="move",kick=slot==="e"||slam||finisher,barrage=slot==="q";
    if(barrage)jadeGuard(c,age,clip(1-(t-(f.jadeGuardHit??-2))/.15));
    const hit=punchAt(age+beat*.4);
    const lead=barrage?hit%2:cast.swing!=null?cast.swing%2:cast.left?0:1;
    for(let i=0;i<2;i++){
      if(!kick&&!barrage&&i!==lead)continue;
      const socket=kick?2+i:i,p=tip.monk[socket];
      const tint=slot==="a"?"#27ff96":slam?i?"#37ff9a":"#ffcf6a":kick?"#5fcaff":i?"#12ebff":"#37ff9a";
      const strength=kick?(i===(finisher||slam?0:1)?1:.52):barrage&&i!==lead?.38:1;
      ribbon(c,f,t,p,socket,tint,kick?7:4.7,strength,scale);
      c.globalAlpha=strength;
      const burst=barrage?1-clip(Math.abs(age-hit*beat)/(beat*.58)):slam||cast.swing!=null?1-clip(Math.abs(age-cast.duration)/.12):.5;
      glow(c,p.x,p.y,6+burst*5,tint);
      if(barrage&&burst>.01&&i===lead){
        c.globalAlpha=burst*.9;c.lineWidth=1.4*burst;c.strokeStyle=tint;
        c.beginPath();c.arc(p.x,p.y,4+10*(1-burst),0,tau);c.stroke();
      }
    }
  }
  c.restore();
  return tip;
}

// One instanced draw on a separate additive target for all visible Monks.
// The world-to-clip transform comes from the same camera as the floor.
function sprite(n,x,y,w,h,color,alpha,angle=0){
  if(!batch||alpha<=.001)return;
  center[0]=x;center[1]=y;
  const c=cos(angle),s=sin(angle);
  side[0]=w*c;side[1]=w*s;up[0]=h*s;up[1]=-h*c;
  batch.add(n,center,side,up,color,alpha);
}
function marker(c,x,y,r,u,enemy,color){
  c.save();c.translate(x,y);
  c.fillStyle=enemy?"#db314929":"#1cdeac24";
  c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  c.strokeStyle=enemy?"#ff5770":color;c.lineWidth=2;c.stroke();
  c.strokeStyle="#edffff";c.lineWidth=2.7;
  for(let i=0;i<4;i++){
    const a=PI*.5*i;
    c.beginPath();c.arc(0,0,r-4,a,a+u*1.55);c.stroke();
  }
  c.restore();
}
function spirits(c,g,f,m){
  const age=Math.max(0,g.time-m.at),attack=m.target!=null;
  const form=clip(age/rules.summon),alpha=clip(form*2)*clip((m.end-g.time)*4);
  if(!render||alpha<=0)return;
  const elapsed=Math.max(0,g.time-(m.jump??m.at)),flight=clip(elapsed/rules.flight);
  const u=flight*flight*(3-2*flight),open=form*(2-form);
  const cycle=(elapsed-rules.flight)/rules.spiritInterval;
  const strike=attack&&cycle>=0?clip(1-cycle%1*4):0;
  // Ease network corrections on the target without slowing the orbit clock.
  const blend=1-Math.exp(-26*(g.time-(m.last??g.time)));
  m.last=g.time;
  if(attack){
    m.tx=m.tx==null||!flight?m.x:m.tx+(m.x-m.tx)*blend;
    m.ty=m.ty==null||!flight?m.y:m.ty+(m.y-m.ty)*blend;
  }
  for(let i=0;i<rules.spiritCount;i++){
    const color=i===0?red:i===1?blue:mint;
    const phase=i*tau/rules.spiritCount,orbit=age*1.72+phase;
    const ox=f.x+cos(orbit)*104*open,oy=f.y+(28+sin(orbit)*91)*open;
    const ghost=(m.copies??=[])[i]??={look:f.look,hero:{},monkSpirit:i===2?4:i+1,echo:true,
      firedAt:-10,monkCast:{},sx:ox,sy:oy};
    const flank=phase-PI*.5+.17*sin(elapsed*2);
    const tx=attack?m.tx+cos(flank)*(47-7*strike):ox;
    const ty=attack?m.ty+sin(flank)*(41-6*strike):oy;
    const x=ghost.x=ghost.sx+(tx-ghost.sx)*u,y=ghost.y=ghost.sy+(ty-ghost.sy)*u;
    const a=attack?Math.atan2((m.ty-y)/.484,m.tx-x):Math.atan2(cos(orbit)*91/.484,-sin(orbit)*104);
    ghost.monkCast.slot=attack?"spirit":"orbit";
    ghost.monkCast.a=ghost.angle=a;
    ghost.monkCast.at=attack?m.jump:m.at;
    ghost.gait=attack?0:1;ghost.runWeight=.47;ghost.stride=age*6.3;
    ghost.sceneDetail=f.sceneDetail||0;
    sprite(4,x,y-37,48,68,color,.23*alpha);
    sprite(5,x,y,30,16,color,.66*alpha);
    if(strike>0)sprite(1,(x+m.tx)*.5,(y+m.ty)*.5-33,29,18,color,strike*1.4,a);
    if(attack&&flight<1&&!g.calm&&g.detail>0)for(let j=1;j<=5;j++){
      const k=j/6;
      sprite(4,x-(x-ghost.sx)*k*.42,y-45-(y-ghost.sy)*k*.42,24,17,color,.27*alpha*(1-k));
    }
    c.save();c.translate(x,y);c.scale(1.28,1.28);c.translate(0,-21);
    c.globalAlpha*=alpha*.9;render(c,ghost,g.time,null,0);c.restore();
  }
}
function impact(m,t,detail){
  const u=(t-m.at)/.4,k=1-u,slam=m.slot==="move",kick=m.slot==="e";
  const x=m.x,y=m.y-(slam||kick?0:35);
  const color=slam?warm:kick?ice:m.i%2?blue:mint;
  const width=slam?rules.slamRadius:kick?rules.kickRadius:m.i===rules.punches-1?56:33;
  sprite(slam?7:kick?5:m.slot==="a"?0:1,x,y,width,width,color,k*1.4,m.a);
  sprite(4,x,y,width*.86,width*.78,pale,k*k*1.35);
  if(slam){
    const w=width*(.62+.38*u);
    sprite(7,x,y,w,w,warm,2.1*k,m.a);
    for(let i=-2;i<=2;i++){
      const a=m.a+i*.38,d=21+u*42;
      sprite(6,x+cos(a)*d,y+sin(a)*d,21*k,2.5,warm,k*1.6,a);
    }
  }
  if(kick){
    sprite(5,x,y,width*1.14,width*1.14,ice,.94*k);
    for(let i=0;i<2;i++)sprite(6,x+8*i,y-48,62,3,ice,k*k,PI/2+.24*(i-.5));
  }
  if(detail)for(let i=0;i<10;i++){
    const a=slam?m.a+.17*(i-4.5):i*2.4;
    const r=width*u*(.55+(i%3)*.33);
    sprite(6,x+r*cos(a),y+r*sin(a)-13*sin(u*PI),9*k,1.65,i%3?color:warm,k,a);
  }
}
function returnedStrike(m,age,calm){
  const dx=m.tx-m.x,dy=m.ty-m.y,d=Math.hypot(dx,dy);
  const a=d>1?Math.atan2(dy,dx):m.a+PI;
  const u=clip(age/Math.min(.18,.065+d/5000)),fade=clip(1-age/.31);
  const sx=m.x+cos(a)*Math.min(d*.35,48),sy=m.y+sin(a)*Math.min(d*.35,48)-34;
  sprite(5,sx,sy,19+30*u,19+30*u,mint,fade*1.35);
  sprite(4,sx,sy,38,38,pale,fade**3);
  const count=calm?2:7;
  for(let i=0;i<count;i++){
    const f=i/count,k=clip(u*(1+.5*f)-f*.5);
    const x=sx+(m.tx-sx)*k,y=sy+(m.ty-34-sy)*k-18*sin(k*PI);
    sprite(6,x,y,18+16*(1-f),4-f*3,i===0?pale:i%2?mint:ice,fade*(1-f)*1.5,a);
  }
  if(u>=1)sprite(1,m.tx,m.ty-34,42,42,mint,fade*1.7,a);
}

export function monkGround(c,g,view){
  let active=false;
  for(const f of g.fighters){
    if(f.look.key!=="monk"||f.respawn||f.down)continue;
    const {x,y}=f;
    if(view&&(Math.abs(x-view.camX)>view.halfW+400||Math.abs(y-view.camY)>view.halfH+400)
        &&!(f.spirits?.target!=null&&Math.abs(f.spirits.x-view.camX)<view.halfW+220&&Math.abs(f.spirits.y-view.camY)<view.halfH+220))continue;
    if(!load)monkReady();
    if(f.jadeWave){
      const u=(g.time-f.jadeWave.at)/.38;
      if(u>=1)f.jadeWave=null;
      else if(u>=0)releaseWave(c,x,y,f.jadeWave.a,u,g.calm,true);
    }
    const enemy=g.place!=="hub"&&!f.isPlayer&&!(f.team&&f.team===g.player?.team);
    const m=f.monkCast;
    if(f.spirits){active=true;spirits(c,g,f,f.spirits)}
    if(!m)continue;
    const age=g.time-m.at;
    if(age>(m.duration??.32)+(m.swing!=null?.1:0))continue;
    active=true;
    if(m.slot==="s"){
      const k=clip(age*6)*clip((rules.meditation-age)*6);
      sprite(2,x,y,93,93,mint,1.2*k,age*.26);
      sprite(2,x,y,62,62,warm,.59*k,-age*.33);
      sprite(5,x,y,77,77,jade,k*.57);
      sprite(4,x,y,85,85,pale,k*(.38+.22*cos(age*tau*2)));
      const pulse=age*2%1,ring=28+44*pulse;
      sprite(5,x,y,ring,ring,mint,.75*k*(1-pulse));
    }else if(m.slot==="e"&&Number.isFinite(m.tx)){
      marker(c,m.tx,m.ty,rules.kickRadius,clip(age/rules.kickTime),enemy,"#7bdfff");
      const r=rules.kickRadius*(.32+.68*clip(age/rules.kickTime));
      sprite(1,x,y-38,r,r,ice,.87,age*12);
      if(!g.calm)for(let i=0;i<10;i++){
        const a=m.a+tau*(age/rules.kickTime-1)-i*.18;
        sprite(6,x+r*cos(a),y+r*sin(a)-37,r*.14,2.2,i?ice:pale,(1-i*.1)*clip(age*10),a+PI*.5);
      }
    }else if(m.slot==="q"){
      const a=f.isPlayer?f.angle:m.a,hit=punchAt(age),u=clip(age/beat-hit);
      // Let the jade pressure front cover the full reach of each strike.
      const upper=hit%4===3,side=hit%2?1:-1,reach=combat.kits.monk.q[2];
      const d=24+(reach-24)*(1-(1-u)**3),off=side*(11-8*u);
      const px=x+cos(a)*d-sin(a)*off,py=y+sin(a)*d+cos(a)*off-36-(upper?u*21:0);
      sprite(6,px,py,28+10*u,5,side>0?blue:mint,(1-u)*1.25,a-side*.15);
      if(!g.calm)sprite(5,px,py,5+u*16,9+u*16,pale,(1-u)**2*.69,a);
    }else if(m.swing!=null){
      const u=clip(age/(m.duration+.10)),spin=m.swing===combat.fangCombo.hits-1&&!m.mobile;
      const a=m.a+(m.swing===1?-1:1)*(u-.55)*(spin?tau:1.75);
      const r=combat.fangCombo.reach*(spin?.85:.63);
      for(let i=0;i<(g.calm?1:7);i++){
        const b=a-(m.swing===1?-1:1)*i*.12;
        sprite(6,x+cos(b)*r,y+sin(b)*r-(spin?19:35),16,4-i*.38,i?mint:pale,Math.sin(PI*u)*(1-i/7),b+PI/2);
      }
    }else if(m.slot==="flip"){
      const u=clip((age-movement.player.dodgeTime)/rules.flipAir);
      const flash=clip(1-Math.abs(age-movement.player.dodgeTime)*9);
      if(flash)sprite(4,m.tx,m.ty-24,42,42,pale,flash*.86);
      if(u>.78)sprite(5,x,y,32+u*26,32+u*26,jade,(u-.78)*3);
    }else if(m.slot==="move"){
      // Trace the rising right boot across the last third of the sweep.
      const u=clip(age/m.duration),sweep=clip((u-.61)/.39);
      for(let i=0;i<(g.calm?2:9);i++){
        const angle=m.a+(sweep-1)*2.65-i*.16,r=24+42*sweep;
        sprite(6,x+cos(angle)*r,y+sin(angle)*r-8-27*sweep,18,4-i*.38,
          i?mint:warm,(1-i*.11)*clip(sweep*4),angle+PI/2);
      }
    }else sprite(4,x,y,60,54,mint,.6);
  }
  if(g.jadeReturns?.length){
    let n=0;
    for(const m of g.jadeReturns)if(g.time-m.at<.31){
      g.jadeReturns[n++]=m;
      returnedStrike(m,g.time-m.at,g.calm);
      active=true;
    }
    g.jadeReturns.length=n;
  }
  if(g.jadeHits?.length){
    let n=0;
    for(const m of g.jadeHits)if(g.time-m.at<.4){
      g.jadeHits[n++]=m;
      if(m.slot==="a"&&m.swing==null)fangImpact(c,m.x,m.y,m.a,g.time-m.at,g.calm,true);
      else {impact(m,g.time,g.detail>0&&!g.calm);active=true}
    }
    g.jadeHits.length=n;
  }
  if(!batch||!active)return;
  const cam=c.getTransform(),w=c.canvas.width,h=c.canvas.height;
  const scale=Math.min(1,(g.detail>1?1600:1024)/w);
  if(layer.width!==Math.ceil(w*scale)||layer.height!==Math.ceil(h*scale)){
    layer.width=Math.ceil(w*scale);layer.height=Math.ceil(h*scale);
  }
  gl.viewport(0,0,layer.width,layer.height);gl.clear(gl.COLOR_BUFFER_BIT);
  projection[0]=2*cam.a/w;projection[1]=-2*cam.b/h;
  projection[4]=2*cam.c/w;projection[5]=-2*cam.d/h;
  projection[12]=2*cam.e/w-1;projection[13]=1-2*cam.f/h;projection[15]=1;
  if(batch.draw(projection)){
    c.save();c.resetTransform();c.globalCompositeOperation="lighter";c.drawImage(layer,0,0,w,h);c.restore();
  }
}
