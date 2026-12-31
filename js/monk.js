import {makeCaptain} from "./captains.js";
import {makeJadeBatch} from "./monk-jade.js";
import {combat} from "./combat-rules.js";
import {punchAt} from "./monk-motion.js";
import {releaseWave,fangImpact} from "./rift.js";

export const monkFace=new Image();
monkFace.src="img/entry/citadel/monk-face.webp";
const {sin,cos,PI}=Math,tau=2*PI;
const rules=combat.monk,beat=rules.barrage/rules.punches;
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
    f.monkCast=f.spirits=f.monkTrail=f.jadeWave=null;
    return;
  }
  if(h.monkAction&&h.monkSeq!==f.monkCast?.seq){
    const [x,y,tx,ty,travel]=h.monkTravel||[p.x,p.y];
    const duration=travel??(h.monkAction==="q"?rules.meditation:h.monkAction==="s"?rules.barrage:rules.summon);
    f.monkCast={at:g.time-h.monkAge,slot:h.monkAction,seq:h.monkSeq,a:h.monkAim,x,y,tx,ty,duration};
    f.monkTrail=null;
  }
  if(h.monkAction==="s")f.monkCast.a=h.monkAim;
  if(p.stun||h.disoriented)f.monkCast=f.jadeWave=null;
  if(!h.monkAction&&["s","q"].includes(f.monkCast?.slot)&&g.time-f.monkCast.at>.13)f.monkCast=null;
}

