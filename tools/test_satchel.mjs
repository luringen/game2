import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rigFor,profiles} from "../js/captain-motion.js";
import {carryTreasure,packFrame} from "../js/satchel.js";
import {satchelMesh} from "../js/satchel-mesh.js";

const asset=file=>readFileSync(new URL("../img/"+file,import.meta.url));
const raw=asset("satchel.bin");
const mesh=satchelMesh(new Int16Array(raw.buffer,raw.byteOffset,raw.length/2));
assert.ok(mesh.vertices.every(Number.isFinite));
assert.equal(mesh.indices.length%3,0);
const count=mesh.vertices.length/10;
assert.ok(count<65536&&mesh.indices.every(i=>i<count));
const gems=new Set(),straps=new Set();
for(let i=0;i<mesh.vertices.length;i+=10){
  const v=mesh.vertices;
  if(v[i+8]===5)gems.add(v[i+9]);
  if(v[i+8]===6)straps.add(v[i+2]);
}
assert.deepEqual([...gems],[1,2,3]);
assert.deepEqual([...straps],[-1,1]);

// Same snapshot in both client orders. Banked totals and the price of
// gems never contribute to the volume of unbanked gold.
const f={id:"a",angle:0,look:{key:"jarl"},hero:{wallet:0},objective:200};
const remote={id:"b",angle:0,look:{key:"rift"},powerups:500};
const port={phase:"islands",revision:1,ships:[{id:"b",gems:0},{id:"a",gems:3}]};
const update=(t,calm)=>carryTreasure(f,port,t,calm);
assert.equal(update(0).fill,0);
assert.equal(f.pack.stones,3);
assert.equal(carryTreasure(remote,port,0).fill,.5);
for(const [wallet,fill] of [[500,.5],[999,.999],[1000,1],[2000,1]]){
  assert.equal(carryTreasure({...remote,hero:{wallet},pack:null},port,0).fill,fill);
}
assert.equal(remote.pack.stones,0);
port.ships.reverse();
f.hero.wallet=1000;
assert.ok(update(.016).fill>0&&f.pack.fill<.2);
assert.ok(update(.1).inflate>0);
assert.ok(update(1).fill>.999);
f.hero.wallet=0;
port.ships[0].gems=0;
assert.ok(update(1.02).fill>.8&&f.pack.stones<3);
assert.ok(update(2).fill<.001&&f.pack.stones<.001);
assert.equal(remote.pack.fill,.5);
f.angle=1.5;
f.dashLean=.9;
assert.ok(update(2.04).roll>0&&f.pack.pitch>0);
f.dashLean=0;
update(2.09);
assert.equal(f.pack.land,2.09);
assert.equal(update(2.1,true).roll,0);
carryTreasure(f,null,3);
assert.equal(f.pack,null);

for(const [hero,profile] of Object.entries(profiles)){
  const {anchors,skeleton}=JSON.parse(asset(hero+".json"));
  const move=rigFor(anchors,profile,skeleton),attach=packFrame(hero,anchors);
  const index=16*Object.keys(anchors).indexOf(anchors.Spine2?"Spine2":"Spine");
  assert.ok(index>=0&&attach,hero);
  let lastWidth=0,lastHeight=0;
  for(let j=0;j<=4;j++){
    const actor={id:"a",angle:0,look:{key:hero},powerups:250*j};
    for(let i=0;i<64;i++){
      const angle=Math.floor(i/8)*Math.PI/4,run=i%8>=2;
      Object.assign(actor,{angle,walkX:run?Math.cos(angle):0,walkY:run?Math.sin(angle):0,
        gait:+run,runWeight:+run,stride:i*.31,dashLean:i%8===7?.86:0});
      const pack=carryTreasure(actor,port,i/60);
      assert.equal(pack.fill,j/4);
      if(profile.fortune&&i===0){
        // Measure the actual back panel as Amora rolls across it.
        const roll={...actor,rangerRoll:{at:0,a:angle,duration:1}};
        for(const t of [.55,.6,.625,.65]){
          const {box}=attach(move(roll,t,angle).pose,pack);
          const v=mesh.vertices;
          let low=Infinity;
          for(let k=0;k<v.length;k+=10){
            if(v[k+8]!==0)continue;
            let z=box[14]+.95;
            for(let d=0;d<3;d++)z+=box[4*d+2]*(v[k+d]*(1-pack.fill)+v[k+3+d]*pack.fill);
            low=Math.min(low,z);
          }
          assert.ok(Math.abs(low)<.06,"Amora satchel ground contact");
        }
      }
      const {pose}=move(actor,i/60,angle);
      const {box,guides}=attach(pose,pack);
      assert.ok(box.every(Number.isFinite)&&guides.every(Number.isFinite),hero);
      assert.equal(guides.length,66);
      if(profile.warlord){
        // The shaft crosses the centre of the back beneath the pack. Check
        // depth along the animated spine even when running or turning.
        const hammer=16*Object.keys(anchors).length;
        const relative=(d,axis)=>[0,1,2].reduce((sum,k)=>sum+
          (pose[hammer+12+k]+d*pose[hammer+8+k]-box[12+k])*pose[index+axis+k],0);
        assert.ok(relative(.29,4)<-.075,"handle behind inner panel");
        assert.ok(Math.abs(relative(.29,0))<.035,"handle crosses the back");
        assert.ok(relative(1,8)>.28&&relative(1,0)<-.44,"head above right shoulder");
        const sling=pose.slice(hammer,hammer+16);
        const lobby=move({...actor,pack:null},i/60,angle).pose;
        assert.deepEqual(sling,lobby.slice(hammer,hammer+16),"same hammer sling as the lobby");
      }
      if(i===0){
        const width=Math.hypot(...box.subarray(0,3)),height=Math.hypot(...box.subarray(8,11));
        assert.ok(width>lastWidth&&height>lastHeight,hero);
        lastWidth=width;lastHeight=height;
      }
      // A translation of the actual spine bone moves the pack by the
      // identical amount, even on a different run phase or facing.
      const prev=box[12],shift=pose.slice();
      shift[index+12]+=.2;
      assert.ok(Math.abs(attach(shift,pack).box[12]-prev-.2)<1e-5,hero);
    }
  }
}
console.log("Satchel OK:",Object.keys(profiles).length,"rigs,",count,"vertices,",mesh.indices.length/3,"triangles");
