// The light and water anchors are percentages of each clean environment plate.
// An enclosing plate keeps the effects registered even when an edge is cropped.
const locations={
  skyreach:{spire:[67.35,27.8],falls:[[29.5,58.6,2.1,11],[53.4,66.4,3.4,15],[60,46.1,2.1,11],[72.8,53.8,1.9,11],[84.8,66,2.9,13]]},
  highlands:{spire:[68.1,20.8],falls:[[51,34,1.6,8],[35.3,57,1.5,12],[92,62,2.1,12],[63.6,86,1.6,10]]},
  summit:{spire:[80.7,18.3],falls:[[58.8,29.3,1.6,9],[77.9,29.6,1.4,8],[82.8,29.4,1.3,10],[89.1,29.6,1.6,12],[88.8,43.2,2.1,10]]},
  sanctum:{spire:[71.4,11.8],falls:[[91,20.4,1.6,8],[84.2,47.6,2.4,12],[72.8,41.5,1.2,8],[54,55,2.6,6]]}
};
function decorate(scene){
  const {spire,falls}=locations[scene.dataset.vista];
  const plate=document.createElement("div");
  scene.append(plate);
  function layer(kind,x,y){
    const node=document.createElement("i");
    node.className=kind;
    node.style.left=x+"%";node.style.top=y+"%";
    plate.append(node);
    return node;
  }
  layer("beacon",...spire);
  layer("cloudbank",22,23);
  layer("cloudbank fog",13,54);
  layer("cloudbank fog",60,45);
  for(const [x,y,w,h] of falls){
    const spray=layer("cascade",x,y);
    spray.style.width=w+"%";spray.style.height=h+"%";
    spray.style.setProperty("--flow",(1.35+x%1)+"s");
  }
  for(let i=0;i<16;i++){
    const mote=layer("mote",i<7?spire[0]+Math.sin(i*12.7)*6:(17.7*i)%96,i<7?spire[1]+4-i:67+i%6*5);
    mote.style.animationDelay=-i*.93+"s";
    mote.style.animationDuration=(4.5+i%5)+"s";
  }
}

export function installScenery(game){
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  for(const scene of document.querySelectorAll(".vista"))decorate(scene);
  for(const panel of document.querySelectorAll("#picker,#port-menu,#preferences")){
    let frame=0;
    panel.addEventListener("pointermove",e=>{
      if(e.pointerType!=="mouse"||game.calm||motion.matches||panel.classList.contains("live"))return;
      if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        // The dais needs a quieter camera than the distant valley.
        const depth=panel.id==="port-menu"?1:.23;
        panel.style.setProperty("--parallax-x",depth*(.5-e.clientX/innerWidth)+"%");
        panel.style.setProperty("--parallax-y",depth*(.5-e.clientY/innerHeight)+"%");
      });
    },{passive:true});
  }
}
