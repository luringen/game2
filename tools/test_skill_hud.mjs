import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

// The HUD imports the browser renderer. Stub its loaders and read the actual
// dimensions from the PNG header to check the atlas without decoding it.
const png=readFileSync(new URL("../img/hud/abilities.png",import.meta.url));
globalThis.location={search:""};
globalThis.fetch=async()=>({json:async()=>({})});
globalThis.Audio=globalThis.DOMMatrix=class {};
globalThis.Image=class {
  naturalWidth=png.readUInt32BE(16);
  naturalHeight=png.readUInt32BE(20);
  set src(value){
    this.url=String(value);
    if(this.url.endsWith("/monk-icons.png")||/\/hud\/(siren|amora|shadowgem)\.png$/.test(this.url)){
      const atlas=readFileSync(new URL(value));
      this.naturalWidth=atlas.readUInt32BE(16);
      this.naturalHeight=atlas.readUInt32BE(20);
    }
  }
  complete=true;
  addEventListener(){}
  async decode(){}
};
globalThis.Path2D=class {moveTo(){} lineTo(){} closePath(){} addPath(){}};
const {abilities,paintedSkill,dockSkills}=await import("../js/hud.js");
const canvasFactory={createElement:()=>({getContext:()=>({
  translate(){},scale(){},rotate(){},drawImage(){},beginPath(){},arc(){},stroke(){}
})})};
const cells=new Set();
const pen={drawImage(img,x,y,w,h){
  assert.ok(x>=0&&y>=0&&x+w<=(img.naturalWidth??img.width)&&y+h<=(img.naturalHeight??img.height));
  assert.ok(w>=200&&Math.abs(w-h)<2);
  cells.add(img.url+":"+x+","+y);
}};
function state(key,extra={}){
  const hero={cds:[0,0,0,0],buff:[0,0,0,0],...extra};
  return {time:10,player:{look:{key},level:8,hero,heroAt:10,grappleCd:hero.hook||0}};
}
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const captains=[...html.matchAll(/data-pirate="(\w+)"/g)].map(m=>m[1]);
assert.deepEqual(captains,["jarl","rift","wick","ember","king","rogue","siren","shadowgem","monk"]);
assert.deepEqual([...html.matchAll(/data-mode="(\w+)"/g)].map(m=>m[1]),["hero","model","trial"]);
assert.deepEqual([...html.matchAll(/data-mode="(\w+)" disabled/g)].map(m=>m[1]),["trial"]);
assert.match(html,/Dreadwake 4 FFA<br>Hero Challenge/);
const flurry=dockSkills(state("rift",{sniper:1.75,fangReady:true,fangCd:.6}));
assert.equal(flurry[0].timer,"×3");
assert.equal(flurry[0].icon,"claw");
assert.equal(flurry[0].cd,.6);
assert.equal(flurry[4].cd,1.75);
for(const key of captains){
  const list=abilities(state(key));
  const dock=dockSkills(state(key,{sniper:1.75}));
  if(key==="monk"){
    assert.deepEqual(dock.map(a=>a.binding),["M1","Q","E","R","M2","SHIFT","SPACE"]);
    assert.equal(dock[0].cd,0);
    assert.equal(dock[4].cd,1.75);
    assert.match(list[4].desc,/60% max HP.*80% less/);
    assert.match(list[2].desc,/40 damage.*1\.5s/);
    assert.match(list[3].desc,/3 spirits.*2 damage per punch.*10s/);
    assert.match(list[1].desc,/25 damage.*full circle.*Range 160/i);
    assert.doesNotMatch(list[1].desc,/stun|deflect|punch|PvE targets/i);
    assert.match(list[2].desc,/within 156/);
    assert.match(list[5].desc,/forward 630/);
    const melee=dockSkills(state(key,{fangReady:true,fangCd:1}));
    assert.equal(melee[0].name,"Jade Flurry");
    assert.equal(melee[1].name,"Jade Cyclone");
    assert.equal(melee[4].name,"Tranquility");
    assert.match(list[5].desc,/stun for 0\.7s/);
    assert.notEqual(dockSkills(state(key,{monkAction:"q",monkAge:1}))[1].timer,"1.0");
    assert.equal(dockSkills(state(key,{monkAction:"s",monkAge:.5}))[4].timer,"2.5");
    globalThis.document=canvasFactory;
    list.forEach((a,i)=>assert.equal(paintedSkill(pen,key,i-1,0,0,96),i<=5));
    delete globalThis.document;
    continue;
  }
  assert.deepEqual(dock.map(a=>a.binding),["M1","Q","E","R","M2","SHIFT","SPACE"]);
  assert.equal(dock[0].cd,dock[4].cd);
  assert.equal(dock[0].timer,dock[4].timer);
  assert.ok(dock[0].cd>0&&!dock[0].unbound);
  assert.deepEqual(list.map(a=>a.key),["M1","Q","E","R","M1/M2","SHIFT","SPACE"]);
  assert.equal(abilities({...state(key),touch:true})[4].key,"M2");
  list.forEach((a,i)=>assert.equal(paintedSkill(pen,key,i-1,0,0,96),i>=1&&i<=5));
}
assert.equal(cells.size,captains.length*5+1);

