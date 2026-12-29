import {stormMage} from "./combat-rules.js";
import {drawHall} from "./hall-art.js";
import {portArt} from "./harbor.js";
import {battleArt} from "./battle.js";
import {kits} from "./heroes.js";
import {voyage,tideSky,tideWater} from "./voyage.js";
import {atmosphere,lift,seaSpray,stormDeck} from "./tempest.js";
import {drawBoss,huntEvent,huntWorld} from "./hunt.js";
import {banner,stronghold,vaultFoam} from "./forts.js";
import {drawBullet,drawParticle,drawPickup} from "./draw.js";
import {drawOffshore} from "./scenery.js";
import {barrier,bombArt,shockwave} from "./pirate.js";
import {drawOrbits} from "./power.js";
import {effects,specialFx} from "./winter.js";
import {drawEnergy,drawJumps} from "./energy.js";
import {motion,rigging,harbour} from "./tide.js";
import {shotBlocks} from "./map.js";
import {sfx} from "./audio.js";
import {drawCharacter,LOOKS,drawRoomLife} from "./draw.js";
import {glow,wash} from "./scenery.js";
import {drawCargo,skull} from "./pirate.js";
import {lightDeck,animateCrew} from "./lighting.js";
import {outerHall} from "./temple.js";
import {deckDisplays} from "./night-deck.js";
import {shipAxes,shipRig} from "./flagship.js";
import {CARGO,DM_PAD,DM_X,WALL,INNER_X} from "./map.js";

const gold="#ffda79",mint="#57ffdd",ink="#051428",tau=2*Math.PI;
const weapons={pistol:"Pistol",shell:"Shotgun",ak:"Pulse Laser",arc:"Arc Cannon",
  sniper:"Thunderpiercer",knife:"Knife",blade:"Phantom Blade",golden:"Golden Gun",blast:"Suicide Bomber",
  grenade:"Grenade",orbit:"Crown fire",bubble:"Bubble",coconut:"Coconut",starfish:"Starfish"};
export function weaponName(id){
  const k=kits[id?.slice(0,-1)],slot=id?.slice(-1);
  if(k&&slot==="s"&&k.secondary)return k.secondary;
  if(k)return slot==="a"?k.basic:k.skills["qer".indexOf(slot)]?.[0]||"Direct hit";
  return id==="creep"?"Deck patrol":weapons[id]||"Direct hit";
}
function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
function box(c,x,y,w,h,fill,stroke){
  c.beginPath();c.roundRect(x,y,w,h,5);c.fillStyle=fill;c.fill();
  c.strokeStyle=stroke;c.lineWidth=2;c.stroke();
}
function label(c,value,x,y,n,color,max){
  c.font="700 "+n+"px Fredoka,sans-serif";c.textAlign="center";c.textBaseline="middle";
  c.fillStyle=color;c.fillText(value,x,y,max);
}

export function treasureArt(c,chest,time){
  const {x,y,progress,owner}=chest;
  const col=owner==="contested"?"#ff7357":owner?mint:gold;
  c.save();c.translate(x,y);
  glow(c,0,0,138,col+"77");
  circle(c,0,0,85,"#0a1a3380");
  c.strokeStyle=col;c.lineWidth=2;c.setLineDash([14,7]);c.lineDashOffset=-time*15;
  c.beginPath();c.arc(0,0,85,0,tau);c.stroke();c.setLineDash([]);
  c.lineWidth=6;c.beginPath();c.arc(0,0,79,-tau/4,tau*(progress-.25));c.stroke();
  c.translate(0,Math.sin(time*3)*3);
  for(let i=0;i<12;i++){
    const u=(time*.48+i*.618)%1;
    c.globalAlpha=1-u;
    circle(c,Math.cos(i*17)*48,20-u*76,1+2*u,gold);
  }
  c.globalAlpha=1;
  box(c,-31,-4,62,27,wash(c,-4,23,"#e78637","#762236","#38172a"),ink);
  for(const x of [-21,16])box(c,x,-4,6,26,gold,"#9f5221");
  for(let i=0;i<9;i++)circle(c,-25+i*6,-4,4,i%2?gold:"#fff4ae");
  glow(c,0,-6,42,"#ffde40cf");
  box(c,-32,-25-progress*9,64,18,wash(c,-30,-7,"#ffda78","#a8392b","#481533"),ink);
  c.fillStyle=gold;c.fillRect(-32,-12-progress*9,64,4);
  circle(c,0,6,11,ink);skull(c,0,6,.48);
  c.restore();
}

