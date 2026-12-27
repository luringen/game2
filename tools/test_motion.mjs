// node tools/test_motion.mjs
import assert from "node:assert/strict";
import {sampleRemote,interpolate,run,updateLeap,follow} from "../js/helm.js";
import {animateCrew} from "../js/lighting.js";
import {movement} from "../js/movement.js";

// Brake, reverse and turn on exact one-second boundaries. The same
// inputs must result in the same position, including on slow displays.
let reference;
assert.ok(Math.abs(movement.player.speed-379.5*.85)<1e-8);
assert.equal(movement.bot.chaseBaseSpeed,379.5);
for(const fps of [20,24,30,60,90,120,144,240]){
  const game={moveEntity(f,x,y){f.x+=x;f.y+=y}};
  const f={x:0,y:0};
  const route=[];
  for(const [x,y] of [[1,0],[-1,0],[1,1],[0,0]]){
    for(let i=0;i<fps;i++){
      game.time=route.length+i/fps;
      run(game,f,x,y,movement.player.speed,1/fps);
    }
    route.push([f.x,f.y]);
  }
  reference??=route;
  assert.ok(route[0][0]>320 && route[0][0]<323);
  for(const [i,[x,y]] of route.entries())
    assert.ok(Math.hypot(x-reference[i][0],y-reference[i][1])<.02);
}

// Even a full rush between two draws must leave a continuous trail.
for(const fps of [2,60,144]){
  const cast={slot:"move"};
  const leap={fromX:10,fromY:50,tx:640,ty:50,start:0,duration:.27,cast,landed:true};
  const fighter={riftCast:cast,leap};
  for(let i=1;i<=fps&&fighter.leap;i++)updateLeap(fighter,i/fps,1000*i/fps);
  assert.equal(fighter.leap,null);
  assert.equal(leap.travel,630);
  assert.deepEqual(fighter.embers.map(e=>Math.round(e.x)),Array.from({length:53},(_,i)=>10+i*12));
  assert.ok(fighter.embers.every(e=>e.y===78));
  const interrupted={riftCast:cast,leap:{...leap,nextFlame:0},stun:.1};
  updateLeap(interrupted,.2,200);
  assert.equal(interrupted.embers,undefined);
}

// Fractional turns must meet the real endpoint and stay within the limited
// bend. Never carry the previous step through a stop or reversal.
for(const fps of [30,60,90,120,144,240]){
  for(const [x,y] of [[6,7],[0,0],[-10,0]]){
    const f={x:0,y:0};
    sampleRemote(f,{x:10,y:0},0,false);
    interpolate(f,.05,true);
    sampleRemote(f,{x:10+x,y},.05,false);
    interpolate(f,.016,true); // consume the initial jitter buffer
    for(let i=1;i<=Math.ceil(fps*.05);i++){
      const end=Math.min(.05,i/fps);
      interpolate(f,end-(i-1)/fps,true);
      const k=end/.05;
      assert.ok(Math.hypot(f.x-10-x*k,f.y-y*k)<=movement.campaignPose.maxBend+1e-6);
      if(!y)assert.ok(Math.abs(f.x-10-x*k)<1e-6);
    }
    assert.ok(Math.hypot(f.x-10-x,f.y-y)<1e-6);
  }
  const dt=1/fps;
  const f={x:0,y:0,angle:0,hero:{harbor:true},look:{key:"king"}};
  for(let i=0;i<fps*3;i++){
    f.frameX=f.x;f.frameY=f.y;
    if(i<fps)f.x+=movement.player.speed*dt;
    else if(i<fps*2){f.y+=movement.player.speed*dt;f.angle=Math.PI*.5}
    const prev=f.visualAim??0;
    animateCrew(f,dt,i*dt);
    assert.ok(Math.abs(f.visualAim-prev)<=movement.campaignPose.turnLimit*dt+1e-6);
    if(i===fps)assert.ok(f.footY>f.walkY&&f.footX>0);
    if(i===fps*2-1)assert.ok(f.footY>.99&&f.gait>.99&&f.walkY>.99);
  }
  assert.ok(Math.abs(f.footY)<.001&&f.gait<.001);
}

// Lobby and Campaign share cursor lead and tracking, including dashes.
for(const fps of [30,60,144,240]){
  for(const mode of ["mouse","touch","calm"]){
    const player={x:1000,y:1000};
    const mouse={cssX:0,cssY:0};
    const lobby={player,cssW:1440,cssH:810,input:{mouse,touch:mode==="touch"},calm:mode==="calm"};
    const game={...lobby,port:{phase:"islands"}};
    const dt=1/fps;
    function tick(){
      follow(game,dt);
      follow(lobby,dt);
      assert.deepEqual(game.camera,lobby.camera);
    }
    tick();
    const cam=game.camera;
    if(mode==="mouse")assert.ok(cam.leadX<0&&cam.leadY<0);
    else assert.ok(!cam.leadX&&!cam.leadY);
    for(const dir of [1,-1,0]){
      for(let i=0;i<fps;i++){
        mouse.cssX=i%2?0:game.cssW;
        mouse.cssY=i%2?0:game.cssH;
        player.x+=dir*movement.player.speed*dt;
        tick();
        assert.ok(Math.abs(player.x-cam.x)<=movement.camera.maxLag);
      }
    }
    assert.ok(Math.abs(player.x-cam.x)<1e-6);
    player.dodgeT=.1;
    player.y+=60;
    tick();
    assert.ok(Math.abs(player.y-cam.y)<=movement.camera.maxLag);
    player.y+=500;
    tick();
    assert.equal(player.y,cam.y);
  }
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
