// Run from the repository root with node tools/test_quay.mjs.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildQuay,RISE} from "../js/quay-geometry.js";
import {cabin} from "../js/cabin.js";
import {deckScreens} from "../js/transom.js";
import {shipRail,shipContact,shipBounds} from "../js/ship.js";
import {DM_PLATFORMS,DM_LANDING,hullContact,deckSeats,HUB_MAPS,freeSeat,nearbyMap,overGate,hubBlocks,terrain} from "../js/map.js";

const wick=JSON.parse(readFileSync("img/wick.json","utf8"));
const {vertices,indices,lights,statueStart,statueEnd,oceanStart}=buildQuay(wick);
const stride=13;
assert.equal(vertices.length%stride,0);
assert(vertices.every(Number.isFinite));
assert(indices.every(i=>i<vertices.length/stride));
assert(lights.length>0&&lights.length<=128);
assert(0<statueStart&&statueStart<statueEnd&&statueEnd<oceanStart&&oceanStart<indices.length);
for(const i of [statueStart,statueEnd,oceanStart,indices.length])assert.equal(i%3,0);
const surfaces=new Set();
for(let i=statueStart;i<statueEnd;i++)surfaces.add(vertices[indices[i]*stride+11]);
assert(surfaces.has(7)&&surfaces.has(8),"Wick body and weapon must both be present");
for(let i=oceanStart;i<indices.length;i++){
  const p=indices[i]*stride;
  if(vertices[p+12]>=3)continue; // breakable cargo
  assert(vertices[p+2]<0&&vertices[p+11]===6);
}

// Check the triangle mesh against the game's unmodified hull contact test.
const floor=[];
for(let i=0;i<statueStart;i+=3){
  if(vertices[indices[i]*stride+11]!==5)continue;
  const triangle=[];
  for(let j=0;j<3;j++){
    const p=indices[i+j]*stride;
    assert.equal(vertices[p+2],0);
    triangle.push([vertices[p],vertices[p+1]]);
  }
  floor.push(triangle);
}
function inside(x,y,tri){
  const areas=tri.map(([a,b],i)=>{
    const [c,d]=tri[(i+1)%3];return (x-a)*(d-b)-(y-b)*(c-a);
  });
  return Math.min(...areas)>=0||Math.max(...areas)<=0;
}
for(let y=149;y<2390;y+=17)for(let x=-218;x<3120;x+=19){
  assert.equal(floor.some(t=>inside(x,y,t)),!hullContact(x,y,0),`floor at ${x},${y}`);
}

