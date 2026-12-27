// Run from the repository root with node tools/test_forest.mjs.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {forestMesh} from "../js/forest-mesh.js";
import {heightAt,groundZ,drop,lip,foot,steps,throat} from "../js/forest-court.js";
import {leaves,stride as floats,isCedar,isCliff,banner,gallery,paintings,sailLayer,keeper,arch,palmRidge,cascade,
  palm,vinePalm,anchorPlate,heliconia,fanPalm,windPalm,banana,curtainPalm,rootSpur,awning,rushes,
  pendant,capstone,inset,fern,berry,emerald} from "../js/forest-groves.js";
import {bronze} from "../js/forest-corsair.js";
import {palmCamps,sandCamps,grassCamps,tideLine} from "../js/forest-paths.js";
import {compressColor} from "../js/coast-bc7.js";
import {RISE} from "../js/quay-geometry.js";
import {coastNames,coastRelief,paintCount,paintSize,reliefCount,reliefSize} from "../js/coast-paint.js";
import {slateMap} from "../js/forest-materials.js";
import {packRelief,wrapStone,wrapVerge,forestLayer,pavingLayers,roadSize,pavingSize} from "../js/paving.js";
import {forestSheets} from "../js/harbor-sprites.js";
import {gateMaterials,wakeGates,tidePower,archSection} from "../js/harbor-shrines.js";
import {casterCells} from "../js/pbr-light.js";

const raw=execFileSync("python",["-B","-c","import json,harbor;print(json.dumps(harbor.layout()))"],{encoding:"utf8"});
const layout=JSON.parse(raw),world=layout[7];
const mesh=forestMesh(layout),stride=13;
assert.deepEqual(layout,JSON.parse(raw),"Building scenery must not move any game object");
const {vertices,indices,lights,batches,shadowEnd,solidEnd,magic,elevation}=mesh;
assert.equal(elevation.length,vertices.length/stride);
const baseZ=i=>-elevation[i/stride]*drop*world.scale/127;
assert.equal(vertices.length%stride,0);
assert(vertices.every(Number.isFinite));
assert(indices.every(i=>i<vertices.length/stride));
assert(0<solidEnd&&solidEnd<shadowEnd&&shadowEnd<indices.length);
assert(lights.length>0&&lights.length<=128);
assert.equal(new Set(mesh.courtLamps).size,4);
for(const i of mesh.courtLamps){
  const [x,y]=lights[i];
  assert(Math.abs(x-world.objective[0])<125*world.scale&&Math.abs(y-world.objective[1])<100*world.scale);
}
assert(lights.every(l=>l.length===4&&l.every(Number.isFinite)&&l[2]>groundZ(world,l[0],l[1])),
  "All lanterns sit above their own floor");
