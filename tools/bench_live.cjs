// Passive, same-origin guests. No matchmaking and no account writes.
const {chromium}=require("playwright-core");
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const p=await browser.newPage();
    await p.goto("https://dreadwake.cloud/storage");
    console.log(await p.evaluate(async()=>{
      const {heroProtocol}=await (await fetch("/storage")).json();
      const ws=new WebSocket("wss://"+location.host+"/ws");
      let last,n=0,probes=0;
      const gaps=[],rtt=[],ticks=[];
      function stats(data){
        if(!data.length)return null;
        data.sort((a,b)=>a-b);
        return [.5,.95,.99,1].map(q=>+data[Math.ceil(data.length*q)-1].toFixed(2));
      }
      const send=data=>ws.send(JSON.stringify(data));
      ws.onopen=()=>send({t:"guest"});
      ws.onmessage=({data})=>{
        const msg=JSON.parse(data),now=performance.now();
        if(msg.t==="account")send({t:"hello",heroProtocol,special:"hand",look:"siren"});
        if(msg.t==="snap"){
          if(last)gaps.push(now-last);
          last=now;
          if(n++%22===0){probes++;send({t:"diag",echo:now})}
        }
        if(msg.t==="diag"){rtt.push(now-msg.echo);ticks.push(msg.ms)}
      };
      await new Promise(resolve=>setTimeout(resolve,9500));
      ws.close();
      if(n<100)throw Error("Too few lobby updates");
      return {n,gap:stats(gaps),probes,rtt:stats(rtt),tick:stats(ticks)};
    }));
    if(process.argv.includes("--pair")){
      // Separate pages give each guest its own net.js and streaming decoder.
      const pages=await Promise.all([browser.newPage(),browser.newPage()]);
      await Promise.all(pages.map(page=>page.goto("https://dreadwake.cloud/storage")));
      console.log(await Promise.all(pages.map(page=>page.evaluate(async()=>{
        const {authenticate,connectGame}=await import("/js/net.js");
        const gaps=[];
        let last,seen=0,binary=0;
        const Socket=WebSocket;
        window.WebSocket=class extends Socket{
          constructor(url){
            super(url);
            this.addEventListener("message",e=>{if(typeof e.data!=="string")binary++});
          }
        };
        await authenticate("","",false,true);
        const net=await connectGame({
          beginOnline(msg,net){this.net=net},
          onNet(msg){
            if(msg.t!=="snap")return;
            seen=Math.max(seen,msg.players.length);
            const at=performance.now();
            if(last)gaps.push(at-last);
            last=at;
          }
        },{look:"siren",special:"hand"});
        await new Promise(resolve=>setTimeout(resolve,9500));
        net.close();
        if(seen<2||gaps.length<100)throw Error("Guests did not share the lobby");
        gaps.sort((a,b)=>a-b);
        return {binary,count:gaps.length,gap:[.5,.95,.99,1].map(q=>+gaps[Math.ceil(gaps.length*q)-1].toFixed(2))};
      }))));
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
