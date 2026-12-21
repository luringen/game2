import {sfx} from "./audio.js";

// Pivot, magical highlight and idle period in the original portrait sheet.
const poses = {
  jarl:   [294,266,300,306,3.8,"#62baff"],
  jet:    [513,277,539,363,2.7,"#caff38"],
  astra:  [743,276,724,206,3.4,"#ffcf70"],
  echo:   [961,279,965,331,3.1,"#df81ff"],
  tick:   [1192,282,1174,225,2.5,"#5affdf"],
  wick:   [1409,283,1411,256,3.2,"#39ffb6"],
  rook:   [291,595,302,535,4.1,"#ff5166"],
  hex:    [523,602,441,580,3.5,"#ff64ff"],
  hex2:   [732,616,652,561,3,"#ea74ff"],
  pearl:  [972,603,972,529,3.8,"#bbccff"],
  brine:  [1190,599,1196,538,4.3,"#9fddff"],
  dredge: [1410,605,1412,567,3.6,"#3affef"]
};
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
  drift(659,26,148,125,-2,3,-2,9,2);
  drift(1132,12,270,208,3,-3,1.8,11,7);
  drift(402,198,251,156,-2,4,-1,8,1);
  const kraken=drift(713,0,409,313,1,-4,.5,7.8,1);
  for(const [x,y] of [[818,224],[1006,194]]){
    layer(kraken,x-713-44,y-32,88,64,"sea-light");
  }
  // Blackcrown, Jet, Moon, Shiver and Wick move on independent beats.
  drift(88,279,322,315,1,-3,.65,4.7,2);
  drift(286,481,260,261,-1,-2.6,-.8,3.8,1);
  drift(1242,303,240,217,1,-2.8,.85,5.2,3);
  drift(1405,484,255,235,-1,-2.5,-.6,4.2,0);
  const wick=drift(1060,437,306,400,1,-5,.7,5.8,4);
  layer(wick,82,117,140,110,"sea-light");
  for(const [x,y,size,delay] of [[66,513,128,0],[1660,435,92,.6],[114,712,85,1.2],[577,757,47,.3]]){
    layer(scene,x-size/2,y-size/2,size,size,"fire-light").style.animationDelay=-delay+"s";
  }
  const lighting=()=>scene.classList.toggle("dim",calm.checked);
  calm.addEventListener("change",lighting);
  lighting();
}

export function animatePortrait(tile,left,top,width,height){
  const key=tile.dataset.look;
  const [neckX,neckY,lightX,lightY,period,tint]=poses[key];
  const x=v=>(v-left)/width*100+"%",y=v=>(v-top)/height*100+"%";
  const art=document.createElement("span");
  art.className="portrait";
  art.setAttribute("aria-hidden","true");
  art.style.setProperty("--sheet",`${left/(1672-width)*100}% ${top/(941-height)*100}% / ${1672/width*100}% ${941/height*100}%`);
  art.style.setProperty("--pivot",x(neckX)+" "+y(neckY));
  art.style.setProperty("--tempo",period+"s");
  art.style.setProperty("--phase",-(left+top)%31/9+"s");
  art.style.setProperty("--tint",tint);
  const torso=document.createElement("span");
  torso.className="breathing";
  const head=document.createElement("span");
  head.className="nod";
  torso.append(head);
  const light=document.createElement("span");
  light.className="glint";
  light.style.left=x(lightX);
  light.style.top=y(lightY);
  (lightY<neckY?head:torso).append(light);
  art.append(torso);
  tile.append(art);
}

// The two halves meet on the same frame. Swap the menu while the latch is shut.
export async function shutters(host,swap,onReveal){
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
  sfx.gateFall();
  for(const [i,door] of sides.entries()){
    const panel=document.createElement("span");
    panel.append(document.createElement("i"));
    door.append(panel);
    door.animate([
      {transform:"translate("+ (i?32:-32) +"%,-102%)",easing:"cubic-bezier(.42,.03,.35,1)"},
      {transform:"translate("+ (i?21:-21) +"%,0)",offset:.72,easing:"ease-in-out"},
      {transform:"translate(0,0)"}
    ],1200);
  }
  try{
    await gate.animate([],1200).finished;
    gate.classList.add("sealed");
    sfx.latch();
    await Promise.all([swap(),gate.animate([],1400).finished]);
    onReveal();
    await Promise.all(sides.map((door,i)=>door.animate([
      {transform:"translateX(0)"},{transform:"translateX("+(i?101:-101)+"%)"}
    ],{duration:1400,fill:"forwards",easing:"cubic-bezier(.55,0,.23,1)"}).finished));
  }finally{gate.remove()}
}
