import {sfx} from "./audio.js";

// Short pitched attacks with a shared metallic overtone. No audio files per shot.
export function jetSound(m,f){
  const c=sfx.ctx;if(!c)return;
  const volume=f.isPlayer?1:.32;
  function tone(start,end,length,amp,type="triangle",delay=0){
    const t=c.currentTime+delay,o=c.createOscillator(),gain=c.createGain();
    o.type=type;o.frequency.setValueAtTime(start,t);
    o.frequency.exponentialRampToValueAtTime(end,t+length);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(amp*volume,t+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    o.connect(gain);gain.connect(sfx.master);o.start(t);o.stop(t+length);
  }
  if(m.n===3){tone(212,910,.31,.15);tone(418,138,.44,.12,"sine")}
  else{
    tone(780,205,.165,.12);
    tone(2590,1750,.14,.052,"sine");
    tone(135,45,.29,.26,"sine");
    tone(910,170,.19,.14,"triangle",.018);
  }
}
