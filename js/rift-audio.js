import {sfx} from "./audio.js";
import {campaign} from "./campaign-rules.js";

const clips=new Map(),active=new Set();
let descent=null,gateTake=null;
export function loadVoices(standalone=false){
  if(!sfx.ctx)return;
  const keys=["herald","verdict","events","chest","battle"];
  if(!standalone)keys.push("welcome","prepare","summon");
  return Promise.all(keys.map(async key=>{
    if(clips.has(key))return;
    const extension=key==="verdict"||key==="battle"?".mp3":
      key==="prepare"?".wav?v=solo3":".wav";
    const res=await fetch("sfx/rift-"+key+extension);
    if(!res.ok)throw Error(key);
    const buffer=await sfx.ctx.decodeAudioData(await res.arrayBuffer());
    clips.set(key,buffer);
  }));
}
function play(name,a,b,gain=1,rate=1,delay=0){
  const ctx=sfx.ctx,buffer=clips.get(name);
  if(!buffer||!ctx||!sfx.master)return;
  const src=ctx.createBufferSource(),volume=ctx.createGain();
  src.buffer=buffer;src.playbackRate.value=rate;
  const start=ctx.currentTime+delay,end=start+(b-a)/rate;
  volume.gain.setValueAtTime(gain,start);
  volume.gain.setValueAtTime(gain,Math.max(start,end-.09));
  volume.gain.linearRampToValueAtTime(0,end);
  src.connect(volume);volume.connect(sfx.master);
  active.add(src);src.onended=()=>active.delete(src);
  src.start(start,a,b-a);
  return src;
}

// One dry solo voice for both the 10s call and the last five seconds.
// Schedule the entire take at gate entry. Joining late skips elapsed
// words instead of playing half a syllable or shifting the gate opening.
function syncGate(p){
  if(p?.phase!=="gate"){
    if(active.has(gateTake))gateTake.stop();
    gateTake=null;
    return;
  }
  if(gateTake||p.left<=0)return;
  const elapsed=10-p.left;
  const offset=elapsed<=.06?0:Math.max(5,Math.ceil(elapsed-.045));
  if(offset<10)gateTake=play("prepare",offset,10,.96,1,Math.max(0,offset-elapsed));
}

// The single 6.05 s cue puts the runes on the audio clock and Domi at 3.00.
// Seeking on reconnect skips all elapsed beats, including the first syllable.
const cueEnds=new Map();
let cueLength=0;
for(const phase of ["dusk","lift","stun","seal","slam","extract","muster"]){
  cueLength+=campaign.rift[phase];
  cueEnds.set(phase,cueLength);
}
export function descentTime(p,left){
  return Math.max(0,cueEnds.get(p.phase)-left);
}
function syncDescent(p){
  if(p.standalone||!cueEnds.has(p.phase)){
    if(active.has(descent))descent.stop();
    descent=null;
    return;
  }
  if(descent)return;
  const offset=descentTime(p,p.left);
  if(offset<cueLength)descent=play("summon",offset,cueLength);
}
const scoreEnds=new Map();
let scoreLength=0;
for(const phase of ["ritual","scatter","battle","last","sudden"]){
  scoreLength+=campaign.rift[phase];
  scoreEnds.set(phase,scoreLength);
}
function syncTrialMusic(p){
  const before=p?.phase==="muster";
  const end=before?0:scoreEnds.get(p?.phase);
  if(end==null){
    sfx.stopTrialMusic();
    return;
  }
  const lead=campaign.rift.muster;
  const verdict=p.standalone?campaign.rift.ritual:0;
  const elapsed=before?lead-p.left:lead+end-p.left+verdict-campaign.rift.ritual;
  sfx.startTrialMusic(clips.get("battle"),elapsed,lead+verdict);
}
export function riftSound(prev,p){
  syncTrialMusic(p);
  syncGate(p);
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
  if(warning){
    sfx.chime([523,784,1046]);
    if(p.huntIn>(p.huntWarning??30)-2)play("chest",0,3.5,1.65);
  }
  if(p.hunt!=null&&prev?.hunt==null&&p.hunt<2)voice(21,24);
  if(p.taken&&p.taken!==prev?.taken)fx(3,6.35,.58);
  if(p.phase==="prize"&&Math.floor(p.prizePaid/200)>Math.floor((prev?.prizePaid||0)/200))sfx.feedback("gold",.65);
  if(prev?.phase===p.phase){
    if(p.phase==="ritual"&&Math.ceil(prev.left)>Math.ceil(p.left)&&p.left>0)sfx.thump(172,47,.32,.32);
    return;
  }
  switch(p.phase){
    case "gate":{
      const welcome=clips.get("welcome");
      if(welcome&&p.left>10+(welcome.duration||4.13))play("welcome",0,welcome.duration||4.13,.92);
      break;
    }
    // The old gate-opening announcement has two voices baked into the take.
    case "islands":if(prev?.phase==="gate"&&!warning)fx(0,2.4,.39);break;
    case "muster":if(p.standalone)fx(14.1,15.32);break;
    case "ritual":{
      // The isolated verdict fills the ritual, including in standalone Trial.
      // Skip elapsed speech on reconnect so the last word lands on scatter.
      const end=campaign.rift.ritual;
      if(p.left>0)play("verdict",Math.max(0,end-p.left),end,.94);
      sfx.thump(172,47,.32,.32);
      break;
    }
    case "scatter":fx(16.42,20.9,.45);break;
    case "last":voice(33.7,38.65);break;
    case "sudden":fx(7,13);break;
    case "prize":sfx.feedback("gold");sfx.brush(2.85,220,2100,.21);sfx.thump(95,165,.65,.31);break;
    case "recall":fx(13.85,15.21,.65);break;
    case "return":sfx.brush(.53,190,2700,.4);break;
  }
}
