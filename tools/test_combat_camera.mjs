import assert from "node:assert/strict";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {addEventListener(){} async decode(){}};
globalThis.fetch=async()=>({ok:true,json:async()=>({})});
globalThis.location={search:""};
globalThis.Path2D=class {lineTo(){} moveTo(){} arc(){} rect(){} bezierCurveTo(){} quadraticCurveTo(){} closePath(){} addPath(){}};
const {Game}=await import("../js/game.js");
const {controls}=await import("../js/heroes.js");
const {follow}=await import("../js/helm.js");
const {syncMonk}=await import("../js/monk.js");
const {cameraOptions}=await import("../js/combat-camera.js");
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+" vs "+b);

function fixture(w=1920,h=1080,mode="adaptive"){
  const g=Object.create(Game.prototype);
  const player={id:1,isPlayer:true,x:4700,y:4300,level:15,look:{key:"jarl"},
    angle:0,heroAt:0,hero:{cds:[0,0,0,0],buff:[],dash:[],hook:0}};
  const input={mouse:{cssX:w/2,cssY:h/2},keys:new Set()};
  return Object.assign(g,{time:0,cssW:w,cssH:h,player,fighters:[player],input,
    bounds:{w:9400,h:8600},place:"arena",phase:"play",phaseName:"play",mode:"harbor",
    port:{stage:0,phase:"islands"},combatCamera:cameraOptions({mode}),sent:[],net:{send:m=>g.sent.push(m)}});
}
function tick(g,u,v,dt=.05){
  g.input.mouse.cssX=g.cssW*u;g.input.mouse.cssY=g.cssH*v;
  g.time+=dt;follow(g,dt);g.aimPlayer(g.player);
  const {camX,camY,scale}=g.view();
  const aim=g.screenToWorld(g.input.mouse.cssX,g.input.mouse.cssY);
  near((aim.x-camX)*scale+g.cssW/2,g.input.mouse.cssX);
  near((aim.y-camY)*scale*g.pitchScale+g.cssH/2,g.input.mouse.cssY);
  near(g.player.angle,Math.atan2(aim.y-g.player.y,aim.x-g.player.x));
  return [(camX-g.player.x)*scale/g.cssW,(camY-g.player.y)*scale*g.pitchScale/g.cssH];
}

// A 20 Hz snapshot cadence must not carry a buffered step past the
// Thunderkick landing or jump the camera on the first frame of control.
for(const fps of [30,60,144,240]){
  const g=fixture(1920,1080,"locked"),f=g.player,dt=1/fps;
  f.look.key="monk";
  const x=f.x,tx=x+675;
  follow(g,dt);
  let prev=x,lastStep=0;
  for(let i=0;i<=Math.ceil(.45*fps);i++){
    g.time=i/fps;
    const age=Math.floor(g.time*20)/20;
    f.hero={monkAction:"e",monkAim:0,monkSeq:1,monkAge:age,legendTravel:true,monkTravel:[x,f.y,tx,f.y,.45]};
    syncMonk(g,f,{hero:f.hero,hp:100});
    g.updatePlayer(f,dt);
    follow(g,dt);
    const step=g.camera.x-prev;
    assert.ok(step>=0&&step<=1800*dt,"continuous forward motion");
    if(g.time>.39)assert.ok(step<=lastStep+.001,"decelerate into landing");
    lastStep=step;
    prev=g.camera.x;
  }
  near(prev,tx);
  syncMonk(g,f,{hero:{},hp:100});
  assert.equal(f.monkFlight,null);
  f.hero={};
  f.angle=Math.PI/2;
  g.fireGrapple(f);
  assert.equal(g.sent.at(-1).d,630);
  near(g.sent.at(-1).a,f.angle);
}

