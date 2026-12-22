// Deathmatch render passes share the simulation clock. V3 extends the V2 deck.
export function graphics(game){
  const stats=document.querySelector("#frame-meter");
  const checkbox=document.querySelector("#show-fps");
  let draw,storm;
  const query=new URLSearchParams(location.search);
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  function modelFallback(error){
    storm=null;
    console.warn("Storm 3D unavailable, using illustrated crew",error);
  }
  function drawStorm(...args){
    try{return storm?.(...args)}catch(error){modelFallback(error)}
  }
  checkbox.checked=query.has("fps")||read("deck-meter")!=="off";
  function fallback(error){
    draw=null;
    console.warn("WebGL deck unavailable, using static deck",error);
  }
  import("./storm-v3.js").then(m=>m.makeStorm()).then(fn=>{storm=fn}).catch(modelFallback);
  import("./deck-v2.js").then(m=>m.makeDeck()).then(fn=>{draw=fn}).catch(fallback);
  checkbox.onchange=()=>save("deck-meter",checkbox.checked?"on":"off");
  window.addEventListener("keydown",event=>{
    if(event.repeat||game.chatOpen||event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.code==="F9"){
      event.preventDefault();checkbox.checked=!checkbox.checked;checkbox.onchange();
    }
  });
  game.renderDeck=(x,y,w,h)=>{
    if(!draw)return false;
    try{
      const ready=draw(game,x,y,w,h);
      if(ready&&storm&&game.sky){
        game.sky.stormRenderer=drawStorm;
        game.sky.calm=game.calm;
        game.sky.stormDetail=game.detail;
      }
      return ready;
    }catch(error){fallback(error);return false}
  };
  let start=null,frames=0;
  return now=>{
    const show=checkbox.checked&&game.place==="arena"&&game.mode==="dm"&&!game.victory;
    if(stats.hidden===show)stats.hidden=!show;
    if(!show||document.hidden){start=null;return}
    if(start===null||now-start>2000){
      start=now;frames=0;
      stats.textContent="FPS · F9 hide";
      return;
    }
    frames++;
    if(now-start>=1000){
      stats.textContent=Math.round(1000*frames/(now-start))+" FPS · F9 hide";
      frames=0;start=now;
    }
  };
}
