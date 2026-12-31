// End-to-end local WebSockets. Pass "stagger" to vary input phase.
import {heroProtocol} from "../js/net.js";
import assert from "node:assert/strict";
const stagger=process.argv[4]==="stagger";
const url="ws://127.0.0.1:8734/ws";
const seconds=Number(process.argv[2]||18);
const count=Number(process.argv[3]||4);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function stats(v){
  v.sort((a,b)=>a-b);
  return [v.length,...[.5,.95,.99,1].map(q=>Math.round(v[Math.ceil(q*v.length)-1]*10)/10)];
}
async function guest(index){
  let socket,id,token,own,revision,joined=false,ready=false,resumed=false,seq=0,ack=0;
  let gap,bytes=0,start,peak=0,casts=0,units=0,error,interval;
  const gaps=[],acks=[],rtt=[],ticks=[],sent=new Map();
  function send(t,fields={}){
    if(socket.readyState!==1)return;
    socket.send(JSON.stringify({t,...fields}));
    peak=Math.max(peak,socket.bufferedAmount);
  }
  function open(resume){
    socket=new WebSocket(url);
    socket.onopen=()=>resume?send("resume",{token,heroProtocol}):send("guest");
    socket.onerror=e=>{if(socket===e.target)error=e.error?.message||e.message||"WebSocket error"};
    socket.onmessage=({data})=>{
      const msg=JSON.parse(data),t=performance.now();
      if(msg.t==="error"||msg.t==="no_resume")error=msg.msg||msg.t;
      if(msg.t==="account")send("hello",{heroProtocol,look:["siren","rift","jarl","ember"][index%4],special:"hand"});
      if(msg.t==="welcome"){
        id=msg.id;token=msg.resume;
        send("mode",{mode:"model",direct:true});
      }
      if(msg.match?.loading)send("assets_ready",{token:msg.match.loading});
      if(msg.t==="diag"){rtt.push(t-msg.echo);ticks.push(msg.ms)}
      if(msg.kind==="cast")casts++;
      if(msg.t!=="snap"||!msg.match?.port||msg.match?.loading)return;
      own=msg.players.find(p=>p.id===id);
      if(!own)return;
      revision=msg.match?.port?.revision;
      units=Math.max(units,msg.battle?.units?.length||0);
      if(resume)resumed=true;
      joined=ready=true;
      if(!start)return;
      bytes+=Buffer.byteLength(data);
      if(gap)gaps.push(t-gap);
      gap=t;
      if(own.ack>ack){
        ack=own.ack;
        if(sent.has(ack))acks.push(t-sent.get(ack));
      }
    };
  }
  open(false);
  try{
    for(let i=0;i<240&&!joined&&!error;i++)await wait(50);
    assert(joined,error||"join timed out");
    if(stagger)await wait(index*50/count);
    start=performance.now();
    interval=setInterval(()=>{
      if(!ready||!own)return;
      if(seq%20===0)send("diag",{echo:performance.now()});
      const a=Math.PI*.5*(index+Math.floor(seq/22));
      sent.set(++seq,performance.now());sent.delete(seq-64);
      send("state",{seq,life:own.life,voyage:revision,a,x:own.x+9*Math.cos(a),y:own.y+9*Math.sin(a)});
      if(seq%5===0)send("cast",{slot:["a","s","a","q","s","e"][seq/5%6],a,d:255,voyage:revision});
    },50);
    await wait(seconds*500);
    if(index===0){
      ready=false;gap=null;socket.onerror=null;socket.close();
      await wait(850);open(true);
    }
    await wait(seconds*500);
    clearInterval(interval);
    if(ready){send("leave_harbor");await wait(100)}
    assert(!error,error);
    assert(rtt.length&&ticks.every(Number.isFinite),"unavailable diagnostics");
    if(index===0)assert(resumed,"slot lost");
    assert(units&&acks.length,"missing state or mobs");
    assert(gaps.length>seconds*10,"too few snapshots");
    return {index,units,casts,resumed,peak,bytesPerSec:Math.round(bytes/seconds),
      gap:stats(gaps),ack:stats(acks),rtt:stats(rtt),tick:stats(ticks)};
  }finally{clearInterval(interval);socket?.close()}
}
const results=await Promise.allSettled(Array.from({length:count},(_,i)=>guest(i)));
for(const r of results){
  if(r.status==="fulfilled")console.log(JSON.stringify(r.value));
  else {console.error(r.reason);process.exitCode=1}
}
