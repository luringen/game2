import {makeCaptain} from "./captains.js";
import {makeJadeBatch} from "./monk-jade.js";

export const monkFace=new Image();
monkFace.src="img/entry/citadel/monk-face.webp";
const {sin,cos,PI}=Math,tau=2*PI;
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
    f.monkCast=f.spirits=f.monkTrail=null;
    return;
  }
  if(h.monkAction&&h.monkSeq!==f.monkCast?.seq){
    const [x,y,tx,ty,travel]=h.monkTravel||[p.x,p.y];
    const duration=travel??(h.monkAction==="q"?3:h.monkAction==="s"?2:.3);
    f.monkCast={at:g.time-h.monkAge,slot:h.monkAction,seq:h.monkSeq,a:h.monkAim,x,y,tx,ty,duration};
    f.monkTrail=null;
  }
  if(p.stun||h.disoriented)f.monkCast=null;
  if(!h.monkAction&&["s","q"].includes(f.monkCast?.slot)&&g.time-f.monkCast.at>.13)f.monkCast=null;
}

export function monkEvent(g,f,m,sfx){
  if(!f)return;
  const at=g.time;
  if(m.kind==="monkStop"){
    if(f.monkCast?.seq===m.seq)f.monkCast=null;
  }else if(m.kind==="monkCast"){
    f.monkCast={...m,at:f.monkCast?.seq===m.seq?f.monkCast.at:at};
    f.monkTrail=null;
    if(m.slot==="r")f.spirits={at,seq:m.seq};
    if(f.isPlayer){
      sfx.brush(m.slot==="q"?.64:.23,230,m.slot==="e"?3400:1380,.085);
      if(m.slot==="r"||m.slot==="q")sfx.pulse(m.slot==="q"?523:330,.49,.068);
    }
  }else if(m.kind==="monkWave"){
    f.spirits={...m,at};
    if(f.isPlayer)sfx.brush(.31,170,1700,.08);
  }else if(m.kind==="monkHit"){
    (g.jadeHits??=[]).push({...m,at});
    if(f.isPlayer){
      sfx.brush(.12,2100,140,.074);
      sfx.pulse(m.slot==="s"&&m.i!==7?155:78,.145,.096);
    }
  }
}

function glow(c,x,y,size,color){
  const light=c.createRadialGradient(x,y,0,x,y,size);
  light.addColorStop(0,"#ecfff7");light.addColorStop(.24,color);light.addColorStop(1,color+"00");
  c.fillStyle=light;c.fillRect(x-size,y-size,size*2,size*2);
}

