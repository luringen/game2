import {diagnostics} from "./diagnostics.js";
export const heroProtocol=74;
export const versionError="Game and server versions differ. Restart the game server and reload this page.";
let ws;
export function logout(){ws?.close();ws=null}
export function contactRequest(action,name){
  if(ws?.readyState===1)ws.send(JSON.stringify({t:"contacts",action,name}));
}
export function menuSend(message){
  if(ws?.readyState===1)ws.send(JSON.stringify(message));
}
export const snapshotFormat=()=>typeof DecompressionStream==="function"?"zlib1":undefined;
export function watchBriefing(receive,lost,contacts,events){
  const socket=ws;
  socket.onmessage=({data})=>{
    const msg=JSON.parse(data);
    if(msg.t==="briefing")receive(msg);
    else if(msg.t==="contacts")contacts(msg);
    else events(msg);
  };
  socket.onclose=()=>{if(socket===ws)lost()};
  return (board=false)=>{
    if(socket===ws&&socket.readyState===1)socket.send(JSON.stringify({t:"briefing",board}));
  };
}
export function authenticate(name,password,create,guest){
  if(!guest&&!window.isSecureContext)return Promise.reject(Error("Use HTTPS to sign in, or play as guest."));
  ws?.close();
  const socket=ws=new WebSocket((location.protocol==="https:"?"wss":"ws")+"://"+location.host+"/ws");
  return new Promise((resolve,reject)=>{
    socket.onopen=()=>{
      socket.send(JSON.stringify(guest?{t:"guest",name}:{t:"account",name,password,create}));
      socket.onopen=null;
    };
    socket.onmessage=e=>{
      const msg=JSON.parse(e.data);
      if(msg.name)resolve(msg.name);
      else reject(Error(msg.msg));
    };
    socket.onclose=()=>reject(Error("Connection closed"));
  });
}
// Each binary snapshot flushes one JSON line in this connection's zlib stream.
// Keep plain events in order with the asynchronous decoder, including on resume.
function listen(socket,receive){
  socket.binaryType="arraybuffer";
  let writer,reader,decoder;
  async function line(){
    let result="";
    for(;;){
      const {value,done}=await reader.read();
      if(done)throw Error("Incomplete game snapshot");
      const more=value[value.length-1]!==10;
      result+=decoder.decode(value,{stream:more});
      if(!more)return result;
    }
  }
  async function unpack(data){
    if(!reader){
      const stream=new DecompressionStream("deflate");
      writer=stream.writable.getWriter();
      reader=stream.readable.getReader();
      decoder=new TextDecoder();
    }
    const [,json]=await Promise.all([writer.write(data),line()]);
    return json;
  }
  // Plain traffic needs no promise chain. Once a binary frame is in flight,
  // preserve FIFO for every event until the stream catches up.
  let busy=false,failed=false,bytes=0;
  const waiting=[];
  const current=()=>!failed&&socket===ws&&socket.onmessage===accept;
  function apply(json,at){
    const msg=JSON.parse(json);
    if(diagnostics.active)diagnostics.packet(msg,at);
    if(msg.t==="diag")return;
    try{receive(msg)}
    catch(error){console.error("Could not apply game update",error)}
  }
  function fail(error){
    failed=true;
    waiting.length=0;
    console.error("Game stream interrupted",error);
    socket.close(4001,"Resync");
  }
  async function drain(entry){
    busy=true;
    try{
      while(entry&&current()){
        const {data,at,size}=entry;
        const text=typeof data==="string"?data:await unpack(data);
        bytes-=size;
        if(current())apply(text,at);
        entry=waiting.shift();
      }
    }catch(error){fail(error)}
    finally{busy=false}
  }
  function accept({data}){
    if(!current())return;
    const at=diagnostics.active?diagnostics.arrival(data,socket.bufferedAmount,waiting.length):0;
    if(!busy&&typeof data==="string"){
      try{apply(data,at)}catch(error){fail(error)}
      return;
    }
    const size=typeof data==="string"?2*data.length:data.byteLength;
    bytes+=size;
    // A missing zlib frame would corrupt every following snapshot.
    if(bytes>8*1024*1024||waiting.length>=512)return fail("decoder backlog");
    const entry={data,at,size};
    if(busy)waiting.push(entry);
    else drain(entry);
  }
  socket.onmessage=accept;
}

export function connectGame(game,{look,special,skin,matched=false}){
  return new Promise((resolve,reject)=>{
    let socket=ws,token,stopped=false,until=0,lastInput;
    const snapshots=snapshotFormat();
    if(socket?.readyState!==1)return reject(Error("Sign in again"));
    const net={
      send(obj){
        if(game.port&&obj.t==="cast"){
          if(game.port.locked||game.port.phase==="gate")return;
          obj.voyage=game.port.revision;
        }
        if(socket.readyState!==1||until)return;
        if(socket.bufferedAmount>1024*1024){
          socket.close(4001,"Resync");return;
        }
        if(obj.t==="state"){
          // Thin redundant motion only. A button release, dodge, grapple,
          // seat change or vault request must survive a congested stream.
          if(socket.bufferedAmount>32768&&lastInput&&obj.useVault==null&&!obj.monkMove&&
             obj.fangHeld===lastInput.fangHeld&&obj.dodge===lastInput.dodge&&obj.seat===lastInput.seat&&
             obj.knife===lastInput.knife&&obj.laser===lastInput.laser&&!!obj.rope===!!lastInput.rope&&
             obj.life===lastInput.life&&obj.voyage===lastInput.voyage)return;
          lastInput=obj;
        }
        const text=JSON.stringify(obj);
        socket.send(text);
        if(diagnostics.active)diagnostics.sent(text,socket.bufferedAmount);
      },
      close(){stopped=true;socket.close()}
    };
    function reconnect(){
      if(stopped||game.net!==net||socket!==ws)return;
      if(!token||!game.port||until&&performance.now()>until){
        game.onNet({t:"closed"});return;
      }
      until||=performance.now()+20000;
      setTimeout(()=>{
        if(stopped||socket!==ws||game.net!==net)return;
        socket=ws=new WebSocket(socket.url);
        socket.onopen=()=>socket.send(JSON.stringify({t:"resume",token,heroProtocol,snapshots}));
        listen(socket,receive);
        socket.onclose=reconnect;
      },750);
    }
    let arrival;
    function receive(msg){
      if(msg.t==="welcome"){
        if(msg.heroProtocol!==heroProtocol){reject(Error(versionError));socket.close();return}
        token=msg.resume;
        // Direct FFA needs the layout and load token from the first reliable
        // snapshot before the renderer is allowed to see the arena.
        if(matched){arrival=msg;return}
        game.beginOnline(msg,net);game.flushConsole?.();resolve(net);
      }else if(arrival&&msg.t==="snap"){
        game.beginOnline({...arrival,layout:msg.match.layout,port:msg.match.port},net);
        arrival=null;
        game.onNet(msg);
        game.flushConsole?.();resolve(net);
      }else if(msg.t==="no_resume")socket.close();
      else if(msg.t==="error")reject(Error(msg.msg));
      else{
        if(until&&msg.match){
          until=0;lastInput=null;
          game.sentStates.length=0;game.input.clear();
          if(game.player)game.player.life=-1;
          if(game.loading)game.loading.sent=false;
        }
        game.onNet(msg);
      }
    }
    socket.onclose=()=>game.net===net?reconnect():reject(Error("Sign in again"));
    listen(socket,receive);
    if(!matched)net.send({t:"hello",look,special,skin,heroProtocol,snapshots});
  });
}
