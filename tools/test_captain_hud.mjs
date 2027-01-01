import assert from "node:assert/strict";
import {prepareActorLight} from "../js/captain-light.js";
import {CaptainHUD,readPlate} from "../js/captain-hud.js";

const fighter={id:"me",name:"Guest-000000",look:{key:"rift"},isPlayer:true,
  x:300,hp:148,maxHp:148,level:1,hero:{harbor:true,wallet:9}};
for(const rate of [30,60,144]){
  const f=structuredClone(fighter);
  let s=readPlate(null,f,1,false);
  assert.equal(s.value,9);
  assert.equal(s.bonus,0);
  f.hp=74;
  s=readPlate(s,f,1.1,false);
  assert.equal(s.hp,74);
  assert.equal(s.trail,148);
  for(let i=1;i<=rate*.2;i++)readPlate(s,f,1.1+i/rate,false);
  assert(s.trail>74&&s.trail<148);
  const old=s.trail;
  f.hp=5;
  readPlate(s,f,s.t,false);
  assert.equal(s.trail,old);
  readPlate(s,f,1.7,false);
  assert.equal(s.trail,5);
  f.hp=112;f.level=2;f.hero.wallet=14;f.bagGain={at:1.75,to:14};
  readPlate(s,f,1.76,false);
  assert.equal(s.healedFrom,5);
  assert.equal(s.trail,112);
  assert.equal(s.up,1.76);
  assert.equal(s.gain,f.bagGain.at);
  readPlate(s,f,1.82,false);
  assert(s.value>9&&s.value<14);
  f.hero.wallet+=6;
  readPlate(s,f,1.83,false);
  assert.equal(s.bonus,11);
  readPlate(s,f,2.25,false);
  assert.equal(s.value,20);
  f.hero.wallet=0;
  readPlate(s,f,2.3,false);
  assert.equal(s.value,0);
  assert.equal(s.bonus,0);
  f.hp=6;f.hero.wallet=7;
  readPlate(s,f,2.4,true);
  assert.equal(s.value,7);
  assert.equal(s.trail,6);
  f.deaths=1;f.hp=148;
  s=readPlate(s,f,2.5,false);
  assert(s.heal<0&&s.gain<0);
}

