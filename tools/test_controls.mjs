import assert from "node:assert/strict";
import {rows,controlPrefs,resolveKey,assign,resetRow,resetScope,shotLabel,mappedLabel} from "../js/controls.js";

const {keys}=controlPrefs;
const actions=rows.flatMap(row=>row.slice(1));
for(const a of actions)assert.equal(resolveKey("jarl",a),a);
assert.equal(resolveKey("rift","ShiftRight"),"ShiftLeft");
assert.equal(assign(keys,"all","KeyW","ArrowUp"),"");
assert.equal(resolveKey("rift","ArrowUp"),"KeyW");
assert.equal(resolveKey("rift","KeyW"),null);
assert.equal(assign(keys,"jarl","KeyQ","KeyE"),"KeyE");
assert.equal(mappedLabel("jarl","KeyQ"),"E");
assert.equal(mappedLabel("rift","KeyQ"),"Q");
assert.equal(assign(keys,"jarl","Mouse1","KeyQ"),"KeyE");
assert.equal(shotLabel("jarl"),"Q/M2");
assert.equal(resolveKey("jarl","Mouse1"),"KeyE");
for(const key of ["Tab","Enter","Escape","KeyK","KeyP","Digit1","F7","Backquote"]){
  assert.equal(assign(keys,"all","KeyW",key),false);
}
assert.equal(assign(keys,"jarl","Escape","KeyA"),false);
assert.equal(resolveKey("jarl","KeyA"),"KeyA");
assert.equal(assign(keys,"jarl","Escape","KeyB"),"");
assert.equal(resolveKey("jarl","Escape"),"Escape");
assert.equal(resolveKey("jarl","KeyB"),"Escape");
resetRow(keys,"jarl",["Mouse1","KeyE","KeyQ"]);
assert.equal(shotLabel("jarl"),"M1/M2");
assert.equal(resolveKey("jarl","KeyQ"),"KeyQ");
resetScope(keys,"jarl");
assert.equal(keys.jarl,undefined);
assert.equal(resolveKey("jarl","ArrowUp"),"KeyW");
resetScope(keys,"all");
assert.equal(resolveKey("jarl","KeyW"),"KeyW");
