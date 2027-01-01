import {textureSource} from "./pbr-materials.js";
import {bakeCompass} from "./compass-ring.js";
import {makeVeilEmitter} from "./veil-shaders.js";
import {effectPass} from "./vfx-pass.js";
import {makeMatterEmitter} from "./matter-shaders.js";
import {makeAbyssEmitter} from "./abyss-shaders.js";
import {makeAuraEmitter} from "./ghost-aura.js";
import {makeShadowEmitter} from "./shadow-fields.js";
import {makeElementEmitter} from "./element-shaders.js";
import {makeUndertowEmitter} from "./undertow-shaders.js";
import {makeFangEmitter} from "./fang-wave.js";

async function emitters(gl){
  const [shot,aura,shadow,element,veil,undertow,abyss,fang]=await Promise.all([
    makeMatterEmitter(gl),makeAuraEmitter(gl),makeShadowEmitter(gl),makeElementEmitter(gl),makeVeilEmitter(gl),
    makeUndertowEmitter(gl),makeAbyssEmitter(gl),makeFangEmitter(gl),
    bakeCompass(gl).catch(e=>console.warn("Compass fallback",e))
  ]);
  return (fx,detail,calm,count)=>{
    if(fx.slot==="shockwave"||fx.slot==="jadePalm")return fang(fx,detail,calm);
    if(fx.abyss)return abyss(fx,detail,calm,count);
    if(fx.undertow)return undertow(fx,detail,calm,count);
    const emit=fx.veil!=null?veil:fx.element?element:fx.shadow?shadow:fx.extent?aura:shot;
    emit(fx,detail,calm,count);
  };
}

let render,ready;
export function loadSpellFX(){
  return ready??=Promise.all([
    textureSource("img/vfx/matter-plasma.png"),textureSource("img/vfx/matter-burst.png"),
    import("./dragon-breath.js").then(async({sheet})=>{
      await sheet.decode();
      return createImageBitmap(sheet,{premultiplyAlpha:"none"});
    })
  ]).then(async art=>{
    render=await effectPass(art,emitters);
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
