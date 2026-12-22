// node tools/test_motion.mjs
import assert from "node:assert/strict";
import {sampleRemote,interpolate,run} from "../js/helm.js";
import {animateCrew} from "../js/lighting.js";

for(const fps of [60,90,144,240]){
  const dt=1/fps;
  const remote={x:0,y:0};
  let packet=0;
  for(let frame=0;frame<6*fps;frame++){
    const time=frame*dt;
    // Constant 300 units/s at 20 Hz with 8 ms arrival jitter.
    while(time>=packet*.05+.008*Math.sin(packet*3)){
      sampleRemote(remote,{x:packet*15,y:0},time,false);
      packet++;
    }
    const x=remote.x;
    assert.ok(interpolate(remote,dt));
    if(frame>fps)assert.ok(Math.abs((remote.x-x)/dt-300)<20);
    assert.ok(remote.x<=remote.tx);
  }
  for(let i=0;i<fps;i++)interpolate(remote,dt);
  assert.equal(remote.x,remote.tx);
  assert.equal(remote.segment,null);

  for(const key of ["rift","jarl"]){
    const f={look:{key},x:0,y:0,angle:0};
    const game={moveEntity(p,x,y){p.x+=x;p.y+=y}};
    for(let i=0;i<fps*2;i++){
      game.time=i*dt;
      f.frameX=f.x;f.frameY=f.y;
      run(game,f,i<fps?1:0,0,300,dt);
      if(i>=fps)assert.equal(f.x,f.frameX);
      if(i===fps)f.angle=Math.PI;
      const prev=f.visualAim??0;
      animateCrew(f,dt,game.time);
      const turn=f.visualAim-prev;
      assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<=26*dt+1e-6);
    }
    assert.ok(f.gait<.001);
    assert.ok(Math.abs(f.visualAim-Math.PI)<.001);
  }
}
