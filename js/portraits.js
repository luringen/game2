import {sfx} from "./audio.js";

const still=matchMedia("(prefers-reduced-motion: reduce)");

// Sample small regions in the login illustration's native coordinates.
// Each movement tapers off before the surrounding scenery or controls.
export function animateTitle(form,calm){
  const scene=document.createElement("div");
  scene.className="night-sea";
  scene.setAttribute("aria-hidden","true");
  form.prepend(scene);
  const unit=n=>n/1672*100+"cqw";
  function layer(parent,x,y,w,h,kind){
    const el=document.createElement("span");
    el.className=kind;
    Object.assign(el.style,{left:unit(x),top:unit(y),width:unit(w),height:unit(h)});
    parent.append(el);
    return el;
  }
  function drift(x,y,w,h,dx,dy,angle,seconds,phase){
    const el=layer(scene,x,y,w,h,"drift");
    el.style.backgroundPosition=unit(-x)+" "+unit(-y);
    el.style.setProperty("--sway","translate("+unit(dx)+","+unit(dy)+") rotate("+angle+"deg)");
    el.style.animationDuration=seconds+"s";
    el.style.animationDelay=-phase+"s";
    return el;
  }
  // Cloud banks pass the fixed moon and the volcano.
  drift(507,58,185,75,9,1,0,15,4);
  drift(1060,0,378,98,-12,2,0,21,11);
  drift(1330,18,190,103,-7,2,0,17,2);
  drift(659,26,148,125,-3,4,-3,6,2);
  drift(1132,12,270,208,4,-5,2.4,8,7);
  drift(402,198,251,156,-2,6,-1.5,6,1);
  const kraken=drift(713,0,409,313,1,-5,.5,6,1);
  for(const [x,y] of [[818,224],[1006,194]]){
    layer(kraken,x-713-44,y-32,88,64,"sea-light");
  }
  // Blackcrown, Jet, Moon, Shiver and Wick move on independent beats.
  drift(88,279,322,315,1,-4,.85,4.7,2);
  drift(286,481,260,261,-1,-3,-1,3.8,1);
  // Lift the captain's fist and let Jet turn both wrists around the cuffs.
  drift(142,446,150,149,1,-3,-2,4.7,2);
  const wrist=drift(360,653,153,161,1,-3,3,3.8,1);
  wrist.style.transformOrigin="34% 26%";
  layer(wrist,25,66,85,87,"steel-flash");
  const blade=drift(443,628,144,122,0,-3,-3,4.9,0);
  blade.style.transformOrigin="22% 55%";
  layer(blade,57,15,67,70,"steel-flash");
  drift(1242,303,240,217,1,-2.8,.85,5.2,3);
  drift(1405,484,255,235,-1,-2.5,-.6,4.2,0);
  const wick=drift(1060,437,306,400,1,-5,.7,5.8,4);
  layer(wick,82,117,140,110,"sea-light");
  // A flock crosses the moon, then disappears into the clouds.
  for(const [x,y,w,delay] of [[494,89,24,0],[466,72,17,.34],[463,105,19,.61]]){
    const bird=layer(scene,x,y,w,w*.48,"night-bird");
    bird.style.animationDelay=delay-1+"s";
    bird.style.setProperty("--beat",(.48+w*.01)+"s");
  }
  for(const [x,y,color] of [[66,513,"#ffb342"],[114,712,"#ffb342"],[1198,548,"#39ffb8"],[1507,98,"#ff6429"]]){
    for(let i=0;i<5;i++){
      const spark=layer(scene,x+(i-2)*6,y,2+i%2,3,"ember");
      spark.style.color=color;
      spark.style.setProperty("--wind",unit(Math.sin(i*7+x)*33));
      spark.style.animationDelay=-(i*.73+x*.07)+"s";
    }
  }
  for(const [x,y,size,delay] of [[66,513,128,0],[1660,435,92,.6],[114,712,85,1.2],[577,757,47,.3]]){
    layer(scene,x-size/2,y-size/2,size,size,"fire-light").style.animationDelay=-delay+"s";
  }
  const lighting=()=>scene.classList.toggle("dim",calm.checked);
  calm.addEventListener("change",lighting);
  lighting();
}

// The two halves meet on the same frame. Swap the menu while the latch is shut.
export async function shutters(host,swap){
  if(still.matches)return swap?.();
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
    ],{duration:1200,easing:"cubic-bezier(.45,0,.4,1)"}).finished;
  });
  try{
    await Promise.all(closing);
    gate.classList.add("sealed");
    await Promise.all([play("sealed",[gate.animate([],1400)]),swap()]);
    await play("open",sides.map((door,i)=>door.animate([
      {transform:"translateX(0)"},{transform:"translateX("+(i?101:-101)+"%)"}
    ],{duration:1400,fill:"forwards",easing:"cubic-bezier(.55,0,.23,1)"})));
  }finally{gate.remove()}
}
