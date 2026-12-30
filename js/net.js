export const heroProtocol=70;
export const versionError="Game and server versions differ. Restart the game server and reload this page.";
let ws;
export function logout(){ws?.close();ws=null}
export function contactRequest(action,name){
  if(ws?.readyState===1)ws.send(JSON.stringify({t:"contacts",action,name}));
}
export function watchBriefing(receive,lost,contacts){
  const socket=ws;
  socket.onmessage=({data})=>{
    const msg=JSON.parse(data);
    if(msg.t==="briefing")receive(msg);
    if(msg.t==="contacts")contacts(msg);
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
  let pending=Promise.resolve();
  socket.onmessage=({data})=>{
    pending=pending.then(async()=>{
      if(socket!==ws)return;
      let msg;
      try{
        msg=JSON.parse(typeof data==="string"?data:await unpack(data));
      }catch(error){
        console.error("Could not read game update",error);
        socket.close();
        return;
      }
      if(socket===ws)receive(msg);
    }).catch(error=>{
      console.error("Could not apply game update",error);
    });
  };
}

export function connectGame(game,{look,special,skin}){
  return new Promise((resolve,reject)=>{
    let socket=ws,token,stopped=false,until=0;
    const snapshots=typeof DecompressionStream==="function"?"zlib1":undefined;
    if(socket?.readyState!==1)return reject(Error("Sign in again"));
    const net={
      send(obj){
        if(game.port&&obj.t==="cast"){
          if(game.port.locked||game.port.phase==="gate")return;
          obj.voyage=game.port.revision;
        }
        if(socket.readyState===1&&!until)socket.send(JSON.stringify(obj));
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
    function receive(msg){
      if(msg.t==="welcome"){
        if(msg.heroProtocol!==heroProtocol){reject(Error(versionError));socket.close();return}
        token=msg.resume;
        game.beginOnline(msg,net);game.flushConsole?.();resolve(net);
      }else if(msg.t==="no_resume")socket.close();
      else if(msg.t==="error")reject(Error(msg.msg));
      else{
        if(until&&msg.match){
          until=0;
          game.sentStates.length=0;game.input.clear();
          if(game.player)game.player.life=-1;
          if(game.loading)game.loading.sent=false;
        }
        game.onNet(msg);
      }
    }
    socket.onclose=()=>game.net===net?reconnect():reject(Error("Sign in again"));
    listen(socket,receive);
    net.send({t:"hello",look,special,skin,heroProtocol,snapshots});
  });
}
