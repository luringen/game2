// Shared offline stereo synth. The browser only needs the rendered WAVs.
import {mkdirSync,writeFileSync} from "node:fs";

const rate=32000,tau=2*Math.PI;
const frames=t=>Math.round(t*rate);
const stereo=duration=>[new Float32Array(frames(duration)),new Float32Array(frames(duration))];
const fade=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function studio(out){
  const clips=new Map();
  let channels,seed;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }

  function wav(pair){
    const n=pair[0].length,bytes=Buffer.alloc(44+4*n);
    bytes.write("RIFF");bytes.writeUInt32LE(36+n*4,4);
    bytes.write("WAVEfmt ",8);bytes.writeUInt32LE(16,16);
    bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22);
    bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*4,28);
    bytes.writeUInt16LE(4,32);bytes.writeUInt16LE(16,34);
    bytes.write("data",36);bytes.writeUInt32LE(n*4,40);
    for(let i=0;i<n;i++)for(let ch=0;ch<2;ch++){
      bytes.writeInt16LE(Math.round(32767*Math.max(-1,Math.min(1,pair[ch][i]))),44+4*i+2*ch);
    }
    return bytes;
  }

  function layer(at,duration,attack,gain,pan,signal){
    const start=frames(at),n=frames(duration),l=frames(attack);
    for(let i=0;i<n;i++){
      const u=i/n,t=i/rate,p=typeof pan==="function"?pan(t,u):pan;
      const value=signal(t,u)*gain*fade(i/l)*fade((n-i)/(n-l));
      channels[0][start+i]+=value*Math.sqrt(1-p);
      channels[1][start+i]+=value*Math.sqrt(1+p);
    }
  }

  // A swept band of turbulent air. Normalize for bandwidth so a rising
  // gust does not get louder just because the filter opens.
  function gust(at,duration,attack,gain,from,to,q=.85,pan=0,shape=1){
    let low=0,band=0;
    layer(at,duration,attack,gain,pan,(t,u)=>{
      const freq=from*(to/from)**(u**shape);
      const g=Math.tan(Math.PI*freq/rate),k=1/q;
      const b=(band+g*(random()*2-1-low))/(1+g*(g+k));
      const a=low+g*b;
      band=2*b-band;low=2*a-low;
      return b*Math.sqrt(k/g);
    });
  }

  // A lightly frayed transient with a soft low-frequency tail.
  function arc(at,duration,attack,gain,from,to,pan=0){
    let phase=0,jitter=0;
    layer(at,duration,attack,gain,pan,(t,u)=>{
      jitter+=.043*(random()-.5)-.085*jitter;
      phase+=tau/rate*(to+(from-to)*Math.exp(-6*u))*(1+jitter);
      return Math.exp(-2.2*u)*(Math.sin(phase)+.22*Math.sin(2.02*phase+.3*Math.sin(phase*3)));
    });
  }

  // Short, diffuse reflections. Keep the centre transient direct and the
  // side reflections darker, with a different delay on each side.
  function room(pair,wet){
    for(const [ch,data] of pair.entries()){
      const taps=[.019,.032,.048,.061,.079,.094,.127].map((t,j)=>({
        delay:frames(t+(ch?.0027:-.0023)*(j%3-1)),value:0
      }));
      let dc=0,hi=0,smooth=0;
      for(let i=0;i<data.length;i++){
        let echo=0;
        for(const [j,tap] of taps.entries()){
          if(i<tap.delay)continue;
          tap.value+=.22*(data[i-tap.delay]-tap.value);
          echo+=tap.value*(j%2?-1:1)*(.35-.026*j);
        }
        const dry=data[i]+wet*echo;
        dc+=.009*(dry-dc);
        hi+=.65*(dry-dc-hi);
        smooth+=.72*(hi-smooth);
        data[i]=smooth;
      }
    }
  }

  function render(name,duration,volume,wet,draw){
    seed=Array.from(name).reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),11);
    channels=stereo(duration);
    draw();
    room(channels,wet*1.24);
    // Match the loudest 80 ms of each design, leaving mix headroom.
    let power=0;
    const window=frames(.08);
    for(let i=0;i<channels[0].length;i+=window>>1){
      let sum=0;
      for(const data of channels)for(let k=i;k<Math.min(data.length,i+window);k++)sum+=data[k]**2;
      power=Math.max(power,sum/(window*2));
    }
    const gain=volume/Math.sqrt(power);
    for(const data of channels)for(let i=0;i<data.length;i++){
      data[i]=.79*Math.tanh(gain*data[i]/.79)*fade((data.length-1-i)/frames(.045));
    }
    clips.set(name,channels);
    const url=new URL(name+".wav",out);
    mkdirSync(new URL(".",url),{recursive:true});
    writeFileSync(url,wav(channels));
  }

  return {clips,random,layer,arc,gust,render,wav,rate,tau,stereo,frames,fade};
}
