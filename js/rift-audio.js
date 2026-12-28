import {sfx} from "./audio.js";

const clips=new Map(),active=new Set();
export function loadVoices(){
  if(!sfx.ctx)return;
  return Promise.all(["herald","judge","events","chest"].map(async key=>{
    if(clips.has(key))return;
    const res=await fetch("sfx/rift-"+key+".wav");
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
}
export function riftSound(prev,p){
  const warning=p?.huntIn!=null&&(prev?.huntIn==null||p.huntSerial!==prev.huntSerial);
  if(!p||warning||p.phase==="dusk"&&prev?.phase!=="dusk"){
    for(const src of active)src.stop();
    active.clear();
    if(!p)return;
  }
  const voice=(a,b,rate=.94)=>play("herald",a,b,1.08,rate);
  const fx=(a,b,gain=.6)=>play("events",a,b,gain);
  if(p.phase==="gate"&&p.left<=5&&prev?.left>5)voice(12+5-p.left,17,1);
  if(warning){
    sfx.chime([523,784,1046]);
    if(p.huntIn>28)play("chest",0,3.5,1.08);
  }
  if(p.hunt!=null&&prev?.hunt==null&&p.hunt<2)voice(21,24);
  if(p.taken&&p.taken!==prev?.taken)fx(3,6.35,.95);
  if(prev?.phase===p.phase)return;
  switch(p.phase){
    case "gate":voice(0,11,.85);break;
    case "islands":if(prev?.phase==="gate"&&!warning){fx(0,2.4);voice(17.8,20.45)}break;
    case "dusk":fx(7.4,12.95,1);break;
    case "lift":fx(13.85,15.2,.53);break;
    case "extract":case "muster":case "homefade":fx(13.85,16.35);break;
    case "speech":play("judge",4.96,7.48,1.08);break;
    case "scatter":fx(16.42,20.9);voice(29.8,33);break;
    case "last":voice(33.7,38.65);break;
    case "sudden":fx(7,13);break;
    case "prize":if(!p.standalone)voice(39.1,43.3);fx(3,6.4);break;
    case "return":voice(43.7,48);break;
    case "victory":fx(3,6.4);break;
  }
}
