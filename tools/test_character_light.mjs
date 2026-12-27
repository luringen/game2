import assert from "node:assert/strict";
import {prepareActorLight,bindActorLights} from "../js/captain-light.js";
import {outlineWidth} from "../js/captain-pass.js";
import {keyLight} from "../js/harbor-light.js";
import {RISE} from "../js/quay-geometry.js";

// Height and distances are in chart units, emitter heights use projected Z.
const scene={runes:[],lights:[[-12,0,24,"#ffab50",16*RISE],[12,0,24,"#32ffe3",16*RISE]]};
const pair=new Float32Array(12);
const t=Math.PI/8; // Equal flicker at the two mirrored emitters.
const sample=(x,z=0)=>keyLight(scene,x,0,t,scene.lights,z,pair);
const {sources,...ground}=sample(0);
const {sources:unused,...original}=keyLight(scene,0,0,t);
assert.deepEqual(ground,original,"the additional light directions do not change the ring or shadow");
assert.equal(sources,pair);
assert(pair[0]<-.9&&pair[4]>.9);
assert(pair[3]>.5&&pair[7]>.5&&pair[9]>pair[8]&&pair[10]>pair[8]);
const level=pair[3];
sample(0,30);
assert(pair[3]<level&&pair[1]<0,"moving up above a lamp changes its angle and falloff");
sample(200);
assert(pair.every(v=>v===0),"no carry-over into shadow");

// Two fixtures in the gate should fade through the centre without a flip.
scene.lights[1][3]="#ffab50";
sample(-.01);
const left=pair[0];
sample(.01);
assert(Math.abs(left-pair[0])<.01);
sample(0);
assert(Math.abs(pair[0])<1e-6&&pair[3]>level&&pair[7]===0);
assert(pair.every(Number.isFinite));

const actor={x:150,y:110};
const arena={place:"arena",dpr:2,detail:3,deckLamps:[[100,100,100,1]]};
prepareActorLight(arena,actor);
assert(actor.deckLight.sources[0]<0&&actor.deckLight.sources[3]>0);
const span=360*actor.sceneDpr;
assert.equal(outlineWidth(span/actor.sceneDpr),outlineWidth(360));
for(const size of [190,300,440,650]){
  const width=outlineWidth(size)*size;
  assert(width>=1&&width<=2);
}
prepareActorLight({...arena,detail:0},actor);
assert(actor.deckLight.sources[3]>0);
prepareActorLight({...arena,deckLamps:null},actor);
assert.equal(actor.deckLight,null);

// Any mesh and its satchel may be followed by an unlit preview in the
// same GL context. Test the actual uploads without requiring a GPU.
const uploads={};
const bind=bindActorLights({
  getUniformLocation:(_,name)=>name,
  uniform4fv:(name,v)=>uploads[name]=[...v],
  uniform3f:(name,...v)=>uploads[name]=v,
  uniform2f:(name,...v)=>uploads[name]=v
},{});
bind({sources:pair},{x:1,y:0,red:51,green:0,blue:255});
assert.deepEqual(uploads["sources[0]"],[...pair]);
assert.deepEqual(uploads.fxLight,[.2,0,1]);
bind(null);
assert(uploads["sources[0]"].every(v=>v===0));
assert.deepEqual(uploads.fxLight,[0,0,0]);
console.log("Character light, height, crossfade, reuse and CSS outline width OK");