// A separate cosmetic world reuses live weapon physics without a socket,
// input handler or references to live fighters.
export function startReplay(game,reel){
  const sim=Object.assign(Object.create(Object.getPrototypeOf(game)),{
    renderWorld:game.renderWorld,drawPit:game.drawPit,canvas:game.canvas,bounds:game.bounds,
    detail:game.detail,bank:reel.mode==="dm"?WALL:reel.mode==="monster"?INNER_X:0,
    place:"arena",grounded:reel.mode==="deck",mode:reel.mode,chase:reel.mode==="monster",time:0,matchTime:0,netId:reel.hero,calm:game.calm,
    room:game.room,layout:game.layout,shores:game.shores,port:game.port,base:game.port?game.blocks:shotBlocks(reel.mode),fighters:[],effects:[],particles:[],bullets:[],
    grenades:[],hooks:[],echoes:[],jumps:[],blasts:[],bombs:[],online:false,net:null
  });
  const cast=new Map();
  for(const [id,[name,key,special,team,cap]] of Object.entries(reel.cast)){
    cast.set(id,{id,name,special,team,cap,monster:id===reel.monster,look:LOOKS[key]||LOOKS.rook,r:id===reel.monster?26:20,maxHp:cap||100,slot:0,
      slots:[{kind:"pistol"}],recoil:0,respawn:1,hitFlash:0});
  }
  sim.player=cast.get(reel.hero);
  const kills=!reel.count?[]:reel.events.filter(([at,m])=>at<=reel.finish+.01&&m.t==="hurt"&&m.hp<=0&&m.attacker===reel.hero&&m.id!==reel.hero).slice(-reel.count);
  return {sim,cast,reel,kills,index:0,cursor:0,shown:0,time:0,age:0};
}

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,k)=>a+(b-a)*k;

function intro(c,w,h,r,t,calm){
  const hero=r.sim.player, size=Math.min(w/900,h/480);
  const k=calm?1:ease(t/.62);
  c.save();
  c.globalAlpha=1-ease((t-2.48)/.52);
  c.fillStyle=wash(c,0,h,"#0b3043","#061831","#020916");c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);c.scale(size,size);
  glow(c,-220,0,410,"#0fbaa981");glow(c,315,-210,350,"#dfa7413a");
  for(let i=0;i<60;i++){
    const u=(i*.618+(calm?0:t*.18))%1;
    circle(c,670*Math.sin(i*81)+u*60,260-u*520,1+i%3,"#fbd57563");
  }
  c.save();c.translate(-220,0);
  c.scale(.74+.26*k,.74+.26*k);
  for(const rad of [141,150,169]){
    c.strokeStyle=rad===150?gold:"#94ffeb70";c.lineWidth=rad===150?4:2;
    c.beginPath();c.arc(0,0,rad,0,tau);c.stroke();
  }
  c.save();c.rotate(calm?0:t*.17);
  for(let i=0;i<48;i++){
    c.rotate(tau/48);c.fillStyle=i%6?"#97ede885":gold;
    c.fillRect(-1.5,154,3,i%6?8:24);
    if(!(i%6)){
      c.beginPath();c.moveTo(-10,138);c.lineTo(0,106);c.lineTo(10,138);c.fill();
    }
  }
  c.restore();
  glow(c,0,0,124,"#67ffe59d");
  c.scale(3.35,3.35);
  drawCharacter(c,{...hero,name:"",x:0,y:0,visualAim:Math.PI/2,viewIndex:2,angle:Math.PI/2,respawn:0,unarmed:true},calm?0:t);
  c.restore();
  c.translate(185+(1-k)*90,0);
  skull(c,0,-125,1.3);
  for(const x of [-219,43]){c.fillStyle="#eac478b0";c.fillRect(x,-125,176,2)}
  label(c,"PLAY OF THE GAME",0,-64,43,gold,470);
  label(c,hero.name,0,13,65,"#fff4d9",470);
  label(c,hero.look.name.toUpperCase(),0,72,23,mint,425);
  const tally=r.reel.title||(r.reel.count===1?"SHARPSHOOTER":r.reel.count>=4?"SCOURGE OF THE SEAS":"DECK SWEEPER");
  label(c,tally,0,132,22,gold,420);
  c.restore();
}

