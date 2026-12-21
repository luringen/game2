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
  if(still.matches){swap?.();return}
  host.querySelector(":scope > .hatch")?.remove();
  const gate=document.createElement("div");
  gate.className="hatch";
  gate.setAttribute("aria-hidden","true");
  host.append(gate);
  const sides=[-1,1].map(sign=>{
    const door=document.createElement("div");
    gate.append(door);
    return door;
  });
  // Only successful authentication uses the four-second entrance.
  if(onReveal){
    gate.classList.add("arrival");
    const doors=sides.map((door,i)=>{
      const open="translateX("+(i?101:-101)+"%)";
      const closed="translateX(0)";
      const emblem=document.createElement("span");
      door.append(emblem);
      emblem.animate([
        {filter:"brightness(.45)"},
        {filter:"brightness(1.38) drop-shadow(0 0 24px #18ffed)",offset:.84},
        {filter:"brightness(1.12) drop-shadow(0 0 14px #2cfff1)"}
      ],{delay:1200,duration:1400,fill:"both",easing:"ease-in-out"});
      return door.animate([
        {transform:open,easing:"cubic-bezier(.58,.05,.38,1)"},
        {transform:closed,offset:.3},
        {transform:closed,offset:.65,easing:"cubic-bezier(.55,0,.23,1)"},
        {transform:open}
      ],4000);
    });
    try{
      await gate.animate([],1200).finished;
      swap();
      await gate.animate([],1400).finished;
      onReveal();
      await Promise.all(doors.map(door=>door.finished));
    }finally{gate.remove()}
    return;
  }
  const slide=async opening=>{
    await Promise.all(sides.map((door,i)=>{
      const frames=[{transform:"translateX("+(i?101:-101)+"%)"},{transform:"translateX(0)"}];
      return door.animate(opening?frames.reverse():frames,{
        duration:(swap?185:135)*(opening?1.55:1),fill:"forwards",
        easing:opening?"cubic-bezier(.16,.78,.26,1)":"cubic-bezier(.5,0,.8,.42)"
      }).finished;
    }));
  };
  try{
    await slide(false);
    if(!gate.isConnected)return;
    swap?.();
    // A modal lobby list enters the browser top layer above the page.
    if(swap && document.querySelector("dialog:modal") && gate.showPopover){
      gate.popover="manual";
      gate.showPopover();
    }
    await slide(true);
  }finally{gate.remove()}
}
