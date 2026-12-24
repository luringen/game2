import {effectPass} from "./vfx-pass.js";
import {makeMatterEmitter} from "./matter-shaders.js";
import {makeAuraEmitter} from "./ghost-aura.js";

function emitters(gl){
  const shot=makeMatterEmitter(gl),aura=makeAuraEmitter(gl);
  return (fx,detail,calm,count)=>fx.extent?aura(fx,detail,calm,count):shot(fx,detail,calm,count);
}

let render,ready;
export function loadSpellFX(){
  return ready??=Promise.all(["plasma","burst"].map(async name=>{
    const image=new Image();
    image.src="img/vfx/matter-"+name+".png";
    await image.decode();
    return image;
  })).then(art=>{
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