function act(r,m){
  const {sim:g,cast,reel}=r, f=cast.get(m.id), own=m.id===reel.hero;
  switch(m.t){
    case "pulse_hit":case "supply":case "wave":huntEvent(g,m);break;
    case "bite":if(f){f.bite=.36;f.devouring=true}break;
    case "shot":
      g.onShot(m);
      g.spark(m.x,m.y,m.w==="sniper"?"#da9cff":"#fff4c2",4);
      if(own){
        if(m.w==="arc")sfx.cue(25);
        else if(m.w==="sniper")sfx.cue(26);
        else if(m.w==="ak")sfx.laserShot(false);
        else if(m.w==="shell")sfx.shotgun();
        else sfx.shoot(1);
      }
      break;
    case "launch":g.startLaunch(f,m.a);if(own)sfx.cue(1);break;
    case "special":specialFx(g,m);break;
    case "blade":g.blade(m);break;
    case "nova":g.onNova(m);break;
    case "arc":g.jumps.push({...m,start:g.time});g.spark(m.tx,m.ty,"#74faff",14);break;
    case "deflect":
      if(f)Object.assign(f,{impact:.3,impactY:m.offset,heavy:m.heavy});
      break;
    case "blast":g.explode({...m,cosmetic:true});break;
    case "loot":g.spark(m.x,m.y,gold,24);if(own)sfx.feedback("gold");break;
    case "hurt":
      if(!f)break;
      f.hitFlash=1;f.hp=m.hp;
      g.spark(f.x,f.y,m.soaked?mint:"#fffaf0",7);
      if(m.hp<=0){
        f.deadLife=f.life;
        g.burst(f);
        if(m.attacker===reel.hero&&!own&&r.kills.some(([,event])=>event===m)){
          r.shown++;
          r.notice={at:g.time,text:weaponName(m.source)+"   /   "+f.name};
        }
      }
  }
}