for(const [w,h] of [[1280,720],[1920,1080],[3440,1440],[5120,1440],[412,860]]){
  for(const fps of [30,60,120,144,240]){
    const g=fixture(w,h),scale=g.view().scale;
    const locked=fixture(w,h,"locked"),fast=fixture(w,h,"dynamic");
    assert.deepEqual(tick(locked,0,1),[0,0]);
    assert.deepEqual(tick(g,.64,.36),[0,0]);
    const d=tick(fast,1,1,.06);
    assert.ok(d[0]>.1&&d[1]>.18);
    let offset=[0,0];
    for(let i=1;i<=fps;i++){
      const before=offset;
      offset=tick(g,1,0,1/fps);
      assert.ok(offset[0]>=before[0]&&offset[1]<=before[1]);
      near(offset[1],-.18*(1-Math.exp(-20*i/fps)));
      near(offset[0],.10*(1-Math.exp(-20*i/fps)));
      near(g.view().scale,scale);
    }
    for(let i=0;i<fps;i++)offset=tick(g,.5,.5,1/fps);
    near(offset[0],0);near(offset[1],0);
    for(let i=0;i<fps;i++){
      g.player.dodgeT=.1;g.player.x+=810/fps;
      offset=tick(g,i%2,i%2,1/fps);
      assert.ok(Math.abs(offset[0])<.2&&Math.abs(offset[1])<.25);
    }
    g.player.y+=900;g.player.respawn=1;
    near(tick(g,0,0)[1],0);
    g.player.respawn=0;g.camera=null;
    g.player.x=90;g.player.y=90;
    assert.deepEqual(tick(g,0,0),[0,0]);
    g.player.x=g.bounds.w-90;g.player.y=g.bounds.h-90;
    assert.deepEqual(tick(g,1,1),[0,0]);
  }
}
{
  const g=fixture();
  g.player.x=1672;g.player.y=941;
  g.port={stage:1,phase:"battle",ships:[{id:1,alive:true}]};
  g.room={width:3344,height:1882};
  near(tick(g,.5,0,1)[1],-.18);
  near(tick(g,.5,1,1)[1],.18);
  g.player.x=400;g.player.y=410;g.camera=null;
  assert.deepEqual(tick(g,0,0),[0,0]); // use Trial, not island bounds
}
for(const mode of ["locked","adaptive","dynamic"]){
  const g=fixture(1600,900,mode),f=g.player,m=g.input.mouse;
  g.shake=3; f.recoil=7;
  for(let i=0;i<60;i++){
    const u=.61+.34*Math.cos(i/12),v=.5+.48*Math.sin(i/9);
    tick(g,u,v,1/60);
    const click=g.screenToWorld(m.cssX,m.cssY);
    // Shake and recoil must be frozen from input through draw.
    g.shake=0;f.recoil=0;
    f.helde=false;
    controls(g,f,k=>k==="KeyE",false,null,m,false);
    const cast=g.sent.at(-1);
    assert.equal(cast.slot,"thunder");
    near(f.x+cast.d*Math.cos(cast.a),click.x,.501);
    near(f.y+cast.d*Math.sin(cast.a),click.y,.501);
    const view=g.view();
    near((click.x-view.camX)*view.scale+800,m.cssX);
    near((click.y-view.camY)*view.scale*g.pitchScale+450,m.cssY);
  }
  m.secondaryPoint=g.screenToWorld(30,320);m.secondaryTap=true;
  tick(g,.96,.08);
  controls(g,f,()=>false,false,null,m,false);
  const cast=g.sent.at(-1);
  near(f.x+cast.d*Math.cos(cast.a),m.secondaryPoint.x,.501);
  near(f.y+cast.d*Math.sin(cast.a),m.secondaryPoint.y,.501);
  f.look.key="ember";m.secondaryTap=false;m.shotTap=true;m.targetPoint=g.screenToWorld(m.cssX,m.cssY);
  tick(g,.04,.89);
  const before=g.sent.length;
  controls(g,f,()=>false,true,null,m,false);
  assert.equal(g.sent.length,before+1);
  const left=g.sent.at(-1);
  assert.equal(left.slot,"s");
  near(left.aimX,m.targetPoint.x,1e-6);
  near(left.aimY,m.targetPoint.y,1e-6);
}
console.log("Camera limits, aim, queued M2 and AoE OK");
