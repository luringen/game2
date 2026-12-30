import assert from "node:assert/strict";
import {quality} from "../js/helm.js";

const saved=new Map([["dreadwake-quality:Captain","Ultra"]]);
globalThis.localStorage={
  getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)
};
globalThis.document={hidden:false};
const option={},select={querySelector:()=>option};
let resizes=0;
const game={phase:"play",place:"hub",input:{},resize(){resizes++}};
const adapt=quality(game,select);
function enter(place,level){
  game.place=place;
  adapt(1/60);
  assert.equal(game.detail,level);
  assert.equal(option.textContent,place==="hub"?"Default (High)":"Default (Medium)");
}

enter("hub",2);
enter("arena",1);
enter("arena",1);
enter("hub",2);
assert.equal(resizes,3);

adapt.profile("Captain");
enter("arena",3);
select.value="Default"; // Pending until Apply.
enter("hub",3);
select.onchange();
assert.equal(saved.has("dreadwake-quality:Captain"),false);
enter("arena",1);

select.value="Medium";
select.onchange();
adapt.profile("Captain");
enter("hub",1);
adapt.profile();
enter("hub",2);
select.value="Auto";
select.onchange();
for(let i=0;i<100;i++)adapt(1/30);
assert.equal(game.detail,1);
assert.equal(saved.get("dreadwake-quality:Captain"),"Medium");