const hud=new CaptainHUD();
const ctx=new Proxy({
  getTransform:()=>({a:2,b:0,c:0,d:1.6,e:6,f:10}),
  measureText:()=>({width:110}),
  createLinearGradient:()=>({addColorStop(){}}),
  createRadialGradient:()=>({addColorStop(){}})
},{get:(target,key)=>target[key]??(()=>{})});
const crowd=[fighter,...["b","c","d"].map(id=>({...fighter,isPlayer:false,id}))];
for(let i=0;i<4;i++){
  hud.begin({dpr:2,cssW:1400,cssH:934,calm:false});
  for(const f of crowd)hud.project(ctx,f,550,i/60);
  hud.render(ctx,i/60,()=>{});
  assert.equal(hud.plates[0].x,303);
  assert.equal(hud.plates[0].y,445);
  assert.equal(hud.plates[0].k,.82);
  assert.equal(new Set(hud.plates.map(p=>p.y)).size,4);
  assert(hud.plates.every(p=>p.y<=445));
}
// Check the actual paint commands between segment boundaries. The HP
// fraction must not round up to an entire cell, even at 1 HP.
for(const hp of [0,1,71,148]){
  const bars=[],text=[];
  ctx.fillRect=(x,y,w,h)=>{if(y===-6&&h===12)bars.push(w)};
  ctx.fillText=value=>text.push(value);
  hud.begin({dpr:2,cssW:1400,cssH:934,calm:true});
  hud.project(ctx,{...fighter,hp},550,0);
  hud.render(ctx,0,()=>{});
  assert.equal(bars.filter(w=>w===.96).length,19);
  assert.equal(bars[1],120*(hp/148));
  assert.deepEqual(text,["1","$","9",fighter.name]);
}
// Each client sees their home tint and the same hostile red, regardless of
// roster order or whether they are in the Trial.
{
  const bases=["#10f9df","#ff6250","#cf83ff","#ffb728"].map(color=>({color}));
  const self={...fighter,rating:225},foe={...fighter,id:"foe",isPlayer:false,rating:455};
  const fills=new Set(),enemy=new Set(),layout=[];
  layout[7]={bases};
  for(let port=0;port<4;port++){
    const ships=[{id:"foe",port:(port+1)%4},{id:self.id,port}];
    hud.begin({place:"arena",player:self,layout,port:{ships,stage:port%2},dpr:1,cssW:1400,cssH:934,calm:true});
    for(const f of [self,foe])hud.project(ctx,f,550,1);
    const [a,b]=hud.plates;
    assert.equal(a.rim,bases[port].color);assert.equal(b.rim,null);
    assert.notEqual(a.fill,b.fill);fills.add(a.fill);enemy.add(b.fill);
  }
  assert.equal(fills.size,4);assert.equal(enemy.size,1);
}
// The timer runs between snapshots and the next plate clears its right edge.
for(const training of [true,false]){
  const target={...fighter,restingDummy:training?false:undefined,stun:1.5,heroAt:3};
  const neighbor={...fighter,isPlayer:false,x:440,id:"other",restingDummy:true};
  const labels=[];
  ctx.fillText=value=>labels.push(value);
  for(const [t,timer] of [[3,"1.5"],[3.74,"0.8"],[4.49,"0.1"],[4.5,null]]){
    hud.begin({dpr:2,cssW:1400,cssH:934,calm:true});
    labels.length=0;
    for(const f of [target,neighbor])hud.project(ctx,f,550,t);
    hud.render(ctx,t,()=>{});
    assert.deepEqual(labels.filter(v=>String(v).includes(".")),timer?[timer]:[]);
    if(!training)assert.equal(hud.plates[1].y<hud.plates[0].y,!!timer);
  }
  assert.equal(target.stun,1.5);
}
// Cached target plates follow the camera, with animated damage drawn live.
{
  const target={...fighter,restingDummy:true,isPlayer:false};
  const images=[];
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  ctx.drawImage=image=>images.push(image);
  const frame=(t,dpr=2)=>{
    hud.begin({dpr,cssW:1400,cssH:934,calm:false});
    hud.project(ctx,target,550,t);
    hud.render(ctx,t,()=>{});
  };
  try{
    frame(0);target.x+=8;frame(.1);
    assert.equal(images.length,2);
    assert.equal(images[0],images[1]);
    target.hp-=10;frame(.2);
    assert.equal(images.length,2);
    frame(.7);assert.notEqual(images.at(-1),images[0]);
    target.name="Corsair";frame(.8);
    target.shield=10;frame(.9);
    frame(1,1.35);
    assert.equal(new Set(images).size,5);
  }finally{delete globalThis.document}
}
const captain={x:1285,y:360};
prepareActorLight({place:"hub",detail:3},captain);
assert(captain.deckLight.red>captain.deckLight.blue);
const aboard={x:5285,y:3360};
const layout=[];
layout[7]={ship:[4000,3000]};
prepareActorLight({place:"harbor",layout,port:{stage:1},detail:3},aboard);
assert.equal(captain.deckLight.sources[11],1);
const expected=captain.deckLight.sources.slice();
expected[11]=0; // The moored ship uses the same hearth without the lounge shader.
assert.deepEqual(aboard.deckLight,{...captain.deckLight,sources:expected});
captain.x=2250;captain.y=447;
prepareActorLight({place:"hub",detail:3},captain);
assert(captain.deckLight.sources[7]>.25);
assert(captain.deckLight.blue>captain.deckLight.red);
prepareActorLight({place:"dm",detail:3},captain);
assert.equal(captain.sceneDetail,0);
assert.equal(captain.deckLight,null);
prepareActorLight({place:"harbor",port:{phase:"islands"},detail:2},captain);
assert.equal(captain.sceneDetail,2);
assert.equal(captain.deckLight,null);
console.log("Captain HUD: HP, healing, gold bursts, banking, leveling, respawn, reduced motion and stacked plates OK");
