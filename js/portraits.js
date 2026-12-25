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
  const scene=form.querySelector(".night-sea");
  let canvas=scene.querySelector("canvas");
  const image=scene.querySelector("img");
  for(let i=0;i<16;i++){
    const spark=document.createElement("i");
    spark.style.left=(53+Math.sin(i*28)*5)+"%";
    spark.style.top=(73+Math.cos(i*17)*1.8)+"%";
    spark.style.animationDuration=(4.6+i%4)+"s";
    spark.style.animationDelay=-i*.93+"s";
    scene.append(spark);
  }
  let generation=0,stop;
  async function sync(){
    const id=++generation;
    stop?.();
    stop=null;
    scene.classList.remove("live");
    form.parentElement.classList.toggle("calm",calm.checked);
    if(form.hidden||document.hidden||still.matches||calm.checked||!image.naturalWidth)return;
    try{
      if(canvas.transferControlToOffscreen&&window.Worker&&window.createImageBitmap){
        const bitmap=await createImageBitmap(image);
        if(id!==generation){bitmap.close();return}
        // A transferred canvas cannot be reused after leaving the menu.
        const fresh=canvas.cloneNode(false);
        canvas.replaceWith(fresh);
        canvas=fresh;
        const surface=canvas.transferControlToOffscreen();
        const worker=new Worker(new URL("./login-worker.js",import.meta.url),{type:"module"});
        stop=()=>worker.terminate();
        worker.onmessage=event=>{
          if(id===generation)scene.classList.toggle("live",event.data);
          if(!event.data)worker.terminate();
        };
        worker.onerror=()=>{worker.terminate();if(id===generation)scene.classList.remove("live")};
        worker.postMessage({canvas:surface,image:bitmap},[surface,bitmap]);
        return;
      }
      const {makeSea}=await import("./login-sea.js");
      if(id!==generation)return;
      const sea=makeSea(canvas,image);
      if(!sea)return;
      const cancel=menuLoop(t=>{
        sea.draw(t);
        scene.classList.add("live");
      },false,30);
      stop=()=>{cancel();sea.dispose()};
    }catch(e){stop?.();console.warn("Using the still sea",e)}
  }
  image.addEventListener("load",sync);
  new MutationObserver(sync).observe(form,{attributes:true,attributeFilter:["hidden"]});
  document.addEventListener("visibilitychange",sync);
  still.addEventListener("change",sync);
  calm.addEventListener("change",sync);
  sync();
}

// The two halves meet on the same frame. Swap the menu while the latch is shut.
export async function shutters(host,swap){
  if(still.matches)return swap?.();
  const art=new Image();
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
    ],{duration:515,easing:"cubic-bezier(.5,0,.76,.5)"}).finished;
  });
  try{
    await Promise.all(closing);
    gate.classList.add("sealed");
    // Let the seal paint before loading the world. The swap awaits the
    // renderer, the selected rig and the server's welcome packet.
    const painted=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const pulse=gate.animate([{opacity:1},{opacity:1}],390);
    sfx.sealMotion("sealed",pulse);
    await Promise.all([pulse.finished,painted().then(swap).then(painted)]);
    await play("open",sides.map((door,i)=>door.animate([
      {transform:"translateX(0)"},{transform:"translateX("+(i?101:-101)+"%)"}
    ],{duration:655,fill:"forwards",easing:"cubic-bezier(.55,0,.23,1)"})));
  }finally{gate.remove()}
}