function sample(r,t){
  const {sim:g,reel,cast}=r, frames=reel.frames;
  while(r.index+1<frames.length&&frames[r.index+1][0]<=t)r.index++;
  const [stamp,poses,cargo,bounty,bombs,items,chest,objective,weather,battle,port]=frames[r.index];
  const [end,next,,,future,,,,weatherNext]=frames[r.index+1]||frames[r.index];
  const u=clamp((t-stamp)/(end-stamp||1));
  g.time=t;g.matchTime=reel.offset+t;
  if(g.cargo!==cargo){
    g.cargo=cargo;g.blocks=g.base.filter(b=>b.cargo==null||cargo[b.cargo]);
  }
  g.items=items;g.chest=chest;
  if(port)g.port=port;
  g.objective=objective;g.weather=weather;g.battle=battle;g.battleAt=g.time;
  if(weather&&weatherNext){
    g.weather=[mix(weather[0],weatherNext[0],u),weather[1],weather[2].map(([x,y],i)=>{
      const dest=weatherNext[2][i];
      return dest?[mix(x,dest[0],u),mix(y,dest[1],u)]:[x,y];
    }),weather[3]];
  }
  if(g.chase)g.supplies=objective;
  g.bombs=bombs.map(([owner,x,y,life,vx,vy])=>{
    const b=future.find(v=>v[0]===owner);
    return {owner,x:b?mix(x,b[1],u):x,y:b?mix(y,b[2],u):y,life,vx,vy};
  });
  g.fighters=[];
  for(const [id,p] of Object.entries(poses)){
    const f=cast.get(id),[x,y,a,hp,level,weapon,bits,rope,wall,life]=p;
    const q=next[id]?.[9]===life?next[id]:p, da=q[2]-a;
    const hero=id===reel.hero;
    if(f.monster&&p[10]&&!f.boost)sfx.whoosh();
    if(hero&&f.life===life){
      if(bits&1&&!f.dodgeT)sfx.dodge(f.look.key);
      if(bits&2&&!f.knifeT&&level<10)sfx.cue(4);
      if(rope&&!f.grapple){
        if(f.look.key==="wick")sfx.soulGrapple(true);
        else sfx.hook();
      }
      if(wall&&!f.wall)sfx.pulse(810,.25,.13);
      if(level>f.level)g.levelUp(level);
    }
    const elapsed=t-(f.lastPose??t);
    f.slots[0].kind=weapon;
    if(stormMage(f.look.key))f.replayForm=1+((bits>>7)&3);
    Object.assign(f,{frameX:f.x??x,frameY:f.y??y,x:mix(x,q[0],u),y:mix(y,q[1],u),
      angle:a+Math.atan2(Math.sin(da),Math.cos(da))*u,moving:Math.hypot(x-q[0],y-q[1])>1,
      stun:p[14],boost:p[10],tired:p[11],slam:p[12]||0,ward:p[13],hp,level,life,wall,respawn:0,bounty:id===bounty,unarmed:!!(wall||bits&8),
      dodgeT:bits&1,knifeT:bits&2?(f.knifeT?Math.max(.01,f.knifeT-(t-(f.lastPose??t))):.34):0,lastPose:t,gold:!!(bits&8),
      drain:bits&64,invuln:bits&16,active:bits&32,grapple:rope?{x:rope[0],y:rope[1]}:null});
    animateCrew(f,elapsed);
    if(f.deadLife!==life)g.fighters.push(f);
  }
  while(r.cursor<reel.events.length&&reel.events[r.cursor][0]<=t){
    act(r,reel.events[r.cursor++][1]);
  }
  g.fighters=g.fighters.filter(f=>f.life!==f.deadLife);
}

function advance(r,target){
  const g=r.sim;
  // Bound catch-up work after a background tab resumes.
  if(target-r.time>1){
    r.time=target-.25;
    while(r.cursor<r.reel.events.length&&r.reel.events[r.cursor][0]<r.time)r.cursor++;
    r.shown=r.kills.filter(([at])=>at<r.time).length;
    g.bullets=[];g.particles=[];g.blasts=[];
  }
  do{
    const dt=Math.min(.025,Math.max(0,target-r.time));
    r.time+=dt;
    sample(r,r.time);
    g.updateBullets(dt);g.updateGrenades(dt);g.updateFx(dt);
    for(const f of g.fighters){
      for(const key of ["bite","recoil","hitFlash","impact","cooldown"])f[key]=Math.max(0,(f[key]||0)-dt*(key==="recoil"?38:key==="hitFlash"?6:1));
    }
    for(const p of g.particles){
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;
      p.vx*=Math.exp(-6*dt);p.vy*=Math.exp(-6*dt);
    }
    g.particles=g.particles.filter(p=>p.life>0).slice(-90);
  }while(r.time<target);
}