let glass=0;
for(let i=0;i<vertices.length;i+=stride)if(vertices[i+11]===3){
  glass++;
  for(const uv of vertices.subarray(i+6,i+8))assert(uv>=-.01&&uv<=1.01,"Flame UV outside lantern");
}
assert.equal(magic.length+world.runes.length,8);
const wallLayers=new Set();
let vaults=0,forks=0;
for(const [i,[x,y,w,d,kind]] of world.cover.entries()){
  const b=batches[i];
  assert(Math.hypot(b.x-x,b.y-y)<.01&&b.w>=w/2&&b.h>=d/2,"Drift from cover footprint");
  let low=Infinity,high=-Infinity,timber=false,rockTop=0,slate=false,bound=false,cap=false,panel=false;
  for(let j=b.start;j<b.start+b.count;j++){
    const z=vertices[indices[j]*stride+2];
    if(vertices[indices[j]*stride+11]===15)timber=true;
    const material=vertices[indices[j]*stride+11];
    if(material===bronze)bound=true;
    if(material===23)slate=true;
    if(material===30+capstone||material===30+inset){
      wallLayers.add(material-30);
      if(material===30+capstone)cap=true;
      else panel=true;
      const k=indices[j]*stride;
      for(const uv of vertices.subarray(k+6,k+8))assert(uv>=0&&uv<=1,"Wall UV outside its atlas tile");
    }
    if(material===21||material===22)rockTop=Math.max(rockTop,(z-baseZ(indices[j]*stride))/world.scale);
    low=Math.min(low,z);
    high=Math.max(high,z);
  }
  const floorZ=groundZ(world,x,y);
  assert(low<=floorZ&&high>floorZ+world.scale*8,"Every wall must meet its walk plane and have visible height");
  if(kind==="grove"){
    assert(rockTop>=17.5,"Keep the 3D shelf under each grove");
    const [cx,cy]=world.objective;
    const lookout=Math.abs(x-cx)>400*world.scale&&Math.abs(y-cy)>380*world.scale;
    const southPass=Math.abs(x-cx)<100*world.scale&&Math.abs((y-cy)/world.scale-313)<1;
    const hasTree=mesh.trees.some(t=>Math.abs(x-t.x*world.scale)<w/2&&Math.abs(y-t.y*world.scale)<d/2);
    assert.equal(hasTree,!lookout&&!southPass,"Keep the lookouts and southern pass clear of trees");
  }
  if(kind==="cliff")assert(rockTop>=35);
  if(kind==="rock")assert(rockTop>=23);
  if(kind==="rock"&&Math.abs(x-world.objective[0])>430*world.scale&&Math.abs(y-world.objective[1])>370*world.scale){
    forks++;
    for(let j=b.start;j<b.start+b.count;j++)
      assert.notEqual(vertices[indices[j]*stride+11],2,"Keep the spawn exit free of rope posts");
  }
  if(kind==="ruin"){
    assert(high>=floorZ+37*world.scale);
    assert(slate&&bound&&cap,"Every ruin needs slate, bronze and painted coping");
    if(Math.max(w,d)<120*world.scale)assert(panel,"Missing inset slab");
  }
  if(kind==="ruin"&&w>130*world.scale){
    // The rope posts belong beside the short return, below the capstones
    // and well clear of the two guard ranks, including on the low terrace.
    let posts=0;
    for(let j=b.start;j<b.start+b.count;j++){
      const k=indices[j]*stride;
      if(vertices[k+11]===bronze&&Math.abs(vertices[k]-x)<w/2-16*world.scale){
        const across=Math.abs(vertices[k+1]-RISE*floorZ-y);
        assert(across>d*.38,"No transverse bronze seams on the long capstone");
      }
      if(vertices[k+11]!==2)continue;
      const dx=(vertices[k]-x)/world.scale;
      const dy=(vertices[k+1]-RISE*floorZ-y)/world.scale;
      assert(Math.abs(dx)>w/(2*world.scale)&&Math.abs(dy)>65,"Mooring on the long wall");
      assert(vertices[k+2]<=floorZ+11*world.scale,"Floating mooring post");
      posts++;
    }
    assert(posts>0,"Coast camp missing its mooring");
  }
  if(kind==="ruin"&&w/world.scale>75&&w/world.scale<=130){
    assert(high<=floorZ+40*world.scale,"Captain's wall must end at the parapet");
  }
  if(kind==="base"){
    assert(timber,"Every base section needs an oak frame");
    if(w>55*world.scale)vaults++;
  }
}
assert.equal(vaults,4);
assert.equal(forks,4);
// The ship batches must be culled by their whole projected silhouette,
// independently of the shorter gate. Check the hulls against server land.
const hullPoints=[],berths=new Set();
for(const b of batches){
  const kinds=new Set(),sails=new Set(),planks=[],deck=[];
  const [cx,cy]=world.objective;
  const quadrant=[Math.sign(cx-b.x),Math.sign(cy-b.y)].join();
  for(let j=b.start;j<b.start+b.count;j+=6){
    const i=indices[j]*stride;
    const material=vertices[i+11],motion=vertices[i+12];
    kinds.add(material);
    if(material===6)planks.push(i);
    if(material===9)deck.push(i,i+stride,i+2*stride,i+3*stride);
    assert(motion>=0,"No old branch mesh behind a painted crown");
    if(motion>1){
      assert([13,16,17,19].includes(material),"Only sail fabric, trim and heraldry may billow");
      if(material===17)sails.add(motion);
    }
    if(material===29)for(const k of [0,1,2,5]){
      const p=indices[j+k]*stride;
      hullPoints.push([vertices[p],vertices[p+1]]);
    }
  }
  if(!kinds.has(29))continue;
  assert(kinds.has(17)&&kinds.has(19)&&kinds.has(3),"Missing sails, fittings or deck lamps");
  assert([4,5,13].every(k=>kinds.has(k)),"Missing hull bands, rigging or gilt carvings");
  assert(planks.length>=16,"Missing gangplank");
  // The four corners of each plank share the same centreline even as
  // its width tapers. Neither end can miss the gate or the deck opening.
  const gate=world.cover.find(([x,y,w,,type])=>type==="base"&&w/world.scale>30&&w/world.scale<=55&&
    Math.sign(x-cx)===Math.sign(b.x-cx)&&Math.sign(y-cy)===Math.sign(b.y-cy));
  assert(gate,"No matching gate for berth");
  for(const i of planks){
    for(const [a,d] of [[0,3],[1,2]]){
      assert(Math.abs((vertices[i+a*stride]+vertices[i+d*stride])/2-gate[0])<.01,"Gangplank off centre");
    }
    assert(b.y>cy?vertices[i+stride+2]>=vertices[i+2]:vertices[i+stride+2]>vertices[i+2],"Gangplank dips on the way to the deck");
  }
  const end=planks.at(-1)+stride;
  if(b.y>cy){
    const run=i=>(vertices[i+1]-RISE*baseZ(i)-gate[1])/world.scale;
    const opening=deck.filter(i=>Math.abs(vertices[i]-gate[0])<14*world.scale).map(run);
    const first=Math.min(...opening),last=Math.max(...opening);
    assert(first>110&&run(planks[0])<14,"South bridge must span open water from the gate");
    assert(Math.abs(run(end)-last)<1,"South bridge must reach the far rail");
    assert(planks.every(i=>run(i)<first||Math.abs(vertices[i+2]-vertices[end+2])<.01),
      "Keep the crossing level on deck");
    const spanLights=lights.filter(([x,y,z])=>Math.abs(x-gate[0])<16*world.scale&&
      Math.abs((y-RISE*z-gate[1])/world.scale-50)<12);
    assert.deepEqual(new Set(spanLights.map(([x])=>Math.sign(x-gate[0]))),new Set([-1,1]),
      "A lantern on each side of the southern span");
  }
  assert(Math.abs((vertices[end+2]-baseZ(end))/world.scale-(b.y<cy?37:31))<.25,"Gangplank misses the deck");
  assert.equal(sails.size,b.y>cy?1:2,"South pennant and north sails must move");
  berths.add(quadrant);
  for(let j=b.start;j<b.start+b.count;j++){
    const i=indices[j]*stride;
    assert(Math.abs(vertices[i]-b.x)<=b.w&&Math.abs(vertices[i+1]-RISE*vertices[i+2]-b.y)<=b.h,
      "Ship would disappear at the edge of the gameplay camera");
  }
}
assert.deepEqual(berths,new Set(world.bases.map(b=>[b.side,b.approach].join())));
execFileSync("python",["-B","-c","import json,sys,harbor; assert not any(harbor.dry(x,y) for x,y in json.load(sys.stdin))"],
  {input:JSON.stringify(hullPoints)});
