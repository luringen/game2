import {menuLoop,still} from "./portraits.js";

// One transparent overlay for the active card. All positions are in portrait
// space so a keyboard selection and a resize preserve the emitter anchors.
export function fighterFX(grid,lobby,calm){
  const film=document.createElement("canvas");
  film.width=300;film.height=580;film.setAttribute("aria-hidden","true");
  const c=film.getContext("2d"),tau=Math.PI*2;
  let stop,button,glow;
  function paint(t){
    c.clearRect(0,0,300,580);
    const key=button.dataset.pirate;
    const pulse=.5+.5*Math.sin(3*t);
    c.globalCompositeOperation="lighter";
    c.globalAlpha=.35+.45*pulse;
    c.lineWidth=4;c.shadowBlur=16;c.shadowColor=c.strokeStyle=glow;
    c.beginPath();
    for(const [x,y] of [[30,3],[270,3],[297,30],[297,550],[270,577],[30,577],[3,550],[3,30]])c.lineTo(x,y);
    c.closePath();c.stroke();c.shadowBlur=0;
    c.save();c.beginPath();c.rect(6,23,288,405);c.clip();
    function mist(x,y,r,alpha,ink=glow){
      const pool=c.createRadialGradient(x,y,0,x,y,r);
      pool.addColorStop(0,ink);pool.addColorStop(1,ink+"00");
      c.globalAlpha=alpha;c.fillStyle=pool;c.fillRect(x-r,y-r,2*r,2*r);
    }
    const fire=key==="ember",soul=key==="wick",king=key==="king";
    if(key==="jarl"){
      for(let j=0;j<2;j++){
        const clock=t*.93+j*.48,seed=Math.floor(clock);
        c.globalAlpha=.86*Math.pow(1-clock%1,4);
        c.shadowBlur=8;c.strokeStyle="#c7f7ff";c.lineWidth=2;
        c.beginPath();
        for(let i=0;i<12;i++){
          const x=18+7*i+11*Math.sin(i*13.47+seed*3);
          c.lineTo(j?300-x:x,320-10*i+9*Math.sin(i*5+seed));
        }
        c.stroke();c.shadowBlur=0;
      }
    }
    for(let i=0;i<4;i++){
      const side=i%2,phase=t*1.6+i*2.7;
      const x=side?266:32,y=300+62*Math.sin(phase*.6);
      if(key==="rift"||fire||soul||king){
        if(king&&!side)continue;
        c.strokeStyle=glow;c.globalAlpha=.18+.16*pulse;c.lineWidth=2+i;
        c.shadowBlur=13;c.beginPath();c.moveTo(x,409);
        c.bezierCurveTo(x+52*Math.sin(phase),350,x-37*Math.sin(phase+.8),y,x+12*Math.sin(phase),y-70);
        c.stroke();c.shadowBlur=0;
      }
      if(king||key==="rogue"){
        c.globalCompositeOperation=king?"source-over":"lighter";
        mist(x+18*Math.cos(phase),y,89,king?.47:.19,king?"#020611":glow);
        c.globalCompositeOperation="lighter";
      }
      if(!king||side)mist(x,y,62,.13+.07*pulse);
    }
    for(let i=0;i<(fire?31:17);i++){
      const u=(i*.618+t*(fire?.65:.28)*(1+.28*Math.sin(i*13)))%1;
      const sign=i%2?1:-1;
      const x=150+(king?1:sign)*(84+42*Math.sin(i*18)+17*Math.sin(i+u*5));
      const y=410-u*(220+100*Math.cos(i));
      const strength=Math.sin(u*Math.PI);
      if(soul&&i%3===0){
        mist(x,y,14,strength*.5);
        c.fillStyle="#a5ffd5";c.globalAlpha=strength*.65;
        c.beginPath();c.ellipse(x,y,3,7,Math.sin(t+i)*.5,0,tau);c.fill();
      }else{
        c.globalAlpha=strength*.8;c.fillStyle=fire?"#ffbb57":glow;
        c.fillRect(x,y,1.9,fire?5:2.5);
      }
    }
    c.restore();
  }
  function sync(){
    stop?.();c.clearRect(0,0,300,580);
    if(!button||document.hidden||lobby.classList.contains("hidden")||grid.closest("[hidden],[inert]")||still.matches||calm.checked)return;
    stop=menuLoop(paint,false,30);
  }
  const changes=new MutationObserver(sync);
  for(const node of [lobby,grid.closest("#picker")])changes.observe(node,{attributes:true,attributeFilter:["class","hidden","inert"]});
  document.addEventListener("visibilitychange",sync);
  still.addEventListener("change",sync);calm.addEventListener("change",sync);
  return key=>{
    button=grid.querySelector('[data-pirate="'+key+'"]');
    glow=button.style.getPropertyValue("--gem");
    button.append(film);sync();
  };
}
