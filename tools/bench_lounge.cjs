// Local real Chrome. Run with playwright-core available on NODE_PATH.
// node tools/bench_lounge.cjs before 10 [output directory]
const {chromium}=require("playwright-core");
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const [label="test",seconds="10",out="."]=process.argv.slice(2);
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 p.on("console",m=>{if(/unavailable|GL_INVALID|failed|fallback/i.test(m.text()))console.log(m.text().slice(0,164))});
 await p.route("**/js/main.js*",async r=>{
   const res=await r.fetch();
   await r.fulfill({response:res,body:(await res.text())
    .replace("const game = new Game(canvas, input);","const game = window.demo = new Game(canvas, input);")});
 });
 await p.addInitScript(()=>{
   const proto=WebGL2RenderingContext.prototype;
   const rows=window.materialArrays=[],allocate=proto.texStorage3D;
   proto.texStorage3D=function(target,levels,format,w,h,layers){
     if(target===this.TEXTURE_2D_ARRAY&&Math.max(w,h)>=1024)rows.push([w,h,layers]);
     return allocate.apply(this,arguments);
   };
 });
 await p.goto("http://127.0.0.1:8734/");
 await p.click("#guest");
 await p.click("#board-ship");
 await p.click("#play");
 await p.waitForFunction(()=>window.demo?.player&&demo.place==="hub"&&!demo.loading&&demo.phaseName==="hub",null,{timeout:60000});
 await p.mouse.move(1310,570);
 await p.waitForTimeout(3600);
 const info=await p.evaluate(()=>({spawn:[demo.player.x,demo.player.y],view:demo.view(),detail:demo.detail,canvas:[demo.canvas.width,demo.canvas.height],
   arrays:window.materialArrays}));
 console.log(label,browser.version(),JSON.stringify(info));
 assert.equal(info.detail,2);
 assert.ok(info.arrays.some(a=>a[2]===4),"WebGL ship materials missing");
 fs.mkdirSync(out,{recursive:true});
 for(const [scene,x,y] of [["hub",2060,710],["range",3510,713]]){
   await p.evaluate(([x,y])=>{
     const g=demo,f=g.player;
     f.x=x;f.y=y;
     g.net.send({t:"state",x,y,veilStep:f.hero?.veilStep});
   },[x,y]);
   await p.waitForTimeout(1100);
   const v=await p.evaluate(([x,y])=>{
     const g=demo,base=g.view();
     g.view=()=>({...base,camX:x,camY:y});
     g.player.name="Captain";
     return [g.player.x,g.player.y,g.view(),!document.querySelector("#training").hidden];
   },[x,y]);
   console.log(scene,JSON.stringify(v));
   assert.equal(v[3],scene==="range");
   await p.waitForTimeout(600);
   if(+seconds){
     if(scene==="range")await p.mouse.down();
     const metrics=await p.evaluate(async duration=>{
       const data=[],callbacks=[],start=performance.now(),g=demo;
       const base=g.view();
       let active=0;
       g.view=()=>({...base,camX:base.camX+140*Math.sin((performance.now()-start)*.002)});
       await new Promise(resolve=>requestAnimationFrame(function tick(t){
         data.push(t);callbacks.push(performance.now());
         if(g.shotLights?.length)active++;
         if(t<start+duration)requestAnimationFrame(tick);else resolve();
       }));
       g.view=()=>base;
       const times=data.slice(1).map((t,i)=>t-data[i]).sort((a,b)=>a-b);
       const q=n=>+times[Math.ceil(times.length*n)-1].toFixed(2);
       const gaps=callbacks.slice(1).map((t,i)=>t-callbacks[i]);
       return {fps:+(1000*times.length/(data.at(-1)-data[0])).toFixed(1),p95:q(.95),p99:q(.99),p999:q(.999),max:q(1),
         over16:times.filter(x=>x>1000/60).length,over40:times.filter(x=>x>40).length,
         maxCallbackGap:+Math.max(...gaps).toFixed(1),shotFrames:active};
     },+seconds*1000);
     if(scene==="range"){
       await p.mouse.up();
       assert.ok(metrics.shotFrames>0,"Practice run did not exercise M1");
     }
     console.log(label,scene,JSON.stringify(metrics));
     await p.waitForTimeout(1650);
   }
   await p.evaluate(()=>{
     // Pin the animation clock only for the two still captures, after timing.
     const g=demo;const draw=g.draw;
     g.draw=()=>{const t=g.time;g.time=42;g.player.name="Captain";draw.call(g);g.time=t};
   });
   await p.waitForTimeout(130);
   await p.screenshot({path:path.join(out,label+"-"+scene+".png")});
   await p.evaluate(()=>{delete demo.draw;delete demo.view});
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
