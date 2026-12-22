// Deathmatch render passes share the simulation clock. V3 extends the V2 deck.
export function graphics(game){
  const select=document.querySelector("#renderer");
  const stats=document.querySelector("#frame-meter");
  const checkbox=document.querySelector("#show-fps");
  let draw,loading,failed=false;
  const query=new URLSearchParams(location.search);
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  const requested=query.get("graphics")||read("deck-renderer");
  select.value=["v1","v2"].includes(requested)?requested:"v3";
  let storm,model;
  function modelFallback(error){
    storm=null;
    console.warn("Storm 3D unavailable, using illustrated crew",error);
  }
  function drawStorm(...args){
    try{return storm?.(...args)}catch(error){modelFallback(error)}
  }
  checkbox.checked=query.has("fps")||read("deck-meter")!=="off";
  function fallback(error){
    failed=true;
    console.warn("Graphics V2 unavailable, using V1",error);
  }
  function prepare(){
    if(select.value==="v3"&&!model){
      model=import("./storm-v3.js").then(m=>m.makeStorm()).then(fn=>{storm=fn}).catch(modelFallback);
    }
    if(select.value!=="v1"&&!loading){
      loading=import("./deck-v2.js").then(m=>m.makeDeck()).then(fn=>{draw=fn}).catch(fallback);
    }
  }
  select.onchange=()=>{save("deck-renderer",select.value);prepare()};
  checkbox.onchange=()=>save("deck-meter",checkbox.checked?"on":"off");
  window.addEventListener("keydown",event=>{
    if(event.repeat||game.chatOpen||event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.code==="F8"){
      event.preventDefault();select.selectedIndex=(select.selectedIndex+1)%select.length;select.onchange();
    }
    if(event.code==="F9"){
      event.preventDefault();checkbox.checked=!checkbox.checked;checkbox.onchange();
    }
  });
  prepare();
  game.renderDeck=(x,y,w,h)=>{
    if(!draw||failed||select.value==="v1")return false;
    try{
      const ready=draw(game,x,y,w,h);
      if(ready&&storm&&select.value==="v3"&&game.sky){
        game.sky.stormRenderer=drawStorm;
        game.sky.calm=game.calm;
        game.sky.stormDetail=game.detail;
      }
      return ready;
    }catch(error){fallback(error);return false}
  };
  let start=0,frames=0,version="";
  const result={};
  return now=>{
    const show=checkbox.checked&&game.place==="arena"&&game.mode==="dm"&&!game.victory;
    if(stats.hidden===show)stats.hidden=!show;
    if(!show||document.hidden){version="";return}
    const current=game.sky?.stormRenderer?"V3":game.v2?"V2":"V1";
    if(current!==version||now-start>2000){
      start=now;frames=0;version=current;
      stats.textContent=current+" · F8 switch · F9 hide";
    }
    frames++;
    if(now-start>=1000){
      result[current]=Math.round(1000*frames/(now-start));
      const other=current==="V2"&&result.V3?"V3":current==="V2"?"V1":"V2";
      stats.textContent=current+" · "+result[current]+" FPS"+
        (select.value.toUpperCase()!==current?" · WebGL fallback":result[other]?" · "+other+" last "+result[other]:"")+" · F8 / F9";
      frames=0;start=now;
    }
  };
}
