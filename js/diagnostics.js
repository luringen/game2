// F10 records locally. No credentials, names, chat or raw packets.
export class History{
  constructor(limit){this.data=new Array(limit);this.n=0}
  push(item){this.data[this.n++%this.data.length]=item}
  recent(limit=this.data.length){
    const start=this.n-Math.min(this.n,this.data.length,limit);
    const out=[];
    for(let i=start;i<this.n;i++)out.push(this.data[i%this.data.length]);
    return out;
  }
}

export function distribution(frames){
  if(!frames.length)return {};
  const ms=frames.map(f=>f.dt).sort((a,b)=>a-b);
  const n=ms.length,mean=ms.reduce((a,b)=>a+b)/n;
  const quantile=q=>ms[Math.ceil(n*q)-1];
  const low=q=>{
    const count=Math.ceil(n*q);
    let tail=0;
    for(let i=n-count;i<n;i++)tail+=ms[i];
    return 1000*count/tail;
  };
  return {fps:1000/mean,p95:quantile(.95),p99:quantile(.99),p999:quantile(.999),
    variance:ms.reduce((s,v)=>s+(v-mean)**2,0)/n,low1:low(.01),low01:low(.001),
    late:ms.filter(t=>t>quantile(.5)*1.5).length};
}

// Instrument main-thread WebGL2 only while recording. Sample asynchronously,
// never wait for the GPU. Each context gets one query per sample at most.
function monitorGL(probe){
  const proto=globalThis.WebGL2RenderingContext?.prototype;
  const hooks=[],extensions=new WeakMap(),open=new Map(),pending=[];
  if(proto)for(const method of ["drawArrays","drawElements","drawArraysInstanced","drawElementsInstanced"]){
    const draw=proto[method];
    const hook=function(...args){
      probe.calls++;
      if(probe.sampleGPU&&!open.has(this)&&pending.length<12){
        if(!extensions.has(this))extensions.set(this,this.getExtension("EXT_disjoint_timer_query_webgl2"));
        const ext=extensions.get(this);
        if(ext&&!this.isContextLost()&&!pending.some(entry=>entry.gl===this)&&
           !this.getQuery(ext.TIME_ELAPSED_EXT,this.CURRENT_QUERY)){
          const query=this.createQuery();
          if(query){
            this.beginQuery(ext.TIME_ELAPSED_EXT,query);
            open.set(this,{gl:this,ext,query,at:probe.at});
          }
        }else open.set(this,null);
      }
      return draw.apply(this,args);
    };
    proto[method]=hook;
    hooks.push(()=>{if(proto[method]===hook)proto[method]=draw});
  }
  function finish(){
    for(const entry of open.values())if(entry){
      entry.gl.endQuery(entry.ext.TIME_ELAPSED_EXT);
      pending.push(entry);
    }
    open.clear();
  }
  function poll(){
    for(let i=pending.length-1;i>=0;i--){
      const {gl,ext,query,at}=pending[i];
      const invalid=gl.isContextLost()||gl.getParameter(ext.GPU_DISJOINT_EXT);
      if(!invalid&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)&&probe.at-at<2000)continue;
      if(!invalid&&probe.at-at<2000){
        const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
        if(at>=(probe.gpuAt||0)){
          probe.gpu=(probe.gpuAt===at?probe.gpu:0)+ms;
          probe.gpuAt=at;
        }
        probe.event("gpu",{at,ms});
      }
      gl.deleteQuery(query);
      pending.splice(i,1);
    }
  }
  return {finish,poll,stop(){
    finish();
    for(const {gl,query} of pending)gl.deleteQuery(query);
    for(const restore of hooks)restore();
  }};
}

const fixed=(n,k=1)=>Number.isFinite(n)?n.toFixed(k):"–";
const encoder=new TextEncoder();
const byteSize=data=>typeof data!=="string"?data.byteLength:
  (/[^\x00-\x7f]/.test(data)?encoder.encode(data).length:data.length);