// Map the shared deadline to match time. Spend the extra second on
// the decisive exchange instead of pausing on an empty deck.
function clock(reel,elapsed,calm){
  const n=reel.length, total=reel.duration-reel.intro;
  if(calm)return n*clamp(elapsed/total);
  const a=Math.max(0,reel.finish-1.25), b=Math.min(n,reel.finish+.3);
  const slow=Math.min(1.1,total-n), u=clamp(elapsed/total)*(n+slow);
  if(u<a)return u;
  if(u>b+slow)return u-slow;
  return mix(a,b,(u-a)/(b-a+slow));
}

function deck(c,w,h,r,dt,age){
  const {sim:g,reel}=r,hero=g.player;
  const upcoming=r.kills.find(([at])=>at>=r.time-.16);
  const victim=upcoming?r.cast.get(upcoming[1].id):g.chase&&!hero.monster?r.cast.get(reel.monster):null;
  const lead=victim&&Number.isFinite(victim.x)&&Number.isFinite(hero.x)?(upcoming?ease((2.5-upcoming[0]+r.time)/1.8):1):0;
  const dx=lead?(victim.x-hero.x)*lead:0,dy=lead?(victim.y-hero.y)*lead:0;
  const x=(hero.x??1220)+dx*.48,y=(hero.y??739)+dy*.48;
  const zoom=Math.min(w/Math.max(1190,Math.abs(dx)+330),h/Math.max(755,Math.abs(dy)*1.3+380));
  const k=1-Math.exp(-5.4*dt);
  r.x=mix(r.x??x,x,k);r.y=mix(r.y??y,y,k);r.zoom=mix(r.zoom??zoom,zoom,k);
  c.save();c.translate(w/2,h/2);
  const cut=upcoming?Math.max(0,1-Math.abs(upcoming[0]-r.time)/.82):0;
  const z=r.zoom*(g.calm?1:1+.22*(1-ease((age-2.45)/1.5))+.038*ease(cut));
  c.scale(z,z);c.translate(-r.x,-r.y);
  const time=g.calm?0:g.time;
  g.sky=voyage(g);
  const indoor=g.mode==="dm2"||g.mode==="pit";
  if(g.mode==="pit")g.drawPit(c,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
  else if(g.mode==="dm2")drawHall(c,g,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
  else if(g.grounded)g.renderWorld(c,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
  else if(g.room.temple){
    g.v2=!!g.renderWorld?.(c,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
    if(!g.v2){
      outerHall(c,g.room,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
      c.drawImage(g.room,DM_X,0);
    }
  }else {
    drawOffshore(c,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z,time,g);
    tideSky(c,g.sky,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
    if(g.weather)seaSpray(c,g,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
    if(!g.port&&!g.renderWorld?.(c,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z))c.drawImage(g.room,g.mode==="dm"?DM_X:0,0);
  }
  if(g.mode==="dm"||g.chase){
    c.save();
    if(!g.chase&&!g.room.temple){
      shipRig(c,time,g.sky);
      deckDisplays(c,time,{left:r.x-w/(2*z),top:r.y-h/(2*z),right:r.x+w/(2*z),bottom:r.y+h/(2*z)});
      shipAxes(c);c.translate(0,DM_PAD);
    }
    if(!g.room.temple)drawRoomLife(c,time,false,g.chase);
    c.restore();
    if(g.chase){
      c.fillStyle="#130c3866";c.fillRect(0,0,2440,1344);huntWorld(c,g);
    }else for(const b of CARGO)drawCargo(c,b,g.cargo[b.cargo],g.room.temple?.cargo,g.v2);
  }else if(g.mode==="hill"){
    stronghold(c,time,g.objective==="contested"?"#ff633b":r.cast.get(g.objective)?.look.body||gold,0,g.matchTime<150&&g.matchTime%30>=24);
  }else if(g.mode==="ctf"){
    vaultFoam(c,time);
    for(const flag of g.objective||[]){
      const carrier=r.cast.get(flag.carrier);
      if(carrier)banner(c,{team:flag.team,x:carrier.x,y:carrier.y},time,true);
      else banner(c,flag,time);
    }
  }
  g.control=g.objective;
  g.flags=g.mode==="ctf"?g.objective||[]:[];
  if(!g.port&&!indoor)lightDeck(c,g,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
  if(!indoor)tideWater(c,g);
  if(g.port){
    portArt(c,g,r.x-w/(2*z),r.y-h/(2*z),r.x+w/(2*z),r.y+h/(2*z));
    lightDeck(c,g,r.x-w/(2*z),r.y-h/(2*z),w/z,h/z);
  }else if(!g.grounded&&!indoor)harbour(c,g,time);
  battleArt(c,g);
  if(g.weather){
    c.save();c.translate(r.x-w/(2*z),r.y-h/(2*z));c.scale(1/z,1/z);
    g.cssW=w;g.cssH=h;atmosphere(c,g);c.restore();
    stormDeck(c,g.weather);
  }
  for(const [x,y,wait] of g.items)drawPickup(c,{x,y,wait},time,hero.level||1);
  if(g.chest)treasureArt(c,g.chest,time);
  for(const b of g.bombs)bombArt(c,b);
  for(const b of g.blasts)shockwave(c,b);
  for(const f of g.fighters)if(f.grapple)rigging(c,f,time);
  for(const f of g.fighters){
    if(f===hero){
      glow(c,f.x,f.y,85,"#ffdb755c");
      c.strokeStyle=gold;c.lineWidth=2;c.beginPath();c.ellipse(f.x,f.y+12,29,17,0,0,tau);c.stroke();
    }
    c.save();lift(c,f);motion(c,f,time);
    if(f.bounty)drawOrbits(c,f,g.matchTime,g.calm);
    if(f.monster)drawBoss(c,g,f);
    else drawCharacter(c,f,g.time,g.sky,1);
    if(f.wall)barrier(c,f,time,g.calm);
    c.restore();
  }
  effects(g,c);
  for(const b of g.bullets){
    if(b.weapon==="blade"||b.weapon==="arc")drawEnergy(c,b);
    else drawBullet(c,b);
  }
  for(const b of g.grenades)drawBullet(c,b);
  g.jumps=drawJumps(c,g.jumps,g.time);
  for(const p of g.particles)drawParticle(c,p);
  c.restore();
}

export function playOfGame(c,w,h,r,remaining,calm){
  const {reel,sim:g}=r,age=Math.max(0,reel.duration-remaining);
  const dt=Math.max(0,age-r.age);r.age=age;
  if(age>=2.4){
    advance(r,clock(reel,age-reel.intro,calm));
    deck(c,w,h,r,dt,age);
    const bar=Math.min(55,h*.09);
    c.fillStyle="#020c1de8";c.fillRect(0,0,w,bar);c.fillRect(0,h-bar,w,bar);
    label(c,"PLAY OF THE GAME",w*.23,bar*.52,bar*.45,gold,w*.4);
    label(c,g.player.name,w*.7,bar*.52,bar*.48,mint,w*.5);
    c.fillStyle=gold;c.fillRect(0,h-bar,w*r.time/(reel.length||1),2);
    for(const [t] of r.kills)circle(c,w*t/(reel.length||1),h-bar,4,t<=r.time?gold:mint);
    const recent=r.notice&&g.time-r.notice.at<2;
    label(c,recent?r.notice.text:"ROGUE SEAS",w*.36,h-bar*.48,bar*.4,recent?gold:mint,w*.65);
    label(c,reel.title||r.shown+" / "+reel.count+(reel.count===1?" KILL":" KILLS"),w*.84,h-bar*.48,bar*.39,gold,w*.29);
    if(remaining<.38){c.fillStyle="rgba(3,14,30,"+clamp(1-remaining/.38)+")";c.fillRect(0,0,w,h)}
  }
  if(age<reel.intro)intro(c,w,h,r,age,calm);
}
