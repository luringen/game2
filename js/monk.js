import {makeCaptain} from "./captains.js";
import {makeJadeBatch} from "./monk-jade.js";
import {combat} from "./combat-rules.js";
import {movement} from "./movement.js";
import {releaseWave,fangImpact} from "./rift.js";

export const monkFace=new Image();
monkFace.src="img/entry/citadel/monk-face.webp";
const {sin,cos,PI}=Math,tau=2*PI;
const rules=combat.monk;
const mint=[.07,.97,.54],jade=[.02,.64,.42],ice=[.19,.67,1],warm=[1,.56,.14],pale=[.77,1,.86],red=[1,.082,.14],blue=[.03,.86,1];
const original={mint,jade,ice,warm,pale};
const moonlight={mint:[.59,.29,1],jade:[.32,.08,.82],ice:[.46,.34,1],warm:[.79,.52,1],pale:[.895,.847,1]};
const spiritsOfNight=[moonlight.ice,moonlight.mint,moonlight.pale];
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
    const duration=travel??(h.monkAction==="s"?rules.meditation:h.monkAction==="q"?rules.sweepTime:rules.summon);
    f.monkCast={at:g.time-h.monkAge,slot:h.monkAction,seq:h.monkSeq,a:h.monkAim,x,y,tx,ty,duration};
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
  if(!h.monkAction&&f.monkCast?.slot==="s"&&g.time-f.monkCast.at>.13)f.monkCast=null;
}

function proximity(g,f){
  if(f.isPlayer)return 1;
  return g.player?.hp?clip(1-Math.hypot(f.x-g.player.x,f.y-g.player.y)/630)*.44:0;
}

