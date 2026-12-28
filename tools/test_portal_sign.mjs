import assert from "node:assert/strict";
import {nearbyMap} from "../js/map.js";
import {portalFade,portalSign} from "../js/portal-sign.js";

assert.equal(nearbyMap({x:2300,y:463}).label,"Enter Portal");
assert.equal(nearbyMap({x:2300,y:464}),undefined);
const entering=portalFade(0,true,.08);
assert(entering>0&&entering<1);
const leaving=portalFade(entering,false,.03);
assert(leaving>0&&leaving<entering);
assert(portalFade(leaving,true,.01)>leaving);
assert.equal(portalFade(leaving,false,.3),0);
assert.equal(portalFade(entering,true,.3),1);

const labels=[],positions=[];
const ctx=new Proxy({
  globalAlpha:1,
  translate:(x,y)=>positions.push([x,y]),
  fillText:text=>labels.push(text),
  createLinearGradient:()=>({addColorStop(){}})
},{get:(target,key)=>target[key]??(()=>{})});
const view={scale:1,camX:2250,camY:444};
const game={cssW:1200,cssH:900,place:"hub",portalFade:1,pitchScale:.8};
for(const state of [{place:"arena"},{portalFade:0},{menuOpen:true},{chatOpen:true},{frozen:true},{invite:true},{consoleOpen:true}]){
  portalSign(ctx,{...game,...state},view);
}
assert.equal(positions.length,0);
portalSign(ctx,game,view);
assert.deepEqual(positions[0],[650,140]);
assert.deepEqual(labels,["E","Enter Portal"]);
console.log("Portal: proximity, reversible fade, projected label and menu suppression OK");
