import assert from "node:assert/strict";
import {createDeflate,constants} from "node:zlib";
import {authenticate,connectGame,heroProtocol} from "../js/net.js";

// Feed the actual client a mix of plain events and snapshots from a single
// compression stream. Include a multi-chunk UTF-8 snapshot and a spell barrier.
globalThis.location={protocol:"https:",host:"play.example.org"};
let socket;
globalThis.WebSocket=class {
  constructor(url){
    assert.equal(url,"wss://play.example.org/ws");
    socket=this;
    this.readyState=1;
    queueMicrotask(()=>this.onopen());
  }
  send(data){
    const msg=JSON.parse(data);
    if(msg.t==="guest")this.onmessage({data:'{"t":"account","name":"Captain"}'});
    if(msg.t==="hello"){
      assert.equal(msg.snapshots,"zlib1");
      this.onmessage({data:JSON.stringify({t:"welcome",heroProtocol})});
    }
  }
  close(){this.readyState=3}
};
const seen=[];
await authenticate("Captain","",false,true);
const game={beginOnline(msg,net){this.net=net},onNet(msg){seen.push(msg)}};
const net=await connectGame(game,{look:"magma",special:"hand"});
assert.equal(socket.binaryType,"arraybuffer");
const z=createDeflate({level:2});
const chunks=[];
z.on("data",chunk=>chunks.push(chunk));
async function snapshot(msg){
  z.write(JSON.stringify(msg)+"\n");
  await new Promise(resolve=>z.flush(constants.Z_SYNC_FLUSH,resolve));
  return new Uint8Array(Buffer.concat(chunks.splice(0))).buffer;
}
const a={t:"snap",seq:1,name:"Bölja 🌊".repeat(8000)};
const b={...a,seq:2};
const cast={t:"hero",kind:"cast"};
const first=await snapshot(a),second=await snapshot(b);
z.destroy();
for(const data of [first,JSON.stringify(cast),second])socket.onmessage({data});
for(let i=0;i<100&&seen.length<3;i++)await new Promise(r=>setTimeout(r,10));
assert.deepEqual(seen.map(m=>m.seq||m.kind),[1,"cast",2]);
assert.deepEqual(seen,[a,cast,b]);
net.close();
