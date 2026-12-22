// Graphics V2 owns only the Deathmatch material pass. Input, simulation,
// character animation and HUD stay on the shared game clock.
export function graphics(game){
  const select=document.querySelector("#renderer");
  const stats=document.querySelector("#frame-meter");
  const checkbox=document.querySelector("#show-fps");
  let draw,loading,failed=false;
  const query=new URLSearchParams(location.search);
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  select.value=(query.get("graphics")||read("deck-renderer"))==="v1"?"v1":"v2";
  checkbox.checked=query.has("fps")||read("deck-meter")!=="off";
  function fallback(error){
    failed=true;
    console.warn("Graphics V2 unavailable, using V1",error);
  }
  function prepare(){
    if(select.value==="v2"&&!loading){
      loading=import("./deck-v2.js").then(m=>m.makeDeck()).then(fn=>{draw=fn}).catch(fallback);
    }
  }
  select.onchange=()=>{save("deck-renderer",select.value);prepare()};
  checkbox.onchange=()=>save("deck-meter",checkbox.checked?"on":"off");
  window.addEventListener("keydown",event=>{
    if(event.repeat||game.chatOpen||event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.code==="F8"){
      event.preventDefault();select.value=select.value==="v2"?"v1":"v2";select.onchange();
    }
    if(event.code==="F9"){
      event.preventDefault();checkbox.checked=!checkbox.checked;checkbox.onchange();
    }
  });
  prepare();
  game.renderDeck=(x,y,w,h)=>{
    if(!draw||failed||select.value!=="v2")return false;
    try{return draw(game,x,y,w,h)}catch(error){fallback(error);return false}
  };
  let start=0,frames=0,version="";
  const result={};
  return now=>{
    const show=checkbox.checked&&game.place==="arena"&&game.mode==="dm"&&!game.victory;
    if(stats.hidden===show)stats.hidden=!show;
    if(!show||document.hidden){version="";return}
    const current=game.v2?"V2":"V1";
    if(current!==version||now-start>2000){
      start=now;frames=0;version=current;
      stats.textContent=current+" · F8 switch · F9 hide";
    }
    frames++;
    if(now-start>=1000){
      result[current]=Math.round(1000*frames/(now-start));
      const other=current==="V1"?"V2":"V1";
      stats.textContent=current+" · "+result[current]+" FPS"+
        (failed&&select.value==="v2"?" · WebGL fallback":result[other]?" · "+other+" last "+result[other]:"")+" · F8 / F9";
      frames=0;start=now;
    }
  };
}
