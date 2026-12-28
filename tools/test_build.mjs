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
const {kits}=await import("../js/heroes.js");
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
for(const [key,kit] of Object.entries(combat.kits)){
  const player={look:{key},level:1,hero:{learning:true,cds:[0,0,0,0],buff:[],ranks:{...combat.start}}};
  const get=()=>abilities({player,port:{},calm:true,time:0});
  assert.deepEqual(get().slice(0,5).map(a=>!!a.locked),[false,true,true,true,false],key);
  for(let n=1;n<=5;n++){player.level=n;assert.equal(!!get()[5].locked,n<4,key)}
  player.level=15;
  for(const [i,s] of slots.entries()){
    for(let n=1;n<=combat.gates[s].length;n++){
      player.hero.ranks[s]=n;
      const a=get()[i];
      assert.ok(!a.locked,key+" "+s);
      assert.equal(a.rank,n);
      assert.equal(a.damage,kit[s][0][n-1]);
      assert.equal(a.max,kit[s][1][n-1]);
      assert.ok(a.desc.includes(a.max+"s CD"));
      if(s==="s"){
        assert.equal(a.max,2);
        assert.ok(a.desc.includes(combat.profiles[key].fixedDamage?"25 damage":combat.m2HealthPercent[n-1]+"% max HP in PvP"));
      }
    }
  }
}
console.log("Camera, aim, separate Trial clients and "+Object.keys(combat.kits).length+" ability builds OK");
