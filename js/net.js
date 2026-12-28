export const heroProtocol=47;
export const versionError="Game and server versions differ. Restart the game server and reload this page.";
let ws;
export function logout(){ws?.close();ws=null}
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
export function connectGame(game,{look,special}){
  return new Promise((resolve,reject)=>{
    let socket=ws,token,stopped=false,until=0;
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
        socket.onopen=()=>socket.send(JSON.stringify({t:"resume",token,heroProtocol}));
        socket.onmessage=receive;
        socket.onclose=reconnect;
      },750);
    }
    function receive(e){
      const msg=JSON.parse(e.data);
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
    socket.onmessage=receive;
    net.send({t:"hello",look,special,heroProtocol});
  });
}
