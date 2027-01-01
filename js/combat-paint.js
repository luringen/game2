import {dashRibbon,motion} from "./tide.js";
import {abyssDodge} from "./abyss.js";
import {stormFrame,stormReady} from "./storm-assets.js";
import {gale,shotWake,stormImpact,windTrail} from "./storm-weather.js";
import {lastHit} from "./harbor-light.js";
import {attackLight} from "./harbor-mobs.js";
import {prepareHudPaint,skillSheetReady} from "./hud.js";
import {preparePlatePaint} from "./captain-hud.js";
import {preparePotion,potionArt} from "./potion.js";
import {drawEffects,loadSpellFX} from "./spell-vfx.js";
import {battleText} from "./campaign-feedback.js";

// The first rotated gradient, additive arc, filtered sprite and clipped
// gauge can each stall the GPU raster queue on their first visible frame.
// Exercise the real painters once while the ship and roster are loading.
export async function prepareCombatPaint(){
  if(typeof createImageBitmap!=="function")return;
  await Promise.allSettled([stormReady,preparePotion(),skillSheetReady,loadSpellFX()]);
  const tile=document.createElement("canvas");
  tile.width=1620;tile.height=680;
  const c=tile.getContext("2d");
  if(!c)return;
  preparePlatePaint(c);
  prepareHudPaint(c);
  c.translate(386,254);c.scale(1.09,.99);
  const actor={x:0,y:0,frameX:-1,frameY:-.4,dodgeT:.1,angle:.37,look:{body:"#47ffff"}};
  const shot={x:0,y:0,a:.37,age:.05,kind:0,seed:.5,size:1,tail:80,fade:1,r:20};
  drawEffects(c,[shot],{detail:2,calm:false});
  drawEffects(c,[{...shot,element:"piercer",r:180,frame:{x:316,y:92,width:378,height:184}}],
    {detail:2,calm:false});
  c.save();
  c.filter="brightness(1.28)";
  drawEffects(c,[{...shot,a:0}],{detail:1,calm:false});
  c.restore();
  // Warm the rotated additive fill, hairline stroke and crystal path that
  // otherwise trigger a first-use raster pipeline on the first dodge.
  c.save();c.rotate(actor.angle);
  dashRibbon(c,.2,actor.look.body,false);
  c.restore();
  abyssDodge(c,{...actor,look:{key:"shadowgem"}},.2);
  motion(c,actor,.2);
  motion(c,{...actor,frameY:0},.2);
  windTrail(c,actor,.2,actor.angle,true);
  stormFrame(c,"space",.04,0,0,.7,actor.angle);
  shotWake(c,42,45,.4,.15,false,125,false);
  gale(c,0,0,53,.31,actor.angle,false);
  stormImpact(c,0,0,.07,false);
  attackLight(c,{...actor,strike:.09},false,1);
  attackLight(c,{...actor,strike:.09},true,1);
  lastHit(c,0,.3);
  lastHit(c,.09,.3);
  const vitality={at:0,orbs:[{x:45,y:0,curve:18,size:6,at:0}]};
  battleText(c,{time:.12,player:{...actor,vitality},port:{}},false);
  const bottle=potionArt();
  if(bottle){
    c.save();c.filter="brightness(1.28)";
    c.drawImage(bottle,0,0,bottle.width,bottle.height,-42,-78,84,84);
    c.restore();
  }
  // Submit the recording without displaying it or reading pixels back.
  (await createImageBitmap(tile)).close();
  tile.width=tile.height=0;
}
