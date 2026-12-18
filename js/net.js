let ws;
export function logout(){ws?.close();ws=null}
export function authenticate(name,password,create,guest){
  ws?.close();
  const socket=ws=new WebSocket((location.protocol==="https:"?"wss":"ws")+"://"+location.host+"/ws");
  return new Promise((resolve,reject)=>{
    socket.onopen=()=>{
      if(!guest&&!window.isSecureContext){
        reject(Error("Öppna spelet via HTTPS för att logga in."));socket.close();return;
      }
      socket.send(JSON.stringify(guest?{t:"guest",name}:{t:"account",name,password,create}));
      socket.onopen=null;
    };
    socket.onmessage=e=>{
      const msg=JSON.parse(e.data);
      if(msg.name)resolve(msg.name);
      else reject(Error(msg.msg));
    };
    socket.onclose=()=>reject(Error("Anslutningen stängdes"));
  });
}
export function requestLobbies(show,failed){
  if(ws?.readyState!==1)return failed("Logga in igen");
  ws.onclose=()=>failed("Anslutningen stängdes. Logga in igen.");
  ws.onmessage=e=>{
    const msg=JSON.parse(e.data);
    if(msg.t==="lobbies")show(msg.rows);
  };
  ws.send(JSON.stringify({t:"lobbies"}));
}
export function connectGame(game,{look,special,room}){
  return new Promise((resolve,reject)=>{
    const socket=ws;
    if(socket?.readyState!==1)return reject(Error("Logga in igen"));
    const net={send(obj){if(socket.readyState===1)socket.send(JSON.stringify(obj))},close(){socket.close()}};
    socket.onclose=()=>game.net===net?game.onNet({t:"closed"}):reject(Error("Logga in igen"));
    socket.onmessage=e=>{
      const msg=JSON.parse(e.data);
      if(msg.t==="welcome"){game.beginOnline(msg,net);resolve(net)}
      else if(msg.t==="error")reject(Error(msg.msg));
      else if(msg.t!=="lobbies")game.onNet(msg);
    };
    net.send({t:"hello",look,special,room});
  });
}
