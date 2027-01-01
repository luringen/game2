// Deterministic replay of the client clocks. Also runs directly in a browser
// against the served modules and the same packed GLB clips used in the match.
import {profiles,rigFor} from "../js/captain-motion.js";
import {rangerRig} from "../js/relic-motion.js";
import {animateCrew} from "../js/lighting.js";
import {beginReaverCast} from "../js/warlord.js";
import {movement} from "../js/movement.js";
import {advanceMonkFlight} from "../js/helm.js";
import {combat} from "../js/combat-rules.js";
import {bodyLayers} from "../js/skin.js";

const models={monk:"monk",rift:"moonclaw",jarl:"tempest",wick:"wick",siren:"siren",
  shadowgem:"shadowgem",rogue:"rogue",king:"shadowform",ember:"ember",amora:"amora"};
const check=(ok,message)=>{if(!ok)throw Error(message)};
const actor=(key,harbor)=>({id:1,angle:0,x:0,y:0,look:{key},hero:{harbor},stride:1.55});
const dt=1/60;

function travel(f,t,direction,speed){
  f.frameX=f.x;f.frameY=f.y;
  f.x+=Math.cos(direction)*speed*dt;
  f.y+=Math.sin(direction)*speed*dt;
  const {x,y,angle,stride}=f;
  animateCrew(f,dt,t);
  check(f.x===x&&f.y===y&&f.angle===angle,"animation changed gameplay position or aim");
  check(Math.abs(Math.sin((f.stride-stride)*.5))<.32,"stride discontinuity "+f.look.key);
}

function cast(f,key,button,at,swing){
  const a=0,melee=swing!=null;
  const {fangCombo,monk}=combat;
  const wind=melee?(swing===2?fangCombo.finishWind:fangCombo.wind):undefined;
  if(button==="space"){
    if(key==="shadowgem"||key==="amora")f.rangerRoll={at,a,dash:true,duration:.225};
    f.dodgeT=.18;f.dodgeVx=1;f.dodgeVy=0;
  }else if(key==="monk"){
    const slot=melee||button==="m1"?"a":button==="m2"?"s":button;
    if(slot==="r")f.spirits={at,seq:1};
    else f.monkCast={at,a,slot,swing,mobile:f.gait>.06,left:true,entry:.036,
      duration:wind??({e:monk.kickTime,move:monk.slamTime,q:monk.barrage,s:monk.meditation})[slot]};
  }else if(key==="rift"){
    const slot=melee?"a":button==="m1"||button==="m2"?"s":button;
    beginReaverCast(f,{time:at,slot,a,swing,claw:melee,hammer:melee,trail:[],distance:442,
      duration:wind??({e:.5,move:.28,q:.35,r:.65,s:.16})[slot]});
  }else if(button==="move"&&(key==="shadowgem"||key==="rogue"||key==="king")){
    // Blinks are discontinuities rather than traversal clips.
    if(key==="king")f.hero.diveLeft=1;
    f.x+=420;f.frameX=f.x;f.frameY=f.y;
  }else if(key==="rogue"){
    const slot=button==="m1"?"a":button==="m2"?"s":button;
    const [wind,travel]={a:[combat.boltWind,0],s:[0,0],q:[.09,.46],r:[.19,.235],e:[0,0]}[slot];
    f.veilCast={at,slot,wind,travel,a};
  }else if(button==="m1"||button==="m2"){
    const slot=button==="m1"&&key!=="shadowgem"?"a":"r";
    f.gunSlot=slot;f.firedAt=at;f.fireAngle=a;
    f.launches=[{at,a,slot,hand:slot==="a"?0:null}];
  }else if(key==="shadowgem"||key==="siren"){
    f.legendAt=at;f.legendSlot=button;
    if(button!=="move")f.poseAim={at,until:at+.56,key,a};
    if(key==="siren"){f[({q:"fallAt",e:"galeAt",r:"beamAt",move:"surfAt"})[button]]=at;f.surfAim=a}
  }else if(key==="wick"){
    if(button==="move")f.grapple={x:f.x+380,y:f.y};
    else f[({q:"scatterAt",e:"hookAt",r:"prisonAt"})[button]]=at;
    f.wickAim={a,until:at+.4};
  }else if(key==="king"){
    if(button==="r"){f.shadeAt=at;f.hero.shade=3;f.hero.shadeAim=a}
    else if(button==="q")f.undertowAt=at;
    else if(button==="e")f.vortexAt=at;
  }else if(key==="ember"){
    if(button==="e")f.breath={start:at,a};
    if(button==="q")f.cinderAt=at;
    if(button==="r"){f.beamAt=at;f.hero.wrath=2.8;f.hero.beamAim=a}
    if(button==="move")f.hero.storm=2;
  }else if(button==="q")f.galeAt=at;
  else if(button==="e")f.fallAt=at;
  else if(button==="r"){f.beamAt=at;f.hero.wrath=2.8;f.hero.beamAim=a}
  else if(button==="move"){f.hero.flight=2;f.heroAt=at}
}