const compare=key=>abilities(state(key,{cds:[0,2,0,6],thunder:1,sniper:3})).map(({timer,fill,key,locked})=>[timer,fill,key,locked]);
assert.deepEqual(compare("amora"),compare("jarl"));
assert.equal(compare("siren").length,7);
const wave=state("siren",{hook:15,legendTravel:true});
assert.equal(abilities(wave)[5].recast,undefined);
wave.player.hero.legendTravel=false;
wave.time+=1;
wave.player.grappleCd=14;
assert.equal(abilities(wave)[5].recast,undefined);
assert.equal(abilities(wave)[5].timer,14);
for(const key of captains)assert.equal(abilities(state(key))[5].max,key==="monk"?9:15,key);
const storm=state("jarl",{cds:[0,2,0,6],thunder:1,sniper:3});
storm.time+=.75;
assert.deepEqual(abilities(storm).slice(1,5).map(a=>a.timer),[2,"0.3",6,3]);
storm.time+=.25;
assert.equal(abilities(storm)[2].flash,true);
assert.equal(abilities(storm)[2].timer,"");
const rush=state("rift",{hook:15,hookMax:15});
assert.equal(abilities(rush)[0].unbound,true);
assert.equal(abilities(rush)[2].damage,10);
assert.match(abilities(rush)[5].desc,/10 damage/);
const cooling=abilities(rush)[5];
assert.equal(cooling.bars,undefined);
assert.equal(cooling.timer,15);
assert.equal(cooling.fill,0);
rush.time+=7.5;
rush.player.grappleCd=7.5;
assert.equal(abilities(rush)[5].fill,.5);
rush.time+=7.5;
rush.player.grappleCd=0;
const shift=abilities(rush)[5];
assert.equal(shift.cd,0);
assert.equal(shift.flash,true);
const inferna=abilities(state("ember",{wrath:2,cds:[0,0,0,38]}));
assert.equal(inferna[3].on,true);
assert.equal(inferna[4].locked,true);
const phantom=state("rogue",{doubles:[[1,0,0,0,18]],canReturn:true,cds:[0,0,12,0]});
const clone=abilities(phantom)[2];
assert.equal(clone.cd,0);
assert.equal(clone.recast,"RETURN");
assert.equal(abilities(phantom)[3].damage,25);
phantom.player.hero.canReturn=false;
assert.equal(abilities(phantom)[2].cd,12);
phantom.player.hero.doubles.push([2,10,20,1,20]);
assert.equal(abilities(phantom)[3].damage,25);