for(let i=0;i<lights.length;i++)for(let j=0;j<i;j++){
  const [x,y,z]=lights[i],[u,v,h]=lights[j];
  assert(Math.hypot(x-u,y-v,z-h)>world.scale*7,"Overlapping lanterns");
}
for(const {start,count} of batches){
  assert(count>0&&count%3===0&&start+count<=indices.length);
  assert(start>=shadowEnd||start+count<=solidEnd,"Crown shadow proxies must not appear in the visible pass");
}
for(const b of batches)for(let j=b.start;j<b.start+b.count;j++){
  const i=indices[j]*stride;
  assert(Math.abs(vertices[i]-b.x)<=b.w+.01&&Math.abs(vertices[i+1]-RISE*vertices[i+2]-b.y)<=b.h+.01,
    "A raised wall or branch leaves its culling bounds");
}
const ground=batches.at(-1);
const {poses,start,count}=mesh.gates;
assert.equal(poses.length,4);
assert.equal(start,shadowEnd);
assert.equal(start+count,ground.start);
const gateKinds=new Set();
for(const i of indices.subarray(start,start+count)){
  gateKinds.add(vertices[i*stride+11]);
  const motion=vertices[i*stride+12];
  assert.equal(Math.abs(motion),1,"Gate must rotate as one instance");
  if(vertices[i*stride+11]===gateMaterials.water)assert.equal(motion,-1);
  if(vertices[i*stride+11]===gateMaterials.pool)assert.equal(motion,1);
}
const portalIds=Object.values(gateMaterials);
assert.equal(new Set(portalIds).size,portalIds.length);
assert(Math.min(...portalIds)>=30+leaves.length,"Portal and grove materials must never overlap");
for(const k of portalIds)assert(gateKinds.has(k));
for(const [i,[x,y,c,s]] of poses.entries()){
  assert.deepEqual([x,y],world.runes[i]);
  const [dx,dy]=world.objective.map((v,k)=>v-world.runes[i][k]);
  assert.equal(-s*dx+c*dy,Math.hypot(dx,dy),"Gate faces away from the court");
  assert.deepEqual(archSection(c,-20,0),[-20,0],"Keep the sill on the crossing");
  const [v,z]=archSection(c,-20,65);
  if(c===-1)assert(-v-RISE*z>5&&-v-RISE*z<20,"South arch must expose the pad");
  else assert.deepEqual([v,z],[-20,65],"Only the south arch should lean");
  const t=i*2;
  assert.equal(tidePower(layout,i,t),0);
  wakeGates(layout,x+60,y,t);
  assert(tidePower(layout,i,t+.09)>0&&tidePower(layout,i,t+.09)<1);
  for(let j=0;j<4;j++)assert.equal(tidePower(layout,j,t+.18),+(i===j||j===world.links[i]));
  assert(tidePower(layout,i,t+.8)<1);
  assert.equal(tidePower(layout,i,t+1.25),0);
}
assert.deepEqual(layout,JSON.parse(raw),"The tide is entirely visual");
assert(ground.count>6);
const levels=new Set();
for(const i of indices.subarray(ground.start)){
  const [x,y,z,,,,u,v]=vertices.subarray(i*stride,i*stride+8);
  levels.add(z);
  assert(Math.abs(z-groundZ(world,x,y-z*RISE))<.002,"Floor and walking surface disagree");
  assert(Math.abs(u*layout[2]-x)<.002&&Math.abs(v*layout[5]-(y-z*RISE))<.002,
    "Floor UVs must land on the original gameplay coordinates");
  assert.equal(vertices[i*stride+11],25);
}
const [midX,midY]=world.objective;
const bed=-drop*world.scale;
assert.equal(Math.max(...levels),0);
assert.equal(Math.min(...levels),2*bed);
assert(levels.has(bed));
for(const [x,y] of world.runes)assert.equal(groundZ(world,x,y),y<midY?0:y>midY?2*bed:bed);
for(const {chest:[x,y],side} of world.bases){
  assert.equal(groundZ(world,x,y),y<midY?0:2*bed);
  const lamps=[];
  for(const [a,b,z] of lights){
    const dx=(a-x)/world.scale,dy=(b-z*RISE-y)/world.scale;
    // At game pitch the full lid animation spans ±15 horizontally and
    // -24 to +8 vertically. Leave room for the cage around each flame.
    if(dy>-31&&dy<16)assert(Math.abs(dx)>=20,"Lantern overlaps the animated vault");
    if(Math.abs(dx)<23&&dy>-70&&dy<1)lamps.push(Math.sign(dx));
  }
  assert.deepEqual(lamps.sort(),y<midY?[-1,1]:[-side,-side],"Vault lamps must flank the arch or follow the side rail");
}
assert.equal(groundZ(world,midX,midY),bed);
assert.equal(world.arenaCover.length,4);
for(const i of world.arenaCover){
  const [x,y,w,h]=layout[1][i];
  for(const n of [50,100,150])for(let k=0;k<=20;k++){
    const u=x-n+(w+2*n)*k/20,v=y-n+(h+2*n)*k/20;
    for(const [a,b] of [[u,y-n],[u,y+h+n],[x-n,v],[x+w+n,v]]){
      assert.equal(groundZ(world,a,b),bed,"All four kiting loops stay on the middle terrace");
    }
  }
}
// Walk north along the centre, both edges of the flights and the flanks.
// A mirrored dip would meet the end constraints of a single stair test.
for(const u of [0,throat-1,74,129,190,224,310,455,530]){
  let prev=-2*drop,climbs=0,climbing=false;
  for(let i=2600;i>=-2600;i--){
    const v=i/10,z=heightAt(u,v);
    assert(z>=prev&&z-prev<.05,"Northbound travel must always be level or uphill");
    assert.equal(heightAt(-u,v),z,"The west and east lanes must agree");
    if(Math.abs(v)<=100)assert.equal(z,-drop);
    if(u<=throat)assert.equal(heightAt(0,v),z);
    if(z>prev&&!climbing)climbs++;
    climbing=z>prev;
    prev=z;
  }
  assert.equal(climbs,2);
  assert.equal(prev,0);
}
for(const sign of [-1,1]){
  const tops=new Map();
  for(let i=0;i<vertices.length;i+=stride*4){
    if(vertices[i+11]!==20)continue;
    const z=vertices[i+2];
    const y=(vertices[i+1]-z*RISE-midY)/world.scale;
    if(sign*y<0)continue;
    if(vertices[i+5]>.999)tops.set(z,y);
    else if(Math.abs(vertices[i+4])>.999){
      const front=vertices[i+4]>0;
      const edge=sign<0?-foot:lip;
      // The visible face of every riser points down the southward slope.
      // The supporting stone is embedded 0.54 units into the lower step.
      if(front)assert(y<=edge+.54*RISE+.02&&y>=edge-(lip-foot)-.1);
    }
  }
  assert.equal(tops.size,steps);
  let low=sign<0?bed:2*bed;
  for(const [z,y] of [...tops].sort((a,b)=>b[1]-a[1])){
    assert(z>low&&Math.abs(y)>=foot-.5&&Math.abs(y)<=lip+.5);
    assert(Math.abs(z-heightAt(0,y)*world.scale)<1,"Each tread meets the smooth grade at its uphill edge");
    low=z;
  }
  assert.equal(low,sign<0?0:bed);
}
const {roots,glow,crystals,groves:{instances,cells:patches}}=mesh;
assert(instances.every(Number.isFinite));
const species=new Set(),faces=new Set(),treesByLayer=new Set(),anchors=[];
const flags=[],crowns=[],palms=[],rootPanels=[],spillways=[];
const guardians=[],tents=[],flowers=[];
let next=0,layers=0,pendants=0;
const S=world.scale;
const coves=new Map();
for(const {id,center:[x,y]} of world.camps){
  if(palmCamps.has(id))coves.set(id,{x,y,plates:0,fronds:0});
  // The shader shares one mask for all three variants. Check its
  // material selection against the actual layout on every map change.
  if(!palmCamps.has(id)&&!grassCamps.has(id)&&!sandCamps.has(id))continue;
  const outer=Math.abs(y-midY)>tideLine*S;
  assert.equal(outer, !grassCamps.has(id),id);
  assert.equal(outer&&(x-midX)*(y-midY)>0,sandCamps.has(id),id);
}
assert.equal(coves.size,2);
assert.equal(world.camps.filter(a=>sandCamps.has(a.id)).length,2);
assert.equal(world.camps.filter(a=>grassCamps.has(a.id)).length,3);
for(const patch of patches){
  assert.equal(patch.start,next);
  assert.equal((patch.end-patch.start)%floats,0);
  for(let i=patch.start;i<patch.end;i+=floats){
    const [x,y,z,kind,w,h]=instances.subarray(i,i+6);
    const id=kind-30;
    assert(id>=0&&id<leaves.length,"Invalid foliage layer");
    assert(!gateKinds.has(kind),`Portal shader would replace scenery layer ${leaves[id]}`);
    species.add(id);
    if(id===pendant){
      pendants++;
      assert(lights.some(([a,b,c])=>Math.abs(a-x)<S&&Math.abs(b-y-2*S)<.1&&Math.abs(c-z-9.5*S)<.1),
        "Hanging lamp missing its flame light");
    }
    if(id===berry||id===fern||id===emerald){
      const u=Math.abs(x-midX)/S,v=(y-RISE*z-midY)/S;
      if(Math.abs(u-74)<12)assert(Math.abs(v-184)>5&&Math.abs(v+132)>5,"Keep stair lamp bases clear");
    }
    if(id===keeper||id===awning||id===rushes){
      const u=(x-midX)/S,v=(y-RISE*z-midY)/S,base=groundZ(world,x,y-RISE*z);
      (id===keeper?guardians:id===awning?tents:flowers).push([u,v,(z-base)/S]);
    }
    if(id===keeper||id>=arch){
      const u=Math.abs(x-midX)/S,bottom=(y-RISE*z-midY)/S;
      assert(u-w*.5/S>217||bottom< -264||bottom-1.1*h/S> -230,
        "New scenery crosses the sightline between the north stairs and camps");
    }
    assert(x-w*.5>=patch.l&&x+w*.5<=patch.r&&y-RISE*z-h*1.1>=patch.t&&y-RISE*z<=patch.b,
      "Culling a patch must not hide a visible leaf");
    // Compare the projected panels, including trees painted on the distant cliffs.
    if(id===banner)flags.push([x,y-RISE*z,w,h]);
    if(id===cascade)spillways.push([x,y-RISE*z]);
    const frond=id===palm||id===vinePalm;
    const treePalm=id===fanPalm||id===windPalm;
    if(treePalm){
      palms.push([x,y]);
      assert.equal(instances[i+11],3,"The roots stay fixed during crown sway");
    }
    if(id===rootSpur)rootPanels.push([x,y]);
    if(isCedar(id)||id===palmRidge||id===arch||id===cascade||frond||treePalm||id===banana||id===curtainPalm)
      crowns.push([x,y-RISE*z,w,h]);
    if(id===anchorPlate){
      assert(world.cover.some(([a,b,r,d,kind])=>kind==="ruin"&&d>r&&
        Math.abs(a-x)<1&&Math.abs(b+d/2-y+RISE*groundZ(world,a,b+d/2))<S),"Anchor must sit on a pier");
      for(const cove of coves.values())if(Math.abs(cove.x-x)<130*S&&Math.abs(cove.y-y+RISE*z)<90*S)cove.plates++;
    }
    if(frond||id===heliconia){
      const cove=[...coves.values()].find(c=>Math.abs(c.x-x)<130*S&&Math.abs(c.y-y+RISE*z)<90*S);
      assert(cove,"Tropical decoration outside the two selected camps");
      if(frond)cove.fronds++;
    }
    if(isCliff(id)){
      faces.add(id);
      assert.equal(instances[i+11],4,"Rock faces must stay wind-free");
    }
    if(isCedar(id)){
      treesByLayer.add(id);
      assert.equal(leaves[id][0],"tropical-trees");
      assert.equal(instances[i+11],3,"Only the tree crown bends in the wind");
      anchors.push([x,y-RISE*z,w,h]);
      layers++;
      assert(h>=w*.70&&h<w*1.14,"Preserve the painted tree aspect");
      for(const [a,b] of world.runes)assert(Math.hypot(a-x,b-(y-RISE*groundZ(world,a,b)))>w/2+29*S,"Branch over a portal");
    }
  }
  next=patch.end;
}
assert.equal(next,instances.length);
assert(pendants>0&&glass>=(lights.length-pendants)*24);
assert.equal(guardians.length,4,"Only the four cliff guardians belong in Campaign");
assert.equal(tents.length,2,"Keep the tents only at Storm and Keel");
assert(tents.some(([x,y,z])=>Math.abs(x+338.5)<1&&Math.abs(y-259)<1&&Math.abs(z)<.01));
assert(tents.some(([x,y,z])=>Math.abs(x-361)<1&&Math.abs(y+297)<1&&Math.abs(z-30.6)<.01));
for(const sx of [-1,1])for(const sy of [-1,1]){
  assert(guardians.some(([x,y])=>Math.abs(x*sx-187)<1&&Math.abs(y*sy-103)<38));
  const groups=flowers.filter(([x,y,z])=>x*sx>250&&x*sx<310&&y*sy>440&&y*sy<510&&Math.abs(z)<.01);
  assert.equal(groups.length,sx===sy?3:0,"Flowering rushes should frame the two black sand camps");
}
for(const cove of coves.values()){
  assert.equal(cove.plates,2);
  assert.equal(cove.fronds,4);
}
const trees=mesh.trees.length;
assert.equal(new Set(mesh.trees.map(t=>t.variant)).size,5);
assert.equal(layers,trees,"Every tree should have one coherent silhouette");
assert.equal(faces.size,6);
assert.equal(new Set([...treesByLayer].map(id=>leaves[id][1])).size,4);
assert(treesByLayer.size>=5);
for(const {x,y,z,w,h} of mesh.trees){
  assert(anchors.some(([a,b,r,d])=>Math.abs(a/S-x)<5&&Math.abs(b/S-(y-RISE*z))<40&&
    Math.abs(r/S-w)<.001&&Math.abs(d/S-h)<.001),"Detached tree");
}
for(const t of mesh.trees){
  const x=t.x*S,y=t.y*S;
  for(const [a,b] of world.runes)assert(Math.hypot(a-x,b-y)>80*S,"Tree on portal");
  for(const {chest:[a,b]} of world.bases)assert(Math.hypot(a-x,b-y)>70*S,"Tree on vault");
  for(const [a,b,r,d,k] of world.cover)if(k==="base"||k==="ruin"||k==="cliff")
    assert(Math.abs(a-x)>r*.5||Math.abs(b-y)>d*.5,"Tree on masonry");
}
assert(trees+palms.length>=35,"Preserve the planted banks when replacing coastal cedars");
assert(!mesh.trees.some(t=>Math.abs(t.y-midY/S)>506),"Cedar on a tropical headland");
for(const sx of [-1,1]){
  for(const u of [152,385])
    assert(palms.some(([x,y])=>Math.abs((x-midX)/S-sx*u)<15&&y<midY-510*S),
      "Missing palm at a north camp or dock");
  for(const [v,kind] of [[-454,"ruin"],[-313,"grove"],[313,"grove"],[454,"grove"]]){
    const site=world.cover.find(([x,y])=>Math.abs((x-midX)/S-sx*74)<1&&Math.abs((y-midY)/S-v)<1);
    assert.equal(site?.[4],kind,"Only the north portal should have stone piers on the inner lane");
  }
}
for(const id of [arch,cascade,palmRidge])assert.equal(leaves[id][0],"Emerald_Reef");
assert.equal(flags.filter(([x,y])=>Math.abs((y-midY)/S+539)<1&&Math.abs(x-midX)<290*S).length,2,
  "North coast signals should be on the ground behind the last guard rank");