export async function replay(load){
  const results=[];
  for(const [key,name] of Object.entries(models)){
    const profile=profiles[name];
    const {anchors,skeleton}=await load(profile?.asset??name);
    const rig=key==="shadowgem"?rangerRig(anchors,skeleton):rigFor(anchors,profile,skeleton);
    const id=Object.fromEntries(Object.keys(anchors).map((b,i)=>[b,i]));
    const masks=bodyLayers(id,skeleton.parents);
    check(masks.upper.includes(id.Head)&&masks.arms.includes(id.RightHand)&&
      masks.legs.includes(id.LeftToeBase)&&!masks.upper.includes(id.Hips),key+" hierarchy");
    const buttons=["m1","m2","q","e","r","move","space","chain"];
    if(key==="monk"||key==="rift")buttons.push("melee");
    let frames=0,worst=0;
    for(const harbor of [false,true])for(const button of buttons){
      for(const path of ["idle","walk","run","strafe","reverse","start-stop"]){
        const f=actor(key,harbor);
        const length=button==="chain"||button==="melee"?72:button==="q"&&key==="monk"?188:60;
        let footMotion=0,last=null,lastHand=null,changed=false;
        for(let i=-16;i<length;i++){
          const age=i*dt,t=2+age;
          const direction=path==="strafe"?Math.PI/2:path==="reverse"?Math.floor((i+16)/7)*Math.PI*3/4:0;
          const speed=path==="idle"||path==="start-stop"&&(i<5||i>23&&i<37)?0:path==="walk"?110:300;
          if(i===0||button==="chain"&&(i===24||i===48))cast(f,key,button==="chain"?"m1":button,t,button==="melee"?0:undefined);
          if(button==="melee"&&(i===18||i===36))cast(f,key,button,t,i/18);
          if(button==="space"&&i===11)f.dodgeT=0;
          if(button==="move"&&i===21&&key==="shadowgem")f.x+=420;
          // Independently sweep the pointer away while the shot is committed.
          if(path==="strafe"&&i>0)f.angle=Math.sin(age*12)*2;
          travel(f,t,direction,speed);
          const facing=f.archonFacing??f.visualAim;
          if(i===12&&["m1","m2","chain"].includes(button)&&path==="strafe"&&!(key==="monk"&&button==="m2")){
            check(Math.cos(facing)>.98,key+" "+button+" lost attack heading");
          }
          const {pose}=rig(f,t,facing);
          check(pose.every(Number.isFinite)&&Number.isFinite(facing),[key,path,button,i]+" invalid pose");
          const foot=pose.subarray(16*id.LeftFoot,16*id.LeftFoot+15);
          const palm=pose.subarray(16*id.RightHand,16*id.RightHand+15);
          if(i>0&&i<17){
            for(let n=0;n<15;n++){
              footMotion+=Math.abs(foot[n]-last[n]);
              if(Math.abs(palm[n]-lastHand[n])>.001)changed=true;
              if(button==="m1"||button==="chain")worst=Math.max(worst,Math.abs(foot[n]-last[n]));
            }
          }
          if(i<17){last=foot.slice();lastHand=palm.slice()}
          if(button==="melee"&&i>=0&&i<54)check((f.monkCast??f.riftCast).swing===Math.floor(i/18),"lost melee swing");
          frames++;
        }
        if(["walk","run","reverse","strafe"].includes(path)&&["m1","chain","melee"].includes(button)){
          check(footMotion>.25&&changed,[key,button,path]+" frozen limb");
        }
      }
    }
    // A real movement input must not switch a committed kick to the
    // other finisher, nor switch a committed punch to a kick at a stop.
    if(key==="monk"){
      const launch=movement.player.dodgeTime,air=combat.monk.flipAir,duration=launch+air;
      const flip=actor(key,true);
      flip.monkCast={at:0,slot:"flip",duration,a:0};
      flip.monkFlight={at:0,joined:.04,x:20,y:10,tx:120,ty:10,landX:72,landY:10,duration};
      advanceMonkFlight(flip,launch);
      check(flip.x===120&&flip.moving,"missed wall contact");
      const apex=launch+air*.55;
      advanceMonkFlight(flip,apex);
      const limbs=rig(flip,apex,0).tip.monk;
      check(limbs[2].y<limbs[5].y&&limbs[3].y<limbs[5].y,"wall flip did not invert");
      check(flip.x<120&&flip.x>72&&flip.y===10,"lost wall push-off");
      advanceMonkFlight(flip,duration);
      check(flip.x===72&&!flip.moving,"missed flip landing");
      for(const mobile of [false,true]){
        const f=actor(key,true);
        f.monkCast={at:0,slot:"a",swing:2,duration:.30,mobile};
        for(let i=0;i<25;i++){
          travel(f,i*dt,0,mobile===(i<5)?300:0);
          const {tip}=rig(f,i*dt,f.archonFacing);
          check(tip.mobilePunch===mobile,"finisher changed limb");
          if(i===18)check(tip.monk[mobile?0:2].x>25,"lost finisher contact");
        }
      }
    }
    const f=actor(key,true);
    cast(f,key,"m1",1);travel(f,1,0,180);
    const before=f.firedAt??f.monkCast??f.riftCast??f.veilCast;
    f.frameX=f.x-420;animateCrew(f,dt,1.1);
    check(before!=null&&before===(f.firedAt??f.monkCast??f.riftCast??f.veilCast),key+" correction cancelled a cast");
    f.respawn=1;animateCrew(f,dt,1.2);
    check(!f.monkCast&&!f.riftCast&&!f.veilCast&&f.firedAt==null,key+" respawn kept a cast");
    check(worst<.8,key+" foot transform snapped "+worst);
    results.push({key,frames,paths:buttons.length*12,maxFootDelta:+worst.toFixed(3)});
  }
  return results;
}

if(typeof window==="undefined"){
  const {readFileSync}=await import("node:fs");
  console.table(await replay(name=>JSON.parse(readFileSync(new URL("../img/"+name+".json",import.meta.url)))));
}
