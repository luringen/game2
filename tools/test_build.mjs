import assert from "node:assert/strict";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {addEventListener(){} async decode(){}};
globalThis.fetch=async()=>({ok:true,json:async()=>({})});
globalThis.location={search:""};
globalThis.Path2D=class {lineTo(){} moveTo(){} arc(){} rect(){} bezierCurveTo(){} quadraticCurveTo(){} closePath(){} addPath(){}};
const {Game}=await import("../js/game.js");

const {follow}=await import("../js/helm.js");
const {abilities}=await import("../js/hud.js");
const {combat}=await import("../js/combat-rules.js");
const {slots}=await import("../js/build.js");
const {crew}=await import("../js/crew.js");
const {kits,controls}=await import("../js/heroes.js");
for(const catalog of [crew,kits,combat.kits,combat.farm,combat.order]){
  assert.ok(!Object.hasOwn(catalog,"wraith"));
}

function client(mode,id=1,touch=false){
  const g=Object.create(Game.prototype);
  const ships=[{id:1,alive:true},{id:2,alive:true}];
  const fighters=[{id:1,x:396,y:426},{id:2,x:3010,y:1420}];
  const port=mode==="trial"||mode==="harbor"?{stage:mode==="trial"?1:0,ships,phase:mode==="trial"?"battle":"islands"}:null;
  Object.assign(g,{cssW:1920,cssH:1080,phase:"play",phaseName:mode==="hub"?"hub":"play",
    mode,grounded:mode==="hub"||mode==="deck",place:mode==="hub"?"hub":"arena",fighters,
    time:1,player:fighters[id-1],port,bounds:{w:3344,h:1882},input:{touch,mouse:{cssX:960,cssY:540}}});
  follow(g,1/60);
  return g;
}

