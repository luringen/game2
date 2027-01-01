// Chrome with playwright-core available on NODE_PATH. Use a disposable local game.
// node tools/bench_stability.cjs http://127.0.0.1:8734 before picker hub model
// TRACE=1 records renderer GC pauses >=0.5ms, DIAG=1 enables the in-game GPU timer.
// Neither is necessary for the control run. SECONDS_PER_SCENE defaults to 30.
// Stats are [mean, p95, p99, p99.9, max]. Lows are 1000 / mean of the slowest
// 1% and 0.1% of intervals. Input spans event timestamp to JS frame end.
// Picker view is polled at 6ms. In rapid mode count drawn, not the 85ms delay.
const {chromium}=require("playwright-core");
const fs=require("node:fs");
const [base,label,...modes]=process.argv.slice(2);
const seconds=+(process.env.SECONDS_PER_SCENE||30);
if(!modes.length||modes.some(m=>!["picker","hub","model"].includes(m))||!(seconds>0))throw Error("Expected picker, hub or model");
if(new URL(base).hostname!=="127.0.0.1")throw Error("Run only on the local game");
function stats(a){
  if(!a.length)return null;
  a=[...a].sort((a,b)=>a-b);
  const mean=v=>v.reduce((x,y)=>x+y,0)/v.length;
  return [mean(a),...[.95,.99,.999,1].map(q=>a[Math.ceil(a.length*q)-1])].map(v=>+v.toFixed(3));
}
function report(raw){
  const {dt,cpu,inputs,heap,forGC,gaps,tasks,switches,calls,gpu,delay}=raw;
  const desc=[...dt].sort((a,b)=>b-a);
  return {n:dt.length,frame:stats(dt),lows:[.01,.001].map(x=>+(1000/stats(desc.slice(0,Math.ceil(desc.length*x)))[0]).toFixed(1)),
    over:[8,16.67,25,50].map(x=>dt.filter(v=>v>x).length),cpu:stats(cpu),gpu:stats(gpu),calls:stats(calls),
    input:stats(inputs),net:stats(gaps),jitter:stats(gaps.map((v,i)=>Math.abs(v-(gaps[i-1]??v)))),
    tasks:[tasks.length,stats(tasks)],heap:[heap[0],heap.at(-1),Math.max(...heap)],gc:[forGC.length,stats(forGC)],
    view:stats(switches.map(s=>s[1])),workers:raw.workers,decode:stats(delay),...raw.more};
}
function hook(){
  let last=0,inputAt,netAt;
  const blank=()=>({dt:[],cpu:[],inputs:[],heap:[],gaps:[],tasks:[],switches:[],calls:[],gpu:[],delay:[],forGC:[],workers:0,more:{}});
  window.buf=blank();
  window.begin=()=>{last=netAt=inputAt=0;window.buf=blank();buf.start=performance.now();performance.mark("begin-block")};
  window.end=()=>{performance.mark("end-block");let out=buf;window.buf=blank();return out};
  const W=Worker;
  window.Worker=class extends W{constructor(...a){super(...a);if(String(a[0]).includes('crew-worker'))buf.workers++}};
  for(const name of ["pointerdown","pointermove","keydown"])window.addEventListener(name,e=>{if(e.isTrusted&&!inputAt)inputAt=e.timeStamp},true);
  new PerformanceObserver(l=>{for(const r of l.getEntries())if(r.startTime>=buf.start)buf.tasks.push(r.duration)}).observe({type:'longtask'});
  const WS=WebSocket;
  window.WebSocket=class extends WS{constructor(...a){super(...a);this.addEventListener("message",e=>{
    if(typeof e.data!=="string"||!e.data.slice(0,48).includes('"snap"'))return;
    const t=performance.now();if(netAt)buf.gaps.push(t-netAt);netAt=t;
  })}};
  let prev=0;
  window.recordFrame=(start,g)=>{
    const now=performance.now();
    if(last)buf.dt.push(start-last);
    last=start;buf.cpu.push(now-start);
    if(inputAt){buf.inputs.push(now-inputAt);inputAt=0}
    if(now-prev>500||!buf.heap.length){buf.heap.push(Math.round(performance.memory.usedJSHeapSize/1e6));prev=now}
  };
}
async function run(browser,mode){
  const p=await browser.newPage({viewport:{width:1600,height:900}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/context lost|WebGL: INVALID|unavailable|too many active|GL_INVALID|skipped|could not prepare island|using original camp guards/i.test(m.text()))errors.push(m.text().slice(0,125))});
  await p.addInitScript(hook);
  await p.route("**/js/main.js*",async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace("function frame(now) {","window.demo=game;function frame(now) {const t0=performance.now();")
      .replace("if(trace)diagnostics.end(game);","if(trace)diagnostics.end(game);recordFrame(t0,game);");
    await route.fulfill({response,body});
  });
  const session=await p.context().newCDPSession(p);
  const logs=[];
  session.on("Tracing.dataCollected",({value})=>{
    for(const e of value)if(e.name==="begin-block"||e.name==="end-block"||e.name==="thread_name"||e.dur>=500&&(/MajorGC|MinorGC/.test(e.name)||e.dur>=7000))logs.push([e.name,e.ts,e.dur,e.tid,e.args?.name]);
  });
  async function block(name,fn){
    await p.evaluate(()=>begin());
    await fn();
    const raw=await p.evaluate(()=>end());
    if(!raw.dt.length)throw Error("No frame samples for "+name);
    samples[name]=raw;
  }
  const samples={};
  try{
    await p.goto(base);
    await p.click("#guest");
    await p.click(mode==="model"?"#model-map":"#board-ship");
    await p.waitForSelector("#play");
    const trace=!!process.env.TRACE;
    if(trace)await session.send("Tracing.start",{categories:"blink.user_timing,v8,devtools.timeline,gpu"});
    if(mode==="picker"){
      await p.evaluate(()=>{let toggle=document.querySelector('#show-model');if(toggle.getAttribute("aria-pressed")!=="true")toggle.click()});
      await p.waitForSelector('#preview[aria-busy="false"]');
      await p.waitForTimeout(500);
      for(const [name,n] of [["initial",10],["revisit",20],["rapid",60],["skin",28],["menu",10]]){
        await block(name,()=>p.evaluate(async([name,n])=>{
          const el=document.querySelector("#preview"),q=s=>document.querySelector(s);
          const btns=[...document.querySelectorAll("nav [data-pirate]")];
          const wait=ms=>new Promise(r=>setTimeout(r,ms));
          const ready=async()=>{const t=performance.now();while(el.getAttribute("aria-busy")==="true"){
            await wait(6);if(performance.now()-t>9000)throw Error("stuck preview")
          }};
          if(name==="skin"){q('[data-pirate="shadowgem"]').click();await ready()}
          const looks=[...document.querySelectorAll("#fang-skins button:not([hidden])")];
          if(btns.length<2||name==="skin"&&looks.length<2)throw Error("Missing roster or skins");
          let index=btns.findIndex(e=>e.getAttribute("aria-pressed")==="true");
          for(let i=0;i<n;i++){
            if(name==="menu"){q("#abilities").click();await wait(105);q("#guide").close();await wait(105);continue}
            const b=name==="skin"?looks[(i+1)%looks.length]:btns[++index%btns.length];
            const at=performance.now();b.click();buf.delay.push(performance.now()-at);
            if(name==="rapid")await wait(85);else await ready();
            if(el.getAttribute("aria-busy")==="false")buf.switches.push([b.dataset.pirate||b.id,performance.now()-at]);
            if(name!=="rapid")await wait(85);
          }
          await ready();await wait(300);
          if(name!=="rapid"&&name!=="menu"&&buf.switches.length!==n)throw Error("Missing previews in "+name);
          buf.more={selected:q("#picker").dataset.active,drawn:buf.switches.length};
        },[name,n]));
      }
    }else{
      await p.click('[data-pirate="shadowgem"]');
      await p.click('[data-outfit="violet_sovereign"]');
      await block('enter',async()=>{
        await p.click("#play");
        await p.waitForFunction(mode=>demo.player&&demo.phase==="play"&&!demo.loading&&
          (mode==="hub"?demo.phaseName==="hub":demo.model?.renderer?.loaded),mode,{timeout:60000});
        await p.waitForTimeout(1600);
      });
      if(process.env.DIAG){
        await p.keyboard.press("F10");
        await p.evaluate(async()=>{window.rec=(await import("/js/diagnostics.js")).diagnostics;
          const orig=rec.event;rec.event=function(k,d){if(k==="gpu")buf.gpu.push(d.ms);return orig.call(this,k,d)};
          const frame=window.recordFrame;window.recordFrame=(t,g)=>{frame(t,g);buf.calls.push(rec.calls)};
        });
      }
      await p.waitForTimeout(1800);
      await block(mode,async()=>{
        await p.mouse.move(1100,450);await p.mouse.down();
        for(let i=0;i<seconds;i++){
          const k="dsaw"[i%4];
          await p.keyboard.down(k);
          await p.mouse.move(i%2?1080:530,i%3?460:630,{steps:5});
          await p.keyboard.press(["q","e","r","Space"][i%4]);
          await p.waitForTimeout(940);
          await p.keyboard.up(k);
        }
        await p.mouse.up();
        await p.evaluate(()=>buf.more={detail:demo.detail,view:[demo.canvas.width,demo.canvas.height],actors:demo.fighters.length,mobs:demo.battle?.units?.length});
      });
    }
    if(trace){
      const done=new Promise(r=>session.once("Tracing.tracingComplete",r));
      await session.send("Tracing.end");await done;
      const marks=logs.filter(([name])=>name==="begin-block").sort((a,b)=>a[1]-b[1]);
      const ends=logs.filter(([name])=>name==="end-block").sort((a,b)=>a[1]-b[1]);
      Object.values(samples).forEach((v,i)=>{const a=marks[i],b=ends[i];if(a&&b)v.forGC=logs.filter(([name,t,d,tid])=>/^(MajorGC|MinorGC)$/.test(name)&&tid===a[3]&&a[1]<t&&t<b[1]).map(e=>e[2]/1000)});
    }
    for(const [k,v] of Object.entries(samples))console.log(mode,k,JSON.stringify(report(v)));
    fs.writeFileSync(label+"-"+mode+".json",JSON.stringify({samples,logs,errors}));
    if(errors.length)throw Error(errors.slice(0,4).join("\n"));
  }catch(e){await p.screenshot({path:label+"-err.png"});throw e}finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({channel:"chrome",args:["--enable-precise-memory-info"]});
  try{
    const c=await b.newBrowserCDPSession();
    console.log(b.version(),(await c.send("SystemInfo.getInfo")).gpu.auxAttributes.glRenderer);
    for(const mode of modes)await run(b,mode);
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
