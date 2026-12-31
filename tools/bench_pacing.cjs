// Real page, real input. No prototype hooks or extra GL contexts in the timed loop.
// node tools/bench_pacing.cjs 30 hub model
// COLD_START=1 starts each scene in its own browser and includes first use.
const {chromium}=require("playwright-core");
const seconds=Number(process.argv[2]||30);
const modes=process.argv.length>3?process.argv.slice(3):["hub","model"];
const cold=process.env.COLD_START==="1";

async function sample(browser,mode){
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.text().includes("Combat paint preparation skipped"))errors.push(m.text())});
  try{
    // Expose the local instance only in this test page, as in bench_lounge.
    if(cold)await page.route("**/js/main.js*",async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace("const game = new Game(canvas, input);",
        "const game = window.demo = new Game(canvas, input);");
      await route.fulfill({response,body});
    });
    await page.goto("http://127.0.0.1:8734/");
    await page.locator("#guest").click();
    await page.locator(mode==="model"?"#model-map":"#board-ship").click();
    await page.locator("#play").click();
    await page.waitForFunction(()=>document.querySelector("#lobby").classList.contains("hidden"));
    if(cold){
      await page.waitForFunction(mode=>window.demo?.player&&demo.phase==="play"&&!demo.loading&&
        (mode==="hub"?demo.phaseName==="hub":demo.model?.renderer?.loaded),mode,{timeout:60000});
    }else await page.waitForTimeout(mode==="hub"?4500:7500);
    const session=await page.context().newCDPSession(page);
    const events=[];
    if(process.env.PACE_TRACE){
      session.on("Tracing.dataCollected",({value})=>{
        for(const e of value)if(e.name==="pacing-start"||e.dur>=8000)events.push(e);
      });
      await session.send("Tracing.start",{categories:"blink.user_timing,gpu,v8,devtools.timeline"});
    }
    const start=await page.evaluate(()=>{
      const buf=window.pacing={data:[],tasks:[]};
      new PerformanceObserver(list=>{
        for(const e of list.getEntries())buf.tasks.push([e.startTime,e.duration]);
      }).observe({type:"longtask"});
      const t=performance.mark("pacing-start").startTime;
      requestAnimationFrame(function tick(at){
        buf.data.push(at,performance.now());
        if(!buf.done)requestAnimationFrame(tick);
      });
      return t;
    });
    let pressed="";
    for(let i=0;i<seconds;i++){
      const key="dsaw"[i%4];
      if(!process.env.STILL){
        await page.keyboard.down(key);
        pressed=key;
        await page.mouse.move(i%2?1080:500,i%3?450:580);
        if(process.env.CASTS){
          if(!i)await page.mouse.down();
          await page.keyboard.press(["q","e","r","Space"][i%4]);
        }
      }
      await page.waitForTimeout(1000);
      if(pressed)await page.keyboard.up(pressed);
    }
    if(process.env.CASTS)await page.mouse.up();
    const result=await page.evaluate(start=>{
      const {data,tasks}=window.pacing;
      window.pacing.done=true;
      const frame=[],gaps=[],peaks=[];
      for(let i=2;i<data.length;i+=2){
        const dt=data[i]-data[i-2];
        frame.push(dt);
        const gap=data[i+1]-data[i-1];
        gaps.push(gap);
        if(dt>=20||gap>=20)peaks.push([data[i-2]-start,dt,gap]);
      }
      const c=document.querySelector("#game");
      const hero=window.demo?.player?.hero;
      frame.sort((a,b)=>a-b);
      gaps.sort((a,b)=>a-b);
      return {pixels:[c.width,c.height],n:frame.length,sec:(data.at(-1)-start)/1e3,
        detail:window.demo?.detail,xp:hero?.xp,gold:hero?.wallet,
        callbackOver:[1000/60,25,40,50].map(b=>gaps.filter(v=>v>b).length),
        callbackMs:[.5,.95,.99,.999,1].map(q=>gaps[Math.ceil(q*gaps.length)-1]),
        ms:[.5,.95,.99,.999,1].map(q=>frame[Math.ceil(q*frame.length)-1]),
        over:[1000/240,1000/120,1000/60,25,40,50].map(b=>frame.filter(v=>v>b).length),
        peaks:peaks.slice(0,20),tasks:tasks.map(([at,d])=>[at-start,d]).slice(0,10)};
    },start);
    if(process.env.PACE_TRACE){
      const done=new Promise(resolve=>session.once("Tracing.tracingComplete",resolve));
      await session.send("Tracing.end");
      await done;
      const origin=events.find(e=>e.name==="pacing-start")?.ts;
      result.trace=events.filter(e=>e.dur>=16000&&(/Flush|RasterDecoderImpl::DoEndRasterCHROMIUM$|MajorGC|FireAnimationFrame|GpuCommandBufferStub/.test(e.name)))
        .map(e=>[(e.ts-origin)/1000,e.dur/1000,e.name]).slice(0,30);
    }
    console.log(JSON.stringify({mode,...result},(k,v)=>typeof v==="number"?+v.toFixed(2):v));
    if(errors.length)throw Error(errors.join("\n"));
  }finally{await page.close()}
}

async function run(scenes){
  const browser=await chromium.launch({channel:"chrome"});
  try{
    console.log("Chrome",browser.version());
    for(const mode of scenes)await sample(browser,mode);
  }finally{await browser.close()}
}
(async()=>{
  if(cold)for(const mode of modes)await run([mode]);
  else await run(modes);
})().catch(err=>{console.error(err);process.exitCode=1});