assert.equal(flags.length,24);
for(const [site,u,v] of [
  ["Violet Watch reef",-378,-502],["Southwest reef",-395,523],
  ["Black Sails grass",-547.5,-198],["Vane's right flank",-225.5,-339.5],
  ["Storm's grass",-177,300],["Ash's outcrop",341,257],["Salt Dogs",-171,517],
  ["Emerald Watch fork",447,-431]
]){
  assert(flags.some(([x,y])=>Math.abs((x-midX)/S-u)<1&&Math.abs((y-midY)/S-v)<1),
    `Missing flag at ${site}`);
}
for(const [x,y] of palms)for(const [a,b] of rootPanels)
  assert(Math.hypot(x-a,y-b)>9*S,"Do not layer two root systems on the same ledge");
for(const sx of [-1,1])for(const sy of [-1,1]){
  const quadrant=palms.filter(([x,y])=>sx*(x-midX)>0&&sy*(y-midY)>0);
  assert(quadrant.some(([x])=>Math.abs(x-midX)>550*S),"Missing coastal palm");
  assert(quadrant.some(([x])=>Math.abs(x-midX)<400*S),"Missing inland palm");
}
for(const [x,y,w,h] of flags)for(const [a,b,r,d] of crowns){
  const gap=3*S; // Allow for moving fabric and swaying branches.
  assert(Math.abs(a-x)>(w+r)*.5+gap||b<y-h-gap||y<b-d-gap,
    `Tree overlaps flag near ${Math.round((x-midX)/S)},${Math.round((y-midY)/S)}`);
}
for(const id of leaves.keys())if(!isCedar(id))assert(species.has(id)||wallLayers.has(id),`Missing scenery layer ${id}`);
assert.equal(paintings.length,gallery.rects.length);
assert.equal(gallery.rects.at(-1)[3],sailLayer);
assert.equal(gallery.size,2048);
assert.equal(gallery.pages,6,"Use the free space in the existing plant atlas");
for(const [i,[u,v,w,page]] of gallery.rects.entries()){
  assert(page<gallery.pages&&u>=0&&v>=0&&u+w<=1&&v+w<=1);
  for(const [x,y,size,other] of gallery.rects.slice(0,i)){
    assert(page!==other||u+w<x||x+size<u||v+w<y||y+size<v,"Overlapping atlas cells");
  }
}
assert.equal(glow.data.length,glow.width*glow.height*4);
assert(glow.data.every(Number.isFinite));
assert(crystals.some(c=>c[3]<0)&&crystals.some(c=>c[3]>0));
for(const [x,y] of crystals){
  const i=4*(Math.floor(x*S/96)*3+Math.floor(y*S/96)*glow.width);
  assert([i,i+4,i+8].some(k=>Math.hypot(glow.data[k]-x*S,glow.data[k+1]-y*S)<.01));
}
assert.equal(roots.width*2%4,0,"RG8 texture rows must be aligned for upload");
assert.equal(roots.data.length,2*roots.width*roots.height);
assert(roots.data.some((v,i)=>i%2===0&&v>240));
const waterContact=(x,y)=>roots.data[(Math.floor(y/S)*roots.width+Math.floor(x/S))*2+1];
assert.equal(spillways.length,1);
for(const [x,y] of spillways){
  assert(y<midY-582*S,"Palm waterfall must clear the northern capstones");
  assert(waterContact(x,y)>190,"No surf where the cascade meets the sea");
}
for(const [x,y] of world.runes.concat([world.objective]))assert.equal(waterContact(x,y),0);
// From open water towards each berth the shallow-water falloff must reach
// beyond the breaking foam, without a hard transition to deep water.
for(const sx of [-1,1])for(const sy of [-1,1]){
  let previous=0;
  for(let u=650;u>530&&previous<185;u--){
    const level=waterContact(midX+(sx*u+.5)*S,midY+(sy*486+.5)*S);
    assert(Math.abs(previous-level)<=9,"Shoreline gradient has a discontinuity");
    previous=level;
  }
  assert(previous>=185,"No breakers on the outer reef");
}
const contacts=new Set();
for(let i=0;i<vertices.length;i+=stride){
  const kind=vertices[i+11];
  if((kind===29||kind===14)&&vertices[i+2]<baseZ(i)&&waterContact(vertices[i],vertices[i+1]-RISE*baseZ(i))>195){
    contacts.add([kind,...world.objective.map((v,k)=>Math.sign(v-vertices[i+k]+(k?RISE*baseZ(i):0)))].join());
  }
}
for(const quadrant of berths)for(const kind of [14,29])
  assert(contacts.has(kind+","+quadrant),"Missing rock or keel waterline at "+quadrant);