class Recorder{
  active=false;
  start(){
    if(this.active)return;
    const now=performance.now();
    Object.assign(this,{active:true,frames:new History(2400),events:new History(1024),spikes:new History(8),
      snapshots:new History(120),values:new History(240),tick:null,previous:null,netTime:now,
      heap:null,offset:null,best:Infinity,probeAt:0,lastSnap:null,nextPanel:0,freeze:null,
      rx:0,tx:0,buffered:0,decodeQ:0,long:0,corrections:0,peak:0,ack:null,error:null,
      rtt:null,jitter:0,gpu:null,gpuAt:0,server:null,inputAt:null,inputDelay:null,at:now,summary:{}});
    this.gl=monitorGL(this);
    this.canvas=document.createElement("canvas");
    this.canvas.id="engine-diagnostics";
    this.canvas.width=436;this.canvas.height=286;
    this.canvas.style.cssText="position:fixed;left:8px;top:8px;z-index:2000;pointer-events:none;width:min(436px,96vw);height:auto";
    document.body.append(this.canvas);
    if(globalThis.PerformanceObserver?.supportedEntryTypes.includes("longtask")){
      this.observer=new PerformanceObserver(list=>{
        for(const e of list.getEntries()){
          this.long++;
          this.event("long",{at:e.startTime,ms:e.duration});
          this.trigger("long task");
        }
      });
      this.observer.observe({type:"longtask"});
    }
    if(globalThis.PerformanceObserver?.supportedEntryTypes.includes("long-animation-frame")){
      this.animationObserver=new PerformanceObserver(list=>{
        for(const e of list.getEntries()){
          const scripts=[];
          for(const script of e.scripts){
            // Only keep local module names. Strip origins and cache parameters.
            if(!script.sourceURL?.startsWith(location.origin+"/js/"))continue;
            scripts.push({module:script.sourceURL.split(/[?#]/)[0].split("/").pop(),
              fn:script.sourceFunctionName,ms:script.duration});
            if(scripts.length===6)break;
          }
          this.event("slow frame",{at:e.startTime,ms:e.duration,blocked:e.blockingDuration,scripts});
          this.trigger("slow frame");
        }
      });
      this.animationObserver.observe({type:"long-animation-frame"});
    }
  }
  stop(){
    if(!this.active)return;
    this.active=false;
    this.observer?.disconnect();
    this.animationObserver?.disconnect();
    this.animationObserver=null;
    this.gl.stop();
    this.canvas.remove();
    this.gl=this.canvas=this.observer=null;
  }
  event(kind,detail){
    this.events.push({kind,at:performance.now(),tick:this.tick,...detail});
  }
  trigger(reason){
    if(this.freeze||document.hidden)return;
    const at=performance.now();
    this.freeze={reason,at,tick:this.tick,frames:this.frames.recent(100),events:this.events.recent(48)};
    this.spikes.push(this.freeze);
  }
  arrival(data,buffered,depth){
    this.rx+=byteSize(data);this.buffered=buffered;this.decodeQ=depth;
    return performance.now();
  }
  sent(text,buffered){this.tx+=byteSize(text);this.buffered=buffered}
  packet(msg,at){
    if(!at)return;
    if(msg.t==="diag"){
      const rtt=at-msg.echo;
      if(this.rtt!=null)this.jitter+=.2*(Math.abs(rtt-this.rtt)-this.jitter);
      this.rtt=rtt;
      if(rtt<this.best){this.best=rtt;this.offset=msg.server-(msg.echo+at)/2}
      const prev=this.server;
      this.server=msg;
      this.event("server",{...msg,at,rtt,offset:this.offset});
      if(prev&&(msg.overruns>prev.overruns||msg.skipped>prev.skipped))this.trigger("server deadline");
      if(rtt>Math.max(150,this.best*3))this.trigger("RTT");
    }else if(msg.t==="snap"){
      this.tick=msg.tick;
      const gap=this.lastSnap?at-this.lastSnap:0;
      this.lastSnap=at;
      if(gap>0)this.snapshots.push(gap);
      this.event("snap",{at,gap,decode:performance.now()-at,depth:this.decodeQ,buffered:this.buffered});
      if(gap>120)this.trigger("snapshot gap");
    }
  }
  prediction(seq,ack,error,correction){
    this.ack=ack;this.error=error;
    if(correction){
      this.corrections++;this.peak=Math.max(this.peak,correction);
    }
    this.event("state",{seq,ack,error,correction});
    if(correction>=12)this.trigger("correction");
  }
  begin(at){
    this.at=at;this.startCPU=performance.now();this.calls=0;
    this.sampleGPU=at>=this.nextPanel;
    this.hadInput=this.inputAt!=null;
    if(this.hadInput){
      this.inputDelay=this.startCPU-this.inputAt;
      this.inputAt=null;
    }
  }
  end(game){
    const cpu=performance.now()-this.startCPU;
    this.gl.finish();
    if(document.hidden){this.previous=null;return}
    const at=this.at,dt=at-(this.previous??at);
    this.previous=at;
    if(dt>0){
      const f={at,dt,cpu,sim:this.sim,draw:this.draw,calls:this.calls,tick:this.tick,
        input:this.hadInput?this.inputDelay:null};
      this.frames.push(f);
      if(this.freeze)this.freeze.frames.push(f);
      else if(dt>Math.max(25,this.summary.p95*2||0))this.trigger("frame");
      if(this.freeze&&at-this.freeze.at>=300){
        this.freeze.events.push(...this.events.recent(64).filter(e=>e.at>this.freeze.at));
        this.freeze=null;
      }
    }
    if(at>=this.probeAt&&game.online&&game.net){
      this.probeAt=at+1000;
      game.net.send({t:"diag",echo:performance.now()});
    }
    if(at>=this.nextPanel){
      this.gl.poll();
      this.update(game);
      this.nextPanel=at+500;
    }
    this.sampleGPU=false;
  }
  update(game){
    const frames=this.frames.recent();
    if(!frames.length)return;
    const s=this.summary=distribution(frames);
    const mean=k=>frames.reduce((n,f)=>n+f[k],0)/frames.length;
    const gaps=this.snapshots.recent().sort((a,b)=>a-b);
    const secs=Math.max(.001,(this.at-this.netTime)/1000);
    let q=0,starved=0,remotes=0;
    for(const f of game.fighters||[])if(!f.isPlayer&&!f.respawn){
      remotes++;
      const depth=f.segment?.queue.length||0;
      q+=depth;if(!depth)starved++;
    }
    const v={at:this.at,tick:this.tick,...s,rx:this.rx/secs,tx:this.tx/secs,buffered:this.buffered,
      ack:this.ack,error:this.error,rate:this.corrections/secs,peak:this.peak,
      sim:mean("sim"),draw:mean("draw"),cpu:mean("cpu"),calls:mean("calls"),
      gpu:this.at-this.gpuAt>2000?null:this.gpu,long:this.long,rtt:this.rtt,jitter:this.jitter,
      snap95:gaps[Math.ceil(.95*gaps.length)-1],remoteQueue:remotes?q/remotes:0,starved,
      phase:game.phase,loading:!!game.loading,players:game.fighters?.length||0,mobs:game.battle?.units?.length||0,
      shots:(game.battle?.shots?.length||0)+(game.bullets?.length||0),
      heap:performance.memory?.usedJSHeapSize/1048576,input:this.inputDelay,server:this.server};
    this.values.push(v);
    this.netTime=this.at;this.rx=this.tx=this.peak=this.corrections=0;
    this.paint(v,frames);
  }
  paint(v,frames){
    const c=this.canvas.getContext("2d"),t=v.server;
    c.clearRect(0,0,436,286);c.fillStyle="#04101bef";c.fillRect(0,0,436,286);
    const fmt=fixed;
    const rows=[
      "DREADWAKE   "+fmt(v.fps,0)+" fps    1% "+fmt(v.low1,0)+"    0.1% "+fmt(v.low01,0)+"    Δ "+fmt(v.variance)+" ms²",
      "Frame  p95 "+fmt(v.p95)+"   p99 "+fmt(v.p99)+"   p99.9 "+fmt(v.p999)+" ms",
      "CPU "+fmt(v.cpu,2)+"   sim "+fmt(v.sim,2)+"   draw "+fmt(v.draw,2)+"   GL "+fmt(v.gpu,2)+" ms",
      "GL calls "+fmt(v.calls)+"    long tasks "+v.long+"    heap "+fmt(v.heap,0)+" MiB",
      "Tick "+(v.tick??"–")+"    "+fmt(t?.ms,2)+" ms    late "+fmt(t?.late)+"    over "+(t?.overruns??"–"),
      "RTT "+fmt(v.rtt)+"   jitter "+fmt(v.jitter)+"    snap p95 "+fmt(v.snap95)+" ms",
      "RX "+fmt(v.rx/1024)+"   TX "+fmt(v.tx/1024)+" KiB/s   queued "+v.buffered+" B",
      "Ack "+fmt(v.ack)+" ms    error "+fmt(v.error,2)+"    input "+fmt(v.input,2)+" ms",
      "Corrections "+fmt(v.rate)+"/s    peak "+fmt(v.peak)+"    decode Q "+this.decodeQ,
      "Remote Q "+fmt(v.remoteQueue)+"    empty "+v.starved+"    server Q "+(t?.backlog??"–"),
      "Players "+v.players+"    mobs "+v.mobs+"    shots "+v.shots+"    spikes "+this.spikes.n,
      "F10 close     Ctrl F10 save trace"
    ];
    c.font="13px monospace";
    rows.forEach((s,i)=>{
      c.fillStyle=i===0||i===rows.length-1?"#54f4e0":"#f1f8ff";
      c.fillText(s,10,19+i*18+(i>0?58:0),416);
    });
    const recent=frames.slice(-208);
    for(let i=0;i<recent.length;i++){
      const ms=recent[i].dt;
      c.fillStyle=ms>16.67?"#ff7872":ms>8.34?"#ffd274":"#23c5b3";
      c.fillRect(10+2*i,78,2,-Math.min(51,ms*2));
    }
  }
  save(){
    if(!this.frames)return;
    const data={origin:performance.timeOrigin,serverOffset:this.offset,frames:this.frames.recent(),
      samples:this.values.recent(),events:this.events.recent(),spikes:this.spikes.recent()};
    const a=document.createElement("a");
    a.download="dreadwake-"+Date.now()+".json";
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
}

export const diagnostics=new Recorder();
export function installDiagnostics(){
  document.addEventListener("visibilitychange",()=>{
    if(!diagnostics.active)return;
    diagnostics.previous=diagnostics.lastSnap=diagnostics.inputAt=diagnostics.freeze=null;
  });
  const sample=e=>{if(diagnostics.active)diagnostics.inputAt=e.timeStamp};
  for(const name of ["pointermove","pointerdown","keydown"])window.addEventListener(name,sample,{passive:true});
  window.addEventListener("keydown",event=>{
    if(event.code!=="F10"||event.repeat)return;
    event.preventDefault();
    if(event.ctrlKey)diagnostics.save();
    else if(diagnostics.active)diagnostics.stop();
    else diagnostics.start();
  });
}
