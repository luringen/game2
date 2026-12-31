// Exercise real, unmodified game modules, including GPU queries and JSON export.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const rounds=Number(process.argv[2]||3);
(async()=>{
  const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
  try{
    const p=await browser.newPage({viewport:{width:1600,height:900}});
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,120))});
    const cdp=await p.context().newCDPSession(p);
    if(process.env.THROTTLE)await cdp.send("Emulation.setCPUThrottlingRate",{rate:Number(process.env.THROTTLE)});
    await p.addInitScript(()=>{
      const send=WebSocket.prototype.send;
      WebSocket.prototype.send=function(data){window.sessionSocket=this;return send.call(this,data)};
    });
    await p.goto("http://127.0.0.1:8734/");
    await p.locator("#guest").click();
    await p.locator("#model-map").click();
    await p.locator("#play").click();
    await p.waitForFunction(()=>document.querySelector("#lobby").classList.contains("hidden"));
    await p.keyboard.press("F10");
    await p.waitForSelector("#engine-diagnostics");
    await p.evaluate(async()=>{window.probe=(await import("/js/diagnostics.js")).diagnostics});
    for(let i=0;i<rounds;i++){
      await p.waitForFunction(()=>{
        const v=probe.values.recent(1)[0];
        return v?.mobs>=100&&!v.loading&&v.phase==="play"&&probe.ack!=null;
      },null,{timeout:60000});
      await p.waitForTimeout(1000);
      const start=await p.evaluate(()=>performance.now());
      await p.mouse.move(1100,420);await p.mouse.down();
      for(const [j,key] of [..."dsawdsaw"].entries()){
        await p.keyboard.down(key);
        await p.mouse.move(j%2?1080:530,j%3?460:630,{steps:10});
        await p.keyboard.press(["q","e","r","Space"][j%4]);
        await p.waitForTimeout(740);
        await p.keyboard.up(key);
      }
      await p.mouse.up();
      const last=await p.evaluate(async start=>{
        const {distribution}=await import("/js/diagnostics.js");
        const active=probe.frames.recent().filter(f=>f.at>=start);
        const samples=probe.values.recent().filter(s=>s.at>=start);
        const events=probe.events.recent().filter(e=>e.at>=start);
        return {...probe.values.recent(1)[0],...distribution(active),frames:active.length,
          long:events.filter(e=>e.kind==="long").length,
          slow:events.filter(e=>e.kind==="slow frame").slice(0,3),
          states:events.filter(e=>e.kind==="state").length,
          peak:Math.max(...samples.map(s=>s.peak)),shots:Math.max(...samples.map(s=>s.shots))};
      },start);
      if(process.env.COLLECT)await cdp.send("HeapProfiler.collectGarbage");
      const {usedSize}=await cdp.send("Runtime.getHeapUsage");
      const {documents,nodes,jsEventListeners}=await cdp.send("Memory.getDOMCounters");
      console.log(JSON.stringify({i,documents,nodes,jsEventListeners,usedSize,...last}));
      assert(last.ack!=null&&last.server?.tick>0&&last.calls>0&&last.states>40);
      if(i+1<rounds){
        await p.keyboard.press("l");
        await p.waitForFunction(()=>probe.values.recent(1)[0]?.mobs<100);
        await p.waitForTimeout(1500);
        await p.keyboard.press("F10");
        await p.waitForSelector("#engine-diagnostics",{state:"detached"});
        await p.keyboard.press("F10");
        // Use the ordinary menu action via the active game socket.
        await p.evaluate(()=>window.sessionSocket.send(JSON.stringify({t:"mode",mode:"model",direct:true})));
      }
    }
    const downloading=p.waitForEvent("download");
    await p.keyboard.press("Control+F10");
    const file=await downloading;
    const trace=JSON.parse(await fs.readFile(await file.path(),"utf8"));
    assert(trace.frames.length>60&&trace.frames.length<=2400);
    assert(trace.events.some(e=>e.kind==="state")&&trace.events.some(e=>e.kind==="server"));
    console.log("trace",trace.frames.length,trace.events.length,trace.spikes.map(s=>s.reason));
    await p.keyboard.press("F10");
    await p.keyboard.press("l");
    await p.waitForTimeout(900);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