assert(mesh.glimmers.length>0);
assert.deepEqual(leaves[emerald],["emerald-rune",0]);
assert.equal(mesh.sparks.length,96);
const emeraldLights=new Set();
for(let k=0;k<glow.data.length;k+=4){
  if(glow.data[k]<0)emeraldLights.add([-glow.data[k],glow.data[k+1],glow.data[k+2]].join());
}
assert.equal(emeraldLights.size,mesh.sparks.length);
for(let i=0;i<mesh.sparks.length;i++){
  const [x,y]=mesh.sparks[i];
  for(const [a,b] of mesh.sparks.slice(i+1))assert(Math.hypot(a-x,b-y)>14);
}
assert(patches.length<instances.length/floats,"Group nearby plants into shared draw calls");
const casters=casterCells(mesh);
assert(casters.cells.length>0);
assert(casters.indices.every(i=>{
  const kind=vertices[i*stride+11];
  return kind!==25&&(kind<30||kind===30+capstone||kind===30+inset);
}),"Floor and rectangular plant panels must never cast shadows");
const grain=slateMap();
assert.equal(grain.length,512*512*4);
assert(grain.some((value,i)=>i%4===0&&value>140));
assert(grain.some((value,i)=>i%4===1&&value<116));
// A raised stone has opposing bevels, a level top and lower roughness
// than moss. Bright green moss must not turn into raised stone.
const n=128,paint=new Uint8ClampedArray(n*n*4);
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const flag=x>=32&&x<80&&y>=32&&y<80;
  paint.set(flag?[41,52,48,255]:[x,75,y%21,255],4*(y*n+x));
}
const relief=packRelief(paint,n);
const sample=(x,y,k)=>relief[4*(y*n+x)+k];
assert(sample(32,44,0)<128&&sample(79,44,0)>128);
assert(sample(44,32,1)<128&&sample(44,79,1)>128);
assert.equal(sample(44,44,0),128);
assert.equal(sample(44,44,1),128);
assert(sample(44,44,2)<sample(14,14,2));
assert(sample(44,44,3)>sample(14,14,3));
assert(roadSize>=2048&&pavingSize>=2048);
{
  // Verify BC7 mode, endpoint order (including a reversed anchor), layer
  // offsets and the padded 2x2 and 1x1 tail of each mip chain.
  const {data,levels,write}=compressColor(8,2);
  assert.deepEqual(levels.map(m=>m.start),[0,128,160,192]);
  assert.equal(data.byteLength,224);
  for(const layer of [0,1]){
    const rgb=new Uint8Array(8*8*4);
    for(let i=0;i<64;i++){
      const v=(i%2===layer)?191:31;
      rgb.set([v,v-10,v+4,255],4*i);
    }
    write(rgb,layer);
    const value=new DataView(data.buffer).getBigUint64(64*layer,true);
    assert.equal(value&127n,64n);
    assert.equal((value>>7n)&127n,layer?15n:95n);
    assert.equal((value>>35n)&127n,layer?17n:97n);
    assert.equal(data[64*layer+8],0xf1);
    for(const {start,stride} of levels)assert.equal(data[start+layer*stride]&127,64);
  }
}
assert.deepEqual(forestSheets,["Dense_Moss","Mossy_Rock","Forest_Detail"]);
assert.equal(forestLayer("Dense_Moss"),1,"Forest layers directly follow the court relief");
assert.equal(forestLayer(forestSheets.at(-1))+2,pavingLayers);
{
  // Material array sizes, opposed normals and four-channel repeat edges.
  assert.equal(paintSize*2,4096);
  assert.deepEqual(coastNames.slice(0,2),["flags","slate"],"Original road layers stay in place");
  assert.deepEqual(coastNames.slice(paintCount-4,paintCount),["wall","turf","sand","grass"]);
  assert.equal(paintCount+2*(coastNames.length-paintCount),reliefCount);
  const m=reliefSize,colour=new Uint8ClampedArray(m*m*4),surface=new Uint8ClampedArray(colour.length);
  for(let y=0;y<m;y++)for(let x=0;x<m;x++){
    const i=4*(y*m+x);
    colour.fill(38+(x*19+y*41)%41,i,i+3);
    colour[i+3]=255;
  }
  const sample=(x,y,k)=>surface[4*(y*m+x)+k];
  const roughness={};
  wrapVerge(colour,m);
  for(const [id,name] of coastNames.entries()){
    coastRelief(colour,surface,id);
    for(let j=0;j<m;j++)for(let k=0;k<4;k++){
      assert.equal(sample(j,0,k),sample(j,m-1,k),name+" vertical seam in channel "+k);
      assert.equal(sample(0,j,k),sample(m-1,j,k),name+" horizontal seam in channel "+k);
    }
    roughness[name]=sample(33,47,2);
  }
  assert(roughness.turf>roughness.wall&&roughness.wall>roughness.brass);
  assert(roughness.moss>roughness.slate&&roughness.slate>roughness.brass);
  assert(roughness.grass>roughness.sand&&roughness.sand>roughness.slate);
  colour.fill(27);
  for(let i=m/2;i<m*m;i+=m)colour.fill(91,4*i,4*(i+32));
  coastRelief(colour,surface,0);
  assert(sample(m/2,36,0)<128&&sample(m/2+31,36,0)>128);
  assert(sample(m/2-1,36,3)<sample(m/2+7,36,3));
}
const turf=paint.slice();
wrapVerge(turf,n);
for(let i=0;i<n;i++)for(let channel=0;channel<3;channel++){
  assert.equal(turf[4*i+channel],turf[4*(n*(n-1)+i)+channel]);
  assert.equal(turf[4*n*i+channel],turf[4*(n*i+n-1)+channel]);
}
assert.deepEqual(Array.from(turf.slice(4*(44*n+44),4*(44*n+45))),[41,52,48,255]);
for(const name of forestSheets){
  const rgb=turf.slice(),detail=packRelief(rgb,n,false,name);
  for(let i=0;i<rgb.length;i++)if(i%4!==3)assert.equal(rgb[i],turf[i]);
  for(const pixels of [rgb,detail])for(let i=0;i<n;i++)for(let k=0;k<4;k++){
    assert.equal(pixels[i*4+k],pixels[((n-1)*n+i)*4+k],name+" vertical seam");
    assert.equal(pixels[i*n*4+k],pixels[(i*n+n-1)*4+k],name+" horizontal seam");
  }
  if(name==="Mossy_Rock")assert.equal(rgb[(44*n+44)*4+3],255);
  if(name==="Forest_Detail")assert.equal(rgb[(44*n+44)*4+3],0);
}
const grass=packRelief(turf,n,false,"Forest_Ground"),rock=packRelief(turf,n,false,"rock");
assert(grass[4*(44*n+44)+2]>rock[4*(44*n+44)+2]);
for(const wild of [false,true]){
  const pixels=paint.slice();
  wrapStone(pixels,n,wild);
  const rgb=(x,y)=>pixels.slice((x+y*n)*4,(x+y*n)*4+3);
  for(let i=0;i<n;i++){
    assert.deepEqual(rgb(i,0),rgb(i,n-1));
    assert.deepEqual(rgb(i,0),rgb((i+Math.round(.382*n))%n,n-1));
    assert.deepEqual(rgb(0,i),rgb(n-1,i));
  }
  assert.deepEqual(Array.from(rgb(44,44)),[41,52,48]);
}
console.log("Campaign terrain OK",world.cover.length,"walls,",lights.length,"lamps,",trees,"tropical trees,",palms.length,"palms,",
  crystals.length,"crystal clusters,",flags.length,"flags,",instances.length/floats,"instances in",patches.length,"patches");
