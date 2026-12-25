import {makeVeilEmitter} from "./veil-shaders.js";
import {effectPass} from "./vfx-pass.js";
import {makeMatterEmitter} from "./matter-shaders.js";
import {makeAuraEmitter} from "./ghost-aura.js";
import {makeShadowEmitter} from "./shadow-fields.js";
import {makeElementEmitter} from "./element-shaders.js";

function emitters(gl){
  const shot=makeMatterEmitter(gl),aura=makeAuraEmitter(gl);
  const shadow=makeShadowEmitter(gl);
  const element=makeElementEmitter(gl),veil=makeVeilEmitter(gl);
  return (fx,detail,calm,count)=>{
    const emit=fx.veil!=null?veil:fx.element?element:fx.shadow?shadow:fx.extent?aura:shot;
    emit(fx,detail,calm,count);
  };
}

let render,ready;
export function loadSpellFX(){
  return ready??=Promise.all(["plasma","burst"].map(async name=>{
    const image=new Image();
    image.src="img/vfx/matter-"+name+".png";
    await image.decode();
    return image;
  })).then(async art=>{
    const {sheet}=await import("./dragon-breath.js");
    await sheet.decode();
    art.push(sheet);
    render=effectPass(art,emitters);
    return true;
  }).catch(error=>{
    console.warn("Spell GPU effects unavailable",error);
    return false;
  });
}

export function drawEffects(c,batch,g){
  return !batch.length||render?.(c,batch,g.detail,g.calm);
}

export function drawShadows(c,g){
  const fields=g.matter.shadows;
  if(drawEffects(c,fields,g))return;
  for(const f of fields){
    c.save();
    c.globalAlpha*=1-Math.max(0,f.age)/.59;
    c.beginPath();c.arc(f.x,f.y,f.r,0,Math.PI*2);
    c.fillStyle="#020207ca";c.fill();
    c.strokeStyle=f.enemy?"#ed887c":"#aaaeb9";c.lineWidth=2;c.stroke();
    c.restore();
  }
}
