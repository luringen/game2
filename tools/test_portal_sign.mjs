import assert from "node:assert/strict";
import {nearbyMap} from "../js/map.js";
import {portalSign} from "../js/portal-sign.js";
import {controlPrefs} from "../js/controls.js";

assert.equal(nearbyMap({x:2300,y:463}).label,"Enter Portal");
assert.equal(nearbyMap({x:2300,y:464}),undefined);

const labels=[],positions=[];
const ctx=new Proxy({
  globalAlpha:1,
  translate:(x,y)=>positions.push([x,y]),
  fillText:text=>labels.push(text),
  createLinearGradient:()=>({addColorStop(){}})
},{get:(target,key)=>target[key]??(()=>{})});
const view={scale:1,camX:2250,camY:444};
const game={cssW:1200,cssH:900,place:"hub",pitchScale:.8};
portalSign(ctx,{...game,place:"arena"},view);
portalSign(ctx,game,{...view,camX:1300});
portalSign(ctx,game,{...view,camY:980});
assert.equal(positions.length,0);
portalSign(ctx,game,view);
assert.deepEqual(positions[0],[650,140]);
assert.deepEqual(labels,["E","Enter Portal"]);
const player={look:{key:"shadowgem"},x:1730,y:705};
assert.equal(nearbyMap(player),undefined);
positions.length=0;
portalSign(ctx,{...game,player,chatOpen:true},{...view,camX:player.x,camY:player.y});
assert.deepEqual(positions[0],[1095,24]);
assert.deepEqual(labels.slice(-2),["E","Enter Portal"]);
// With a DOM canvas, moving the camera reuses the native-size sign.
// Both rebinding the key and switching pixel ratio invalidate the tile.
const calls=[],made=[];
globalThis.document={createElement(){
  const image={getContext:()=>ctx};
  made.push(image);
  return image;
}};
try{
  const screen={save(){},restore(){},resetTransform(){},drawImage(...args){calls.push(args)}};
  const live={...game,dpr:1.35};
  portalSign(screen,live,view);
  portalSign(screen,live,{...view,camX:view.camX-5});
  assert.equal(made.length,1);
  assert.equal(calls[0][0],calls[1][0]);
  assert.notEqual(calls[0][1],calls[1][1]);
  assert(calls[0].slice(1).every(Number.isInteger));
  controlPrefs.keys.all.KeyE="KeyF";
  portalSign(screen,live,view);
  assert.equal(labels.at(-2),"F");
  portalSign(screen,{...live,dpr:2},view);
  assert.equal(made.length,3);
  assert(made[2].width>made[1].width);
}finally{
  controlPrefs.keys.all.KeyE="KeyE";
  delete globalThis.document;
}
console.log("Persistent portal label, viewport edges and interaction range OK");
