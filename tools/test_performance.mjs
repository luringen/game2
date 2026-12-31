import assert from "node:assert/strict";
import {History,distribution} from "../js/diagnostics.js";
import {sampleRemote,interpolate} from "../js/helm.js";
import {ModelMap} from "../js/model-map.js";
import {unpackBytes} from "../js/skin.js";
import {measure,modes} from "./bench_motion.mjs";

const ring=new History(3);
for(let i=0;i<100;i++)ring.push(i);
assert.deepEqual(ring.recent(),[97,98,99]);
assert.deepEqual(ring.recent(2),[98,99]);
const frames=Array.from({length:1000},(_,i)=>({dt:i===0?100:i<10?20:5}));
const stats=distribution(frames);
assert.equal(stats.p99,5);
assert.equal(stats.p999,20);
assert.equal(stats.low01,10);
assert.equal(stats.low1,10000/280);
assert.equal(stats.late,10);
assert(stats.variance>0);

for(const rate of [60,120,144,165,240,360]){
  for(const [key,delay] of Object.entries(modes)){
    const [holds,rms,peak,lag,depth]=measure(rate,delay);
    assert(depth<=5);
    if(["low","high","jitter","burst"].includes(key)){
      assert(holds<1&&rms<30&&peak<260&&lag<205,key+" "+rate);
    }else if(key==="tcp")assert(holds<9&&lag<235);
    else assert(peak<1000&&lag<350);
  }
}

const f={x:0,y:0};
for(let i=1;i<=200;i++)sampleRemote(f,{x:i,y:0},1,false);
assert.equal(f.segment.queue.length,5);
assert(f.segment.batch<5);
for(let i=0;i<240;i++)interpolate(f,1/240,true);
assert.equal(f.x,200);
sampleRemote(f,{x:211,y:0},1.05,false);
sampleRemote(f,{x:220,y:0},1.10,true);
assert.equal(f.segment,null);
assert.equal(interpolate(f,.016,true),false);
assert.equal(f.tx,220);

const original=Uint8Array.fromBase64;
try{
  for(const native of [original,undefined]){
    Uint8Array.fromBase64=native;
    assert.deepEqual([...unpackBytes("AID/")],[0,128,255]);
  }
}finally{Uint8Array.fromBase64=original}

// Exact feet, a restored terrain buffer and switching materials each
// invalidate the actor mask. A second draw must still apply the clip.
globalThis.Path2D=class{rect(){}moveTo(){}lineTo(){}closePath(){}};
const wall={left:0,right:100,front:100,rear:0,top:-100,bottom:100,h:100,z:0,
  poly:[[0,0],[100,0],[100,100],[0,100]],grey:true};
const scene=Object.create(ModelMap.prototype);
scene.actorMasks=new WeakMap();
scene.planes=[];
scene.layout=[0,0,500];
scene.renderer={textured:true,loaded:false,obstacles:[wall]};
const masks=[],ctx={clip(m){masks.push(m)},translate(){}},guard={x:50,y:70};
scene.projectActor(ctx,guard);
scene.projectActor(ctx,guard);
assert.equal(masks.length,2);
assert.equal(masks[0],masks[1]);
guard.y+=.001;
scene.projectActor(ctx,guard);
assert.notEqual(masks[1],masks[2]);
scene.renderer.loaded=true;
scene.projectActor(ctx,guard);
assert.equal(masks.length,3);
scene.renderer.obstacles=[{...wall,grey:false}];
scene.projectActor(ctx,guard);
assert.equal(masks.length,4);
