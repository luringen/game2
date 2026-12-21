export const heroProtocol=18;
export const versionError="Game and server versions differ. Restart the game server and reload this page.";
let ws;
export function logout(){ws?.close();ws=null}
export function authenticate(name,password,create,guest){
  ws?.close();
  const socket=ws=new WebSocket((location.protocol==="https:"?"wss":"ws")+"://"+location.host+"/ws");
  return new Promise((resolve,reject)=>{
    socket.onopen=()=>{
      if(!guest&&!window.isSecureContext){
        reject(Error("Use HTTPS to sign in."));socket.close();return;
      }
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
export function requestLobbies(show,failed){
  if(ws?.readyState!==1)return failed("Sign in again");
  ws.onclose=()=>failed("Connection closed. Sign in again.");
  ws.onmessage=e=>{
    const msg=JSON.parse(e.data);
    if(msg.t==="lobbies")show(msg.rows);
  };
  ws.send(JSON.stringify({t:"lobbies"}));
}
export function connectGame(game,{look,special,room}){
  return new Promise((resolve,reject)=>{
    const socket=ws;
    if(socket?.readyState!==1)return reject(Error("Sign in again"));
    const net={send(obj){if(socket.readyState===1)socket.send(JSON.stringify(obj))},close(){socket.close()}};
    socket.onclose=()=>game.net===net?game.onNet({t:"closed"}):reject(Error("Sign in again"));
    socket.onmessage=e=>{
      const msg=JSON.parse(e.data);
      if(msg.t==="welcome"){
        if(msg.heroProtocol!==heroProtocol){reject(Error(versionError));socket.close();return}
        game.beginOnline(msg,net);resolve(net);
      }
      else if(msg.t==="error")reject(Error(msg.msg));
      else if(msg.t!=="lobbies")game.onNet(msg);
    };
    net.send({t:"hello",look,special,room,heroProtocol});
  });
}