export function monkEvent(g,f,m,sfx){
  if(!f)return;
  const at=g.time;
  if(m.kind==="monkStop"){
    if(f.monkCast?.seq===m.seq)f.monkCast=null;
    if(f.spirits?.seq===m.seq)f.spirits=null;
  }else if(m.kind==="monkCast"){
    if(m.slot==="a"&&m.swing==null)f.jadeWave={at,a:m.a};
    if(!m.overlay){
      const last=f.monkCast;
      f.monkCast={...m,at:m.seq!=null&&f.monkCast?.seq===m.seq?f.monkCast.at:at};
      if(m.swing===0&&last?.swing===combat.fangCombo.hits-1&&at-last.at<last.duration+.16)
        f.monkCast.followThrough=at-last.at-last.duration;
      f.monkTrail=null;
    }
    if(m.slot==="r")f.spirits={at,seq:m.seq,wave:-1};
    if(f.isPlayer){
      sfx.brush(m.slot==="q"?.64:.23,230,m.slot==="e"?3400:1380,.085);
      if(m.slot==="r"||m.slot==="q")sfx.pulse(m.slot==="q"?523:330,.49,.068);
    }
  }else if(m.kind==="monkWave"){
    f.spirits={...m,at};
    if(f.isPlayer)sfx.brush(rules.flight,170,1700,.08);
  }else if(m.kind==="monkHit"){
    if(m.contacts){
      if(!m.contacts.length)return;
      for(const [x,y] of m.contacts)(g.jadeHits??=[]).push({...m,x,y,at});
    }else (g.jadeHits??=[]).push({...m,at});
    if(f.isPlayer){
      sfx.brush(.12,2100,140,.074);
      sfx.pulse(m.slot==="s"&&m.i!==rules.punches-1?155:78,.145,.096);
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

export function drawMonk(c,f,t,flash,scale=1){
  if(!render){
    monkReady();
    if(monkFace.naturalWidth)c.drawImage(monkFace,-32,-46,64,64);
    return;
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
  if(slot==="q"&&age<rules.meditation){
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
  }else if(age<(cast?.duration??.32)+(slot==="e"||slot==="move"||cast?.swing!=null?.10:0)&&["s","a","move","e"].includes(slot)){
    const finisher=cast.swing===combat.fangCombo.hits-1;
    const kick=slot==="e"||finisher,slam=slot==="move",barrage=slot==="s";
    const hit=punchAt(age+beat*.4);
    const lead=barrage?hit%2:slam?1:cast.swing??(cast.left?0:1);
    for(let i=0;i<2;i++){
      if(!kick&&!barrage&&i!==lead)continue;
      const socket=kick?2+i:i,p=tip.monk[socket];
      const tint=slot==="a"?"#27ff96":kick?"#5fcaff":slam?"#ffab38":i?"#12ebff":"#37ff9a";
      const strength=kick?(i===(finisher?0:1)?1:.52):barrage&&i!==lead?.38:1;
      ribbon(c,f,t,p,socket,tint,kick?7:4.7,strength,scale);
      c.globalAlpha=strength;
      const burst=barrage?1-clip(Math.abs(age-hit*beat)/.12):cast.swing!=null?1-clip(Math.abs(age-cast.duration)/.12):.5;
      glow(c,p.x,p.y,6+burst*5,tint);
      if(barrage&&burst>.01&&i===lead){
        c.globalAlpha=burst*.9;c.lineWidth=1.4*burst;c.strokeStyle=tint;
        c.beginPath();c.arc(p.x,p.y,4+10*(1-burst),0,tau);c.stroke();
      }
    }
  }
  c.restore();
  if(age>.72&&age>(cast?.duration||0))f.monkCast=f.monkTrail=null;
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
function wave(c,g,f,m,enemy){
  const age=g.time-m.at;
  const forming=m.wave===-1;
  if(age>(forming?rules.summon+.15:rules.waveGap+.05)){f.spirits=null;return}
  if(!forming&&!m.points?.length)return;
  for(let i=0;i<2;i++){
    const color=i?blue:red,side=i?1:-1,kick=m.wave===i;
    const [tx,ty]=forming?[f.x,f.y]:m.points[i];
    const out=forming?0:clip(age/rules.flight),back=clip((age-rules.flight-.05)/(rules.waveGap-rules.flight-.05));
    const u=out*(2-out)*(1-back*back*(3-2*back)),form=forming?clip(age/rules.summon):1;
    const a=forming?f.angle:Math.atan2(ty-m.y,tx-m.x)+side*.78;
    const sx=f.x+side*48*form,sy=f.y-17*form;
    const x=sx+(tx-34*cos(a)-sx)*u+side*26*sin(PI*u);
    const y=sy+(ty-34*sin(a)-sy)*u;
    if(!forming){
      if(out<1){
        if(!i||tx!==m.points[0][0]||ty!==m.points[0][1])marker(c,tx,ty,48,out,enemy,i?"#57edff":"#ff5667");
      }else sprite(1,tx,ty,59,59,color,clip(1-(age-rules.flight)/.32),a);
    }
    if(!render)continue;
    const ghost=(m.copies??=[])[i]??={look:f.look,hero:{},monkSpirit:i+1,echo:true,angle:a,
      sceneDetail:0,gait:0,stride:0,runWeight:0,walkX:0,walkY:0,firedAt:-10,
      monkCast:{slot:forming?"r":kick?"kick":"punch",a,at:m.at,duration:rules.flight}};
    ghost.sceneDetail=f.sceneDetail||0;
    const alpha=clip(form*1.6)*(m.wave===1?clip((rules.waveGap-age)*4.5):1);
    sprite(4,x,y-37,62,81,color,.32*alpha);
    sprite(5,x,y,32,18,color,.68*alpha);
    if(!g.calm&&g.detail>0&&out<1)for(let j=1;j<=6;j++){
      const k=j/7;
      sprite(4,x-(x-f.x)*k*.7,y-42-(y-f.y)*k*.7,24,17,color,.21*alpha*(1-k));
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
export function monkGround(c,g,view){
  let active=false;
  for(const f of g.fighters){
    if(f.look.key!=="monk"||f.respawn||f.down)continue;
    const {x,y}=f;
    if(view&&(Math.abs(x-view.camX)>view.halfW+400||Math.abs(y-view.camY)>view.halfH+400))continue;
    if(!load)monkReady();
    if(f.jadeWave){
      const u=(g.time-f.jadeWave.at)/.38;
      if(u>=1)f.jadeWave=null;
      else if(u>=0)releaseWave(c,x,y,f.jadeWave.a,u,g.calm,true);
    }
    const enemy=g.place!=="hub"&&!f.isPlayer&&!(f.team&&f.team===g.player?.team);
    const m=f.monkCast;
    if(f.spirits){active=true;wave(c,g,f,f.spirits,enemy)}
    if(!m)continue;
    const age=g.time-m.at;
    if(age>(m.duration??.32)+(m.swing!=null?.1:0))continue;
    active=true;
    if(m.slot==="q"){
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
    }else if(m.slot==="s"){
      const a=f.isPlayer?f.angle:m.a,hit=punchAt(age),u=clip(age/beat-hit);
      const side=hit%2?1:-1,d=24+combat.kits.monk.s[2]*u*.69;
      const off=side*(11-8*u),px=x+cos(a)*d-sin(a)*off,py=y+sin(a)*d+cos(a)*off-36;
      sprite(6,px,py,28+10*u,5,side>0?blue:mint,(1-u)*1.25,a-side*.15);
      if(!g.calm)sprite(5,px,py,5+u*16,9+u*16,pale,(1-u)**2*.69,a);
    }else if(m.swing!=null){
      const u=clip(age/(m.duration+.10)),spin=m.swing===combat.fangCombo.hits-1;
      const a=m.a+(m.swing===1?-1:1)*(u-.55)*(spin?tau:1.75);
      const r=combat.fangCombo.reach*(spin?.85:.63);
      for(let i=0;i<(g.calm?1:7);i++){
        const b=a-(m.swing===1?-1:1)*i*.12;
        sprite(6,x+cos(b)*r,y+sin(b)*r-(spin?19:35),16,4-i*.38,i?mint:pale,Math.sin(PI*u)*(1-i/7),b+PI/2);
      }
    }else if(m.slot==="move"){
      for(const sign of [-1,1])sprite(6,(x+m.x)/2-sign*sin(m.a)*11,(y+m.y)/2+sign*cos(m.a)*11,
        Math.hypot(x-m.x,y-m.y)/2,4,age>.19?warm:mint,1,m.a);
    }else sprite(4,x,y,60,54,mint,.6);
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
