// Run with Playwright Core on NODE_PATH. Only instrument a private local page.
const {chromium}=require("playwright-core");
const seconds=Number(process.argv[2]||12);
(async()=>{
  const browser=await chromium.launch({channel:"chrome",
    args:process.env.SOFTWARE?["--use-angle=swiftshader","--enable-unsafe-swiftshader"]:[]});
  try{
    for(const mode of process.argv.length>3?process.argv.slice(3):["hub","model"]){
      const p=await browser.newPage({viewport:{width:1600,height:900}});
      p.on("pageerror",e=>{console.error(e.message);process.exitCode=1});
      await p.route("**/js/main.js*",async route=>{
        const response=await route.fetch();
        const body=(await response.text())
          .replace("function frame(now) {","window.benchGame=game;function frame(now) {const mark=window.bench;")
          .replace("game.update(dt);","const t0=performance.now();game.update(dt);const t1=performance.now();")
          .replace("game.draw();","game.draw();if(mark)mark.frames.push([now,t1-t0,performance.now()-t1,t0]);");
        await route.fulfill({response,body});
      });
      await p.addInitScript(trace=>{
        for(const [proto,keys] of [[WebGL2RenderingContext.prototype,["compileShader","drawElements","drawArrays","drawElementsInstanced","drawArraysInstanced","texImage2D","texSubImage2D","bufferData","readPixels"]],
          [CanvasRenderingContext2D.prototype,["drawImage","fillText","measureText","createLinearGradient"]],
          [Element.prototype,["getBoundingClientRect"]]]){
          for(const k of keys){
            const fn=proto[k];
            proto[k]=function(...args){
              const b=window.bench;
              if(b){
                b.count[k]=(b.count[k]||0)+1;
                if(trace&&k==="createLinearGradient"&&b.frames.length===60){
                  const caller=new Error().stack.split("\n").slice(2,5).map(s=>s.trim().replace(/http:.*?js\//,"")).join(" ");
                  b.sources[caller]=(b.sources[caller]||0)+1;
                }
              }
              return fn.apply(this,args);
            };
          }
        }
        new PerformanceObserver(list=>{
          if(window.bench)for(const e of list.getEntries())bench.long.push(e.duration);
        }).observe({type:"longtask"});
      },!!process.env.TRACE);
      await p.goto("http://127.0.0.1:8734/");
      await p.locator("#guest").click();
      await p.locator(mode==="model"?"#model-map":"#board-ship").click();
      await p.locator("#play").click();
      await p.waitForFunction(mode=>window.benchGame?.phase==="play"&&!benchGame.loading&&
        (mode==="model"?benchGame.model:benchGame.phaseName==="hub"),mode,{timeout:60000});
      if(process.env.QUALITY)await p.selectOption("#quality",process.env.QUALITY,{force:true});
      await p.waitForTimeout(3000);
      const session=await p.context().newCDPSession(p);
      if(process.env.PROFILE){
        await session.send("Profiler.enable");
        await session.send("Profiler.start");
        await session.send("HeapProfiler.startSampling",{samplingInterval:32768,
          includeObjectsCollectedByMinorGC:true,includeObjectsCollectedByMajorGC:true});
      }
      const trace=[];
      if(process.env.TIMELINE){
        session.on("Tracing.dataCollected",e=>{
          for(const row of e.value)if(row.dur>=3500)trace.push(row);
        });
        await session.send("Tracing.start",{categories:"devtools.timeline,v8,gpu,blink,disabled-by-default-devtools.timeline"});
      }
      console.log(mode,await p.evaluate(()=>{
        const gl=document.createElement("canvas").getContext("webgl2");
        const card=gl?.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
        window.bench={frames:[],count:{},long:[],sources:{}};
        return [card,benchGame.mode,benchGame.place,benchGame.detail];
      }));
      for(let i=0;i<seconds;i++){
        if(process.env.GUARDS)console.log(await p.evaluate(()=>{
          const g=window.benchGame;
          const guards=[...g.harborActors.values()].filter(f=>f.at===g.time);
          const idle=guards.filter(f=>f.skin.clan&&f.pose==="idle"&&f.actionTime===Infinity&&f.run<.005&&
            f.speed<1&&f.fell==null&&!f.blocked&&!(f.holdUntil>g.time)&&g.time-f.hurt>.18);
          return [guards.length,idle.length,guards.filter(f=>f.pose==="idle").length,
            guards.filter(f=>f.speed>=1).length,bench.count.drawElementsInstanced];
        }));
        const key="dsaw"[i%4];
        await p.keyboard.down(key);
        await p.mouse.move(i%2?1080:500,i%3?450:580,{steps:8});
        await p.waitForTimeout(1000);
        await p.keyboard.up(key);
      }
      if(process.env.PROFILE){
        const cpu=await session.send("Profiler.stop");
        const heap=await session.send("HeapProfiler.stopSampling");
        const label=f=>f.functionName+"@"+f.url.split("/").pop()+":"+(1+f.lineNumber);
        const costs=new Map(),alloc=new Map();
        for(const n of cpu.profile.nodes){
          const k=label(n.callFrame);
          costs.set(k,(costs.get(k)||0)+n.hitCount);
        }
        function visit(n){
          const k=label(n.callFrame);
          alloc.set(k,(alloc.get(k)||0)+n.selfSize);
          n.children.forEach(visit);
        }
        visit(heap.profile.head);
        for(const m of [costs,alloc])console.log([...m].sort((a,b)=>b[1]-a[1]).slice(0,14));
      }
      if(process.env.TIMELINE){
        const done=new Promise(resolve=>session.once("Tracing.tracingComplete",resolve));
        await session.send("Tracing.end");
        await done;
        const tops=new Map();
        for(const e of trace)tops.set(e.name,Math.max(e.dur/1000,tops.get(e.name)||0));
        console.log([...tops.entries()].sort((a,b)=>b[1]-a[1]).slice(0,20));
      }
      console.log(JSON.stringify(await p.evaluate(()=>{
        const {frames,count,long}=bench;
        const stats=a=>{
          a.sort((a,b)=>a-b);
            return [a.reduce((s,n)=>s+n,0)/a.length,...[.95,.99,.999,1].map(q=>a[Math.ceil(a.length*q)-1])].map(n=>+n.toFixed(3));
        };
        const durations=frames.slice(1).map(([t],i)=>t-frames[i][0]);
        const frame=stats(durations);
        const overBudget=Object.fromEntries([60,120,144,165,240].map(hz=>
          [hz,durations.filter(t=>t>1000/hz).length]));
        const spikes=frames.slice(1).map(([time,,,start],i)=>[time-frames[0][0],time-frames[i][0],
          start-frames[i][3],frames[i][2],start-time]).sort((a,b)=>b[1]-a[1]).slice(0,5);
        return {n:frames.length,frame,overBudget,spikes:spikes.map(row=>row.map(x=>+x.toFixed(2))),
          sim:stats(frames.map(f=>f[1])),draw:stats(frames.map(f=>f[2])),long,sources:bench.sources,
          perFrame:Object.fromEntries(Object.entries(count).map(([k,v])=>[k,+(v/frames.length).toFixed(3)]))};
      })));
      await p.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