for(const touch of [false,true]){
  for(const mode of ["hub","dm","dm2","ctf","hill","deck","monster","pit","harbor","trial"]){
    const g=client(mode,1,touch),{camX,camY,scale}=g.view();
    const before=1080/620*(touch?1:.85)*.8*(g.port||g.place==="hub"?.8:1);
    assert.ok(Math.abs(scale-before*1.15)<1e-8,mode);
    assert.deepEqual(g.screenToWorld(960,540),{x:camX,y:camY});
    const p=g.screenToWorld(960+83*scale,540+91*scale*g.pitchScale);
    assert.ok(Math.hypot(p.x-camX-83,p.y-camY-91)<1e-6);
  }
  const a=client("trial",1,touch),b=client("trial",2,touch),island=client("harbor",1,touch);
  assert.deepEqual(a.view(),island.view());
  assert.equal(a.pitchScale,island.pitchScale);
  assert.deepEqual([a.view().camX,b.view().camX],[396,3010]);
  a.player.x+=110;a.player.y+=65;
  for(let i=0;i<90;i++)follow(a,1/60);
  assert.ok(Math.hypot(a.view().camX-506,a.view().camY-491)<.01);
  assert.equal(b.view().camX,3010);
  a.port.phase="last";a.port.ships[0].alive=false;
  assert.equal(a.view().camX,3010);
}
// Quick clicks retain their original aim. Holding either button aims again
// on reload and ignores duplicate frames before the next server snapshot.
for(const key of Object.keys(combat.kits)){
  const events=[];
  const game={time:1,screenToWorld:(x,y)=>({x,y}),net:{send:m=>events.push(m)},input:{keys:new Set()}};
  const f={look:{key},hero:{cds:[0,0,0,0]},x:0,y:0,heroAt:1,angle:0};
  const frame=(down,shotTap,x)=>controls(game,f,()=>false,down||shotTap,null,{down,shotTap,cssX:x,cssY:0},false);
  frame(false,true,70);
  if(key==="monk"){
    assert.deepEqual(events.map(m=>m.slot),["a"]);
    controls(game,f,()=>false,false,null,{secondaryTap:true,cssX:35,cssY:20},false);
    assert.deepEqual(events.map(m=>m.slot),["a","s"]);
    assert.equal(events.at(-1).d,0);
    assert.equal(events.at(-1).aimX,undefined);
    f.hero.monkAction="s";
    controls(game,f,()=>false,false,null,{secondaryTap:true,cssX:35,cssY:20},false);
    assert.deepEqual(events.map(m=>m.slot),["a","s","cancel"]);
    events.length=0;
    f.hero.monkAction=null;
    game.time+=3;
    controls(game,f,()=>false,false,null,{right:true,cssX:35,cssY:20},false);
    assert.deepEqual(events.map(m=>m.slot),["s"]);
    controls(game,f,k=>k==="KeyQ",false,null,{cssX:35,cssY:20},false);
    assert.equal(events.at(-1).d,0);
    f.hero.monkAction="q";
    controls(game,f,()=>false,false,null,{secondaryTap:true,cssX:35,cssY:20},false);
    for(let i=0;i<2;i++)controls(game,f,key=>key==="KeyR",false,null,{cssX:35,cssY:20},false);
    assert.deepEqual(events.map(m=>m.slot),["s","q","r"]);
    assert.equal(events.at(-1).d,0);
    continue;
  }
  assert.deepEqual(events.map(m=>m.slot),["s"]);
  frame(false,false,70);
  game.time+=.4;frame(false,false,-70);
  game.time+=.4;frame(false,false,70);
  assert.deepEqual(events.map(m=>[m.slot,m.a]),[["s",0]]);
  const left=events[0];
  const click={cssX:-35,cssY:20,secondaryTap:true,secondaryPoint:{x:70,y:0}};
  controls(game,f,()=>false,false,null,click,false);
  assert.deepEqual(events[1],left);
  controls(game,f,()=>false,true,null,{...click,shotTap:true,targetPoint:{x:3,y:9}},false);
  assert.deepEqual(events,[left,left,left]); // Both buttons on the same frame produce one shot.
  controls(game,f,()=>false,false,{firing:true,taps:new Set()}, {},false);
  assert.equal(events.length,3); // Touch aim alone must never fire a shot.
  f.heroAt=game.time;f.hero.sniper=1;
  const hold={down:true,right:true,cssX:-70,cssY:0,targetPoint:{x:70,y:0}};
  game.time+=.9;
  controls(game,f,()=>false,false,null,hold,false);
  assert.equal(events.length,3);
  game.time+=.11;
  controls(game,f,()=>false,false,null,hold,false);
  controls(game,f,()=>false,false,null,hold,false);
  assert.equal(events.length,4);
  assert.equal(events[3].a,Math.PI);
  game.time+=.3;
  controls(game,f,()=>false,false,null,{...hold,down:false},false);
  assert.equal(events.length,5);
  game.time+=.3;
  frame(false,false,90);
  assert.equal(events.length,5);
  f.hero.fangReady=true;
  frame(true,false,90);
  assert.equal(events.length,key==="rift"?5:6);
}
for(const [key,kit] of Object.entries(combat.kits)){
  const player={look:{key},level:1,hero:{learning:true,cds:[0,0,0,0],buff:[],ranks:{...combat.start}}};
  const get=()=>abilities({player,port:{},calm:true,time:0});
  assert.deepEqual(get().slice(0,5).map(a=>!!a.locked),[key!=="monk",true,true,true,false],key);
  assert.equal(get().find(a=>a.key==="SPACE").max,4);
  for(let n=1;n<=5;n++){
    player.level=n;
    assert.match(get()[key==="monk"?0:4].desc,/40 damage.*3 PvE targets.*50% damage on the third/);
    assert.equal(!!get()[5].locked,n<(key==="rogue"?5:4),key);
    assert.equal(!!get()[0].unbound,key!=="monk",key);
  }
  player.level=15;
  for(const [i,s] of slots.entries()){
    if(s==="a"&&key!=="monk"){
      assert.ok(get()[0].unbound);
      continue;
    }
    for(let n=1;n<=combat.gates[s].length;n++){
      player.hero.ranks[s]=n;
      const a=get()[i];
      assert.ok(!a.locked,key+" "+s);
      assert.equal(a.rank,n);
      assert.equal(a.damage,kit[s][0][n-1]);
      assert.equal(a.max,kit[s][1][n-1]);
      assert.ok(a.desc.includes(a.max+"s CD"));
      if(s===(key==="monk"?"a":"s")){
        if(key!=="monk")assert.equal(a.max,2);
        assert.match(a.desc,/40 damage.*3 PvE targets/);
      }
    }
  }
}
console.log("Camera, aim, separate Trial clients and "+Object.keys(combat.kits).length+" ability builds OK");
