import assert from "node:assert/strict";
import {nearbyMap} from "../js/map.js";
import {portalSign} from "../js/portal-sign.js";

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
console.log("Persistent portal label, viewport edges and interaction range OK");
