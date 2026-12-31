import {sfx} from "./audio.js";

export const still=matchMedia("(prefers-reduced-motion: reduce)");

// Keep the cadence on 60/120/144 Hz displays without doing catch-up draws
// after the browser has suspended the page.
export function menuLoop(draw,once=false,fps=60){
  let frame,next;
  const interval=1000/fps;
  function tick(now){
    if(!once)frame=requestAnimationFrame(tick);
    if(next!==undefined&&now+.5<next)return;
    next=Math.max((next??now)+interval,now+interval/2);
    draw(now/1000);
  }
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
}

export function animateTitle(form,calm){
  const lights=form.querySelector(".lanterns");
  for(let i=0;i<10;i++){
    const spark=document.createElement("i");
    spark.style.left=(i%2?66+i*2:32-i*2)+"%";
    spark.style.top=(35+i*6)+"%";
    spark.style.animationDuration=(7+i%4)+"s";
    spark.style.animationDelay=-i*1.63+"s";
    lights.append(spark);
  }
  const sync=()=>lights.hidden=calm.checked||still.matches||document.hidden;
  document.addEventListener("visibilitychange",sync);
  still.addEventListener("change",sync);
  calm.addEventListener("change",sync);
  sync();
}

// The two halves meet on the same frame. Swap the menu while the latch is shut.
export async function shutters(host,swap){
  if(still.matches)return swap?.();
  const art=new Image();
  art.fetchPriority="high";
  art.src="img/entry/tide-gate.png";
  try{await art.decode()}catch{return swap()}
  host.querySelector(":scope > .hatch")?.remove();
  const gate=document.createElement("div");
  gate.className="hatch";
  gate.setAttribute("aria-hidden","true");
  host.append(gate);
  const sides=Array.from({length:2},()=>{
    const door=document.createElement("div");
    gate.append(door);
    return door;
  });
  gate.classList.add("arrival");
  function play(phase,animations){
    const lead=animations[0];
    lead.ready.then(()=>sfx.sealMotion(phase,lead)).catch(err=>{
      if(err.name!=="AbortError")console.warn("Shutter sound unavailable",err);
    });
    return Promise.all(animations.map(a=>a.finished));
  }
  const closing=sides.map((door,i)=>{
    const panel=document.createElement("span");
    panel.append(document.createElement("i"));
    door.append(panel);
    return door.animate([
      {transform:"translateX("+(i?101:-101)+"%)"},
      {transform:"translateX(0)"}
    ],{duration:515,easing:"cubic-bezier(.5,0,.76,.5)"});
  });
  try{
    await play("close",closing);
    gate.classList.add("sealed");
    // Let the seal paint before loading the world. The swap awaits the
    // renderer, the selected rig and the server's welcome packet.
    const painted=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const pulse=gate.querySelector("i").getAnimations()[0]||gate.animate([],550);
    sfx.sealMotion("sealed",pulse).catch(err=>console.warn("Seal sound unavailable",err));
    const hint=document.createElement("span");
    hint.className="gate-status";
    hint.textContent="Loading Practice Range...";
    gate.prepend(hint);
    await Promise.all([pulse.finished,painted().then(swap).then(painted)]);
    hint.remove();
    await play("open",sides.map((door,i)=>door.animate([
      {transform:"translateX(0)"},{transform:"translateX("+(i?101:-101)+"%)"}
    ],{duration:655,fill:"forwards",easing:"cubic-bezier(.55,0,.23,1)"})));
  }finally{gate.remove()}
}
