import {sampleRemote,interpolate,run} from "../js/helm.js";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
export const modes={
  low:i=>.008,
  high:i=>.13,
  jitter:i=>.06+.018*Math.sin(i*9.17)+.008*Math.cos(i*37),
  tcp:i=>.04+(i%40===0?.14:i%13===0?.065:0),
  burst:i=>.05+.05*(2-i%3),
  // 50 ms sender, 800 B frames. An 8 KB/s bottleneck for 0.3 s every
  // 5 s builds a 300 ms queue, then a 40 KB/s link drains it in order.
  bandwidth:i=>.04+Math.max(0,Math.min((i%100)*.05,.30-(i%100-6)*.03)),
  outage:i=>.04+(i%200===0?.65:0)
};
export function measure(hz,delay){
  const f={x:0,y:0};
  let i=1,due=.05+delay(i),holds=0,n=0,sq=0,peak=0,maxQ=0;
  const lag=[];
  for(let frame=1;frame<hz*60;frame++){
    const t=frame/hz,before=f.x;
    while(due<=t+1e-8){
      sampleRemote(f,{x:12*i,y:0},t,false);
      maxQ=Math.max(maxQ,f.segment?.queue.length||0);
      i++;
      due=Math.max(due,.05*i+delay(i));
    }
    const dt=1/hz;
    if(!interpolate(f,dt,true))f.x+=((f.tx??0)-f.x)*(1-Math.exp(-21*dt));
    assert(f.x<=12*(i-1)+1e-5 && f.x>=before-1e-5);
    if(t<2)continue;
    const v=(f.x-before)*hz;
    n++;sq+=(v-240)**2;
    if(v<1)holds++;
    peak=Math.max(peak,v);
    lag.push((t-f.x/240)*1000);
  }
  lag.sort((a,b)=>a-b);
  return [100*holds/n,Math.sqrt(sq/n),peak,lag[Math.floor(n*.95)],maxQ].map(x=>+x.toFixed(2));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)for(const hz of [60,120,144,165,240,360]){
  const g={time:0,moveEntity(f,x,y){f.x+=x;f.y+=y}},p={x:0,y:0};
  for(let i=0;i<2*hz;i++){g.time+=1/hz;run(g,p,1,0,240,1/hz)}
  console.log(hz,p.x.toFixed(3),JSON.stringify(Object.fromEntries(Object.entries(modes).map(([m,fn])=>[m,measure(hz,fn)]))));
}