// The film's projected wrist and heel paths are sampled from live bone matrices.
export function drawMonk(c,f,t,flash){
  if(!render){
    monkReady();
    if(monkFace.naturalWidth)c.drawImage(monkFace,-32,-46,64,64);
    return;
  }
  const tip=render(c,f,t,null,flash);
  if(!tip?.monk||f.fallen||f.trialDepth)return tip;
  const [l,r,heel,,chest]=tip.monk;
  const cast=f.monkCast,age=t-(cast?.at??-10),slot=cast?.slot;
  c.save();c.globalCompositeOperation="lighter";
  for(let i=0;i<(f.hero?.beads||0);i++)glow(c,chest.x+(i?4:-4),chest.y+1,4.7,"#25f6ab");
  if(f.spirits){
    const u=t-f.spirits.at;
    for(const dir of [-1,1]){
      const arm=dir===-1?l:r;
      glow(c,arm.x,arm.y,5,"#21e4a4");
      glow(c,chest.x+dir*7,chest.y,5+2*cos(u*18),"#39e9a1");
    }
  }
  if(slot==="q"&&age<3){
    glow(c,(l.x+r.x)/2,(l.y+r.y)/2,11+4*cos(age*tau*2),"#23eba7");
    const pulse=age*2%1;
    for(let i=0;i<5;i++){
      const a=i*tau/5+age*3;
      glow(c,chest.x+cos(a)*(1-pulse)*14,chest.y+19*(1-pulse),2+pulse,"#56ffd4");
    }
    for(let i=Math.floor(age);i<3;i++){
      const a=i*tau/3+age*2;
      glow(c,chest.x+cos(a)*21,chest.y-7+sin(a)*10,5,"#fdb44a");
    }
  }else if(age<(cast?.duration??.33)&&["s","a","move","e"].includes(slot)){
    const kick=slot==="e",slam=slot==="move";
    const p=kick?heel:slam?r:slot==="s"?(Math.floor(age*4)%2?r:l):cast.left?l:r;
    const k=kick?"#7bdfff":slam?"#ffc568":"#37ffac";
    const trail=f.monkTrail??=[];
    const hand=p===l?0:p===r?1:2;
    if(trail.length&&trail.at(-1).hand!==hand)trail.length=0;
    if(!trail.length||t-trail.at(-1).at>.009)trail.push({x:p.x,y:p.y,at:t,hand});
    while(trail.length&&t-trail[0].at>.105)trail.shift();
    c.lineCap="round";
    for(let i=1;i<trail.length;i++){
      const a=trail[i-1],b=trail[i],u=i/trail.length;
      c.strokeStyle=i===trail.length-1?"#caffee":k;c.lineWidth=(kick?5:3)*u;c.globalAlpha=u*.68;
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
    }
    c.globalAlpha=slam?clip(age*6):.74;
    glow(c,p.x,p.y,slot==="s"&&age>1.7?14:8,k);
  }
  c.restore();
  if(age>.72&&age>(cast?.duration||0))f.monkCast=null;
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
  if(age>.75){f.spirits=null;return}
  if(!m.points?.length)return;
  for(const [i,[tx,ty]] of m.points.entries()){
    const color=i?blue:red,side=i?1:-1,kick=m.wave===i;
    const out=clip(age/.35),back=clip((age-.39)/.33),u=out*(2-out)*(1-back*back);
    const dir=Math.atan2(ty-m.y,tx-m.x),a=dir+side*.74;
    const x=f.x+(tx-34*cos(a)-f.x)*u+side*22*sin(PI*u);
    const y=f.y+(ty-34*sin(a)-f.y)*u;
    if(age<.35)marker(c,tx,ty,48,out,enemy,i?"#57edff":"#ff5667");
    else sprite(1,tx,ty,59,59,color,clip(1-(age-.35)/.32),a);
    if(!render)continue;
    const ghost=(m.copies??=[])[i]??={look:f.look,hero:{},monkSpirit:i+1,echo:true,angle:a,
      sceneDetail:0,gait:0,stride:0,runWeight:0,walkX:0,walkY:0,firedAt:-10,
      monkCast:{slot:kick?"kick":"punch",a,at:m.at,duration:.47}};
    ghost.sceneDetail=f.sceneDetail||0;
    const alpha=clip(age*14)*clip((.70-age)*3.9);
    sprite(4,x,y-37,62,81,color,.56*alpha);
    if(!g.calm&&g.detail>0)for(let j=1;j<=6;j++){
      const k=j/7;
      sprite(4,x-(x-f.x)*k*.7,y-42-(y-f.y)*k*.7,24,17,color,.27*alpha*(1-k));
    }
    c.save();c.translate(x,y);c.scale(1.38,1.38);c.translate(0,-21);
    c.globalAlpha*=alpha*.9;render(c,ghost,g.time,null,0);c.restore();
  }
}
function impact(m,t,detail){
  const u=(t-m.at)/.4,k=1-u,slam=m.slot==="move",kick=m.slot==="e";
  const x=m.x,y=m.y-(slam||kick?0:35);
  const color=slam?warm:kick?ice:mint,width=slam||kick?80:m.i===7?56:33;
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
    sprite(5,x,y,78,78,ice,.94*k);
    for(let i=0;i<2;i++)sprite(6,x+8*i,y-48,62,3,ice,k*k,PI/2+.24*(i-.5));
  }
  if(detail)for(let i=0;i<10;i++){
    const a=slam?m.a+.17*(i-4.5):i*2.4;
    const r=width*u*(.55+(i%3)*.33);
    sprite(6,x+r*cos(a),y+r*sin(a)-13*sin(u*PI),9*k,1.65,i%3?color:warm,k,a);
  }
}
export function monkGround(c,g,view,positionShot){
  let active=false;
  for(const f of g.fighters){
    if(f.look.key!=="monk"||f.respawn||f.down)continue;
    const {x,y}=f;
    if(view&&(Math.abs(x-view.camX)>view.halfW+400||Math.abs(y-view.camY)>view.halfH+400))continue;
    if(!load)monkReady();
    const enemy=g.place!=="hub"&&!f.isPlayer&&!(f.team&&f.team===g.player?.team);
    const m=f.monkCast;
    if(f.spirits){active=true;wave(c,g,f,f.spirits,enemy)}
    if(!m)continue;
    const age=g.time-m.at;
    if(age>(m.duration??.32))continue;
    active=true;
    if(m.slot==="q"){
      const k=clip(age*6)*clip((3-age)*6);
      sprite(2,x,y,93,93,mint,1.2*k,age*.26);
      sprite(2,x,y,62,62,warm,.59*k,-age*.33);
      sprite(5,x,y,77,77,jade,k*.57);
      sprite(4,x,y,85,85,pale,k*(.38+.22*cos(age*tau*2)));
    }else if(m.slot==="e"&&Number.isFinite(m.tx)){
      marker(c,m.tx,m.ty,70,clip(age/.45),enemy,"#7bdfff");
      sprite(1,x,y-38,53,44,ice,.87,age*12);
    }else if(m.slot==="move"){
      for(const sign of [-1,1])sprite(6,(x+m.x)/2-sign*sin(m.a)*11,(y+m.y)/2+sign*cos(m.a)*11,
        Math.hypot(x-m.x,y-m.y)/2,4,age>.19?warm:mint,1,m.a);
    }else sprite(4,x,y,60,54,mint,.6);
  }
  if(g.jadeHits?.length){
    let n=0;
    for(const m of g.jadeHits)if(g.time-m.at<.4){
      g.jadeHits[n++]=m;
      impact(m,g.time,g.detail>0&&!g.calm);active=true;
    }
    g.jadeHits.length=n;
  }
  for(const b of g.battle?.shots||[])if(b[2]==="monk"){
    const s=positionShot(b,g);
    if(!s)continue;
    active=true;
    const echo=s.slot==="jadeEcho";
    sprite(0,s.x,s.y,echo?21:31,echo?21:31,echo?pale:mint,1.52,s.a+PI/2);
    sprite(4,s.x,s.y,42,37,jade,.65);
    sprite(1,s.x,s.y,echo?9:15,echo?9:15,pale,.82,g.time*11);
    if(!g.calm&&g.detail>0)for(let i=1;i<=5;i++){
      const d=9*i,off=sin(g.time*23+i)*8;
      sprite(4,s.x-cos(s.a)*d-sin(s.a)*off,s.y-sin(s.a)*d+cos(s.a)*off,
        7-i,7-i,i===3?warm:mint,.7);
    }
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
export function monkShot(c,s,g){
  c.save();c.translate(s.x,s.y);c.rotate(s.a);c.globalCompositeOperation="lighter";
  const w=s.slot==="jadeEcho"?3:6;
  const tail=c.createLinearGradient(-53,0,3,0);
  tail.addColorStop(0,"#09d4a000");tail.addColorStop(1,"#a5ffe9");
  c.strokeStyle=tail;
  for(const sign of [-1,1]){
    c.beginPath();c.moveTo(-54,sign*w*.4);
    c.quadraticCurveTo(-31,sign*w*2.7,-3,sign*w*.7);
    c.lineWidth=w*.54;c.stroke();
  }
  glow(c,0,0,w*1.8,"#3dfbb5");c.restore();
}