export function monkEvent(g,f,m,sfx){
  if(!f)return;
  const at=g.time,lunar=f.skin==="eclipse_monk";
  if(m.kind==="monkStop"){
    if(f.monkCast?.seq===m.seq)f.monkCast=null;
    if(f.spirits?.seq===m.seq)f.spirits=null;
  }else if(m.kind==="monkCast"){
    if(m.slot==="a"&&m.swing==null)f.jadeWave={at,a:m.a};
    if(!m.overlay){
      const last=f.monkCast;
      // A snapshot and its event describe the same action. Do not restart
      // its clock, its audio, or its trail when the other one arrives.
      const same=m.seq!=null&&last?.seq===m.seq;
      if(same)Object.assign(last,m);
      else{
        const cast=f.monkCast={...m,at};
        if(m.swing===0&&last?.swing===combat.fangCombo.hits-1&&at-last.at<last.duration+.20)
          cast.followThrough=Math.max(0,at-last.at-last.duration);
        f.monkTrail=null;
      }
    }
    if(m.slot==="r"&&f.spirits?.seq!==m.seq)f.spirits={at,seq:m.seq,end:Infinity};
    const volume=proximity(g,f);
    // The automatic wave shares the melee animation and its sound.
    if(m.slot==="a"&&(m.swing!=null||m.overlay))return;
    if(lunar){
      if(volume>.01)sfx.eclipseCast(m.slot,volume);
    }else if(m.slot==="q"){
      if(volume>.01)sfx.jadeSweep(volume);
    }else if(f.isPlayer){
      sfx.brush(m.slot==="s"?.64:.23,230,m.slot==="e"?3400:1380,.085);
      if(m.slot==="r"||m.slot==="s")sfx.pulse(m.slot==="s"?523:330,.49,.068);
    }
  }else if(m.kind==="monkHit"){
    if(m.slot==="q"){
      // A single pulse at the authoritative centre, even on a whiff.
      (g.jadeHits??=[]).push({...m,at,lunar});
      const volume=proximity(g,f);
      if(volume>.01&&m.contacts?.length){
        if(lunar)sfx.eclipseImpact("q",volume);
        else sfx.impact(1.12*volume);
      }
      return;
    }
    if(m.contacts){
      // The hit can arrive a fraction of a tick late. Align the last key
      // and the trail without restarting the action or rewinding a new jab.
      const cast=f.monkCast;
      if(cast?.swing===m.swing&&m.swing!=null&&Math.abs(at-cast.at-cast.duration)<.05){
        cast.at=at-cast.duration;
        cast.a=m.a;
      }
      if(m.swing!=null){
        const volume=proximity(g,f);
        if(volume>.01){
          if(lunar&&m.contacts.length)sfx.eclipseImpact("a",volume,m.swing);
          else sfx.jadeStrike(m.swing,m.contacts.length>0,volume);
        }
      }
      if(!m.contacts.length)return;
      for(const [x,y] of m.contacts)(g.jadeHits??=[]).push({...m,x,y,at,lunar});
    }else (g.jadeHits??=[]).push({...m,at,lunar});
    if(m.slot==="a"&&(m.swing!=null||f.monkCast?.swing!=null))return;
    if(lunar){
      const volume=proximity(g,f);
      if(volume>.01)sfx.eclipseImpact(m.slot,volume);
    }else if(f.isPlayer){
      sfx.brush(.12,2100,140,.074);sfx.pulse(78,.145,.096);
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
    c.globalAlpha=strength*u;c.lineWidth=width*u*.27;c.strokeStyle=f.skin==="eclipse_monk"?"#e4d8ff":"#ddfff9";c.stroke();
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
  const [l,r,,,chest]=tip.monk,lunar=f.skin==="eclipse_monk";
  const cast=f.monkCast,age=t-(cast?.at??-10),slot=cast?.slot;
  c.save();c.globalCompositeOperation="lighter";
  if(f.spirits){
    const u=t-f.spirits.at;
    for(const dir of [-1,1]){
      const arm=dir===-1?l:r;
      if(!lunar)glow(c,arm.x,arm.y,5,"#21e4a4");
      glow(c,chest.x+dir*7,chest.y,lunar?3.5+cos(u*7):5+2*cos(u*18),lunar?"#8440fa":"#39e9a1");
    }
  }
  if(slot==="flip"&&age>=0&&age<cast.duration){
    const u=clip((age-movement.player.dodgeTime)/rules.flipAir);
    // Clear the inverted boots without making the nameplate follow
    // individual joints as they cross over the head.
    tip.headroom=48*sin(PI*u)**2;
    const strength=sin(PI*u);
    for(let i=2;i<=3;i++){
      const p=tip.monk[i],color=lunar?"#ab78ff":i===2?"#68ffca":"#21dca1";
      ribbon(c,f,t,p,i,color,4,strength*.85,scale);
      c.globalAlpha=strength*.78;
      glow(c,p.x,p.y,5,color);
    }
  }else if(slot==="s"&&age<rules.meditation){
    if(lunar){
      // Front arcs exchange height as the meditation pulses.
      c.save();c.translate(chest.x,chest.y+7);
      c.globalAlpha*=clip(age*5)*clip((rules.meditation-age)*4);
      for(let i=0;i<2;i++){
        c.beginPath();
        for(let j=0;j<=32;j++){
          const a=j*PI/32,phase=a+age*3.8+PI*i;
          const radius=23+2*cos(phase);
          c.lineTo(radius*cos(a),6*sin(a)+12*sin(phase));
        }
        c.strokeStyle="#712cfd8c";c.lineWidth=2.3;c.stroke();
        c.strokeStyle="#e4d8ffe3";c.lineWidth=.48;c.stroke();
      }
      c.restore();
    }
    glow(c,(l.x+r.x)/2,(l.y+r.y)/2,8+2*cos(age*tau*2),lunar?"#925bff":"#23eba7");
    const pulse=age*2%1;
    for(let i=0;i<5;i++){
      const a=i*tau/5+age*3;
      glow(c,chest.x+cos(a)*(1-pulse)*14,chest.y+19*(1-pulse),2+pulse,lunar?"#ac78ff":"#56ffd4");
    }
    for(let i=0;i<6;i++){
      const a=i*tau/6+age*1.7;
      glow(c,chest.x+cos(a)*24,chest.y+10+sin(a)*10,3.8,lunar?i<age*2?"#dfcaff":"#8234ff":i<age*2?"#66ffbf":"#ffba47");
    }
  }else if(age<(cast?.duration??.32)+(slot==="e"||slot==="move"||cast?.swing!=null?.10:0)&&["q","a","move","e"].includes(slot)){
    const spin=slot==="q"||cast.swing===combat.fangCombo.hits-1;
    const kick=spin||slot==="move"||slot==="e";
    const socket=kick?(slot==="e"?3:2):cast.swing??(cast.left?0:1);
    const p=tip.monk[socket];
    const contact=slot==="q"?rules.sweepHit:cast.duration??.064;
    const burst=1-clip(Math.abs(age-contact)/.12);
    const tint=lunar?"#925bff":slot==="e"?"#5fcaff":slot==="move"?"#ffcf6a":"#27ff96";
    const strength=clip((age+.012)*19)*clip((contact+.13-age)*9);
    ribbon(c,f,t,p,socket,tint,spin?9:kick?7:4.7,strength,scale);
    c.globalAlpha=strength;
    glow(c,p.x,p.y,5+burst*(spin?9:5),tint);
    if(spin&&burst>.01){
      c.globalAlpha=burst*.73;
      c.beginPath();c.arc(p.x,p.y,4+10*(1-burst),0,tau);
      c.strokeStyle=lunar?"#e4d8ff":"#caff9d";c.lineWidth=1.6*burst;c.stroke();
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
  c.fillStyle=enemy?"#db314929":color==="#bc92ff"?"#925bff23":"#1cdeac24";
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
  const lunar=f.skin==="eclipse_monk";
  if(lunar){
    const u=clip(age/.61);
    if(u<1){
      const r=42+134*u*(2-u);
      sprite(5,f.x,f.y,r,r,moonlight.pale,1.58*(1-u));
      sprite(8,f.x,f.y,.88*r,.88*r,moonlight.mint,1.4*(1-u),age*4.6);
    }
    if(attack&&elapsed>=rules.flight&&elapsed<rules.flight+.36){
      const h=(elapsed-rules.flight)/.36;
      sprite(5,m.tx,m.ty,34+63*h,34+63*h,moonlight.pale,1.13*(1-h));
    }
  }
  for(let i=0;i<rules.spiritCount;i++){
    const color=lunar?spiritsOfNight[i]:i===0?red:i===1?blue:mint;
    const phase=i*tau/rules.spiritCount,orbit=age*1.72+phase;
    const ox=f.x+cos(orbit)*104*open,oy=f.y+(28+sin(orbit)*91)*open;
    const ghost=(m.copies??=[])[i]??={look:f.look,hero:{},monkSpirit:i===2?4:i+1,echo:true,
      firedAt:-10,monkCast:{},sx:ox,sy:oy};
    const flank=phase-PI*.5+.17*sin(elapsed*2);
    const tx=attack?m.tx+cos(flank)*(47-7*strike):ox;
    const ty=attack?m.ty+sin(flank)*(41-6*strike):oy;
    const x=ghost.x=ghost.sx+(tx-ghost.sx)*u,y=ghost.y=ghost.sy+(ty-ghost.sy)*u;
    const a=attack?Math.atan2((m.ty-y)/.484,m.tx-x):Math.atan2(cos(orbit)*91/.484,-sin(orbit)*104);
    ghost.skin=f.skin;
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
  const {mint,jade,ice,warm,pale}=m.lunar?moonlight:original;
  const u=(t-m.at)/.4,k=1-u,slam=m.slot==="move",kick=m.slot==="e";
  const x=m.x,y=m.y-(slam||kick?0:35);
  if(m.slot==="q"){
    const r=m.r,alpha=k*k;
    sprite(8,x,m.y,r*1.075,r*1.075,mint,1.3*alpha,m.a+u*2.9);
    sprite(5,x,m.y,r*(1.15+.18*u),r*(1.15+.18*u),pale,alpha);
    sprite(4,x,m.y,r,r,jade,.48*alpha);
    for(const [px,py] of m.contacts){
      sprite(1,px,py-33,31+24*u,31+24*u,mint,alpha*1.55,m.a+u*3);
      sprite(4,px,py-33,28,28,warm,alpha);
    }
    if(detail)for(let i=0;i<16;i++){
      const a=i*2.4+m.a+.55*u,d=r*(.69+.25*(i%3)*.5+.24*u);
      sprite(6,x+cos(a)*d,m.y+sin(a)*d-26*sin(PI*u),12*k,2,i%4?mint:warm,alpha,a+.9);
    }
    return;
  }
  const color=slam?warm:kick?ice:mint;
  const width=slam?rules.slamRadius:kick?rules.kickRadius:m.swing===2?50:33;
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
export function monkGround(c,g,view){
  let active=false;
  for(const f of g.fighters){
    if(f.look.key!=="monk"||f.respawn||f.down)continue;
    const {x,y}=f;
    if(view&&(Math.abs(x-view.camX)>view.halfW+400||Math.abs(y-view.camY)>view.halfH+400)
        &&!(f.spirits?.target!=null&&Math.abs(f.spirits.x-view.camX)<view.halfW+220&&Math.abs(f.spirits.y-view.camY)<view.halfH+220))continue;
    if(!load)monkReady();
    const lunar=f.skin==="eclipse_monk";
    const {mint,jade,ice,warm,pale}=lunar?moonlight:original;
    if(f.jadeWave){
      const u=(g.time-f.jadeWave.at)/.38;
      if(u>=1)f.jadeWave=null;
      else if(u>=0&&lunar){
        const a=f.jadeWave.a,r=30+64*u;
        sprite(1,x+cos(a)*r,y+sin(a)*r-36,53+39*u,55+43*u,mint,(1-u)*1.6,a);
        active=true;
      }else if(u>=0)releaseWave(c,x,y,f.jadeWave.a,u,g.calm,true);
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
      marker(c,m.tx,m.ty,rules.kickRadius,clip(age/rules.kickTime),enemy,lunar?"#bc92ff":"#7bdfff");
      const r=rules.kickRadius*(.32+.68*clip(age/rules.kickTime));
      sprite(1,x,y-38,r,r,ice,.87,age*12);
      if(!g.calm)for(let i=0;i<10;i++){
        const a=m.a+tau*(age/rules.kickTime-1)-i*.18;
        sprite(6,x+r*cos(a),y+r*sin(a)-37,r*.14,2.2,i?ice:pale,(1-i*.1)*clip(age*10),a+PI*.5);
      }
    }else if(m.slot==="q"){
      const reach=combat.kits.monk.q[2],u=clip(age/rules.sweepHit);
      const alpha=clip(age*16)*clip((rules.sweepHit+.065-age)/.065);
      if(alpha){
        const a=m.a+(u-1)*tau,r=reach*(.46+.54*u);
        c.save();c.globalAlpha*=alpha;
        marker(c,x,y,reach,u,enemy,lunar?"#bc92ff":"#49f5ac");
        c.restore();
        sprite(8,x,y-9,r,r,mint,alpha,a);
        sprite(2,x,y,reach*.88,reach*.88,jade,.32*alpha,-u*1.5);
        for(let i=0;i<(g.calm?2:11);i++){
          const b=a-i*.16;
          sprite(6,x+r*cos(b),y+r*sin(b)-14,20,4-i*.28,i?mint:pale,alpha*(1-i/11),b+PI/2);
        }
      }
    }else if(m.swing!=null){
      const u=clip(age/(m.duration+.10)),spin=m.swing===combat.fangCombo.hits-1;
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
  if(g.jadeHits?.length){
    let n=0;
    for(const m of g.jadeHits)if(g.time-m.at<.4){
      g.jadeHits[n++]=m;
      if(!m.lunar&&m.slot==="a"&&m.swing==null)fangImpact(c,m.x,m.y,m.a,g.time-m.at,g.calm,true);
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
