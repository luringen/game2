import {sfx} from "./audio.js";
import {campaign} from "./campaign-rules.js";

const clips=new Map(),active=new Set();
let descent=null;
export function loadVoices(standalone=false){
  if(!sfx.ctx)return;
  const keys=["herald","verdict","events","chest","battle"];
  if(!standalone)keys.push("welcome","prepare","descent");
  return Promise.all(keys.map(async key=>{
    if(clips.has(key))return;
    const extension=key==="descent"?".mp3?v=10":key==="verdict"||key==="battle"?".mp3":".wav";
    const res=await fetch("sfx/rift-"+key+extension);
    if(!res.ok)throw Error(key);
    clips.set(key,await sfx.ctx.decodeAudioData(await res.arrayBuffer()));
  }));
}
function play(name,a,b,gain=1,rate=1){
  const ctx=sfx.ctx,buffer=clips.get(name);
  if(!buffer||!ctx||!sfx.master)return;
  const src=ctx.createBufferSource(),volume=ctx.createGain();
  src.buffer=buffer;src.playbackRate.value=rate;
  const end=ctx.currentTime+(b-a)/rate;
  volume.gain.setValueAtTime(gain,ctx.currentTime);
  volume.gain.setValueAtTime(gain,Math.max(ctx.currentTime,end-.09));
  volume.gain.linearRampToValueAtTime(0,end);
  src.connect(volume);volume.connect(sfx.master);
  active.add(src);src.onended=()=>active.delete(src);
  src.start(0,a,b-a);
  return src;
}

// One recording keeps the fall, impact and speech sample-locked even if a
// snapshot is late. From liftoff: speech 3.35–9.01, drop 9.21, impact 9.67,
// Domi 11.97, bell and extraction 15.04. The impact is in the recording.
// Seek once, including on a mid-transition reconnect.
const cueEnds=new Map();
let cueLength=0;
for(const phase of ["lift","stun","seal","slam","extract","muster","hush"]){
  cueLength+=campaign.rift[phase];
  cueEnds.set(phase,cueLength);
}
function syncDescent(p){
  if(p.standalone||!cueEnds.has(p.phase)){
    if(descent&&active.has(descent))descent.stop();
    descent=null;
    return;
  }
  if(descent)return;
  const offset=Math.max(0,cueEnds.get(p.phase)-p.left);
  if(offset<cueLength)descent=play("descent",offset,cueLength);
}
// Standalone skips hush and goes straight from muster into the verdict.
// Both paths use one continuous recording through the last possible fight.
const scoreEnds=new Map();
let scoreLength=0;
for(const phase of ["ritual","scatter","battle","last","sudden"]){
  scoreLength+=campaign.rift[phase];
  scoreEnds.set(phase,scoreLength);
}
function syncTrialMusic(p){
  const before=p?.phase==="hush"||p?.phase==="muster"&&p.standalone;
  const end=before?0:scoreEnds.get(p?.phase);
  if(end==null){
    sfx.stopTrialMusic();
    return;
  }
  // Start under the fading rumble. Standalone has only its short muster.
  const lead=p.standalone?campaign.rift.standaloneMuster:1.5;
  sfx.startTrialMusic(clips.get("battle"),lead+end-p.left,lead+scoreEnds.get("ritual"));
}
export function riftSound(prev,p){
  syncTrialMusic(p);
  const warning=p?.huntIn!=null&&(prev?.huntIn==null||p.huntSerial!==prev.huntSerial);
  const finished=!p||p.phase==="victory"||p.standalone&&p.phase==="prize";
  if(finished||warning||p.phase==="dusk"&&prev?.phase!=="dusk"){
    for(const src of active)src.stop();
    active.clear();
    descent=null;
    if(finished)return;
  }
  syncDescent(p);
  const voice=(a,b,rate=.94)=>play("herald",a,b,1.08,rate);
  const fx=(a,b,gain=.6)=>play("events",a,b,gain);
  // Prepare and each number sit on one-second boundaries in a single take.
  if(p.phase==="gate"&&p.left>0&&p.left<=6&&(!prev||prev.phase!=="gate"||prev.left>6))
    play("prepare",6-p.left,6,.86);
  if(warning){
    sfx.chime([523,784,1046]);
    if(p.huntIn>28)play("chest",0,3.5,1.08);
  }
  if(p.hunt!=null&&prev?.hunt==null&&p.hunt<2)voice(21,24);
  if(p.taken&&p.taken!==prev?.taken)fx(3,6.35,.95);
  if(p.phase==="prize"&&Math.floor(p.prizePaid/200)>Math.floor((prev?.prizePaid||0)/200))sfx.feedback("gold",.65);
  if(prev?.phase===p.phase){
    if(p.phase==="ritual"&&Math.ceil(prev.left)>Math.ceil(p.left)&&p.left>0)sfx.thump(172,47,.32,.32);
    return;
  }
  switch(p.phase){
    case "gate":{
      const welcome=clips.get("welcome");
      if(p.left>10.2&&welcome)play("welcome",0,welcome.duration||4.13,.97);
      break;
    }
    case "islands":if(prev?.phase==="gate"&&!warning){fx(0,2.4);voice(17.8,20.45)}break;
    case "dusk":fx(7.56,13.55,1);sfx.brush(p.left,190,1150,.14);break;
    // Let the rumble fill 2.35 s without catching the next metallic strike.
    case "lift":play("events",13.85,15.93,.32,2.08/2.35);break;
    case "muster":if(p.standalone)fx(14.1,15.32);break;
    case "ritual":{
      // The isolated verdict fills the ritual, including in standalone Trial.
      // Skip elapsed speech on reconnect so the last word lands on scatter.
      const end=campaign.rift.ritual;
      if(p.left>0)play("verdict",Math.max(0,end-p.left),end,.94);
      sfx.thump(172,47,.32,.32);
      break;
    }
    case "scatter":fx(16.42,20.9);break;
    case "last":voice(33.7,38.65);break;
    case "sudden":fx(7,13);break;
    case "prize":sfx.feedback("gold");sfx.brush(2.85,220,2100,.21);sfx.thump(95,165,.65,.31);break;
    case "recall":fx(13.85,15.21,.65);break;
    case "return":sfx.brush(.53,190,2700,.4);break;
  }
}
