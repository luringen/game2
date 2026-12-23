// node tools/test_motion.mjs
import assert from "node:assert/strict";
import {sampleRemote,interpolate,run,updateLeap,follow} from "../js/helm.js";
import {animateCrew} from "../js/lighting.js";
import {movement} from "../js/movement.js";

// Brake, reverse and turn on exact one-second boundaries. The same
// inputs must result in the same position, including on slow displays.
let reference;
for(const fps of [20,24,30,60,90,120,144,240]){
  const game={moveEntity(f,x,y){f.x+=x;f.y+=y}};
  const f={x:0,y:0};
  const route=[];
  assert.ok(Math.abs(movement.player.speed-330*1.15)<1e-8);
  for(const [x,y] of [[1,0],[-1,0],[1,1],[0,0]]){
    for(let i=0;i<fps;i++){
      game.time=route.length+i/fps;
      run(game,f,x,y,movement.player.speed,1/fps);
    }
    route.push([f.x,f.y]);
  }
  reference??=route;
  assert.ok(route[0][0]>376 && route[0][0]<380);
  for(const [i,[x,y]] of route.entries())
    assert.ok(Math.hypot(x-reference[i][0],y-reference[i][1])<.02);
}

// Even a full rush between two draws must leave a continuous trail.
for(const fps of [2,60,144]){
  const cast={slot:"move"};
  const leap={fromX:10,fromY:50,tx:220,ty:50,start:0,duration:.27,cast,landed:true};
  const fighter={riftCast:cast,leap};
  for(let i=1;i<=fps&&fighter.leap;i++)updateLeap(fighter,i/fps,1000*i/fps);
  assert.equal(fighter.leap,null);
  assert.deepEqual(fighter.embers.map(e=>Math.round(e.x)),Array.from({length:18},(_,i)=>10+i*12));
  assert.ok(fighter.embers.every(e=>e.y===78));
  const interrupted={riftCast:cast,leap:{...leap,nextFlame:0},stun:.1};
  updateLeap(interrupted,.2,200);
  assert.equal(interrupted.embers,undefined);
}

for(const fps of [60,90,144,240]){
  const dt=1/fps;
  // Groundbreaker must cover the approved segment without moving the hitbox.
  const cast={slot:"e",time:0};
  const leap={fromX:450,fromY:90,x:450,y:90,tx:0,ty:90,start:0,duration:.5,cast};
  const player={x:450,y:90,riftCast:cast,leap};
  const game={player,calm:true,input:{mouse:{}}};
  for(let frame=0;frame<=fps/2;frame++){
    const t=frame/fps;
    const snap=450-45*Math.floor(t*20);
    player.x=snap;
    updateLeap(player,t,1000*t);
    follow(game,dt);
    assert.ok(Math.abs(game.camera.x-(450-900*t))<1e-6);
    assert.equal(player.x,snap);
  }
  assert.equal(player.leap.x,0);
  player.stun=.3;
  updateLeap(player,.5,500);
  assert.equal(player.leap,null);
  assert.equal(player.riftCast,null);

  const arrival={...player,stun:0,leap:{...leap,landed:true},riftCast:cast};
  updateLeap(arrival,.46,460);
  assert.ok(Math.abs(arrival.leap.x-36)<1e-5);
  updateLeap(arrival,.51,510);
  assert.equal(arrival.leap,null);
  assert.equal(arrival.riftCast,cast);
  assert.equal(arrival.riftCast.time,0);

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

  for(const key of ["rift","jarl","wick"]){
    const f={look:{key},x:0,y:0,angle:0};
    const game={moveEntity(p,x,y){p.x+=x;p.y+=y}};
    for(let i=0;i<fps*2;i++){
      game.time=i*dt;
      f.frameX=f.x;f.frameY=f.y;
      run(game,f,i<fps?1:0,0,300,dt);
      if(i===fps)f.released=f.frameX;
      if(i>=fps){
        assert.ok(f.x>=f.frameX && f.x-f.released<=300/movement.player.braking+.001);
        if(i>fps*1.1)assert.equal(f.x,f.frameX);
      }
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