// The centre of the raised stone cap must project onto the server pickup.
const {width,height}=DM_LANDING;
for(const {cx,cy} of DM_PLATFORMS)for(const dx of [-width/2,width/2])for(const dy of [-height/2,height/2]){
  let found=false;
  for(let i=0;i<vertices.length;i+=stride){
    const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
    if(z>0&&Math.abs(x-cx-dx)<.01&&Math.abs(y-z*RISE-cy-dy)<.01){found=true;break}
  }
  assert(found,"XP platform registration");
}
// The other game modes use the same height convention and keep their art
// registered over their original world rectangle, even with a negative origin.
for(const [kind,x,y,width,height] of [
  ["hub",0,0,4320,1340],["dm2",-160,-340,4028,3174],
  ["ctf",0,0,2800,1344],["hill",0,0,2800,1344],["monster",0,0,2440,1344]
]){
  const mesh=buildQuay(null,{kind,x,y,width,height});
  if(kind==="hub"){
    const materials=new Set(),motion=new Set(),portal=HUB_MAPS[0];
    const [x0,,span]=cabin.walls[0],blocks=hubBlocks();
    {
      const [x,y,w,h]=cabin.tables[0];
      const top=y-Math.round(51*RISE*w/272);
      assert(blocks.some(b=>b.x===x&&b.y===top&&b.w===w&&b.y+b.h===y+h));
    }
    assert(!blocks.some(b=>1158>=b.x&&1158<=b.x+b.w&&858>=b.y&&858<=b.y+b.h));
    // Keep both the centre and edges of the practice rug clear for a player.
    for(let x=3308;x<=3512;x+=12){
      assert(!blocks.some(b=>x>=b.x-20&&x<=b.x+b.w+20&&735>=b.y-20&&735<=b.y+b.h+20));
    }
    const bases=blocks.filter(b=>b.base).map(b=>b.base);
    const blocked=(x,y)=>bases.some(b=>Math.hypot(x-b.x,y-b.y)<b.r+20);
    assert(blocked(4820,505)&&blocked(4910,502));
    assert(!blocked(4820,440)&&!blocked(4960,520),"rounded Kraken clearance");
    assert(mesh.lights.length<=95,"keep the full-size lounge shadow maps");
    assert(mesh.vertices.every(Number.isFinite));
    assert(!blocked(559,670),"no round helm base");
    assert(blocks.some(b=>b.x===501&&b.y===566&&b.w===116&&b.h===208));
    assert(blocks.every(b=>!b.noGrapple),"all solid lounge objects accept a grapple");
    assert(mesh.lights.some(([x,y])=>x<1030&&y>300&&y<1100));
    assert(mesh.lights.some(([x,y])=>x>=cabin.range.east[0]&&y>400&&y<1100));
    const chairs=new Set(),rangeMaterials=new Set(),deck=[],screen=[];
    const spars=new Set();
    let low=Infinity,high=-Infinity,arms=0;
    for(let i=0;i<mesh.vertices.length;i+=stride){
      const vx=mesh.vertices[i],vy=mesh.vertices[i+1],vz=mesh.vertices[i+2];
      const surface=mesh.vertices[i+11];
      if(surface>=25&&surface<=27){
        assert.equal(mesh.vertices[i+12],-2,"wind-driven sail");
        assert(shipContact(vx,vy-RISE*vz,0),"sails clear the playable deck");
        const [u,v]=mesh.vertices.subarray(i+6,i+8);
        assert(u>=0&&u<=1&&v>=0&&v<=1,"sail UV within embroidery");
      }
      if(vz>1000&&vy<0)spars.add(vx<2600?"aft":"fore");
      if(surface===21){
        const [cx,cy]=cabin.ship.kraken;
        assert(Math.hypot(vx-cx,vy-cy)<213,"compact figurehead");
        low=Math.min(low,vz);high=Math.max(high,vz);
        if(Math.abs(vx-cx)>110)arms++;
      }
      materials.add(surface);
      if(vx>cabin.range.upperJamb[0]+cabin.range.upperJamb[2])rangeMaterials.add(surface);
      if(surface===5)deck.push([vx,vy,vz]);
      if(surface===11)assert(vx>2230&&vx<2372,"only the window above the portal");
      if(surface===24){
        const corner=[vx,vy-RISE*vz,mesh.vertices[i+6],mesh.vertices[i+7]];
        if(screen.length>=8){
          const [nx,ny,nz]=mesh.vertices.subarray(i+3,i+6);
          assert(ny>0&&Math.abs(nz)<.00001,"upright glass faces the deck");
          const clearance=Math.max(...shipRail.map(p=>(p.x-vx)*p.nx+(p.y-vy)*p.ny));
          assert(clearance>12&&clearance<30,"glass seated over the cap rail");
          corner.push(vy,vz);
        }
        screen.push(corner);
      }
      if(vx>3155&&vx<3665&&vy>=-82&&vy<282)assert(vz<=2,"clear the full upper bay");
      motion.add(mesh.vertices[i+12]);
      if(surface===14)assert(overGate({x:vx,y:vy-RISE*vz},portal),"portal click area");
      if(surface===15)assert(vx>=x0&&vx<=x0+span,"flame inside hearth");
      if(surface===13&&vz>38)for(const sofa of cabin.sofas){
        if(vx>=sofa.x&&vx<=sofa.x+sofa.w&&vy>=sofa.y&&vy<=sofa.y+sofa.h)chairs.add(sofa);
      }
    }
    assert(!materials.has(12),"no sign over the portal steps");
    assert.equal(spars.size,2,"both masts");
    assert([25,26,27].every(k=>materials.has(k)),"mainsail, outer sails and jib");
    assert(!materials.has(28),"the old bow carving must not be drawn beneath the imported model");
    assert(mesh.lights.some(([x])=>x>shipBounds.maxX+650),"bowsprit lantern");
    for(const material of [5,7,8,9,11,13,14,15,16,17,18,19])assert(materials.has(material));
    assert(high-low>200&&arms>100&&materials.has(23),"sculpted Kraken with curled arms and gemstones");
    assert(!materials.has(10),"no painted range overlay");
    for(const material of [1,2,5,9,19])assert(rangeMaterials.has(material));
    assert(!rangeMaterials.has(11));
    for(let i=0;i<8;i+=4){
      assert.deepEqual(screen.slice(i,i+4).map(v=>v.slice(2)),[[0,0],[1,0],[1,1],[0,1]]);
    }
    assert(screen[4][0]>3700&&screen[5][0]<4250,"range display over bots");
    // Both panoramas run continuously from U=0 to U=1. The middle of
    // each long edge must bow visibly away from the straight chord.
    let cursor=8;
    for(const {x:cx,y:cy,yaw,width,radius} of deckScreens){
      const top=[],bottom=[];
      do{
        const [a,b,c,d]=screen.slice(cursor,cursor+4);
        assert.deepEqual([a[3],b[3],c[3],d[3]],[0,0,1,1]);
        assert(a[2]<b[2]&&a[2]===d[2]&&b[2]===c[2]);
        if(!top.length){
          assert.equal(a[2],0);
          top.push(a);bottom.push(d);
        }
        assert.deepEqual(a,top.at(-1));assert.deepEqual(d,bottom.at(-1));
        top.push(b);bottom.push(c);cursor+=4;
      }while(top.at(-1)[2]<1);
      for(const row of [top,bottom]){
        assert(row.length>=24);
        for(const [x,y] of row)assert(shipContact(x,y,0),"rail display beyond deck");
        const [x,y]=row[0],[endX,endY,u]=row.at(-1);
        assert.equal(u,1);
        assert((endY-y)*yaw>0,"displays follow the sheer");
        const [mx,my]=row[Math.floor(row.length/2)];
        const dx=endX-x,dy=endY-y;
        const sag=((mx-x)*dy-(my-y)*dx)/Math.hypot(dx,dy);
        const expected=radius-Math.sqrt(radius**2-(dx*dx+dy*dy)/4);
        assert(expected>0&&Math.abs(sag-expected)<.001,"curvature follows the rail");
      }
      let arc=0;
      for(const [i,[x,,u,,y,z]] of top.entries()){
        assert.equal(bottom[i][0],x);
        assert.equal(bottom[i][4],y,"no overhang from tilt");
        if(u===.5)assert(Math.hypot(x-cx,y-cy)<.001,"centred on the rail");
        if(i)arc+=Math.hypot(x-top[i-1][0],y-top[i-1][4]);
        assert(Math.abs(z-bottom[i][5]-(width*.37-18))<.001);
      }
      assert(Math.abs(arc/(top[0][5]-bottom[0][5])-1902/827)<.001,"native image aspect along arc");
    }
    assert.equal(cursor,screen.length);
    assert(screen[1][0]-screen[0][0]>=600&&screen[2][1]-screen[0][1]>270,"full-height display");
    assert(blocks.some(b=>b.x===1510&&b.y+b.h===316&&b.w===620),"solid display");
    assert.equal(deck.length,4*shipRail.length);
    // The flagship keeps its four flat displays and original trim UVs.
    const moored=buildQuay(null,{kind,moored:true});
    for(const ship of [mesh,moored]){
      let panels=0,deckIndex=0,displayIndex=0;
      const v=ship.vertices;
      for(let j=0;j<v.length;j+=stride){
        const k=v[j+11];
        if(k===7&&v[j+6]>=2)panels++;
        if(k===5)assert.deepEqual([v[j],v[j+1],v[j+2]],deck[deckIndex++]);
        if(k===24){
          if(displayIndex<8)assert.deepEqual([v[j],v[j+1]-RISE*v[j+2],v[j+6],v[j+7]],screen[displayIndex]);
          else if(ship===moored)assert(shipContact(v[j],v[j+1]-RISE*v[j+2],0));
          displayIndex++;
        }
      }
      assert.equal(deckIndex,deck.length);
      assert.equal(displayIndex,ship===moored?16:screen.length);
      assert.equal(panels>0,ship===mesh,"carved reliefs only in lobby");
    }
    assert.equal(mesh.indices.length-mesh.oceanStart,6*shipRail.length);
    assert(0<mesh.bowEnd&&mesh.bowEnd<mesh.cabinEnd);
    // The sea must touch the same lower edge at every hull station.
    const wetEdge=new Set();
    let glazing=0;
    for(let i=0;i<mesh.vertices.length;i+=stride){
      const z=mesh.vertices[i+2],kind=mesh.vertices[i+11];
      if(kind===3&&z<-83)glazing++;
      if(kind===22)assert.equal(z,-620);
      else if(z===-620)wetEdge.add(mesh.vertices[i]+","+mesh.vertices[i+1]);
    }
    assert(glazing>0&&wetEdge.size>=shipRail.length);
    for(const [i,p] of shipRail.entries()){
      const q=shipRail[(i+1)%shipRail.length],x=(p.x+q.x)/2,y=(p.y+q.y)/2;
      assert.deepEqual(deck[i*4],[p.x,p.y,0]);
      assert.deepEqual(deck[i*4+1],[q.x,q.y,0]);
      assert(!shipContact(x,y,0)&&shipContact(x,y,20));
      const body={};
      shipContact(x,y,20,body);
      assert(!shipContact(body.x,body.y,20),"wall slide resolves inside hull");
      const k=mesh.oceanStart+i*6;
      const edge=mesh.indices[k]*stride;
      assert(wetEdge.has(mesh.vertices[edge]+","+mesh.vertices[edge+1]));
      const next=mesh.indices[k+1]*stride;
      assert(mesh.vertices[next+6]>mesh.vertices[edge+6],"continuous window phase");
      for(const j of [0,2]){
        const a=mesh.indices[k+1+j/2],b=mesh.indices[mesh.oceanStart+((i+1)%shipRail.length)*6+(j?5:0)];
        for(const offset of [0,1,2,7])assert.equal(mesh.vertices[a*stride+offset],mesh.vertices[b*stride+offset]);
      }
    }
    assert(shipBounds.minY<0&&shipBounds.maxY>1340&&shipBounds.maxX>5300);
    for(const [x,y] of [[1060,640],[1060,840],[4284,640],[4284,840],[1960,1280],[1810,1280],
                        [3250,1280],[3520,1280],[3410,149],[3410,-50],[2610,755]]){
      assert(!blocks.some(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h),"open weather deck gate");
    }
    for(const [x,y] of [[1060,880],[2610,609],[2610,895],[4284,880]]){
      assert(blocks.some(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h),"solid projected door end");
    }
    for(const [x,y,w,h] of Object.values(cabin.range)){
      assert(blocks.some(b=>b.x===x&&b.y===y&&b.w===w&&b.h===h&&!b.noGrapple));
    }
    for(const effect of [-1,-3])assert(motion.has(effect));
    assert.equal(chairs.size,cabin.sofas.length);
    assert.equal(deckSeats.length,12);
    for(const [x,y] of cabin.practiceBots){
      assert(!blocks.some(b=>x>=b.x-20&&x<=b.x+b.w+20&&y>=b.y-20&&y<=b.y+b.h+20));
    }
    for(const [index,seat] of deckSeats.entries()){
      assert.equal(freeSeat(seat,[]),index);
      assert.notEqual(freeSeat(seat,[{seat:index}]),index);
    }
    assert.equal(nearbyMap({x:portal.x+portal.w/2,y:portal.y+portal.h+20}),portal);
    for(let u=2250;u<=3280;u+=10){
      assert(!blocks.some(b=>u>=b.x&&u<=b.x+b.w&&755>=b.y&&755<=b.y+b.h),"practice corridor");
    }
  }
  if(kind==="ctf"||kind==="hill"){
    // Inspect every projected water corner, not just the count. The lip
    // must not suggest that the unchanged server channels extend further.
    const expected=terrain(kind).filter(b=>b.kind==="channel").flatMap(({x,y,w,h})=>
      [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
    const actual=[];
    for(let i=0;i<mesh.vertices.length;i+=stride){
      if(mesh.vertices[i+11]!==20)continue;
      actual.push([mesh.vertices[i],Math.round(mesh.vertices[i+1]-RISE*mesh.vertices[i+2])]);
    }
    assert.deepEqual(actual,expected,kind+" water registration");
  }
  assert(mesh.vertices.every(Number.isFinite),kind);
  assert(mesh.indices.every(i=>i<mesh.vertices.length/stride),kind);
  assert(mesh.lights.length<=128);
  assert.equal(mesh.statueStart,mesh.statueEnd);
  assert.equal(mesh.oceanStart===mesh.indices.length,kind==="dm2");
  for(let i=0;i<mesh.vertices.length;i+=stride){
    if(mesh.vertices[i+11]!==10)continue;
    const px=mesh.vertices[i],py=mesh.vertices[i+1]-RISE*mesh.vertices[i+2];
    assert(Math.abs(px-x-mesh.vertices[i+6]*width)<.001,kind);
    assert(Math.abs(py-y-mesh.vertices[i+7]*height)<.001,kind);
  }
}
console.log("Quay mesh, lights, arena hull, Wick, sea depth, XP, continuous ship, foam joins, Kraken figurehead, lounge fixtures, seat reservations, gate and practice lane OK");
